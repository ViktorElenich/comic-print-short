#!/usr/bin/env python3
"""Beat sheet -> a scene folder that renders right away (an animatic), ready to be built up.

usage: python3 scripts/new_film.py beats.md OUT_DIR [--force]

beats.md:
    title: Why honey never spoils
    world: street                    # placeholder | street | kitchen | lab | factory | sea | space | body
    light: day                       # day | noon | golden | night | indoor | space, or several (default: the world's)
    hero ann: bun, glasses, dress, skin #8a5a3c, hoodie #3a8a4a, pants #2a3a6a, hair #2a1a14
    hero bob: cap, hoodie, skin #f2c49b, hoodie #d84a3a
    hero sam: kid, beanie, tshirt, stripes, shorts, skin #c8875a     # all types: engine/kit/hero.js, docs/heroes.jpg

    | # | cue                       | light | camera | who      | action      | text                      | len |
    |---|---------------------------|-------|--------|----------|-------------|---------------------------|-----|
    | 1 | He filled the railway     |       | crane  | ann      | talk, point | caption: 3,000 YEARS OLD  | 2.4 |
    | 2 | Then bolted a giant spoon | night | push   | ann, bob | laugh       | bubble bob: A SPOON?      |     |

    cue     the words the shot starts on (goes to cues.txt for audio/voice.py)
    camera  wide | medium | close | push | pull | orbit | crane | low | track   (default medium)
    who     heroes in the shot; the first one is the subject the camera frames
    action  talk | laugh | point | cheer | shrug | think | sad | angry | surprised | arms | walk   (comma list, applies to the subject)
    text    caption: WORDS   or   bubble NAME: WORDS   (NAME defaults to the subject)
    len     seconds before a voice exists (default 2.2); with a voice, cuts come from audio/voice.py

Writes OUT_DIR/index.html (world placeholder + heroes + one function per shot), cues.txt, script.txt (if missing),
timing.json (cuts from len, until voice.py replaces it), music.py and sfx.py sketches on the same cuts.
Then: node engine/render.mjs OUT_DIR/index.html --shots   -> one still per shot in OUT_DIR/shots/sheet.jpg
"""
import json, os, re, sys

HAIRS = {'spiky', 'bob', 'bun', 'curly', 'cap', 'bald', 'captain', 'driver', 'long', 'ponytail', 'pigtails', 'afro', 'sidepart', 'mohawk', 'balding',
         'beanie', 'fedora', 'cowboy', 'hardhat', 'chef', 'crown', 'hijab',
         'messy', 'quiff', 'braids', 'wig', 'tricorn', 'tophat', 'flatcap', 'bowler', 'straw', 'army', 'police', 'aviator'}
OUTFITS = {'hoodie', 'shirt', 'dress', 'tshirt', 'tank', 'jersey', 'suit', 'labcoat', 'apron', 'overalls', 'spacesuit',
           'vest', 'uniform', 'frock', 'trench', 'jacket', 'puffer', 'sweater', 'robe', 'hivis', 'scrubs'}
