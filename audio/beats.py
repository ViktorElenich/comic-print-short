#!/usr/bin/env python3
"""Beats of a track, and the film put on them (engine/beatwarp.js reads the same anchors.json).

    python3 audio/beats.py track.mp3            # tempo, beat, bar, the first strong beat, and the bars of the first minute
    python3 audio/beats.py SCENE_DIR            # anchors.json next to the scene: where every point lands, how much time is stretched

in sfx.py:  from beats import load; V = load(__file__)     # second on the scene's clock -> second of the film
The numbers are a measurement, not an ear: a soft attack (strings, a choir) may be heard up to 0.04 s later. Check three or four loud places of the track before building on them.
"""
import json, os, subprocess, sys
import numpy as np


def points(d):
    A = json.load(open(os.path.join(d, 'anchors.json'), encoding='utf-8')); f, b = A.get('first', 0), A.get('bar', 1)
    return [(p[0], p[1] if isinstance(p[1], (int, float)) else f + b * p[1]['bar'] + p[1].get('plus', 0), p[2] if len(p) > 2 else '') for p in A['points']]


def load(path):
    from scipy.interpolate import PchipInterpolator
    P = points(path if os.path.isdir(path) else os.path.dirname(os.path.abspath(path)))
    t = np.linspace(P[0][1], P[-1][1], 24000); W = PchipInterpolator([p[1] for p in P], [p[0] for p in P])(t)
    return lambda s: float(np.interp(s, W, t))     # the exact inverse of the picture's warp


def analyse(path, sr=22050, hop=256):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
    n = 1024; F = np.lib.stride_tricks.sliding_window_view(np.pad(x, (n // 2, n // 2)), n)[::hop] * np.hanning(n); M = np.log1p(40 * np.abs(np.fft.rfft(F)))
    def flux(a, b): f = np.maximum(0, np.diff(M[:, a:b], axis=0)).sum(1); f = f - np.convolve(f, np.ones(87) / 87, 'same'); return np.maximum(0, f) / (f.std() + 1e-9)
    full, low, fps = flux(0, n // 2), flux(0, 9), sr / hop; T = len(full) / fps; at = lambda e, t: np.interp(np.asarray(t) * fps, np.arange(1, len(e) + 1), e, 0, 0)
    def score(e, p, n=48): ph = np.arange(n) / n * p; k = np.arange(int(T / p) - 1) * p; s = np.array([at(e, k + q).mean() for q in ph]); return s.max() - s.mean(), ph[s.argmax()]
    best = max(((score(full, p)[0] * np.exp(-0.5 * (np.log2(p / 0.5) / 0.9) ** 2), p) for p in np.geomspace(0.28, 1.0, 900)))[1]
    beat = max((score(full, p, 96)[0], p) for p in np.linspace(best * 0.997, best * 1.003, 61))[1]; ph = score(full, beat, 96)[1]
    bars = []
    for m in (2, 3, 4):
        k = np.arange(int((T - ph) / (beat * m)) - 1) * beat * m; s = np.array([(at(full, ph + j * beat + k) + 1.5 * at(low, ph + j * beat + k)).mean() for j in range(m)]); bars.append(((s.max() - s.mean()) / (s.std() / max(1, m - 1) ** .5 + s.mean()), m, ph + s.argmax() * beat))
    return beat, ph + 0.008, [(s, m, f + 0.008) for s, m, f in bars]     # the window sees a hit 8 ms early (measured on clicks)


if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    if os.path.isdir(sys.argv[1]):
        P = points(sys.argv[1])
        for a, b in zip(P, P[1:]):
            k = (b[0] - a[0]) / (b[1] - a[1]); w = '  <- over 1.6x, it will look hurried' if k > 1.6 else '  <- under 0.55x, it will look stuck' if k < 0.55 else ''; print(f'{b[1]:7.2f} s  {b[2]:22s} speed before it {k:.2f}{w}')
        sys.exit(0)
    beat, ph, bars = analyse(sys.argv[1]); print(f'beat {beat:.4f} s = {60 / beat:.1f} a minute, first beat at {ph:.3f} s')
    for s, m, f in sorted(bars, reverse=True): print(f'bar of {m}: {beat * m:.4f} s, strong beats from {f:.3f} s  (evidence {s:.2f})')
    _, m, f = max(bars); print('strong beats:', ' '.join(f'{f + i * beat * m:.2f}' for i in range(int(60 / (beat * m)))))
