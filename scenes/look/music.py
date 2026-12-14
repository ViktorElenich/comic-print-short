# Look test: a 50s roadside rock'n'roll shuffle, F major, 132 bpm (slap bass, twang guitar, sax-like horn, backbeat snare, brushes).
# Built like cartoon-3d-short's music.py: a written 2-bar riff over I-vi-IV-V, arranged per story section.
#   bars 1-2 (0.1-3.7)  car on the road: riff + boogie bass, brushes, backbeat
#   bar 3    (3.7-5.6)  car brakes: stop-time, one stab on the stop (4.68), then only a ticking hat
#   bar 4    (5.6-7.4)  "FILL HER UP?" -> horn lick answers (5.95)
#   bar 5    (7.4-9.2)  crane up over the station: full band, cymbal; F6 ring-out at 9.2
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated, lp
import instruments as I
F = I.m2f; R = rng(56); DUR = 10.0; Q = 60 / 132; B0 = 0.1
bar = lambda b: B0 + (b - 1) * 4 * Q
sw = lambda beat: np.floor(beat) + (2 / 3 if beat % 1 == 0.5 else beat % 1)
T = {k: np.zeros((2, ns(DUR + 2))) for k in ('bass', 'gtr', 'horn', 'drum', 'pad', 'fx')}
def add(k, x, t, p=0.0, g=1.0): place(T[k], pan(x, p) if np.ndim(x) == 1 else x, t, g)
PROG = {1: ['F', 'Dm'], 2: ['Bb', 'C7'], 4: ['F', 'Dm'], 5: ['Bb', 'C7']}
ROOT = {'F': 41, 'Dm': 38, 'Bb': 34, 'C7': 36}
TRI = {'F': [65, 69, 72], 'Dm': [62, 65, 69], 'Bb': [62, 65, 70], 'C7': [64, 67, 70], 'F6': [65, 69, 72, 74]}
# boogie bass: root, 3rd, 5th, 6th per half bar, shuffled eighths -> slap-style short plucks
for b, chs in PROG.items():
    for h, c in enumerate(chs):
        r = ROOT[c]; third = 3 if c == 'Dm' else 4
        for i, m in enumerate([r, r + third, r + 7, r + 9]):
            add('bass', lp(I.pluck(F(m), 0.9, R, dur=Q * 0.7, bright=0.45, pos=0.2), 1500), bar(b) + sw(h * 2 + i * 0.5) * Q, -0.05)
# twang guitar: the riff (bar, beat, beats, midi) in bars 1 and 4; shuffled chord chops in 2 and 5
RIFF = [(0, .5, 72), (.5, .5, 74), (1, .5, 77), (1.5, 1, 74), (2.5, .5, 72), (3, 1, 69)]
for b in (1, 4):
    for bt, d, m in RIFF: add('gtr', I.pluck(F(m), 0.6, R, dur=d * Q + 0.25, bright=0.75, pos=0.12), bar(b) + sw(bt) * Q, 0.25)
for b in (2, 5):
    for h, c in enumerate(PROG[b]):
        for bt in (0.5, 1.5):
            for k, m in enumerate(TRI[c]): add('gtr', I.pluck(F(m), 0.35, R, dur=0.22, bright=0.6, pos=0.15), bar(b) + sw(h * 2 + bt) * Q + 0.008 * k, 0.3)
# horn section pad + the answer lick to "FILL HER UP?"
for b in (2, 5):
    for h, c in enumerate(PROG[b]): add('pad', I.pad([F(m - 12) for m in TRI[c]], 2 * Q, 0.3, R, att=0.15, rel=0.4, warm=800, detune=6.0), bar(b) + h * 2 * Q)
for i, (bt, d, m) in enumerate([(0, .5, 65), (.5, .5, 68), (1, .5, 69), (1.5, 1.5, 72)]):
    add('horn', I.brass(F(m), d * Q + 0.1, 0.6, R, 'horn', scoop=-14 if i == 0 else -4), 5.95 + sw(bt) * Q, -0.2)
# drums: brush hats on shuffled eighths, snare backbeat (2, 4); stop-time in bar 3
for b in (1, 2, 4, 5):
    for i in range(4):
        add('drum', I.brush(0.35, R, dur=0.3), bar(b) + i * Q, 0.2); add('drum', I.brush(0.22, R), bar(b) + (i + 2 / 3) * Q, 0.25)
        if i % 2: add('drum', I.snare(0.45, R, dur=0.22, snappy=0.7), bar(b) + i * Q, -0.1)
# bar 3: the brake -> one stab on the stop, hats ticking through the hold
for k, m in enumerate([53, 57, 60, 65]): add('fx', I.brass(F(m), 0.25, 0.7, R, 'stab', scoop=-6), 4.68 + 0.01 * k, (k - 1.5) / 6)
add('bass', lp(I.pluck(F(41), 1.0, R, dur=0.5, bright=0.5), 1400), 4.68, -0.05)
add('drum', I.snare(0.7, R, dur=0.3), 4.68, -0.1)
for i in range(6): add('drum', I.brush(0.2, R, dur=0.2), 4.68 + 0.3 + i * Q * 0.5, 0.3)
# crane up: cymbal swell into bar 5
add('fx', I.cymbal(0.18, R, dur=2.0, bright=0.7), bar(5), 0.1)
# end: F6 ring-out
add('bass', lp(I.pluck(F(29), 1.0, R, dur=1.4, bright=0.4), 1200), bar(6), -0.05)
for k, m in enumerate(TRI['F6']): add('gtr', I.pluck(F(m), 0.45, R, dur=1.6, bright=0.7), bar(6) + 0.03 * k, 0.25)
add('horn', I.brass(F(77), 0.7, 0.45, R, 'horn', scoop=-8, fall=0), bar(6) + 0.05, -0.2)
GAIN = {'bass': 1.0, 'gtr': 0.75, 'horn': 0.6, 'drum': 0.55, 'pad': 0.3, 'fx': 0.65}
dry = sum(T[k] * g for k, g in GAIN.items())
out = 0.86 * dry + 0.14 * convolve_st(dry, make_ir(0.9, 5))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print('music', round(integrated(out), 1), 'LUFS (level is set in mix)')