BUILDS = {'kid': 2.15, 'slim': 2.35, 'wide': 2.4, 'tall': 2.4, 'old': 2.3}      # card height in metres
PATTERNS = {'pinstripe', 'stripes', 'dots', 'plaid', 'flowers', 'knit'}
FLAGS = {'glasses', 'lashes', 'blush', 'headphones', 'helmet', 'shorts', 'belly', 'freckles', 'stubble', 'medal', 'strap'}
SHOES = {'sneaker', 'boot', 'heel'}
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CAST = {m[1]: m[0] for m in re.finditer(r'^  (\w+): \{.*$', open(os.path.join(ROOT, 'engine/kit/cast.js'), encoding='utf-8').read(), re.M)}   # ready heroes: "like professor"
COLOR_KEYS = {'beard', 'brow', 'earring', 'band', 'coat', 'shirt', 'cuff', 'glove', 'apron', 'sole', 'hat', 'pom', 'suit', 'skin', 'hair', 'hoodie', 'top', 'pants', 'shoe', 'shoes', 'collar', 'tie', 'scarf', 'mustache', 'capBrim', 'capBand', 'stripe', 'under', 'tights', 'lace', 'vest', 'belt', 'trim', 'button', 'accent'}
CAMS = {
    'wide':   'F.move(k, [S[0] + 2.0, S[1] + 2.6, S[2] + 11 * CZ], [S[0] - 1.0, S[1] + 2.3, S[2] + 10 * CZ], [S[0], S[1] + 1.3, S[2]])',
    'medium': 'F.move(k, [S[0] + 1.2, S[1] + 1.7, S[2] + 5.6], [S[0] - 0.6, S[1] + 1.6, S[2] + 5.0], [S[0], S[1] + 1.35, S[2]])',
    'close':  'F.move(k, [S[0] + 0.6, S[1] + 1.9, S[2] + 4.2], [S[0] - 0.2, S[1] + 1.85, S[2] + 3.7], [S[0], S[1] + 1.7, S[2]])',
    'push':   'F.move(k, [S[0] + 0.8, S[1] + 1.7, S[2] + 7.0 * CZ], [S[0] + 0.1, S[1] + 1.85, S[2] + 3.8], [S[0], S[1] + 1.4, S[2]], [S[0], S[1] + 1.7, S[2]])',
    'pull':   'F.move(k, [S[0] + 0.1, S[1] + 1.85, S[2] + 3.8], [S[0] + 1.5, S[1] + 2.6, S[2] + 10 * CZ], [S[0], S[1] + 1.7, S[2]], [S[0], S[1] + 1.3, S[2]])',
    'orbit':  'F.orbit(k, [S[0], S[1] + 1.4, S[2]], 5.2, -35, 35, S[1] + 1.8)',
    'crane':  'F.move(k, [S[0] + 1.0, S[1] + 6.5, S[2] + 9 * CZ], [S[0] - 0.5, S[1] + 1.5, S[2] + 5.2], [S[0], S[1] + 0.6, S[2]], [S[0], S[1] + 1.4, S[2]])',
    'low':    'F.move(k, [S[0] + 1.6, S[1] + 0.35, S[2] + 4.8], [S[0] - 0.8, S[1] + 0.45, S[2] + 4.2], [S[0], S[1] + 1.6, S[2]])',
    'track':  'F.move(k, [S[0] - 3.0, S[1] + 1.6, S[2] + 6 * CZ], [S[0] + 3.0, S[1] + 1.6, S[2] + 6 * CZ], [S[0] - 1.0, S[1] + 1.3, S[2]], [S[0] + 1.0, S[1] + 1.3, S[2]])',
}
# worlds from engine/kit: import, build, default light, camera distance scale, where the heroes stand
WORLDS = {
    'placeholder': ('', None, 'day', 1.0, None),
    'street':  ("import { street } from '/engine/kit/street.js';\nimport { model, put } from '/engine/kit/model.js';", "const W = street(scene, { seed: 3 });   // W.night(b), W.wet(b), W.marks; a hero car: const car = await model('car_belair56')", 'day', 0.9, 'around(W.marks.b, 1.2)'),
    'kitchen': ("import { kitchen } from '/engine/kit/rooms.js';", "const W = kitchen(scene, {});   // W.fridge, W.burners[i].set(k), W.kettle, W.pot, W.table, W.clock", 'indoor', 0.62, 'around(W.marks.b, 1.1)'),
    'lab':     ("import { lab } from '/engine/kit/rooms.js';", "const W = lab(scene, {});   // W.flasks[i].set(k), W.beaker, W.brew, W.flame, W.microscope, W.centrifuge, W.hood, board: (c, w, h) => {}", 'indoor', 0.62, 'around(W.marks.b, 1.1)'),
    'factory': ("import { factory } from '/engine/kit/factory.js';", "const W = factory(scene, {});   // W.arm.pose(a, b, c), W.belt.items, W.belt.at(t, i), W.crane.move(x, drop)", 'indoor', 0.8, 'around(W.marks.b, 1.2)'),
    'sea':     ("import { sea } from '/engine/kit/sea.js';", "const W = sea(scene, { calm: 1 });   // W.boat, W.buoy, W.height(x, z, t), W.marks.boat", 'day', 0.9, 'around(W.marks.b, 1.0)'),
    'space':   ("import { space } from '/engine/kit/space.js';", "const W = space(scene, {});   // W.rocket.launch(k, t), W.rocket.g, W.earth, W.sat", 'space', 1.0, 'around(W.marks.b, 1.2)'),
    'body':    ("import { body } from '/engine/kit/body.js';", "const W = body(scene, {});   // W.xray(k), W.organs.heart.glow(k), W.at('heart')", 'indoor', 0.8, '[W.marks.a, W.marks.b, W.marks.c]'),
}

