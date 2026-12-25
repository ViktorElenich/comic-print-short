#!/usr/bin/env python3
"""Everything to look at before showing a film, one command.

usage: python3 scripts/check.py SCENE_DIR [--video film.mp4] [--ref reference.mp4]

  0. hands, props and bodies: --audit (audit.jpg = defects, contacts.jpg = every hand on a thing)
  1. text on faces, safe zone, text size and reading time, heads cut or hidden, long shots
  2. every spoken number against the number on screen
  3. holds over 2 s, black frames, cuts and motion (against --ref if given)
  3b. how the camera moves: standing, pushing, going round, cuts and jerks, against films with a million views (camera.py)
  4. loudness and clipping of the film's sound
  5. a contact sheet, because the last check is a pair of eyes: SCENE_DIR/check.jpg
Without --video it renders a draft first (half size, 15 fps). Exit code 1 if anything was found.
"""
import argparse, os, re, subprocess, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); sys.path.insert(0, os.path.join(ROOT, 'audio'))
from tools import FF
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('scene'); ap.add_argument('--video'); ap.add_argument('--ref'); A = ap.parse_args()
page = os.path.join(A.scene, 'index.html'); R = os.path.join(ROOT, 'engine', 'render.mjs'); bad = 0
run = lambda *c: subprocess.run(c).returncode
print('HANDS, PROPS, BODIES', flush=True); bad += run('node', R, page, '--audit', '--scale', '0.5') != 0
print('TEXT, FACES, NUMBERS', flush=True); bad += run('node', R, page, '--check') != 0
v = A.video
if not v:
    v = os.path.join(A.scene, 'draft.mp4'); print('\nDRAFT', flush=True)
    if run('node', R, page, v, '--draft'): sys.exit('the draft did not render')
    # the draft gets its sound too: the voice, and the film's own music and effects if they run
    vo = os.path.join(A.scene, 'voice.wav'); snd = [os.path.join(A.scene, f) for f in ('music.py', 'sfx.py')]
    if os.path.exists(vo) and all(map(os.path.exists, snd)):
        import tempfile; d = tempfile.mkdtemp(); w = [os.path.join(d, n) for n in ('m.wav', 's.wav')]
        if not any(run(sys.executable, s, o) for s, o in zip(snd, w)) and not run(sys.executable, os.path.join(ROOT, 'audio', 'mix.py'), v, *w, os.path.join(d, 'x.mp4'), vo): import shutil; shutil.move(os.path.join(d, 'x.mp4'), v)
print('\nMOTION', flush=True); bad += run(sys.executable, os.path.join(ROOT, 'scripts', 'frozen.py'), v, *(['--ref', A.ref] if A.ref else [])) != 0
print('\nCAMERA', flush=True); cam = run(sys.executable, os.path.join(ROOT, 'scripts', 'camera.py'), v) != 0; bad += cam and 'kit/camera.js' in open(page, encoding='utf-8').read()   # an older film made of separate shots only gets the numbers
print('\nSOUND', flush=True)
log = subprocess.run([FF, '-hide_banner', '-i', v, '-map', '0:a?', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
i, p = re.findall(r'I:\s+(-?[\d.]+) LUFS', log), re.findall(r'Peak:\s+(-?[\d.]+) dBFS', log)
if not i: print('·  no sound in this file')
else:
    li, pk = float(i[-1]), float(p[-1]); voice = os.path.exists(os.path.join(A.scene, 'voice.wav')); lo, hi = (-18, -12) if voice else (-28, -14)
    ok = lo <= li <= hi and pk <= -0.3; bad += not ok; print(f"{'✓' if ok else '✗'} {li} LUFS, peak {pk} dBFS (expected {lo}..{hi}, peak under -0.3)")
sheet = os.path.join(A.scene, 'check.jpg'); run(sys.executable, os.path.join(ROOT, 'scripts', 'sheet.py'), v, sheet)
import json; print('\nLOOK FOR YOURSELF (people noticed these, no machine can):'); [print('  ?', m['eyes']) for m in json.load(open(os.path.join(ROOT, 'engine', 'memory.json')))['list'] if 'eyes' in m]
print('\n' + ('Found things to fix, see ✗ above.' if bad else 'Nothing found. Now look at the sheet yourself.')); sys.exit(bool(bad))
