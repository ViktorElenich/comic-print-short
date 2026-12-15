#!/usr/bin/env python3
"""Voice in, one command: speed, word times, shot cuts, warp for the score.

usage:
  python3 audio/voice.py SCENE_DIR --voice take.mp3 [--script script.txt]
                         [--speed 1.25 | --fit 62] [--lead 0.12] [--tail 1.0]
                         [--model small.en] [--warp-old 0,2.4,4.0,...]

Writes into SCENE_DIR:
  voice.wav     the voice at the chosen speed (48 kHz)
  timing.json   {speed, duration, words:[[WORD,start,end]], phrases:[[text,start,end]], cuts:[...], cues:[...],
                 mouth:{fps, open:[0..1], wide:[-1..1]}}   mouth: talking heroes follow it (kit/hero.js life())
  warp.json     only with --warp-old: {old: [...], new: cuts}, for a score written on an older cut

Shot cuts come from SCENE_DIR/cues.txt: one line per shot, the first words that shot starts on
(the first line may be anything: shot 1 starts at 0). A cut sits --lead seconds before its cue word.
The last cut is the end of the film: the last word plus --tail.

Word times come from local Whisper (pip install openai-whisper). With --script the words shown on
screen are the script's words (Whisper's spelling mistakes are dropped) except where Whisper wrote
digits ("2,000" for "two thousand"): numbers read better as digits.
"""
import argparse, difflib, hashlib, json, os, re, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tools import FF, FP
PUNCT_END = re.compile(r'[.!?,;:—]$')


