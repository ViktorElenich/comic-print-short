#!/usr/bin/env python3
"""How the camera of a finished film moves, measured from the picture.

usage: python3 scripts/camera.py film.mp4 [--table] [--json out.json]

Block matching at 90x160, 10 frames a second: pan, zoom and roll of the whole picture. Prints four numbers and says
whether they lie where the films with a million views and more lie (13 vertical 3D explainers measured 25.12.2026):

  still   share of time the camera stands                  hits 6..26 %     flops up to 45 %
  drive   share of time it clearly pushes in or pulls back  hits 25..58 %
  sweep   share of time it goes round or along something    hits 28..62 %
  breaks  cuts and jerks a minute                           hits 2..15       flops 30
  stand   longest time without any camera move             up to 3 s, and only while the world itself changes
Exit code 1 when something is outside.
"""
import argparse, json, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio'))
from tools import FF
W, H, F, B, S = 90, 160, 10, 5, 10

def frames(f):
    d = subprocess.run([FF, '-loglevel', 'error', '-threads', '2', '-i', f, '-vf', f'fps={F},scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    return np.frombuffer(d, np.uint8).reshape(-1, H, W).astype(np.float32)

def moves(G):
    """per frame pair: pan x, pan y (% of the frame per second), zoom (% per second), roll (degrees per second), cut?"""
    pts = [(x, y) for y in range(16, H - 15, 9) if not 98 < y < 124 for x in range(14, W - 13, 9)]   # the subtitle band is left out
    o = np.arange(-B, B + 1, 2); oy, ox = np.meshgrid(o, o, indexing='ij'); X = np.array([p[0] for p in pts]); Y = np.array([p[1] for p in pts])
    sh = [(dy, dx) for dy in range(-S, S + 1) for dx in range(-S, S + 1)]; sh.sort(key=lambda s: abs(s[0]) + abs(s[1])); out = []
    iy, ix = Y[:, None, None] + oy, X[:, None, None] + ox
    for P, Q in zip(G[:-1], G[1:]):
        a = P[iy, ix]; ok = a.reshape(len(a), -1).var(1) >= 60; best = np.full(len(a), 1e9); vx = np.zeros(len(a)); vy = np.zeros(len(a)); Z = np.pad(Q, S, constant_values=-1e4)
        for dy, dx in sh:
            e = np.abs(a - Z[iy + dy + S, ix + dx + S]).mean((1, 2)); m = e < best; best[m] = e[m]; vx[m] = dx; vy[m] = dy
        p = np.stack([X - W / 2, Y - H / 2, vx, vy, best], 1)[ok]; u = p[p[:, 4] < 22]; r = (0, 0, 0, 0); lost = 1 - len(u) / max(1, len(p))
        for _ in range(5):
            if len(u) <= 6: break
            m = u.mean(0); q1, q2 = u[:, 0] - m[0], u[:, 1] - m[1]; q = (q1 * q1 + q2 * q2).sum(); s = (q1 * (u[:, 2] - m[2]) + q2 * (u[:, 3] - m[3])).sum() / q; w = (q1 * (u[:, 3] - m[3]) - q2 * (u[:, 2] - m[2])).sum() / q
            r = (m[2] - s * m[0] + w * m[1], m[3] - w * m[0] - s * m[1], s, w); e = np.hypot(p[:, 2] - (r[0] + s * p[:, 0] - w * p[:, 1]), p[:, 3] - (r[1] + w * p[:, 0] + s * p[:, 1])); u = p[e < max(1.2, np.median(e) * 1.8)]
        out.append((r[0] / W * 1e3, r[1] / H * 1e3, r[2] * 1e3, r[3] * 573, float(lost > 0.55 and np.abs(P - Q).mean() > 28)))
    return np.array(out)

def summary(M):
    n = len(M) // 5; q = M[:n * 5, :4].reshape(n, 5, 4).mean(1); A = np.abs(q); still = (A[:, 0] < 5) & (A[:, 1] < 5) & (A[:, 2] < 7) & (A[:, 3] < 8)
    run = best = 0; at = 0
    for i, s in enumerate(still):
        run = run + 1 if s else 0
        if run > best: best, at = run, i - run + 1
    cuts, last = 0, -9
    for i in np.flatnonzero(M[:, 4]):
        if i - last > 4: cuts += 1
        last = i
    return dict(still=100 * still.mean(), drive=100 * (A[:, 2] >= 15).mean(), sweep=100 * (A[:, :2].max(1) >= 12).mean(), breaks=cuts / (len(M) / F) * 60, stand=best * 0.5, at=at * 0.5), q

LIMIT = dict(still=(0, 30, '%', 'the camera stands too much: give the dead places a push, a pull or a half circle'), drive=(22, 100, '%', 'too little push and pull: go to the thing on its word and back'),
             sweep=(22, 100, '%', 'too little going round and along: let the camera pass around the hero'), breaks=(0, 18, ' a minute', 'too many cuts or jerks: join the shots into one path (kit/camera.js)'), stand=(0, 3.0, ' s', 'nothing moves the camera here'))
if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('film'); ap.add_argument('--table', action='store_true'); ap.add_argument('--json'); A = ap.parse_args()
    R, q = summary(moves(frames(A.film))); bad = 0
    for k, (lo, hi, unit, why) in LIMIT.items():
        ok = lo <= R[k] <= hi; bad += not ok; print(f"{'✓' if ok else '✗'} {k:7}{R[k]:6.1f}{unit}" + (f" from {R['at']:.1f} s" if k == 'stand' else '') + ('' if ok else f'   {why}'))
    if A.table: print('t     pan x  pan y   zoom   roll'); [print(f'{i * .5:5.1f}' + ''.join(f'{v:7.0f}' for v in r)) for i, r in enumerate(q)]
    if A.json: json.dump({**{k: float(v) for k, v in R.items()}, 'rows': q.round(1).tolist()}, open(A.json, 'w'))
    sys.exit(bool(bad))
