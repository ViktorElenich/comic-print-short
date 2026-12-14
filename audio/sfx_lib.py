# Comic-print SFX kit: small synthesized cartoon sounds (numpy only). Build a track with Track(dur).add(t, sound, gain, pan).
import numpy as np
SR = 48000
_r = np.random.default_rng(3)

def _env(n, a=0.003, d=0.1):
    t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)
def tone(f, dur, d=0.1, a=0.002, fend=None):
    n = int(dur * SR); t = np.arange(n) / SR; ff = f if fend is None else f * (fend / f) ** (t / dur)
    return np.sin(2 * np.pi * np.cumsum(ff) / SR) * _env(n, a, d)
def noise(dur, d=0.05, lp=0.3):
    n = int(dur * SR); x = _r.standard_normal(n); y = np.zeros(n)
    for i in range(1, n): y[i] = y[i - 1] + lp * (x[i] - y[i - 1])
    return y * _env(n, 0.002, d)
def mix(*xs):
    n = max(len(x) for x in xs); o = np.zeros(n)
    for x in xs: o[:len(x)] += x
    return o
# --- sounds ---
def pop(f=520): return mix(tone(f, 0.18, 0.05, 0.001, f * 1.8) * 0.6, noise(0.05, 0.01, 0.6) * 0.3)        # caption / bubble pop-in
def cork(): return mix(tone(700, 0.12, 0.03, 0.001, 300), noise(0.04, 0.008, 0.8) * 0.8)                       # lid / cork pops off
def snap(): return noise(0.08, 0.02, 0.5)                                                                       # leather / paper snap
def thud(f=110): return mix(tone(f, 0.25, 0.08, 0.002, f * 0.6), noise(0.05, 0.015, 0.15) * 0.6)              # something lands
def clink(f=2300): return mix(*[tone(f * m, 0.5, 0.12 / m ** 0.5) * w for m, w in [(1, 1), (2.76, .5), (5.4, .3)]])  # coin / spoon on glass
def flap(dur, rate):                                                                                            # wings / paper flutter
    n = int(dur * SR); t = np.arange(n) / SR; am = (0.5 + 0.5 * np.sin(2 * np.pi * rate * t)) ** 3
    return noise(dur, 10, 0.25) * am * np.minimum(1, t / 0.1) * np.minimum(1, (dur - t) / 0.3)
def whip(dur=0.6): n = int(dur * SR); return noise(dur, 0.25, 0.08) * np.hanning(n)                             # fast camera move
def squeak(dur=0.12, f=1400):                                                                                   # marker / rubber
    n = int(dur * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * (f + 300 * t / dur) * t) * np.hanning(n) * 0.25 + noise(dur, 0.1, 0.4) * np.hanning(n) * 0.3
def boing(f=300, dur=0.35):                                                                                     # cartoon spring / landing
    n = int(dur * SR); return tone(f, dur, 0.15, 0.002, f * 2.3) * (1 + 0.5 * np.sin(2 * np.pi * 18 * np.arange(n) / SR))
def creak(dur=0.8):                                                                                             # door / window
    n = int(dur * SR); t = np.arange(n) / SR; c = np.sign(np.sin(2 * np.pi * (180 + 60 * np.sin(t * 9)) * t)) * np.exp(-((t - dur / 2) / (dur * 0.38)) ** 2)
    return np.convolve(c, np.ones(30) / 30, 'same') * 0.6
def puff(dur=0.5): n = int(dur * SR); return noise(dur, 0.2, 0.12) * np.sin(np.pi * np.arange(n) / n) ** 0.5     # blow dust / smoke puff
def fizz(dur=0.7):                                                                                              # shrivel / dry up
    n = int(dur * SR); t = np.arange(n) / SR; return mix(tone(900, dur, 0.4, 0.01, 180) * 0.5, noise(dur, 0.5, 0.9) * 0.25 * (1 - t / dur))
def stretch(dur=0.8, f=220):                                                                                    # sticky stretch (honey, gum)
    n = int(dur * SR); t = np.arange(n) / SR; return np.sin(2 * np.pi * np.cumsum(f * (1 + 0.6 * t / dur) + 15 * np.sin(2 * np.pi * 7 * t)) / SR) * np.hanning(n) * 0.35
def sparkle(n_notes=5, f0=2000):                                                                                # magic / shine
    return mix(*[np.pad(tone(f0 * 2 ** (k / 6), 0.4, 0.12), (int(k * 0.05 * SR), 0)) * 0.4 for k in range(n_notes)])
def hop(f=500): return tone(f, 0.09, 0.03, 0.001, f * 1.6) * 0.5                                                 # tiny footstep / hop
def tick(): return noise(0.02, 0.004, 0.9) * 0.6                                                                  # clock tick

class Track:
    def __init__(self, dur): self.b = np.zeros((2, int(dur * SR)))
    def add(self, t, x, g=1.0, p=0.0):
        th = (np.clip(p, -1, 1) + 1) * np.pi / 4; i = int(t * SR); j = min(self.b.shape[1], i + len(x))
        if j > i: self.b[0, i:j] += x[:j - i] * g * np.cos(th) * 1.414; self.b[1, i:j] += x[:j - i] * g * np.sin(th) * 1.414
        return self
    def write(self, path, peak=0.8):
        import wave; o = self.b / max(1e-9, np.abs(self.b).max()) * peak; w = wave.open(path, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((o.T * 32767).astype(np.int16).tobytes()); w.close()
