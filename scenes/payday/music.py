# Payday: a light bossa nova, D major, 128 bpm (nylon guitar comping, bass on 1 and the 2&, shaker brushes, rim clicks,
# flute melody, vibes). Built like cartoon-3d-short's music.py: a written theme over a progression, arranged per section.
#   bar 1 (0.10-1.98)  carefree payday: Dmaj7, flute theme; the wallet flips (1.25) -> flute run up as the bills burst (1.42)
#   bar 2 (1.98-3.85)  Em7-A7, the theme goes higher and airy, following the bills out of the window
#   bar 3 (3.85-4.90)  Bm7-E7 groove, cut dead on the whip pan (4.9)
#   4.9-7.6            calendar: three low hits on the X marks (5.1 / 5.45 / 5.8, B-A#-A), held Gmaj7 under "THREE DAYS AGO."
#   bar 5 (7.60-9.47)  the droop: Gmaj7 -> Gm6 (sad minor iv), flute sighs down, only shaker left
#   9.47-10            Dmaj7 back home, vibes ting as the moth lands (9.4)
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated, lp, hp
import instruments as I
F = I.m2f; R = rng(128); DUR = 10.0; Q = 60 / 128; B0 = 0.1
bar = lambda b: B0 + (b - 1) * 4 * Q
T = {k: np.zeros((2, ns(DUR + 2))) for k in ('gtr', 'bass', 'perc', 'flute', 'vib', 'pad')}
def add(k, x, t, p=0.0, g=1.0):
    if t < DUR: place(T[k], pan(x, p) if np.ndim(x) == 1 else x, t, g)
CH = {'Dmaj7': [62, 66, 69, 73], 'Em7': [62, 67, 71, 74], 'A7': [61, 67, 69, 76], 'Bm7': [62, 66, 69, 74], 'E7': [62, 64, 68, 71],
      'Gmaj7': [59, 62, 66, 71], 'Gm6': [58, 62, 64, 67]}
ROOT = {'Dmaj7': 38, 'Em7': 40, 'A7': 33, 'Bm7': 35, 'E7': 40, 'Gmaj7': 31, 'Gm6': 31}
def gtr(c, t, v=0.32): [add('gtr', I.pluck(F(m), v, R, dur=0.55, bright=0.45, pos=0.22), t + 0.008 * k, -0.25 + 0.1 * k) for k, m in enumerate(CH[c])]
def bossa(b, chords, until=99.0, perc=True):
    for half, c in enumerate(chords):
        t0 = bar(b) + half * 2 * Q
        for bt, iv in ((0, 0), (1.5, 7)):                                   # bass: root on 1, fifth on the 2&
            if t0 + bt * Q < until: add('bass', lp(I.pluck(F(ROOT[c] + iv), 0.9, R, dur=Q * 1.3, bright=0.3, pos=0.3), 900), t0 + bt * Q, 0.0)
        for bt in (0.5, 1.0, 1.75) if half == 0 else (0.25, 1.0, 1.5):      # guitar comping, syncopated
            if t0 + bt * Q < until: gtr(c, t0 + bt * Q)
        if perc:
            for s in range(8):                                              # shaker 16ths + rim clicks
                ts = t0 + s * Q / 4
                if ts < until: add('perc', I.brush(0.28 if s % 2 else 0.16, R, dur=0.12), ts, 0.3)
            for bt in (0.0, 1.5):
                if t0 + bt * Q < until: add('perc', hp(I.snare(0.22, R, dur=0.05, tune=2.4, snappy=0.1), 900), t0 + bt * Q, -0.2)
def flute(notes, v=0.42, p=0.15):
    for t, d, m in notes: add('flute', I.fife(F(m), d, v, R), t, p)
