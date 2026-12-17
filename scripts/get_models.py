#!/usr/bin/env python3
"""Find and download 3D models from models/catalog.json (Sketchfab, Poly Haven) into models/files/<id>/ (glTF).
The renderer calls this by itself when a scene asks for a model that is not here yet.

    python3 scripts/get_models.py --find train          # search the catalog by word: id, size, link
    python3 scripts/get_models.py tram_vintage horse    # download these
    python3 scripts/get_models.py                       # the core set (what the built-in worlds use, about 1 GB)
    python3 scripts/get_models.py --here                # what is already downloaded
    python3 scripts/get_models.py --credits horse rat   # the credit lines to publish with a film
    python3 scripts/get_models.py --add https://sketchfab.com/3d-models/name-<uid> my_id length 4.2   # a new one

Poly Haven needs no account. Sketchfab only hands out files to a signed-in account (free): put your API token
(sketchfab.com -> Settings -> Password & API -> API token) in the SKETCHFAB_TOKEN env var or in
~/.config/sketchfab/token. The token is never printed or written anywhere else.
"""
import difflib, io, json, os, pathlib, re, shutil, sys, urllib.parse, urllib.request, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIR = ROOT / 'models'
FILE = DIR / 'catalog.json'
CATALOG = json.loads(FILE.read_text(encoding='utf-8'))
CAT = CATALOG['models']
BY = {m['id']: m for m in CAT}
FILES = DIR / 'files'          # may be a symlink to a bigger disk; the renderer serves it at /models/
MAXTEX = 2048                  # bigger textures are made smaller: nothing is seen in a 1080 px frame, the memory is

def token():
    t = os.environ.get('SKETCHFAB_TOKEN')
    f = pathlib.Path.home() / '.config/sketchfab/token'
    if not t and f.exists(): t = f.read_text().strip()
    if not t: raise RuntimeError('no Sketchfab token: set SKETCHFAB_TOKEN or write it to ~/.config/sketchfab/token')
    return t

UA = {'User-Agent': 'comic-print-short/1.0'}
def get(url, tok=None):
    req = urllib.request.Request(url, headers={**UA, **({'Authorization': f'Token {tok}'} if tok else {})})
    with urllib.request.urlopen(req, timeout=180) as r: return r.read()

def here(i): return (FILES / i / 'scene.gltf').exists()
def credit(m): return f"{m['name']} by {m['author']} ({m['license']}) {m.get('link', '')}".strip()
def size(m):
    if m.get('size_m'): return ' x '.join(f'{v:g}' for v in m['size_m']) + ' m'
    return f"{m['length_m']:g} m long" if m.get('length_m') else f"{m['height_m']:g} m tall" if m.get('height_m') else ''

def credits():
    """models/CREDITS.md: everything that is downloaded (and the core set)"""
    lines = ['# Model credits', '', 'CC-BY models need the author named where the film is published. CC0 models need nothing.', '']
    lines += [f'- **{m["id"]}**: {credit(m)}' for m in CAT if m.get('core') or here(m['id'])]
    (DIR / 'CREDITS.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')

def shrink(d):
    try: from PIL import Image
    except ImportError: return
    Image.MAX_IMAGE_PIXELS = None
    for p in d.rglob('*'):
        if p.suffix.lower() not in ('.png', '.jpg', '.jpeg'): continue
        try:
            im = Image.open(p)
            if max(im.size) > MAXTEX: f = im.format; im.thumbnail((MAXTEX, MAXTEX)); im.save(p, f, **({'quality': 90} if f == 'JPEG' else {}))
        except Exception as e: print(f'  texture {p.name} left as it is: {e}')

def fetch(m):
    """download into a temporary folder first, so a broken download never looks like a finished one"""
    tmp, out = FILES / f".{m['id']}.part", FILES / m['id']
    shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir(parents=True)
    try:
        if m.get('source') == 'polyhaven':          # CC0, no account: the 1k glTF and its textures
            files = json.loads(get(f"https://api.polyhaven.com/files/{m['id']}"))
            if 'gltf' not in files: raise RuntimeError('no glTF on Poly Haven')
            f = files['gltf']['1k']['gltf']
            (tmp / 'scene.gltf').write_bytes(get(f['url']))
            for rel, inc in f.get('include', {}).items():
                q = (tmp / rel).resolve()
                if tmp.resolve() not in q.parents: raise RuntimeError('odd file path')
                q.parent.mkdir(parents=True, exist_ok=True); q.write_bytes(get(inc['url']))
        else:
            info = json.loads(get(f"https://api.sketchfab.com/v3/models/{m['uid']}/download", token()))
            if not info.get('gltf'): raise RuntimeError('the author no longer offers the file')
            zipfile.ZipFile(io.BytesIO(get(info['gltf']['url']))).extractall(tmp)
            if not (tmp / 'scene.gltf').exists(): raise RuntimeError('no scene.gltf inside')
            shrink(tmp)
        shutil.rmtree(out, ignore_errors=True); tmp.rename(out)
    finally: shutil.rmtree(tmp, ignore_errors=True)
    print(f"{m['id']}: ready, {sum(p.stat().st_size for p in out.rglob('*') if p.is_file()) / 1e6:.1f} MB", flush=True)