def dur(path):
    return float(subprocess.run([FP, '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                                capture_output=True, text=True).stdout.strip())


def norm(w):
    return re.sub(r'[^a-z0-9]', '', w.lower())


def atempo_chain(s):
    out = []
    while s > 2.0: out.append('atempo=2.0'); s /= 2.0
    while s < 0.5: out.append('atempo=0.5'); s /= 0.5
    out.append(f'atempo={s:.5f}')
    return ','.join(out)


def whisper_words(wav, model, cache):
    key = hashlib.sha1(open(wav, 'rb').read()).hexdigest()[:16] + ':' + model
    if os.path.exists(cache):
        c = json.load(open(cache))
        if c.get('key') == key: return c['words']
    try:
        import whisper
    except ImportError:
        sys.exit('Whisper is missing: pip install openai-whisper')
    print(f'whisper {model}: transcribing…', flush=True)
    r = whisper.load_model(model).transcribe(wav, word_timestamps=True, language='en', fp16=False)
    words = [[w['word'].strip(), round(w['start'], 3), round(w['end'], 3)] for s in r['segments'] for w in s['words'] if w['word'].strip()]
    # Whisper often splits "2,000" into "2" ",000": glue number pieces back together
    glued = []
    for w in words:
        if glued and re.fullmatch(r'[,.]\d+[^\w]*', w[0]) and re.search(r'\d$', glued[-1][0]):
            glued[-1] = [glued[-1][0] + w[0], glued[-1][1], w[2]]
        else: glued.append(w)
    json.dump({'key': key, 'words': glued}, open(cache, 'w'))
    return glued


def align(script_text, ww):
    """Script tokens get Whisper's times. Returns [[shown, start, end, ends_phrase]]."""
    st = script_text.split()
    a = [norm(t) for t in st]; b = [norm(w[0]) for w in ww]
    out = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == 'equal':
            for k in range(i2 - i1):
                out.append([st[i1 + k], ww[j1 + k][1], ww[j1 + k][2], bool(PUNCT_END.search(st[i1 + k])), [a[i1 + k]]])
        elif op == 'replace' and any(re.search(r'\d', ww[j][0]) for j in range(j1, j2)):
            for j in range(j1, j2):   # keep Whisper's digits, punctuation from the script's last word
                out.append([ww[j][0], ww[j][1], ww[j][2], j == j2 - 1 and bool(PUNCT_END.search(st[i2 - 1])), a[i1:i2] if j == j1 else []])
        elif op in ('replace', 'delete'):
            s = ww[j1][1] if j1 < len(ww) and j2 > j1 else (out[-1][2] if out else 0.0)
            e = ww[j2 - 1][2] if j2 > j1 else s
            n = i2 - i1
            for k in range(n):
                out.append([st[i1 + k], round(s + (e - s) * k / n, 3), round(s + (e - s) * (k + 1) / n, 3), bool(PUNCT_END.search(st[i1 + k])), [a[i1 + k]]])
        # 'insert' (Whisper heard words the script does not have): dropped
    return out


def mouth_track(wav, words, fps=60):
    """Jaw and lip shape from the sound: open = loudness in the speech band, wide = bright (ee, s) against dark (o, u).
    Outside the words the mouth is shut, so breaths and room noise do not move it."""
    import numpy as np
    raw = subprocess.run([FF, '-v', 'error', '-i', wav, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32); hop = 16000 / fps; n = int(len(x) / hop); win = np.hanning(512); f = np.fft.rfftfreq(512, 1 / 16000)
    vb = (f > 150) & (f < 3800); hi = (f > 3000) & (f < 7500); E = np.zeros(n); C = np.zeros(n); S = np.zeros(n)
    pad = np.concatenate([np.zeros(256), x, np.zeros(512)])
    for i in range(n):
        sp = np.abs(np.fft.rfft(pad[int(i * hop):int(i * hop) + 512] * win)) ** 2
        E[i] = sp[vb].sum(); C[i] = (sp[vb] * f[vb]).sum() / (sp[vb].sum() + 1e-9); S[i] = sp[hi].sum() / (sp.sum() + 1e-9)
    db = 10 * np.log10(E + 1e-9); top = np.percentile(db, 95); o = np.clip((db - (top - 26)) / 24, 0, 1) ** 1.25
    gate = np.zeros(n)
    for w in words: gate[max(0, int((w[1] - 0.05) * fps)):int((w[2] + 0.07) * fps)] = 1
    o *= gate; o *= 1 - 0.75 * np.clip((S - 0.45) / 0.3, 0, 1)          # s, sh: loud but the teeth are shut
    lc = np.log(np.clip(C, 200, 3500)); v = o > 0.15; mu, sd = (lc[v].mean(), lc[v].std() + 1e-6) if v.any() else (6.5, 1)
    wd = np.clip((lc - mu) / (1.4 * sd), -1, 1)
    k1, k2 = np.hanning(5)[1:-1], np.hanning(9)[1:-1]; o = np.convolve(o, k1 / k1.sum(), 'same'); wd = np.convolve(wd, k2 / k2.sum(), 'same')
    return {'fps': fps, 'open': [round(float(a), 2) for a in o], 'wide': [round(float(a), 2) for a in wd]}


def shown(w):
    return re.sub(r'[^\w,\'’%$£€.-]', '', w).strip('.,').upper() or w.upper()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('scene'); ap.add_argument('--voice', required=True); ap.add_argument('--script')
    ap.add_argument('--speed', type=float); ap.add_argument('--fit', type=float)
    ap.add_argument('--lead', type=float, default=0.12); ap.add_argument('--tail', type=float, default=1.0)
    ap.add_argument('--model', default='small.en'); ap.add_argument('--warp-old')
    A = ap.parse_args()
    S = os.path.abspath(A.scene)
    raw = dur(A.voice)
    speed = A.speed or (raw / max(1.0, A.fit - A.tail) if A.fit else 1.0)
    speed = max(0.8, min(1.4, speed))
    wav = os.path.join(S, 'voice.wav')
    subprocess.run([FF, '-v', 'error', '-y', '-i', A.voice, '-af', atempo_chain(speed), '-ar', '48000', wav], check=True)
    vdur = dur(wav)
    ww = whisper_words(wav, A.model, os.path.join(S, '.whisper-cache.json'))

    if A.script:
        raw_txt = '\n'.join(l for l in open(A.script, encoding='utf-8').read().splitlines() if not l.lstrip().startswith('#'))   # notes are not read
        txt = re.sub(r'\[[^\]]*\]', ' ', raw_txt)   # drop ElevenLabs tags like [laughs]
        words = align(txt, ww)
    else:
        words = [[w[0], w[1], w[2], bool(PUNCT_END.search(w[0])), [norm(w[0])]] for w in ww]
    words = [[shown(w[0]), w[1], w[2], w[3], w[4] + [norm(shown(w[0]))]] for w in words if shown(w[0])]

    phrases, cur = [], []
    for w in words:
        cur.append(w)
        if w[3]: phrases.append([' '.join(x[0] for x in cur), cur[0][1], cur[-1][2]]); cur = []
    if cur: phrases.append([' '.join(x[0] for x in cur), cur[0][1], cur[-1][2]])

    end = round(words[-1][2] + A.tail, 3) if words else round(vdur, 3)
    cues_path = os.path.join(S, 'cues.txt'); cuts, cues, warn = [0.0], [], []
    if os.path.exists(cues_path):
        lines = [l.strip() for l in open(cues_path, encoding='utf-8') if l.strip() and not l.startswith('#')]
        # a cue may be written as in the script ("forty miles") or as shown ("40 miles")
        streams = []
        for mode in (0, 1):
            st_ = []
            for i, w in enumerate(words):
                toks = [norm(w[0])] if mode else [t for t in w[4][:-1] if t] or [norm(w[0])]
                st_ += [(t, i) for t in toks]
            streams.append(st_)
        pos = 0
        cues.append(lines[0] if lines else '')
        for line in lines[1:]:
            q = [norm(x) for x in line.split() if norm(x)]; hit = None
            for st_ in streams:
                for k in range(len(st_) - len(q) + 1):
                    if st_[k][1] >= pos and [t for t, _ in st_[k:k + len(q)]] == q: hit = st_[k][1]; end_i = st_[k + len(q) - 1][1]; break
                if hit is not None: break
            if hit is None: sys.exit(f'cue not found after word {pos} ({words[pos][0] if pos < len(words) else "end"}): "{line}"')
            cuts.append(round(max(cuts[-1] + 0.4, words[hit][1] - A.lead), 3)); cues.append(line); pos = end_i + 1
    cuts.append(end)

    timing = {'speed': round(speed, 4), 'voice': 'voice.wav', 'duration': end,
              'words': [[w[0], w[1], w[2]] for w in words], 'phrases': phrases, 'cuts': cuts, 'cues': cues, 'mouth': mouth_track(wav, words)}
    json.dump(timing, open(os.path.join(S, 'timing.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    if A.warp_old:
        old = [float(x) for x in A.warp_old.split(',')]
        if len(old) != len(cuts): sys.exit(f'--warp-old has {len(old)} times, cues give {len(cuts)}')
        json.dump({'old': old, 'new': cuts}, open(os.path.join(S, 'warp.json'), 'w'))

    print(f'voice {raw:.2f} s x{speed:.3f} -> {vdur:.2f} s; film {end:.2f} s; {len(words)} words, {len(phrases)} phrases, {len(cuts) - 1} shots')
    for i in range(len(cuts) - 1):
        L = cuts[i + 1] - cuts[i]; flag = '  <- short' if L < 1.0 else ('  <- long, split it' if L > 4.0 else '')
        print(f'  {i + 1:2d}  {cuts[i]:6.2f}  {L:4.2f} s  {cues[i] if i < len(cues) else ""}{flag}')


if __name__ == '__main__':
    main()
