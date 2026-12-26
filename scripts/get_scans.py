#!/usr/bin/env python3
"""Scanned surfaces from Poly Haven (CC0): wood, stone, sand, metal at 2048 px for close shots (scan('id') in engine/kit/detail.js).
  python3 scripts/get_scans.py weathered_planks rock_06     download (the renderer does it by itself when a scene asks)
  python3 scripts/get_scans.py --find planks                names that contain a word"""
import json, sys, urllib.request, concurrent.futures as cf
from pathlib import Path
OUT = Path(__file__).resolve().parent.parent / 'models/files/_scans'
UA = {'User-Agent': 'comic-print-short'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=90).read()
if len(sys.argv) > 2 and sys.argv[1] == '--find':
    print('\n'.join(k for k in sorted(json.loads(get('https://api.polyhaven.com/assets?t=textures'))) if sys.argv[2] in k)); sys.exit()
def one(i, name, key, files):
    t = OUT / i / f'{name}.jpg'
    if t.exists(): return
    d = files.get(key, {}).get('2k', {}).get('jpg')
    if not d: print(f'{i}: no {key}'); return
    t.parent.mkdir(parents=True, exist_ok=True); p = t.with_suffix('.part'); p.write_bytes(get(d['url'])); p.rename(t)
bad = 0
for i in sys.argv[1:]:
    if not i.replace('_', '').isalnum(): sys.exit(f'bad name {i}')
    try:
        files = json.loads(get(f'https://api.polyhaven.com/files/{i}'))
        with cf.ThreadPoolExecutor(3) as ex: list(ex.map(lambda a: one(i, *a, files), [('diff', 'Diffuse'), ('nor', 'nor_gl'), ('arm', 'arm')]))
        print(i, round(sum(f.stat().st_size for f in (OUT / i).glob('*.jpg')) / 1e6, 1), 'MB')
    except Exception as e: bad = 1; print(f'{i}: {e}')
sys.exit(bad)
