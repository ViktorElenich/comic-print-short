#!/usr/bin/env python3
"""Cloth for the heroes: real scans from Poly Haven (CC0) -> small seamless relief tiles in engine/assets/cloth/.
The tiles are part of the skill; run this only to add or change one:  python3 scripts/make_cloth.py [name ...]
Each line below: name: (Poly Haven id, map, left/top corner and size of the piece that is used, contrast)"""
import io, json, pathlib, sys, urllib.request
from PIL import Image, ImageFilter, ImageChops, ImageStat
OUT = pathlib.Path(__file__).resolve().parent.parent / 'engine/assets/cloth'
N, LAP = 384, 0.18
SRC = {
    'denim': ('denim_fabric_04', 'Displacement', (0, 0, 520), 1.0), 'jersey': ('jogging_melange', 'Displacement', (100, 100, 560), 0.9),
    'wool': ('poly_wool_herringbone', 'Displacement', (60, 60, 430), 0.9), 'linen': ('rough_linen', 'Displacement', (60, 60, 520), 1.0),
    'knit': ('ribbed_corduroy', 'Displacement', (60, 60, 380), 1.1), 'boucle': ('wool_boucle', 'Displacement', (60, 60, 460), 1.1),
    'velvet': ('velour_velvet', 'Displacement', (60, 60, 640), 0.8), 'fleece': ('polar_fleece', 'Displacement', (60, 60, 480), 0.9),
    'leather': ('polar_fleece', 'Diffuse', (40, 40, 700), 1.1), 'straw': ('hessian_230', 'Displacement', (40, 40, 420), 1.2),
}
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'comic-print-short/1.0'}), timeout=90).read()
def seamless(im, lap):
    """cross-fade the right and the lower edge into the opposite ones"""
    for _ in range(2):
        w, h = im.size; n = w - lap; a = im.crop((0, 0, n, h)); b = im.crop((n, 0, w, h)); m = Image.linear_gradient('L').rotate(90).resize((lap, h))
        a.paste(Image.composite(a.crop((0, 0, lap, h)), b, m), (0, 0)); im = a.transpose(Image.Transpose.TRANSPOSE)
    return im
def make(name):
    pid, kind, (x, y, s), con = SRC[name]; url = json.loads(get(f'https://api.polyhaven.com/files/{pid}'))[kind]['1k']['jpg']['url']
    im = Image.open(io.BytesIO(get(url))).convert('L').crop((x, y, x + s, y + s)); lap = round(s * LAP)
    low = im.filter(ImageFilter.GaussianBlur(s / 14)); im = ImageChops.subtract(im, low, 1, 128); im = seamless(im, lap).resize((N, N), Image.LANCZOS)   # keep the threads, drop stains and folds
    st = ImageStat.Stat(im); im = im.point(lambda v: max(0, min(255, 128 + (v - st.mean[0]) * con * 46 / st.stddev[0])))
    OUT.mkdir(parents=True, exist_ok=True); im.save(OUT / f'{name}.jpg', quality=82); print(name, (OUT / f'{name}.jpg').stat().st_size // 1024, 'KB', pid)
for n in sys.argv[1:] or SRC: make(n)
