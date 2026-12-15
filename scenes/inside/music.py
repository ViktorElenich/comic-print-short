# A heartbeat carries the film: pizzicato on top, air for the lungs, sparks for the brain, a full stop in the kitchen.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "audio"))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated, lp
import instruments as I
from timing import load
T = load(__file__); C = T.cuts; F = I.m2f; R = rng(31); DUR = T.duration
tr = {k: np.zeros((2, ns(DUR + 4))) for k in ("bass", "comp", "tune", "drum", "pad", "fx")}
def add(k, x, t, p=0.0, g=1.0): place(tr[k], pan(x, p) if np.ndim(x) == 1 else x, max(0, t), g)
B = 0.52; T0 = C[1] + 0.1                                              # the same beat the heart on screen uses
add('pad', I.pad([F(45), F(52), F(57), F(60)], C[3] + 0.5, 0.4, R, att=0.25, rel=0.5, warm=1000), 0.0)
for k, m in enumerate((69, 72, 76, 81, 84)): add('tune', I.vibes(F(m), 0.45, R), 0.05 + k * 0.16, -0.3 + 0.15 * k)
t = T0; k = 0; CH = [(57, 60, 64), (57, 60, 64), (53, 57, 60), (55, 59, 62)]
while t < C[5] - 0.1:
    add('drum', I.timpani(F(45 if k % 8 < 4 else 41), 0.75, R, dur=0.5), t + 0.04); add('drum', I.timpani(F(45 if k % 8 < 4 else 41), 0.42, R, dur=0.4), t + 0.18)
    c = CH[(k // 2) % 4]
    for j, e in enumerate((0, 0.25, 0.5, 0.75)): add('comp', I.pluck(F(c[j % 3] + (12 if j == 3 else 0)), 0.36, R, dur=0.2, bright=0.6), t + 0.05 + e * B, 0.28 * (-1) ** j)
    t += B; k += 1
for b, m, l in [(0, 69, 1), (1, 72, .5), (1.5, 71, .5), (2, 69, 1), (3, 76, 1), (4, 74, .5), (4.5, 72, .5)]: add('tune', I.brass(F(m - 12), l * B * 0.9, 0.35, R, 'horn', scoop=-5), T0 + b * B + 0.05, -0.2)
add('pad', I.pad([F(53), F(60), F(64), F(69), F(76)], C[4] - C[3] + 0.4, 0.55, R, att=0.5, rel=0.5, warm=2000, detune=10.0), C[3])
for k, t in enumerate(np.arange(C[4], C[5] - 0.12, B / 4)): add('tune', I.glock(F((81, 84, 88, 91, 93, 91, 88, 84)[k % 8]), 0.16 + 0.012 * k, R, dur=0.6), t, 0.4 * (-1) ** k)
add('fx', I.cymbal(0.4, R, dur=1.6), C[4], 0.1)
# the kitchen: everything stops, tiptoe, one question mark
for k, (dt, m) in enumerate([(0.1, 57), (0.45, 56), (0.8, 55), (1.15, 54)]): add('bass', I.pluck(F(m - 12), 0.6, R, dur=0.28, bright=0.4), C[5] + dt, -0.1); add('comp', I.pluck(F(m), 0.35, R, dur=0.2, bright=0.6), C[5] + dt + 0.17, 0.2)
end = T.at('here', 'end'); add('tune', I.pluck(F(64), 0.6, R, dur=0.4, bright=0.7), end + 0.12, 0.1); add('tune', I.pluck(F(70), 0.65, R, dur=0.8, bright=0.7), end + 0.36, 0.1)
dry = tr["bass"] * 0.95 + tr["comp"] * 0.9 + tr["tune"] * 0.85 + tr["drum"] * 0.6 + tr["pad"] * 0.55 + tr["fx"] * 0.45
out = 0.82 * dry + 0.18 * convolve_st(dry, make_ir(1.5, 7))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; n = ns(0.3); out[:, -n:] *= np.linspace(1, 0, n); out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print("music", round(integrated(out), 1), "LUFS")