def find(words):
    words = [w.lower() for w in words]; hits = []
    for m in CAT:
        tags = {t.lower() for t in m.get('tags', [])} | set(re.split(r'[_\W]+', m['id'].lower())); text = (m['name'] + ' ' + m.get('kind', '') + ' ' + m.get('world', '') + ' ' + ' '.join(tags)).lower()
        sc = sum(3 if w in tags else 2 if w in m['id'].lower() else 1 if re.search(r'\b' + re.escape(w), text) else -9 for w in words)
        if sc > 0: hits.append((sc, m))
    hits.sort(key=lambda h: -h[0])
    for _, m in hits[:40]: print(f"{m['id']:32} {'here' if here(m['id']) else '    '} {size(m):22} {m['name'][:40]:40} {m.get('link', '')}")
    if not hits:
        near = difflib.get_close_matches(words[0], {t for m in CAT for t in m.get('tags', [])}, 6)
        q = urllib.parse.quote(' '.join(words))
        print('nothing in the catalog.' + (f" Close words: {', '.join(near)}." if near else ''))
        print(f'Look on Sketchfab (free to use, downloadable): https://sketchfab.com/search?type=models&features=downloadable&licenses=322a749bcfa841b29dff1e8a1bb74b0b&q={q}\nthen: get_models.py --add <link> <id> length|height <metres>')

def add(a):
    if len(a) != 4 or a[2] not in ('length', 'height'): sys.exit('usage: --add <sketchfab link> <id> length|height <metres>')
    uid = re.search(r'([0-9a-f]{32})', a[0]); i = a[1]
    if not uid: sys.exit('no model id in that link')
    if not re.fullmatch(r'\w+', i) or i in BY: sys.exit(f'{i}: taken already, or not a plain word')
    d = json.loads(get(f'https://api.sketchfab.com/v3/models/{uid[1]}')); lic = (d.get('license') or {}).get('label', '')
    if not d.get('isDownloadable') or lic not in ('CC Attribution', 'CC0 Public Domain'): sys.exit(f"not free for a published film: {lic or 'no licence'}")
    m = {'id': i, 'uid': uid[1], 'name': d['name'].strip(), 'author': d['user']['displayName'], 'license': 'CC0' if 'CC0' in lic else 'CC-BY 4.0', 'source': 'sketchfab', 'kind': 'added', a[2] + '_m': float(a[3]),
         'tags': sorted(set(i.lower().split('_') + [t['name'].lower() for t in d.get('tags', [])][:8])), 'link': f'https://sketchfab.com/3d-models/{uid[1]}'}
    CAT.append(m); BY[i] = m
    FILE.write_text('{"_about": ' + json.dumps(CATALOG['_about']) + ',\n"models": [\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in CAT) + '\n]}\n', encoding='utf-8')
    fetch(m); credits()

def main(a):
    if a and a[0] in ('-h', '--help'): return print(__doc__)
    if a and a[0] == '--find': return find(a[1:]) if a[1:] else print(__doc__)
    if a and a[0] == '--add': return add(a[1:])
    if a and a[0] in ('--here', '--list'):
        for m in CAT:
            if here(m['id']): print(f"{m['id']:32} {size(m):22} {m['name']} ({m['author']})")
        return
    if a and a[0] == '--credits': return print('\n'.join(credit(BY[i]) for i in a[1:] if i in BY))
    bad = [i for i in a if i not in BY]
    for i in bad: print(f"{i}: not in the catalog. Close: {', '.join(difflib.get_close_matches(i, BY, 4)) or 'nothing, try --find'}")
    for m in [BY[i] for i in a if i in BY] if a else [m for m in CAT if m.get('core')]:
        if here(m['id']): continue
        try: fetch(m)
        except Exception as e: bad.append(m['id']); print(f"{m['id']}: not downloaded: {e}", flush=True)
    credits(); sys.exit(1 if bad else 0)

if __name__ == '__main__': main(sys.argv[1:])