# ---- bar 1-3: the groove
bossa(1, ['Dmaj7', 'Dmaj7']); bossa(2, ['Em7', 'A7']); bossa(3, ['Bm7', 'E7'], until=4.88)
flute([(bar(1) + 0.5 * Q, 0.4 * Q, 78), (bar(1) + Q, 0.4 * Q, 81), (bar(1) + 1.5 * Q, 0.9 * Q, 83), (bar(1) + 2.5 * Q, 0.4 * Q, 81)])
for i, m in enumerate([74, 76, 78, 81, 83, 86]): add('flute', I.fife(F(m), 0.07, 0.36, R), 1.42 + i * 0.055, 0.15)   # bills burst
flute([(bar(2), 0.4 * Q, 86), (bar(2) + 0.5 * Q, 0.4 * Q, 88), (bar(2) + Q, 1.4 * Q, 90), (bar(2) + 2.5 * Q, 0.4 * Q, 88),
       (bar(2) + 3 * Q, 0.9 * Q, 85), (bar(3), 0.4 * Q, 83), (bar(3) + 0.5 * Q, 0.4 * Q, 81), (bar(3) + Q, 1.6 * Q, 78)], v=0.36)
add('vib', I.vibes(F(93), 0.25, R, dur=1.2), 1.45, 0.35)
# ---- calendar: dead stop on the whip, three low hits on the X marks, Gmaj7 held under the caption
for t, m in [(5.1, 47), (5.45, 46), (5.8, 45)]:
    add('bass', lp(I.pluck(F(m - 12), 1.0, R, dur=0.5, bright=0.35), 1000), t, 0.0)
    add('vib', I.vibes(F(m + 12), 0.35, R, dur=0.6, damp=0.3), t + 0.01, 0.2)
add('pad', I.pad([F(m) for m in CH['Bm7']], 1.2, 0.35, R, att=0.3, rel=0.5, warm=700), 5.1, 0.0)
gtr('Gmaj7', 6.1, 0.4); add('pad', I.pad([F(m) for m in CH['Gmaj7']], 1.5, 0.35, R, att=0.1, rel=0.6, warm=700), 6.1, 0.0)
add('bass', lp(I.pluck(F(31), 0.9, R, dur=1.2, bright=0.3), 900), 6.1, 0.0)
# ---- the droop: Gmaj7 -> Gm6, flute sighs down, shaker only
for half, c in enumerate(['Gmaj7', 'Gm6']):
    t0 = bar(5) + half * 2 * Q; gtr(c, t0 + 0.5 * Q, 0.3); gtr(c, t0 + Q * 1.25, 0.24)
    add('bass', lp(I.pluck(F(ROOT[c]), 0.85, R, dur=Q * 1.8, bright=0.3), 900), t0, 0.0)
    for s in range(8): add('perc', I.brush(0.2 if s % 2 else 0.1, R, dur=0.12), t0 + s * Q / 4, 0.3)
flute([(bar(5) + 0.5 * Q, 0.9 * Q, 83), (bar(5) + 1.5 * Q, 0.4 * Q, 81), (bar(5) + 2 * Q, 0.9 * Q, 82), (bar(5) + 3 * Q, 0.8 * Q, 79)], v=0.34)
# ---- home: Dmaj7, moth ting
add('bass', lp(I.pluck(F(38), 0.9, R, dur=1.0, bright=0.3), 900), bar(6), 0.0); gtr('Dmaj7', bar(6), 0.3)
add('vib', I.vibes(F(90), 0.3, R, dur=1.0), 9.4, 0.3); add('flute', I.fife(F(78), 0.45, 0.3, R), bar(6) + 0.05, 0.15)
GAIN = {'gtr': 0.75, 'bass': 1.0, 'perc': 0.6, 'flute': 0.7, 'vib': 0.6, 'pad': 0.3}
dry = sum(T[k] * g for k, g in GAIN.items())
out = 0.85 * dry + 0.15 * convolve_st(dry, make_ir(1.0, 9))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print('music', round(integrated(out), 1), 'LUFS (level is set in mix)')
