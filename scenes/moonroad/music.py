# Road-trip twang in E that loses its gravity in space and runs out of petrol on the moon.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "audio"))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated, lp
import instruments as I
from timing import load
T = load(__file__); C = T.cuts; F = I.m2f; R = rng(31); DUR = T.duration
tr = {k: np.zeros((2, ns(DUR + 4))) for k in ("bass", "comp", "tune", "drum", "pad", "fx")}
def add(k, x, t, p=0.0, g=1.0): place(tr[k], pan(x, p) if np.ndim(x) == 1 else x, max(0, t), g)
B = 60 / 148; E = B / 2
RIFF = [40, 40, 52, 40, 43, 44, 47, 49]
# 1-2 the open road: driving bass, off-beat chords, brush kit, a twang tune
i = 0
while i * E < C[2] - 0.05:
    t = i * E; add('bass', lp(I.pluck(F(RIFF[i % 8]), 0.85, R, dur=0.3, bright=0.45), 1600), t, -0.06)
    if i % 2: [add('comp', I.pluck(F(m), 0.3, R, dur=0.14, bright=0.7), t + 0.004 * j, 0.3) for j, m in enumerate((64, 68, 71))]
    add('drum', I.brush(0.3 if i % 2 else 0.16, R, dur=0.12), t, 0.2)
    if i % 4 == 2: add('drum', I.snare(0.4, R, dur=0.16), t, 0.05)
    if i % 4 == 0: add('drum', I.timpani(F(40), 0.35, R, dur=0.25), t)
    i += 1
for b, m, l in [(0, 64, 1.5), (1.5, 66, .5), (2, 68, 1), (3, 71, 1), (4, 73, 1.5), (5.5, 71, .5), (6, 76, 2)]:
    if b * B < C[2] - 0.1: add('tune', I.pluck(F(m), 0.75, R, dur=l * B + 0.3, bright=0.85), b * B, -0.25)
add('fx', I.cymbal(0.45, R, dur=2.4), C[2], 0.1)
# 3 space: the same tune, weightless
add('pad', I.pad([F(52), F(59), F(64), F(68), F(75)], C[3] - C[2] + 0.9, 0.55, R, att=0.12, rel=0.9, warm=1900, detune=11.0), C[2])
for k, m in enumerate((76, 80, 83, 85, 83, 88)): add('tune', I.vibes(F(m), 0.5, R), C[2] + 0.1 + k * 0.26, 0.3 * (-1) ** k)
# 4 five and a half months: a clock that slows down
add('pad', I.pad([F(49), F(56), F(61), F(64)], C[4] - C[3] + 0.4, 0.42, R, att=0.4, rel=0.4, warm=900), C[3]); t, d, k = C[3] + 0.1, 0.13, 0
while t < C[4] - 0.1: add('tune', I.musicbox(F((76, 73, 68, 64)[k % 4] - (k // 4) * 2 + 12), 0.4, R), t, 0.25 * (-1) ** k); t += d; d *= 1.07; k += 1
# 5-6 out of petrol: the riff coughs, a tuba sigh, one last twang under the sign
for k, (t, m) in enumerate([(0.05, 40), (0.3, 40), (0.68, 39)]): add('bass', lp(I.pluck(F(m), 0.7 - 0.15 * k, R, dur=0.25, bright=0.3), 1200), C[4] + t)
end = T.at('way', 'end')
for k, (dt, m) in enumerate([(0.02, 51), (0.24, 50), (0.46, 49)]): add('tune', I.brass(F(m - 12), 0.2 if k < 2 else 0.6, 0.5, R, 'tuba', scoop=-12, fall=0.0 if k < 2 else 160.0), end + dt, 0.0)
dry = tr["bass"] * 0.95 + tr["comp"] * 0.9 + tr["tune"] * 0.85 + tr["drum"] * 0.6 + tr["pad"] * 0.55 + tr["fx"] * 0.45
out = 0.82 * dry + 0.18 * convolve_st(dry, make_ir(1.5, 7))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; n = ns(0.3); out[:, -n:] *= np.linspace(1, 0, n); out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print("music", round(integrated(out), 1), "LUFS")