ACTS = {
    'talk': 'talk: [0, len * 0.9]', 'laugh': "laugh: [0.2, len], mouth: 'laugh'", 'point': 'armR: ARMS.point.R',
    'cheer': "armL: ARMS.cheer.L, armR: ARMS.cheer.R, mouth: 'grin'", 'shrug': 'armL: ARMS.shrug.L, armR: ARMS.shrug.R',
    'think': "armR: ARMS.chin.R, look: [0.4, -0.5], mouth: 'flat'", 'sad': "armL: ARMS.droop.L, armR: ARMS.droop.R, brows: [-1, -1], mouth: 'wobble'",
    'walk': '...walk',
    'angry': "brows: [1, 1], mouth: 'flat'", 'surprised': "browUp: 30, mouth: 'shock'", 'arms': 'armL: ARMS.cross.L, armR: ARMS.cross.R',
    **{p: f'...POSE.{p}' for p in ('hips', 'idea', 'shush', 'facepalm', 'thumb', 'wink', 'stop', 'smug', 'scared', 'shock', 'beg')},
}
# whole movements (MOVES in kit/hero.js): they run over the pose for as long as the shot lasts
MOVES = {'wave', 'dust', 'cough', 'giggle', 'slip', 'lift', 'clap', 'salute', 'knock', 'push', 'type', 'tremble', 'joy', 'eat', 'no', 'yes'}


def parse(path):
    meta, heroes, rows = {'title': 'Untitled', 'world': 'placeholder'}, {}, []
    head = None
    for line in open(path, encoding='utf-8'):
        s = re.split(r'\s#\s', ' ' + line, maxsplit=1)[0].strip() if not line.lstrip().startswith('|') else line.strip()   # comments are ' # ', colours '#rrggbb' stay
        if not s.strip(): continue
        m = re.match(r'\s*hero\s+(\w+)\s*:\s*(.+)', s)
        if m: heroes[m.group(1)] = m.group(2); continue
        m = re.match(r'\s*(title|light|fov|world|models)\s*:\s*(.+)', s)
        if m: meta[m.group(1)] = m.group(2).strip(); continue
        if s.startswith('|'):
            cells = [c.strip() for c in s.strip('|').split('|')]
            if all(re.fullmatch(r':?-+:?', c) for c in cells if c): continue
            if head is None: head = [c.lower() for c in cells]; continue
            rows.append(dict(zip(head, cells + [''] * (len(head) - len(cells)))))
    return meta, heroes, rows


def hero_design(spec):
    like = re.search(r'(?:^|,)\s*like (\w+)', spec)
    if like and like[1] not in CAST: sys.exit(f'hero: no ready hero "{like[1]}" ({", ".join(CAST)})')
    d = {'like': like[1], 'colors': {}} if like else {'hair': 'spiky', 'outfit': 'hoodie', 'colors': {}}
    if like and (b := re.search(r"build: '(\w+)'", CAST[like[1]])): d['build'] = b[1]
    for part in [p.strip() for p in spec.split(',') if p.strip()]:
        w = part.split()
        if w[0] == 'like' and len(w) == 2: continue
        if part in SHOES: d['shoes'] = part
        elif part in HAIRS: d['hair'] = part
        elif part in OUTFITS: d['outfit'] = part
        elif part in FLAGS: d[part] = True
        elif part in BUILDS: d['build'] = part
        elif part in PATTERNS: d['pattern'] = part
        elif len(w) == 2 and w[0] == 'number': d['number'] = w[1]
        elif len(w) == 2 and w[0] in COLOR_KEYS and w[1].startswith('#'):
            key = {'top': 'hoodie', 'shoes': 'shoe'}.get(w[0], w[0]); d['colors'][key] = w[1]
        else: sys.exit(f'hero: unknown "{part}" (hair {sorted(HAIRS)}, outfit {sorted(OUTFITS)}, build {sorted(BUILDS)}, pattern {sorted(PATTERNS)}, {sorted(FLAGS)}, or "<part> #rrggbb")')
    return d


