# Rail part 1: a light Victorian galop, G major, 2/4 at 120 bpm (beat = 0.5 s). Background level, follows the shots:
#   0-5.6   winter + the scoop: glock + plucked tune over a soft pad, no drums
#   5.6-11.2 the mail train runs: oom-pah bass, brushed eighths, horn takes the tune
#   11.2-15.7 MAJESTIC: pompous tuba + brass chords; the laugh (14.2) answered by a trombone fall
#   15.7-20  all summer she wins: full galop, cymbal, fife on top
#   20-22   he never answers: band stops, one low note and a triangle
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated, lp
import instruments as I
import json as _j, os as _o
_w = _j.load(open(_o.path.join(_o.path.dirname(_o.path.abspath(__file__)), 'warp.json')))
def W(t):  # old 58.2 s cut -> voice cut (warp.json from audio/voice.py --warp-old): piecewise-linear between matching shot boundaries
    o, n = _w['old'], _w['new']
    for i in range(len(o) - 1):
        if t <= o[i + 1] or i == len(o) - 2: return n[i] + (t - o[i]) / (o[i + 1] - o[i]) * (n[i + 1] - n[i])
F = I.m2f; R = rng(71); DUR = _j.load(open(_o.path.join(_o.path.dirname(_o.path.abspath(__file__)), 'timing.json')))['duration']; Q = 0.5
T = {k: np.zeros((2, ns(DUR + 2))) for k in ('bass', 'tune', 'brass', 'drum', 'pad', 'fx')}
def add(k, x, t, p=0.0, g=1.0): place(T[k], pan(x, p) if np.ndim(x) == 1 else x, W(t), g)
CH = {'G': [67, 71, 74], 'C': [67, 72, 76], 'D7': [66, 69, 72], 'Em': [67, 71, 76]}
ROOT = {'G': 43, 'C': 48, 'D7': 38, 'Em': 40}
PROG = ['G', 'G', 'C', 'G', 'D7', 'D7', 'G', 'G']          # one chord per 2/4 bar (1 s)
TUNE = [(0, 74), (.5, 71), (1, 71), (1.5, 72), (2, 76), (3, 74), (3.5, 71), (4, 69), (4.5, 72), (5, 71), (5.5, 69), (6, 67), (7, 67)]
def chord_at(t): return PROG[int(t) % 8]
# 0-5.6 quiet: pad + glock tune
for b in range(6):
    c = chord_at(b); add('pad', I.pad([F(m - 12) for m in CH[c]], 1.0, 0.28, R, att=0.3, rel=0.5, warm=700, detune=5.0), b * 1.0)
