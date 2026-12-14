#!/usr/bin/env python3
"""Download the 3D models listed in models/catalog.json from Sketchfab and Poly Haven into models/files/<id>/ (glTF).

Sketchfab only hands out files to a signed-in account (free). Put your API token
(sketchfab.com -> Settings -> Password & API -> API token) in the SKETCHFAB_TOKEN env var
or in ~/.config/sketchfab/token. The token is never printed or written anywhere else.

    python3 scripts/get_models.py                 # everything missing
    python3 scripts/get_models.py car_kiri car_canyon_taxi
    python3 scripts/get_models.py --list

Writes models/CREDITS.md: the attribution every CC-BY model needs where the film is published.
"""
import io, json, os, sys, urllib.request, zipfile, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIR = ROOT / 'models'
CAT = json.loads((DIR / 'catalog.json').read_text())['models']
FILES = DIR / 'files'          # may be a symlink to a bigger disk; the renderer serves it at /models/

def token():
    t = os.environ.get('SKETCHFAB_TOKEN')
    f = pathlib.Path.home() / '.config/sketchfab/token'
    if not t and f.exists(): t = f.read_text().strip()
    if not t: sys.exit('No Sketchfab token: set SKETCHFAB_TOKEN or write it to ~/.config/sketchfab/token')
    return t

UA = {'User-Agent': 'comic-print-short/1.0'}
def get(url, tok=None):
    req = urllib.request.Request(url, headers={**UA, **({'Authorization': f'Token {tok}'} if tok else {})})
    with urllib.request.urlopen(req, timeout=120) as r: return r.read()

def credits():
    lines = ['# Model credits', '', 'Sketchfab models: Creative Commons Attribution 4.0 (CC-BY) unless marked CC0. Poly Haven models: CC0.', '']
    for m in CAT: lines.append(f"- **{m['name']}** by {m['author']}, {m['license']}: " + (f"https://polyhaven.com/a/{m['id']}" if m.get('source') == 'polyhaven' else f"https://sketchfab.com/3d-models/{m['uid']}"))
    (DIR / 'CREDITS.md').write_text('\n'.join(lines) + '\n')

def main(a):
    if '--list' in a:
        for m in CAT: print(f"{m['id']:18} {'ok ' if (FILES / m['id'] / 'scene.gltf').exists() else '-- '} {m['name']} ({m['author']})")
        return
    want = [m for m in CAT if (not a or m['id'] in a)]
    todo = [m for m in want if not (FILES / m['id'] / 'scene.gltf').exists()]
    if any(m.get('source', 'sketchfab') == 'sketchfab' for m in todo): tok = token()
    for m in todo:
        out = FILES / m['id']; out.mkdir(parents=True, exist_ok=True)
        if m.get('source') == 'polyhaven':          # CC0, no account: the 1k glTF and its textures
            files = json.loads(get(f"https://api.polyhaven.com/files/{m['id']}"))
            if 'gltf' not in files: print(f"{m['id']}: no glTF on Poly Haven, skipped", flush=True); continue
            f = files['gltf']['1k']['gltf']
            (out / 'scene.gltf').write_bytes(get(f['url']))
            for rel, inc in f.get('include', {}).items():
                q = out / rel; q.parent.mkdir(parents=True, exist_ok=True); q.write_bytes(get(inc['url']))
            print(f"{m['id']}: poly haven ok", flush=True); continue
        info = json.loads(get(f"https://api.sketchfab.com/v3/models/{m['uid']}/download", tok))
        g = info.get('gltf') or sys.exit(f"{m['id']}: no glTF download offered")
        print(f"{m['id']}: {g.get('size', 0) / 1e6:.1f} MB ...", flush=True)
        zipfile.ZipFile(io.BytesIO(get(g['url']))).extractall(out)
    credits(); print('done:', ', '.join(m['id'] for m in want))

if __name__ == '__main__': main(sys.argv[1:])
