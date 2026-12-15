# A sea shanty in 6/8, D major, one bar = 1.2 s. The tune is the same in every section, the band changes with the story:
# storm (D minor, timpani, low brass) -> plucked shanty -> full crew -> music box for the treasure -> minor for two years
# -> bright return -> clockwork for 1,300 years -> space vibes for the year 3000 -> tiptoe, stop on the brick, last chord.
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated, lp
import instruments as I
from timing import load
T = load(__file__); C = T.cuts; F = I.m2f; R = rng(23); DUR = T.duration; E = 0.2; BAR = 6 * E
tr = {k: np.zeros((2, ns(DUR + 4))) for k in ('bass', 'comp', 'tune', 'drum', 'pad', 'fx')}
def add(k, x, t, p=0.0, g=1.0): place(tr[k], pan(x, p) if np.ndim(x) == 1 else x, max(0, t), g)
CH = {'D': [62, 66, 69], 'G': [62, 67, 71], 'A': [61, 64, 67], 'Bm': [62, 66, 71], 'Dm': [62, 65, 69], 'Bb': [62, 65, 70], 'Gm': [62, 67, 70], 'A7': [61, 64, 67]}
RT = {'D': 38, 'G': 43, 'A': 45, 'Bm': 47, 'Dm': 38, 'Bb': 46, 'Gm': 43, 'A7': 45}
PROG = ['D', 'D', 'G', 'D', 'Bm', 'G', 'A', 'D']
# the theme: (bar, eighth, length in eighths, note)
TUNE = [(0, 0, 2, 62), (0, 2, 1, 62), (0, 3, 2, 66), (0, 5, 1, 69), (1, 0, 2, 71), (1, 2, 1, 69), (1, 3, 3, 66), (2, 0, 2, 67), (2, 2, 1, 69), (2, 3, 2, 71), (2, 5, 1, 67), (3, 0, 3, 69), (3, 3, 3, 66),
        (4, 0, 2, 74), (4, 2, 1, 73), (4, 3, 2, 71), (4, 5, 1, 69), (5, 0, 2, 67), (5, 2, 1, 71), (5, 3, 2, 69), (5, 5, 1, 66), (6, 0, 2, 64), (6, 2, 1, 66), (6, 3, 2, 67), (6, 5, 1, 64), (7, 0, 3, 62), (7, 3, 3, 62)]
def tune(t0, t1, play, bar0=0, minor=False, up=0, stretch=1.0):
    for b, e, l, m in TUNE:
        t = t0 + ((b - bar0) * 6 + e) * E * stretch
        if b < bar0 or t > t1 - 0.12: continue
        play(t, min(l * E * stretch, t1 - t), (m - 1 if minor and m % 12 in (6, 1, 11) else m) + up)
