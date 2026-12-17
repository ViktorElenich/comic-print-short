#!/usr/bin/env node
// Is everything in place? Checks each part, prints the exact command that fixes it on this system, then renders one test frame.
//   node engine/doctor.mjs          check
//   node engine/doctor.mjs --fix    also install what needs no admin rights (npm and pip packages)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ENGINE, NM, chrome, chromeArgs, ffmpeg, font, which } from './platform.mjs';
const FIX = process.argv.includes('--fix'), P = process.platform, ROOT = path.join(ENGINE, '..');
const by = (mac, win, lin) => P === 'darwin' ? mac : P === 'win32' ? win : lin;
let bad = 0, soft = 0;
const ok = (n, s = '') => console.log(`  ok    ${n}${s ? '  ' + s : ''}`);
const no = (n, fix, must = true) => { must ? bad++ : soft++; console.log(`  ${must ? 'MISSING' : 'optional'}  ${n}\n          ${fix}`); };
const run = (c, a, o = {}) => spawnSync(c, a, { encoding: 'utf8', ...o });
console.log(`comic-print-short on ${P} ${os.release()}, ${(os.totalmem() / 2 ** 30).toFixed(0)} GB of memory\n\nNeeded`);

const nv = +process.versions.node.split('.')[0]; nv >= 18 ? ok('Node', process.version) : no('Node 18 or newer', 'https://nodejs.org');
let pk = ['three', 'puppeteer-core'].filter(p => !fs.existsSync(path.join(NM, p)));
if (pk.length && FIX) { console.log('  ...   npm install'); run(by('npm', 'npm.cmd', 'npm'), ['install', '--no-fund', '--no-audit'], { cwd: ENGINE, stdio: 'inherit', shell: P === 'win32' }); pk = pk.filter(p => !fs.existsSync(path.join(NM, p))); }
pk.length ? no('node packages: ' + pk.join(', '), 'cd engine && npm install') : ok('node packages', 'three ' + JSON.parse(fs.readFileSync(path.join(NM, 'three/package.json'))).version);
const C = chrome(); C ? ok('Chrome', C) : no('Google Chrome (or Edge, Chromium)', by('brew install --cask google-chrome', 'winget install Google.Chrome', 'sudo apt install chromium') + '   or set CHROME=/path/to/chrome');
const F = ffmpeg(); if (!F) no('ffmpeg', by('brew install ffmpeg', 'winget install Gyan.FFmpeg   (then open a new terminal)', 'sudo apt install ffmpeg'));
else /libx264/.test(run(F, ['-hide_banner', '-encoders']).stdout) ? ok('ffmpeg', F) : no('ffmpeg with libx264', 'this build cannot write H.264: install the full build');
const PY = [by('python3', 'python', 'python3'), 'python3', 'py'].find(p => which(p) && run(p, ['--version']).status === 0);
const has = (m) => run(PY, ['-c', `import importlib.util,sys; sys.exit(0 if importlib.util.find_spec("${m}") else 1)`]).status === 0;
const pip = (mods, name, must, why = '') => { let miss = mods.filter(([m]) => !has(m)); const cmd = `${PY} -m pip install ${miss.map(m => m[1]).join(' ')}`;
  if (miss.length && FIX && must) { console.log('  ...   ' + cmd); run(PY, ['-m', 'pip', 'install', ...miss.map(m => m[1])], { stdio: 'inherit' }); miss = mods.filter(([m]) => !has(m)); }
  miss.length ? no(name + why, cmd, must) : ok(name); };
if (!PY) no('Python 3', by('brew install python', 'winget install Python.Python.3.12', 'sudo apt install python3 python3-pip'));
else pip([['numpy', 'numpy'], ['scipy', 'scipy']], 'Python with numpy and scipy (music, sounds, mix)', true);
font() ? ok('font', path.basename(font())) : no('font', 'engine/fonts/Inter.ttf is gone: download the skill again');

console.log('\nFor a film with a voice');
if (PY) { pip([['whisper', 'openai-whisper']], 'Whisper (word times, shot cuts, subtitles)', false);
  const key = process.env.ELEVENLABS_API_KEY || fs.existsSync(path.join(os.homedir(), '.config/elevenlabs/key'));
  if (key) ok('ElevenLabs key'); else pip([['kokoro_onnx', 'kokoro-onnx'], ['soundfile', 'soundfile']], 'free voice (kokoro)', false, ', or set ELEVENLABS_API_KEY, or record your own voice'); }

console.log('\n3D models');
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'models/catalog.json'))).models.filter(m => m.core), files = path.join(ROOT, 'models/files');
const got = cat.filter(m => fs.existsSync(path.join(files, m.id, 'scene.gltf'))).length;
got === cat.length ? ok(`all ${got} models of the built-in worlds (the rest of the catalog downloads when a scene asks for it)`) : no(`${got} of ${cat.length} models are here; the others download the first time a scene needs them`, `${PY || 'python3'} scripts/get_models.py   (all at once, about 1 GB; most need a free Sketchfab token, see README)`, false);

if (!bad) {
  console.log('\nTest frame');
  const { default: puppeteer } = await import(pathToFileURL(path.join(NM, 'puppeteer-core/lib/esm/puppeteer/puppeteer-core.js')));
  const b = await puppeteer.launch({ executablePath: C, headless: 'new', args: chromeArgs() }).catch(e => (no('Chrome does not start', e.message.split('\n')[0]), null));
  if (b) { const pg = await b.newPage();
    const gl = await pg.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return null; const x = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); }); await b.close();
    if (!gl) no('WebGL 2 in headless Chrome', by('update Chrome', 'update Chrome and the graphics driver', 'try COMIC_ANGLE=swiftshader or COMIC_ANGLE=vulkan'));
    else { ok('WebGL', gl); if (/swiftshader|llvmpipe/i.test(gl)) console.log('          no graphics card in use: it renders, but slowly. Work with --draft and --shots.');
      const t = path.join(os.tmpdir(), 'comic-doctor'), t0 = Date.now();
      const r = run(process.execPath, [path.join(ENGINE, 'render.mjs'), path.join(ROOT, 'scenes/honey/index.html'), '--stills', '30', '--scale', '0.5', '--outdir', t]);
      fs.existsSync(path.join(t, 'f0030.jpg')) && !/pageerror/.test(r.stdout) ? ok('one frame of scenes/honey', `${((Date.now() - t0) / 1000).toFixed(0)} s -> ${path.join(t, 'f0030.jpg')}`) : no('test frame', (r.stdout + r.stderr).trim().split('\n').slice(-3).join('\n          ')); } }
}
console.log(bad ? `\n${bad} thing(s) to fix${FIX ? '' : '. Try: node engine/doctor.mjs --fix'}` : `\nReady.${soft ? ` ${soft} optional part(s) missing.` : ''} Next: the "First film in 15 minutes" part of README.md`);
process.exitCode = bad ? 1 : 0;
