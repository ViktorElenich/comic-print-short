"""Sounds of a clockwork city: wheels, ratchets, stone that locks, a great bell, the low hum of the works.

    from clockwork_sfx import *
    V = beats.load(__file__)            # the scene's second -> the film's second (or V = float without a track)
    C = Clock(32.0, V)
    C.bed([2.8, 9.8]); C.push(a, b, 80); C.add(5.95, bell(), .8); C.fly(7.2, 1.5); C.write('sfx.wav')
push = a part that travels from a to b and locks (grind + ratchet + slam), lower f = heavier. No music here.
"""
import numpy as np
from sfx_lib import *
from sfx_lib import _env
r = np.random.default_rng(5)
def lp(x, f):
    from scipy.signal import butter, sosfilt; return sosfilt(butter(2, f, 'low', fs=SR, output='sos'), x)
def bp(x, a, b):
    from scipy.signal import butter, sosfilt; return sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x)
def metal(f, d=0.25, dur=0.9): return mix(*[tone(f * m, dur, d / m ** 0.6, 0.001) * w for m, w in [(1, 1), (1.51, .6), (2.31, .5), (3.77, .3), (5.2, .2)]])
def click(f=1900): return mix(bp(r.standard_normal(int(0.03 * SR)), 900, 6000) * _env(int(0.03 * SR), 0.0005, 0.005) * 1.4, metal(f, 0.018, 0.1) * 0.35)
def ratchet(d, n0, n1, f=1500):
    o = np.zeros(int((d + 0.2) * SR)); t = 0
    while t < d: c = click(f * r.uniform(.9, 1.12)) * r.uniform(.6, 1); i = int(t * SR); o[i:i + len(c)] += c[:len(o) - i]; t += 1 / (n0 + (n1 - n0) * t / d)
    return o
def grind(d, f=90): n = int(d * SR); t = np.arange(n) / SR; x = bp(r.standard_normal(n), f, f * 6) * (0.6 + 0.4 * np.sin(2 * np.pi * 13 * t)); return x * np.hanning(n) ** 0.5 * 2.2
def slam(f=70): return mix(tone(f, 0.7, 0.16, 0.002, f * 0.55) * 1.3, lp(r.standard_normal(int(.18 * SR)), 900) * _env(int(.18 * SR), 0.001, 0.04) * 2, metal(310, 0.12, 0.6) * 0.3)
def bell(): # Great Bell: hum, prime, tierce, quint, nominal
    n = int(3.2 * SR); return mix(*[tone(f, 3.2, d, 0.004) * w for f, d, w in [(82, 2.4, .6), (165, 1.8, 1), (198, 1.3, .7), (247, .9, .45), (330, .9, .7), (415, .5, .35), (495, .5, .3), (660, .3, .25)]])


class Clock:
    def __init__(self, dur, V=float): self.D, self.V, self.T = dur, V, Track(dur)
    def add(self, t, x, g=1.0, p=0.0): self.T.add(float(self.V(t)), x, g, p)
    def bed(self, busy=(), g=0.45):
        """the hum of the works and two quiet ratchets under the whole film; louder round the seconds in busy"""
        n = int(self.D * SR); t = np.arange(n) / SR; k = 0.35 + sum((0.6 * np.exp(-((t - c) / 1.6) ** 2) for c in busy), np.zeros(n))
        self.add(0, lp(r.standard_normal(n), 160) * k * 2.2, g); self.add(0, ratchet(self.D - .5, 5, 5, 1300), 0.11, -0.3); self.add(0.06, ratchet(self.D - .5, 10, 10, 2600), 0.045, 0.4)
    def push(self, a, b, f, g=0.4, p=0.0):
        d = float(self.V(b) - self.V(a)); self.add(a, grind(d, f), g, p); self.add(a + .05, ratchet(max(.1, d - .12), 14, 30, 1500 + f * 2), g * .55, -p); self.add(b - .04, slam(f * .7), g * 1.3, p)
    def fly(self, a, d): n = int(d * SR); self.add(a, bp(r.standard_normal(n), 120, 700) * np.hanning(n) ** 2 * 1.6, 0.16)
    def write(self, path, peak=0.85, fade=0.8):
        k = int(fade * SR); self.T.b[:, -k:] *= np.linspace(1, 0, k); self.T.write(path, peak)