for bt, m in TUNE[:10]: add('tune', I.glock(F(m + 12), 0.4, R, dur=1.2), 0.2 + bt * 0.7, 0.2)
add('fx', I.triangle(0.35, R), 4.4, 0.3)                    # the bolt goes home
# 5.6-11.2 train: oom-pah + brushes + horn tune
for i in range(int((11.2 - 5.6) / Q)):
    t = 5.6 + i * Q; c = chord_at(i // 2)
    if i % 2 == 0: add('bass', lp(I.brass(F(ROOT[c]), 0.3, 0.55, R, 'tuba', scoop=-10), 1200), t, -0.1)
    else:
        for k, m in enumerate(CH[c]): add('tune', I.pluck(F(m - 12), 0.28, R, dur=0.2, bright=0.5), t + 0.006 * k, 0.25)
    add('drum', I.brush(0.28, R, dur=0.2), t, 0.2); add('drum', I.brush(0.18, R, dur=0.15), t + Q / 2, 0.25)
for bt, m in TUNE: add('brass', I.brass(F(m), 0.42, 0.42, R, 'horn', scoop=-5), 5.7 + bt * 0.7, -0.2)
# 11.2-15.7 MAJESTIC: pompous
for i, c in enumerate(['G', 'C', 'G', 'D7']):
    t = 11.2 + i * 1.0; add('bass', lp(I.brass(F(ROOT[c] - 12 + 12), 0.8, 0.7, R, 'tuba', scoop=-14), 1000), t, -0.1)
    for k, m in enumerate(CH[c]): add('brass', I.brass(F(m - 12), 0.55, 0.45, R, 'horn', scoop=-6), t + 0.5 + 0.01 * k, (k - 1) / 4)
add('drum', I.timpani(F(43), 0.6, R), 11.2, 0); add('drum', I.timpani(F(38), 0.5, R), 13.2, 0)
add('fx', I.brass(F(58), 0.9, 0.55, R, 'tuba', scoop=-4, fall=-7), 14.25, 0.1)    # trombone-ish laugh fall
add('fx', I.brass(F(55), 0.8, 0.5, R, 'tuba', scoop=-4, fall=-9), 14.9, -0.1)
# 15.7-20 galop
add('fx', I.cymbal(0.3, R, dur=1.6), 15.7, 0.1)
for i in range(int((20.0 - 15.7) / (Q / 2))):
    t = 15.7 + i * Q / 2; c = chord_at(i // 4)
    if i % 2 == 0: add('bass', lp(I.brass(F(ROOT[c] if i % 4 == 0 else ROOT[c] + 7), 0.2, 0.55, R, 'tuba', scoop=-8), 1300), t, -0.1)
    else:
        for k, m in enumerate(CH[c]): add('tune', I.pluck(F(m - 12), 0.3, R, dur=0.14, bright=0.6), t + 0.005 * k, 0.25)
    add('drum', I.snare(0.25 if i % 2 else 0.4, R, dur=0.12, snappy=0.6), t, -0.1)
for bt, m in TUNE: add('brass', I.fife(F(m + 12), 0.3, 0.38, R), 15.75 + bt * 0.35, 0.3)
for bt, m in TUNE[:9]: add('brass', I.brass(F(m), 0.3, 0.4, R, 'horn', scoop=-4), 17.9 + bt * 0.35, -0.2)
# 20-22 the deadpan stop
add('bass', lp(I.brass(F(31), 1.4, 0.6, R, 'tuba', scoop=-6), 900), 20.0, -0.05)
add('fx', I.triangle(0.4, R, dur=1.8), 20.65, 0.3)
# ---------- part 2: the storm ----------
EM = {'Em': [64, 67, 71], 'C': [60, 64, 67], 'B7': [59, 63, 66], 'Am': [57, 60, 64]}; ER = {'Em': 40, 'C': 36, 'B7': 35, 'Am': 33}
SPROG = ['Em', 'Em', 'C', 'B7']
# 22-26 night falls: low pad + timpani pulse
for b in range(4): c = SPROG[b % 4]; add('pad', I.pad([F(m - 12) for m in EM[c]], 1.0, 0.4, R, att=0.4, rel=0.6, warm=500, detune=6.0), 22 + b)
for i in range(8): add('drum', I.timpani(F(40), 0.35 + 0.05 * (i % 2), R, dur=0.8), 22 + i * Q)
# 26-37.6 MAJESTIC runs the storm: driving minor galop, low brass, snare
for i in range(int((37.6 - 26.1) / (Q / 2))):
    t = 26.1 + i * Q / 2; c = SPROG[(i // 4) % 4]
    if t > 36.4: break
    if i % 2 == 0: add('bass', lp(I.brass(F(ER[c] if i % 4 == 0 else ER[c] + 7), 0.2, 0.55, R, 'tuba', scoop=-8), 1100), t, -0.1)
    else:
        for k, m in enumerate(EM[c]): add('tune', I.pluck(F(m - 12), 0.25, R, dur=0.14, bright=0.5), t + 0.005 * k, 0.25)
    add('drum', I.snare(0.18 if i % 2 else 0.3, R, dur=0.1, snappy=0.5), t, -0.1)
for k, (bt, m) in enumerate([(0, 64), (1, 67), (2, 71), (3, 72), (4, 71), (5, 67), (6, 66), (7, 64)]):
    add('brass', I.brass(F(m), 0.9, 0.45, R, 'horn', scoop=-6), 28.6 + bt * 0.6, -0.2)
add('fx', I.brass(F(52), 1.6, 0.6, R, 'tuba', scoop=-3, fall=-12), 36.4, 0)          # she runs dry: a falling low note
# 37.6-46 KESTREL comes out of the rain: rising ostinato
for i in range(int((46.0 - 37.6) / (Q / 2))):
    t = 37.6 + i * Q / 2; up = (t - 37.6) / 8.4
    if 42.4 <= t < 46.0: continue
    add('tune', I.pluck(F([64, 67, 71, 74][i % 4] + (2 if up > 0.5 else 0)), 0.25 + up * 0.15, R, dur=0.16, bright=0.6), t, 0.2)
    if i % 2 == 0: add('drum', I.timpani(F(40 + (2 if up > 0.5 else 0)), 0.3 + up * 0.3, R, dur=0.5), t, 0)
# 42.4-46 the boat: a light G major glock aside
for bt, m in TUNE[:8]: add('tune', I.glock(F(m + 12), 0.4, R, dur=1.0), 42.5 + bt * 0.5, 0.2)
# 46-52.2 scoop down: full band in G, big
add('fx', I.cymbal(0.45, R, dur=2.5), 46.6, 0.1)
for i in range(int((55.4 - 46.6) / (Q / 2))):
    t = 46.6 + i * Q / 2; c = chord_at(i // 4)
    if i % 2 == 0: add('bass', lp(I.brass(F(ROOT[c] if i % 4 == 0 else ROOT[c] + 7), 0.22, 0.65, R, 'tuba', scoop=-8), 1300), t, -0.1)
    else:
        for k, m in enumerate(CH[c]): add('tune', I.pluck(F(m - 12), 0.32, R, dur=0.14, bright=0.6), t + 0.005 * k, 0.25)
    add('drum', I.snare(0.3 if i % 2 else 0.45, R, dur=0.12, snappy=0.6), t, -0.1)
for bt, m in TUNE: add('brass', I.brass(F(m), 0.33, 0.5, R, 'horn', scoop=-4), 48.6 + bt * 0.4, -0.2)
for bt, m in TUNE: add('brass', I.fife(F(m + 12), 0.3, 0.4, R), 52.2 + bt * 0.35, 0.3)
add('fx', I.cymbal(0.5, R, dur=2.5), 52.2, -0.1)
# 55.4-58.2 left in the wake: band cuts, a sad trombone and a triangle
for k, m in enumerate([55, 54, 53, 50]): add('fx', I.brass(F(m), 0.45 if k < 3 else 1.2, 0.5, R, 'tuba', scoop=-3, fall=-2 if k == 3 else 0), 55.6 + k * 0.42, 0.1)
add('fx', I.triangle(0.35, R, dur=1.6), 57.5, 0.3)
GAIN = {'bass': 0.9, 'tune': 0.6, 'brass': 0.55, 'drum': 0.45, 'pad': 0.35, 'fx': 0.55}
dry = sum(T[k] * g for k, g in GAIN.items())
out = 0.85 * dry + 0.15 * convolve_st(dry, make_ir(1.1, 5))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print('music', round(integrated(out), 1), 'LUFS')
