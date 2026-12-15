# Final mix, levels as in cartoon-3d-short (bridge cue sheet): voice -15 LUFS, music about 10 LU under it (-26),
# SFX about -28. Music is a background bed: it is NEVER normalised up to -14 on its own. With a voice, the music
# also dips 3 dB while the voice speaks. Without a voice the film plays quiet on purpose (about -23 LUFS).
# usage: python3 mix.py video.mp4 music.wav sfx.wav out.mp4 [voice.wav]
import sys, os, subprocess, tempfile, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dsp import read_wav, write_wav, integrated, SR
LV = {'voice': -15.0, 'music': -26.0, 'sfx': -28.0}
from tools import FF
def load(p):
    x, sr = read_wav(p)
    if sr != SR:
        t = tempfile.mktemp(suffix='.wav'); subprocess.run([FF, '-loglevel', 'error', '-y', '-i', p, '-ar', str(SR), '-ac', '2', t], check=True); x, sr = read_wav(t)
    return np.vstack([x, x]) if x.shape[0] == 1 else x
def at(x, lufs): return x * 10 ** ((lufs - integrated(x)) / 20)
v, m, s, out = sys.argv[1:5]; vo = sys.argv[5] if len(sys.argv) > 5 else None
M, S = at(load(m), LV['music']), at(load(s), LV['sfx'])
st = [M, S]
if vo:
    V = at(load(vo), LV['voice']); n = max(V.shape[1], M.shape[1])
    env = np.convolve(np.abs(V).mean(0), np.ones(SR // 20) / (SR // 20), 'same')        # 50 ms voice envelope
    talk = (env > 10 ** (-38 / 20)).astype(float); talk = np.convolve(talk, np.ones(SR // 4) / (SR // 4), 'same')
    duck = 10 ** (-3 * np.clip(talk, 0, 1) / 20); M[:, :len(duck)] *= duck[:M.shape[1]]; st.append(V)
n = max(x.shape[1] for x in st); mix = np.zeros((2, n))
for x in st: mix[:, :x.shape[1]] += x
# peaks over -1 dBFS are caught by a look-ahead limiter (5 ms in, 80 ms out), so one loud syllable does not turn the whole film down
from scipy.ndimage import maximum_filter1d, uniform_filter1d
A, RL = int(0.005 * SR), int(0.08 * SR); pk = maximum_filter1d(np.abs(mix).max(0), 2 * A + 1); g = np.minimum(1, 0.87 / np.maximum(pk, 1e-9))
g = uniform_filter1d(-maximum_filter1d(-g, RL, origin=RL // 2 - 1), A); mix *= np.minimum(g, 1); mix *= min(1, 0.89 / np.abs(mix).max())
tmp = tempfile.mktemp(suffix='.wav'); write_wav(tmp, mix)
subprocess.run([FF, '-loglevel', 'error', '-y', '-i', v, '-i', tmp, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', out], check=True)
print(f'-> {out}  mix {integrated(mix):.1f} LUFS (music {LV["music"]}, sfx {LV["sfx"]}' + (f', voice {LV["voice"]})' if vo else ', no voice)'))
