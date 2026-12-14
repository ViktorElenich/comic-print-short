# Honey: a small cool-jazz trio cue, Eb major, 109 bpm swing (brushes, walking upright bass, vibes, soft horn pad).
# Built like cartoon-3d-short's music.py: a written 4-bar theme over a ii-V-I progression, arranged per story section.
#   bars 1-2 (0.2-4.6)  theme in Eb: lid pops (1.35) -> glock sparkle, honey lifted on the theme's long note
#   bar 3   (4.6-6.8)   germs: the band drops to a sneaky C-minor figure (staccato bass, low vibes, rim taps), fizzes
#   bar 4   (6.8-9.0)   taste -> theme returns, soft horn hit on the cheer (7.6)
#   9.0-10              Eb6/9 resolve, let ring
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated, lp
import instruments as I
F = I.m2f; R = rng(77); DUR = 10.0; Q = 0.55; B0 = 0.2
bar = lambda b: B0 + (b - 1) * 4 * Q
sw = lambda beat: np.floor(beat) + (2 / 3 if beat % 1 == 0.5 else beat % 1)   # swing the eighths
T = {k: np.zeros((2, ns(DUR + 2))) for k in ('bass', 'vib', 'comp', 'brush', 'pad', 'fx')}
def add(k, x, t, p=0.0, g=1.0): place(T[k], pan(x, p) if np.ndim(x) == 1 else x, t, g)
# ---- the theme (bar, beat, length in beats, midi)
MEL = [(1, 0, .5, 72), (1, .5, .5, 75), (1, 1, 1, 77), (1, 2, .5, 80), (1, 2.5, 1.5, 79),
       (2, 0, 1.5, 74), (2, 1.5, .5, 75), (2, 2, 1, 79), (2, 3, 1, 77),
       (4, 0, 1, 72), (4, 1, .5, 75), (4, 1.5, .5, 79), (4, 2, 1.5, 82), (4, 3.5, .5, 80)]
for b, bt, d, m in MEL: add('vib', I.vibes(F(m), 0.55, R, dur=max(1.2, d * Q + 0.8), damp=d * Q + 0.3, trem_depth=0.18), bar(b) + sw(bt) * Q, -0.15)
# ---- harmony: rootless vibes comps on the Charleston rhythm (1, 2&) + soft horn pad
CH = {'Fm7': [63, 68, 72], 'Bb7': [62, 65, 68], 'Ebmaj7': [62, 67, 70], 'Cm7': [63, 67, 70], 'Abmaj7': [60, 63, 67], 'Bb13': [62, 67, 68], 'Eb69': [60, 65, 67, 70]}
PROG = {1: ['Fm7', 'Bb7'], 2: ['Ebmaj7', 'Cm7'], 4: ['Abmaj7', 'Bb13']}
for b, (c1, c2) in PROG.items():
    for half, c in enumerate((c1, c2)):
        for bt in ((0, 1.5) if half == 0 else (2, 3.5)):
            for k, m in enumerate(CH[c]): add('comp', I.vibes(F(m), 0.2, R, dur=0.9, damp=0.35, trem_depth=0.1), bar(b) + sw(bt) * Q + 0.006 * k, 0.3)
        add('pad', I.pad([F(m - 12) for m in CH[c]], 2 * Q, 0.35, R, att=0.25, rel=0.5, warm=650, detune=5.0), bar(b) + half * 2 * Q, 0.0)
# ---- walking upright bass (quarters), staccato minor figure in bar 3
WALK = {1: [41, 44, 46, 45], 2: [39, 43, 48, 46], 4: [44, 48, 46, 50]}
for b, ns_ in WALK.items():
    for i, m in enumerate(ns_): add('bass', lp(I.pluck(F(m), 0.85, R, dur=Q * 1.1, bright=0.35, pos=0.25), 1400), bar(b) + i * Q, -0.05)
for bt, m in [(0, 36), (0.75, 36), (1.5, 43), (2, 36), (2.75, 35), (3.5, 31)]:
    add('bass', lp(I.pluck(F(m), 0.8, R, dur=0.3, bright=0.3, pos=0.25), 1100), bar(3) + sw(bt) * Q, -0.05)
for bt, m in [(0, 60), (.75, 63), (1.5, 62), (2, 60), (2.75, 59), (3.5, 55)]:   # low vibes doubling, dark and dry
    add('vib', I.vibes(F(m), 0.32, R, dur=0.6, damp=0.25, trem_depth=0.05), bar(3) + sw(bt) * Q + 0.01, 0.2)
# ---- brushes: swish on the beats, tap on the swung &s; only taps in bar 3
for b in (1, 2, 4):
    for i in range(4):
        add('brush', I.brush(0.45 if i % 2 else 0.3, R, dur=0.42, swish=True), bar(b) + i * Q - 0.04, 0.15)
        add('brush', I.brush(0.28, R), bar(b) + (i + 2 / 3) * Q, 0.2)
for i in range(4): add('brush', I.brush(0.22, R), bar(3) + (i + 2 / 3) * Q, 0.25)
# ---- story accents
for i, m in enumerate([87, 91, 94, 99]): add('fx', I.glock(F(m), 0.22, R, dur=1.0), 1.36 + i * 0.07, 0.35 - 0.2 * i)   # lid off, honey glows
for m in [51, 55, 58, 62, 65]: add('fx', I.brass(F(m), 0.45, 0.32, R, 'horn', scoop=-10), 7.6, (m - 58) / 25)       # the cheer
add('fx', I.cymbal(0.12, R, dur=1.8, bright=0.6), 7.6, 0.1)
# ---- end: Eb6/9 let ring
add('bass', lp(I.pluck(F(39), 0.9, R, dur=1.6, bright=0.3), 1200), 9.0, -0.05)
for k, m in enumerate(CH['Eb69']): add('comp', I.vibes(F(m), 0.3, R, dur=2.0, trem_depth=0.25), 9.0 + 0.02 * k, 0.25)
add('vib', I.vibes(F(79), 0.45, R, dur=2.0, trem_depth=0.25), 9.05, -0.15)
add('pad', I.pad([F(m - 12) for m in CH['Eb69']], 1.2, 0.3, R, att=0.1, rel=0.8, warm=600), 9.0, 0.0)
GAIN = {'bass': 1.0, 'vib': 0.8, 'comp': 0.7, 'brush': 0.55, 'pad': 0.35, 'fx': 0.7}
dry = sum(T[k] * g for k, g in GAIN.items())
out = 0.84 * dry + 0.16 * convolve_st(dry, make_ir(1.1, 5))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print('music', round(integrated(out), 1), 'LUFS (level is set in mix)')