def js(o): return json.dumps(o, ensure_ascii=False)


def design_js(d):
    if 'like' not in d: return js(d)
    c, own = 'CAST.' + d['like'], {k: v for k, v in d.items() if k not in ('like', 'colors')}
    return f"{{ ...{c}, ...{js(own)}, colors: {{ ...{c}.colors, ...{js(d['colors'])} }} }}"


def main():
    if len(sys.argv) < 3: sys.exit(__doc__)
    meta, heroes, rows = parse(sys.argv[1]); out = os.path.abspath(sys.argv[2])
    if not rows: sys.exit('no shots: the beat table is empty')
    if os.path.exists(os.path.join(out, 'index.html')) and '--force' not in sys.argv: sys.exit(f'{out}/index.html exists (use --force)')
    os.makedirs(out, exist_ok=True)
    world = meta['world'].strip().lower()
    if world not in WORLDS: sys.exit(f'world "{world}" (use {", ".join(WORLDS)})')
    w_imp, w_build, w_light, cz, w_marks = WORLDS[world]
    lights = [l.strip() for l in meta.get('light', w_light).split(',')]
    for r in rows:
        if r.get('light') and r['light'] not in lights: lights.append(r['light'])
    names = list(heroes)
    # ---- heroes on marks 1.8 m apart, facing the camera side
    hero_js = []
    for i, n in enumerate(names):
        pos = f"HM[{i}] ?? [{(i - (len(names) - 1) / 2) * 1.8:.2f}, 0, 0]" if w_marks else f"[{(i - (len(names) - 1) / 2) * 1.8:.2f}, 0, 0]"
        hero_js.append(f"const {n} = makeHero(scene, {design_js(hero_design(heroes[n]))}, {pos}{', ' + str(BUILDS[b]) if (b := hero_design(heroes[n]).get('build')) else ''});")
    people = f"F.people({', '.join(names)});" if names else ''
    # ---- shots
    shot_js, cues, lens = [], [], []
    for i, r in enumerate(rows):
        who = [w.strip() for w in r.get('who', '').split(',') if w.strip()]
        for w in who:
            if w not in heroes: sys.exit(f'shot {i + 1}: hero "{w}" is not declared (hero {w}: ...)')
        cam = (r.get('camera') or 'medium').split()[0].lower()
        if cam not in CAMS: sys.exit(f'shot {i + 1}: camera "{cam}" (use {", ".join(CAMS)})')
        acts = [a.strip().lower() for a in r.get('action', '').split(',') if a.strip()]
        for a in acts:
            if a not in ACTS and a not in MOVES: sys.exit(f'shot {i + 1}: action "{a}" (use {", ".join([*ACTS, *sorted(MOVES)])})')
        mv = next((a for a in acts if a in MOVES), None); mv = {'giggle': 'belly'}.get(mv, mv)
        subj = who[0] if who else None
        pose = ', '.join(["energy: 1.1", "look: [0.15, 0.1]"] + [ACTS[a] for a in acts if a in ACTS and a != 'walk'])
        if 'walk' in acts: pose = '...walk, ' + pose
        body = [f"const S = {subj}.home;" if subj else "const S = [0, 0, 0];"]
        # two or more heroes in a medium, low or orbit shot: the camera looks at the middle of the group and steps back for each of them
        if len(who) > 1 and cam in ('medium', 'low', 'orbit', 'crane', 'push'):
            body.append(f"const G = [{', '.join(who)}].map(h => h.home), C = [0, 1, 2].map(j => G.reduce((a, p) => a + p[j], 0) / G.length), D = {round(min(3.4 * (len(who) - 1), 5.5), 1)} * CZ;   // the middle of the group, the step back")
            body.append(re.sub(r'\bS\[', 'C[', CAMS[cam].replace('S[2] + ', 'S[2] + D + ').replace('5.2, -35', '5.2 + D, -35')) + ';')
        else: body.append(CAMS[cam] + ';')
        if 'walk' in acts and subj: body.append(f"const walk = walkTo({subj}, lt / (len * 0.85), [S[0] - 1.8, S[1], S[2]], S);")
        elif subj: body.append(f"walkTo({subj}, 1, S, S);")
        for w in who:
            p = pose if w == subj else "energy: 0.9, look: [-0.4, 0.2]"
            a = f"act(lt, [[0, {{ energy: 1 }}], [0.15, {{ {p} }}]])"
            if mv and w == subj: a = f"{{ ...{a}, ...MOVES.{mv}(lt, {{ hero: {w} }}) }}"
            body.append(f"{w}.group.visible = true; {w}.face(cam, 0.85); {w}.draw(life({w}, lt, {a}));")
        body.append(f"return {{ focus: F.dist({subj + '.group' if subj else '[0, 1, 0]'}), coc: {6 if cam in ('close', 'push') else 3} }};")
        text = r.get('text', '').strip(); tx = 'null'
        m = re.match(r'(caption|bubble)\s*(\w*)\s*:\s*(.+)', text, re.I)
        if m:
            kind, nm, words = m.group(1).lower(), m.group(2) or subj, m.group(3).strip()
            lines = [l.strip() for l in words.split('/')] if '/' in words else [words]
            tx = js({'kind': kind, 'who': nm, 'lines': lines})
        elif text: sys.exit(f'shot {i + 1}: text must start with "caption:" or "bubble NAME:"')
        try: ln = float(r.get('len') or 2.2)
        except ValueError: sys.exit(f'shot {i + 1}: len "{r.get("len")}" is not a number')
        lens.append(ln); cues.append(r.get('cue', '').strip() or f'shot {i + 1}')
        light = r.get('light') or lights[0]
        shot_js.append(f"  // {i + 1}. {r.get('cue', '')}  |  {cam}  |  {', '.join(who) or 'no one'}  |  {', '.join(acts) or '-'}\n"
                       f"  {{ cue: {js(cues[-1])}, light: '{light}', len: {ln}, text: {tx},\n    shot: (lt, len, k) => {{\n      "
                       + '\n      '.join(body) + "\n    } },")
    # ---- timing.json placeholder (no voice yet): cuts from len
    cuts = [0.0]
    for ln in lens: cuts.append(round(cuts[-1] + ln, 3))
    timing = {'speed': 1.0, 'voice': None, 'duration': cuts[-1], 'words': [], 'phrases': [], 'cuts': cuts, 'cues': cues, 'placeholder': True}
    json.dump(timing, open(os.path.join(out, 'timing.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    open(os.path.join(out, 'cues.txt'), 'w', encoding='utf-8').write('# one line per shot: the words it starts on (line 1 = shot 1)\n' + '\n'.join(cues) + '\n')
    sp = os.path.join(out, 'script.txt')
    if not os.path.exists(sp): open(sp, 'w', encoding='utf-8').write('# the voiced text goes here (ElevenLabs tags in [brackets] are fine)\n' + ' '.join(c if c[-1:] in '.,!?:;…' or (i + 1 < len(cues) and cues[i + 1][:1].islower()) else c + '.' for i, c in enumerate(cues)) + '\n')

    if w_build:
        world_js = (f"// ---------- WORLD: {world} (engine/kit; add the film's own props on top) ----------\n{w_build}\n"
                    "if (W.haze) F.haze = W.haze;\nawait W.ready;   // ready 3D models (models/catalog.json) are in place; without them the code-made set stays\n"
                    "const around = (m, sp, n) => Array.from({ length: n }, (_, i) => [m[0] + (i - (n - 1) / 2) * sp, m[1], m[2]]);   // heroes side by side on a mark\n"
                    f"const HM = {w_marks.replace(')', f', {max(1, len(names))})') if w_marks.startswith('around') else w_marks};")
    else:
        world_js = ("// ---------- WORLD (placeholder: replace with the film's own set; see SKILL.md step 5, depth checklist) ----------\n"
                    "M(new THREE.PlaneGeometry(400, 400), surface('slabs', { color: '#b9b0a0', rep: [60, 60], bump: 3, seed: 3 }), [0, 0, 0], [-Math.PI / 2, 0, 0], scene);\n"
                    "grass(scene, [-30, -40, 30, -6], { n: 40000, h: [0.15, 0.5], w: 0.013, base: '#4a5a26', tip: '#d6c47c', seed: 4 });\n"
                    "{ const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), MAT.matte('#6a8a52', 1)); hill.scale.set(120, 30, 40); hill.position.set(20, -8, -160); scene.add(hill); }")
    # ---- ready 3D models named in the beat sheet, in a row behind the heroes: move them where the story needs them
    cat = {m['id']: m for m in json.load(open(os.path.join(ROOT, 'models/catalog.json'), encoding='utf-8'))['models']}
    ids = [x.strip() for x in meta.get('models', '').split(',') if x.strip()]
    for x in ids:
        if x not in cat: sys.exit(f'models: "{x}" is not in the catalog (search: python3 scripts/get_models.py --find {x.split("_")[0]})')
    span = [max(cat[x].get('length_m') or (cat[x].get('size_m') or [0])[0] or (cat[x].get('height_m') or 1) * 0.6, 0.4) for x in ids]; xs, at = [], -(sum(span) + 0.5 * (len(ids) - 1)) / 2
    for w in span: xs.append(round(at + w / 2, 2)); at += w + 0.5
    base = 'HM[0]' if w_marks else '[0, 0, 0]'
    side = {True: 0.9, False: 0.9}   # street: the wall is right behind the heroes, so big things stand on the road to their right, small ones on the pavement beside them
    def spot(a, w):
        if world != 'street': return f"[MB[0] + {a}, MB[1], MB[2] - {round(1.2 + w * 0.3, 1)}]"
        x = round(side[w > 1.6] + w / 2, 2); side[w > 1.6] += w + 0.4
        return f"[HM.at(-1)[0] + {x}, {'0, -2.4' if w > 1.6 else 'MB[1], MB[2]'}]"
    models_js = '' if not ids else ('// ---------- MODELS (real size, downloaded on the first render; pos [x, y, z], rot = yaw) ----------\n'
        + f'const MB = {base};\n' + f"const [{', '.join('m_' + x for x in ids)}] = await Promise.all([\n" + ''.join(f"  put(scene, '{x}', {spot(a, w)}, {{ rot: 0 }}),\n" for x, a, w in zip(ids, xs, span)) + ']);\n')
    if ids and 'kit/model.js' not in w_imp: w_imp += "\nimport { model, put } from '/engine/kit/model.js';"
    html = f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<style>@font-face{{font-family:SF;src:url(/fonts/SF.ttf);font-weight:100 1000}}html,body{{margin:0;background:#000}}#stage{{position:relative;width:1080px;height:1920px;overflow:hidden}}#stage canvas{{position:absolute;left:0;top:0}}</style>
<script type="importmap">{{"imports":{{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}}}</script>
</head><body><div id="stage"></div>
<script type="module">
// {meta['title']}  (made by scripts/new_film.py from the beat sheet; build the world and the acting up from here)
import {{ film }} from '/engine/film.js';
import {{ MAT, M, surface, grass }} from '/engine/cine.js';
import {{ captionBox, bubble, counter }} from '/engine/comic.js';
import {{ io, seg, lerp, pop, scr }} from '/engine/anim.js';
import {{ makeHero, ARMS, POSE, MOVES, CAST, reach, life, act, walkTo }} from '/engine/kit/hero.js';
import {{ strike, standFor, heave, setDown, throwIt, catchIt, jump, react, flinch, plus }} from '/engine/kit/action.js';   // blows, loads, throws, jumps, pushes
import {{ cutaway }} from '/engine/kit/cutaway.js';   // glass x-ray of any object: liquid level, items, gas; counter() in comic.js
{w_imp}
const F = await film({{ fov: {meta.get('fov', 30)}, light: {js(lights)}, heroLight: true, alive: true, detail: true }});
const {{ THREE, scene, cam, g2 }} = F;
const CZ = {cz};   // scales the long camera distances (wide, pull, crane, track) for this world: rooms are small

{world_js}

// ---------- HEROES ----------
{chr(10).join(hero_js)}
{people}
{models_js}
// ---------- SHOTS (cuts come from timing.json: voice.py writes it, new_film.py left a placeholder from len) ----------
const SHOTS = [
{chr(10).join(shot_js)}
];
const say = (s, t, lt) => {{   // caption or bubble written in the beat sheet
  const x = s.text; if (!x) return;
  if (x.kind === 'caption') return pop(g2, lt, 0.15, 540, 300, () => captionBox(g2, x.lines, 110, 250, -0.025, 64));
  const h = {{ {', '.join(names)} }}[x.who]; if (!h || !h.group.visible) return;
  const [hx, hy] = scr(cam, h.d2w(470, 90)), [tx, ty] = scr(cam, h.d2w(385, 105)); g2.font = '900 60px SF'; const hw = Math.max(...x.lines.map((l) => g2.measureText(l).width)) / 2 + 50, bx = Math.min(1015 - hw, Math.max(65 + hw, hx + 120)), by = Math.max(330, hy - 260);
  pop(g2, lt, 0.2, bx, by, () => bubble(g2, x.lines, bx, by, [tx, ty], 60));
}};
F.run(SHOTS, {{
  reset(t, i) {{ {'W.night && W.night(SHOTS[i].light === ' + chr(39) + 'night' + chr(39) + ');' if w_build else ''} }},
  update(t) {{ {'W.update && W.update(t);' if w_build else ''}{''.join(f" m_{x}?.play(t);" for x in ids if cat[x].get('moves'))} }},
  overlay(g, t, i, lt) {{ say(SHOTS[i], t, lt); }},
}});
</script></body></html>
"""
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
    # ---- sound sketches on the same cuts (replace music.py with a composed cue per film, SKILL.md step 9)
    open(os.path.join(out, 'music.py'), 'w', encoding='utf-8').write(MUSIC)
    open(os.path.join(out, 'sfx.py'), 'w', encoding='utf-8').write(SFX)
    print(f'{out}: {len(rows)} shots, {cuts[-1]:.1f} s, heroes {", ".join(names) or "none"}, light {", ".join(lights)}')
    print(f'next: node engine/render.mjs {out}/index.html --shots   (animatic sheet)')


MUSIC = """# SKETCH ONLY: a soft pad and bass that change chord on every cut, so the animatic is not silent.
# Replace with a composed cue for this film (SKILL.md step 9: theme, band, arranged per section, -26 LUFS bed).
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
import numpy as np
from dsp import ns, rng, pan, place, make_ir, convolve_st, write_wav, integrated, lp
import instruments as I
from timing import load
T = load(__file__); F = I.m2f; R = rng(11); DUR = T.duration
tr = {k: np.zeros((2, ns(DUR + 3))) for k in ('pad', 'bass')}
def add(k, x, t, p=0.0, g=1.0): place(tr[k], pan(x, p) if np.ndim(x) == 1 else x, t, g)
PROG = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]       # C Am F G
for i in range(len(T.cuts) - 1):
    a, b = T.cuts[i], T.cuts[i + 1]; ch = PROG[i % 4]
    add('pad', I.pad([F(m - 12) for m in ch], b - a + 0.4, 0.3, R, att=0.3, rel=0.6, warm=700), a)
    add('bass', lp(I.pluck(F(ch[0] - 24), 0.7, R, dur=min(1.2, b - a), bright=0.3), 1200), a, -0.05)
dry = tr['pad'] * 0.5 + tr['bass']
out = 0.85 * dry + 0.15 * convolve_st(dry, make_ir(1.2, 5))[:, :dry.shape[1]]
out = out[:, :ns(DUR)]; out *= 0.5 / np.abs(out).max(); write_wav(sys.argv[1], out); print('music sketch', round(integrated(out), 1), 'LUFS')
"""
SFX = """# SKETCH: a soft pop on every caption or bubble cut. Add one sound per visible event (SKILL.md step 9).
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'audio'))
from sfx_lib import *
from timing import load
T = load(__file__)
S = Track(T.duration)
for c in T.cuts[1:-1]: S.add(c, puff(0.25), 0.12)
S.write(sys.argv[1])
"""

if __name__ == '__main__':
    main()
