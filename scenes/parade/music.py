# A cheerful street parade: oom-pah tuba, plucked chords, a whistled tune; a drum roll for the chase, everyone in at the end.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "audio"))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated
import instruments as I
F = I.m2f; R = rng(12); C = [0, 1.8, 3.5, 5.1, 6.7, 8.4]; DUR = 10.2; B = 0.425
tr = {k: np.zeros((2, ns(DUR + 4))) for k in ("bass", "comp", "tune", "drum")}
def add(k, x, t, p=0.0, g=1.0): place(tr[k], pan(x, p) if np.ndim(x) == 1 else x, max(0, t), g)
CH = [(55, 59, 62), (55, 59, 62), (48, 52, 55), (50, 54, 57), (55, 59, 62), (52, 55, 59), (50, 54, 57), (55, 59, 62), (48, 52, 55), (50, 54, 57), (55, 59, 62), (55, 59, 62)]
for k in range(24):
    t = k * B; c = CH[min(11, k // 2)]; chase = C[4] <= t < C[5] - 0.1
    if t > DUR - 0.5: break
    add('bass', I.brass(F((c[0] if k % 2 == 0 else c[2]) - 12), B * 0.6, 0.55, R, 'tuba'), t)
    for j, m in enumerate(c): add('comp', I.pluck(F(m + 12), 0.4, R, dur=0.22, bright=0.6), t + B / 2, -0.35 + j * 0.3)
    add('drum', I.snare(0.28 if not chase else 0.5, R, dur=0.2), t + B / 2)
    if chase: add('drum', I.timpani(F(43), 0.6, R, dur=0.4), t); add('comp', I.pluck(F(c[1] + 12), 0.4, R, dur=0.15, bright=0.8), t + B * 0.75, 0.3)
TUNE = [(0, 79, 1), (1, 83, .5), (1.5, 81, .5), (2, 79, 1), (3, 74, 1), (4, 76, .5), (4.5, 79, .5), (5, 84, 1), (6, 83, .5), (6.5, 81, .5), (7, 78, 1), (8, 79, 1), (9, 83, 1), (10, 88, .5), (10.5, 86, .5), (11, 83, 1), (12, 86, .5), (12.5, 84, .5), (13, 81, 1), (14, 78, 1), (15, 83, .5)]
for b, m, l in TUNE: add('tune', I.fife(F(m), l * B * 0.85, 0.42, R), b * B, 0.2)
for k, m in enumerate((67, 68, 69, 70, 71, 72, 73, 74)): add('tune', I.brass(F(m - 12), 0.15, 0.5, R, 'horn'), C[4] + k * B / 2, -0.2)
add('drum', I.cymbal(0.5, R, dur=1.8), C[5], 0.1)
for b, m, l in [(0, 79, .5), (.5, 81, .5), (1, 83, 1), (2, 86, 1), (3, 91, 1)]:
    add('tune', I.fife(F(m), l * B * 0.9, 0.5, R), C[5] + b * B, 0.2); add('tune', I.brass(F(m - 12), l * B * 0.9, 0.55, R, 'horn'), C[5] + b * B, -0.2)
add('drum', I.timpani(F(43), 0.8, R, dur=0.6), C[5] + 3 * B); add('drum', I.cymbal(0.45, R, dur=1.0), C[5] + 3 * B, -0.1)
dry = tr["bass"] * 0.8 + tr["comp"] * 0.85 + tr["tune"] * 0.7 + tr["drum"] * 0.5
out = 0.84 * dry + 0.16 * convolve_st(dry, make_ir(1.2, 7))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; n = ns(0.25); out[:, -n:] *= np.linspace(1, 0, n); out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print("music", round(integrated(out), 1), "LUFS")