def band(t0, t1, prog, bar0=0, drums=True, bass=True, comp=True, k=1.0):
    i = 0
    while t0 + i * 3 * E < t1 - 0.15:
        t = t0 + i * 3 * E; c = prog[(bar0 + i // 2) % len(prog)]
        if bass: add('bass', lp(I.pluck(F(RT[c] + (7 if i % 2 else 0)), 0.75 * k, R, dur=0.6, bright=0.3), 1300), t, -0.08)
        if comp:
            for e in (1, 2):
                if t + e * E < t1:
                    for j, m in enumerate(CH[c]): add('comp', I.pluck(F(m), 0.2 * k, R, dur=0.2, bright=0.55), t + e * E + 0.006 * j, 0.28)
        if drums: add('drum', I.brush(0.3 * k, R, dur=0.2), t, 0.15); add('drum', I.brush(0.14 * k, R, dur=0.12), t + 2 * E, 0.22)
        i += 1
# 1-3 storm
for i, t in enumerate(np.arange(0.0, C[3] - 0.2, 3 * E)):
    c = ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A7', 'A7'][i % 8]; add('drum', I.timpani(F(RT[c]), 0.34 + 0.12 * (i % 2 == 0), R, dur=0.9), t)
    add('bass', lp(I.brass(F(RT[c]), 0.42, 0.5, R, 'tuba', scoop=-10), 1000), t, -0.1)
    for j, m in enumerate(CH[c]): add('comp', I.pluck(F(m - 12), 0.3, R, dur=0.2, bright=0.5), t + 2 * E + 0.006 * j, 0.25)
tune(0.0, C[2], lambda t, d, m: add('tune', I.brass(F(m - 12), d * 0.9, 0.5, R, 'horn', scoop=-6), t, -0.15), minor=True)
add('fx', I.cymbal(0.4, R, dur=2.2), 1.55, 0.1); [add('drum', I.snare(v, R, dur=0.16), t) for t, v in I.snare_roll(C[2], C[3] - 0.05, 0.06, 0.4, R)]
# 4-6 the shanty starts, plucked
add('fx', I.cymbal(0.3, R, dur=1.6), C[3], 0.2); band(C[3], C[6], PROG)
tune(C[3], C[6], lambda t, d, m: (add('tune', I.pluck(F(m + 12), 0.5, R, dur=0.5, bright=0.6), t, -0.2), add('tune', I.fife(F(m + 12), d * 0.85, 0.26, R), t, 0.2)))
# 7-9 full crew
band(C[6], C[9], PROG); tune(C[6], C[9], lambda t, d, m: (add('tune', I.brass(F(m), d * 0.85, 0.42, R, 'horn', scoop=-5), t, -0.2), add('tune', I.fife(F(m + 12), d * 0.8, 0.3, R), t, 0.25)))
# 10 the treasure: music box, held breath
add('pad', I.pad([F(50), F(57), F(66)], C[10] - C[9] + 0.3, 0.4, R, att=0.3, rel=0.6, warm=800), C[9]); tune(C[9], C[10], lambda t, d, m: add('tune', I.musicbox(F(m + 12), 0.5, R), t, 0.1), bar0=4)
# 11 two years: minor, slow
add('pad', I.pad([F(50), F(57), F(65)], C[11] - C[10] + 0.2, 0.42, R, att=0.2, rel=0.5, warm=600), C[10]); tune(C[10], C[11], lambda t, d, m: add('tune', I.vibes(F(m), 0.5, R), t, -0.1), minor=True, stretch=1.2)
# 12 found!
for j, m in enumerate([62, 66, 69, 74, 78]): add('tune', I.glock(F(m + 12), 0.45, R, dur=1.2), C[11] + 0.42 + j * 0.05, 0.2)
add('fx', I.cymbal(0.34, R, dur=1.6), C[11] + 0.6, 0.1); add('bass', lp(I.brass(F(38), 0.7, 0.6, R, 'tuba'), 1100), C[11] + 0.6); band(C[11] + 0.6, C[12], PROG, k=1.1)
# 13-14 clockwork, a note higher with every bar
band(C[12], C[13], PROG, drums=False, k=0.8)
for i, t in enumerate(np.arange(C[13], C[14] - 0.05, E)): add('tune', I.musicbox(F([62, 69, 66, 69][i % 4] + 12 + 2 * int((t - C[13]) / 0.6)), 0.34, R), t, 0.2 * (-1) ** i)
add('pad', I.pad([F(50), F(57), F(62), F(66)], C[14] - C[13] + 0.2, 0.4, R, att=0.5, rel=0.4, warm=900), C[13])
# 15 the year 3000
add('pad', I.pad([F(55), F(62), F(66), F(73)], C[15] - C[14] + 0.6, 0.45, R, att=0.2, rel=0.8, warm=1800, detune=11.0), C[14]); tune(C[14], C[15], lambda t, d, m: add('tune', I.vibes(F(m + 12), 0.45, R), t, 0.0))
# 16 tiptoe, stop, last chord
step = T.at('step on one', 'end') - 0.22
for i, t in enumerate(np.arange(C[15], step - 0.1, 1.5 * E)): add('bass', I.pluck(F([50, 54, 57, 54][i % 4]), 0.55, R, dur=0.25, bright=0.4), t, -0.1)
for j, m in enumerate([50, 62, 66, 69, 74]): add('comp', I.pluck(F(m), 0.6, R, dur=0.9, bright=0.6), step + 0.62 + 0.004 * j, (j - 2) / 6)
add('drum', I.timpani(F(38), 0.5, R, dur=0.8), step + 0.62)
dry = tr['bass'] * 0.95 + tr['comp'] * 0.9 + tr['tune'] * 0.8 + tr['drum'] * 0.6 + tr['pad'] * 0.5 + tr['fx'] * 0.45
out = 0.84 * dry + 0.16 * convolve_st(dry, make_ir(1.3, 5))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; n = ns(0.25); out[:, -n:] *= np.linspace(1, 0, n); out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print('shanty', round(integrated(out), 1), 'LUFS')
