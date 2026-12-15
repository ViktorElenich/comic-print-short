#!/usr/bin/env python3
"""The voice, made by the skill: script.txt -> take.wav, then hand it to audio/voice.py.

usage:
  python3 audio/speak.py SCENE_DIR [--engine auto|elevenlabs|kokoro|say] [--voice NAME] [--speed 1.0] [--out take.wav]
  python3 audio/speak.py --voices            list the voices of the engines that work here

engines
  elevenlabs  the best acting. Needs a key in ELEVENLABS_API_KEY or ~/.config/elevenlabs/key (never printed).
              Emotion tags in [brackets] in the script are used (model eleven_v3).
  kokoro      free, runs on this computer, no account (Apache 2.0). pip install kokoro-onnx soundfile; the model
              (about 340 MB) is downloaded once into ~/.cache/comic-print-short. Tags are dropped; a [pause] is kept.
  say         macOS system voice, only for timing a draft.
auto = elevenlabs if there is a key, else kokoro, else say.
Lines of script.txt that start with # are notes and are not read.
"""
import argparse, json, os, pathlib, re, subprocess, sys, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tools import FF
CACHE = pathlib.Path(os.environ.get('COMIC_CACHE', pathlib.Path.home() / '.cache/comic-print-short'))
K_URL = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
K_FILES = ('kokoro-v1.0.onnx', 'voices-v1.0.bin')
# other places on this machine that may already hold the same files
K_DIRS = [CACHE / 'kokoro', pathlib.Path.home() / '.cache/hyperframes/tts/models', pathlib.Path.home() / '.cache/hyperframes/tts/voices']


def el_key():
    k = os.environ.get('ELEVENLABS_API_KEY'); f = pathlib.Path.home() / '.config/elevenlabs/key'
    return k or (f.read_text().strip() if f.exists() else None)


def text_of(path):
    return '\n'.join(l for l in open(path, encoding='utf-8').read().splitlines() if not l.lstrip().startswith('#')).strip()


def plain(t):
    t = re.sub(r'\[(?:long )?pause\]', ' … ', t, flags=re.I)
    return re.sub(r'\s+', ' ', re.sub(r'\[[^\]]*\]', ' ', t)).strip()


def kokoro_files():
    got = []
    for n in K_FILES:
        p = next((d / n for d in K_DIRS if (d / n).exists()), None)
        if not p:
            p = K_DIRS[0] / n; p.parent.mkdir(parents=True, exist_ok=True); tmp = p.with_suffix('.part')
            print(f'downloading {n} (once)…', flush=True); urllib.request.urlretrieve(K_URL + n, tmp); tmp.rename(p)
        got.append(str(p))
    return got


def speak_kokoro(text, voice, speed, out):
    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro
    k = Kokoro(*kokoro_files()); parts, sr = [], 24000
    # sentence by sentence: the model keeps its tone on short pieces, and the gaps stay natural
    for s in [x for x in re.split(r'(?<=[.!?…])\s+', plain(text)) if re.search(r'\w', x)]:
        a, sr = k.create(s, voice=voice or 'am_michael', speed=speed, lang='en-us'); idx = np.where(np.abs(a) > 0.01)[0]
        if len(idx): a = a[max(0, idx[0] - 400):idx[-1] + 1200]
        parts += [a, np.zeros(int(sr * (0.22 if s[-1] in '.!?' else 0.4)), np.float32)]
    sf.write(out, np.concatenate(parts), sr)


def speak_eleven(text, voice, speed, out, key):
    vid = voice or 'JBFqnCBsd6RMkjVDRZzb'      # George, a storyteller from the default library
    body = json.dumps({'text': text, 'model_id': os.environ.get('ELEVENLABS_MODEL', 'eleven_v3')}).encode()
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_128', data=body,
                                 headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    try: data = urllib.request.urlopen(req, timeout=180).read()
    except urllib.error.HTTPError as e: sys.exit(f'ElevenLabs answered {e.code}: {e.read()[:300].decode(errors="ignore")}')
    tmp = out + '.mp3'; open(tmp, 'wb').write(data)
    subprocess.run([FF, '-v', 'error', '-y', '-i', tmp, '-af', f'atempo={speed}', out], check=True); os.remove(tmp)


def speak_say(text, voice, speed, out):
    tmp = out + '.aiff'; subprocess.run(['say', '-v', voice or 'Samantha', '-r', str(int(180 * speed)), '-o', tmp, plain(text)], check=True)
    subprocess.run([FF, '-v', 'error', '-y', '-i', tmp, out], check=True); os.remove(tmp)


def has_kokoro():
    try: import kokoro_onnx, soundfile; return True
    except ImportError: return False


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('scene', nargs='?'); ap.add_argument('--engine', default='auto', choices=['auto', 'elevenlabs', 'kokoro', 'say'])
    ap.add_argument('--voice'); ap.add_argument('--speed', type=float, default=1.0); ap.add_argument('--out', default='take.wav'); ap.add_argument('--voices', action='store_true')
    A = ap.parse_args()
    if A.voices:
        if has_kokoro(): from kokoro_onnx import Kokoro; print('kokoro:', ' '.join(v for v in Kokoro(*kokoro_files()).get_voices() if v[0] in 'ab'))
        print('elevenlabs:', 'key found, use any voice id from your library' if el_key() else 'no key'); return
    if not A.scene: ap.error('SCENE_DIR is missing')
    text = text_of(os.path.join(A.scene, 'script.txt'))
    if not text: sys.exit('script.txt is empty')
    eng = A.engine if A.engine != 'auto' else 'elevenlabs' if el_key() else 'kokoro' if has_kokoro() else 'say' if sys.platform == 'darwin' else sys.exit('No voice engine: pip install kokoro-onnx soundfile, or set ELEVENLABS_API_KEY')
    out = os.path.join(A.scene, A.out)
    if eng == 'elevenlabs': speak_eleven(text, A.voice, A.speed, out, el_key() or sys.exit('no ElevenLabs key'))
    elif eng == 'kokoro': speak_kokoro(text, A.voice, A.speed, out)
    else: speak_say(text, A.voice, A.speed, out)
    print(f'{eng}: {out}\nnext: python3 audio/voice.py {A.scene} --voice {out} --script {os.path.join(A.scene, "script.txt")}')


if __name__ == '__main__':
    main()
