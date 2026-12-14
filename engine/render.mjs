// Comic-print renderer: serves a scene page + the engine, drives headless Chrome, pipes frames to ffmpeg.
// Usage:
//   node render.mjs <scene.html> <out.mp4> [--scale 0.5] [--from F] [--to F]     full or partial video
//   node render.mjs <scene.html> --stills 0,45,120 [--outdir dir]                 JPEG stills
//   node render.mjs <scene.html> --shots [--outdir dir]                           animatic: one still per shot + sheet.jpg
//   node render.mjs <scene.html> --check                                          spoken numbers vs numbers on screen (needs timing.json)
// Scene contract: window.READY === true, window.FRAMES (total), window.FPS (default 30), window.renderFrame(f), #stage 1080x1920.
// URL map: /engine/* = this folder, /three/* = node_modules/three, /fonts/SF.ttf = system SF font, /scene/* = the scene's folder.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
const ENGINE = path.dirname(new URL(import.meta.url).pathname);
const NM = process.env.COMIC_NODE_MODULES || path.join(ENGINE, 'node_modules');
const { default: puppeteer } = await import(path.join(NM, 'puppeteer-core/lib/esm/puppeteer/puppeteer-core.js'));
const FONT = fs.existsSync('/System/Library/Fonts/SFNS.ttf') ? '/System/Library/Fonts/SFNS.ttf' : path.join(ENGINE, 'fonts/SF.ttf');
const FFMPEG = fs.existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';

const args = process.argv.slice(2);
const scene = path.resolve(args[0]); const SCENE_DIR = path.dirname(scene);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const stills = opt('--stills'); const out = stills ? null : path.resolve(args[1]);
const scale = parseFloat(opt('--scale', '1'));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const route = (u) => {
  if (u === '/fonts/SF.ttf') return FONT;
  for (const [pre, root] of [['/engine/', ENGINE], ['/three/', path.join(NM, 'three')], ['/scene/', SCENE_DIR], ['/models/', path.join(ENGINE, '../models/files')]]) if (u.startsWith(pre)) { const p = path.join(root, u.slice(pre.length)); return p.startsWith(root) ? p : null; }
  return null;
};
const server = http.createServer((req, res) => {
  const p = route(decodeURIComponent(req.url.split('?')[0]));
  if (!p || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--force-color-profile=srgb'],
  defaultViewport: { width: 1080, height: 1920, deviceScaleFactor: scale },
});
try {
  const page = await browser.newPage();
  page.on('console', m => { const t = m.text(); if (!t.includes('Failed to load resource')) console.log('[page]', t); });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/scene/${path.basename(scene)}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.READY === true', { timeout: 120000 });
  const stage = await page.$('#stage');
  const total = await page.evaluate('window.FRAMES'); const fps = await page.evaluate('window.FPS || 30');
  if (args.includes('--check')) {
    // numbers: when the voice says a number, a number on screen at that moment must be the same one
    const T = JSON.parse(fs.readFileSync(path.join(SCENE_DIR, 'timing.json'), 'utf8'));
    // a number and the word after it: "2,000 GALLONS" -> ['2000', 'gallons']
    const pairs = (s) => [...s.matchAll(/(\d[\d,.]*)\s*([A-Za-z%]*)/g)].map(m => [m[1].replace(/[,.]+$/, '').replace(/,/g, ''), m[2].toLowerCase()]);
    const unit = (u) => u.replace(/s$/, '');
    let bad = 0;
    for (let i = 0; i < T.words.length; i++) {
      const [w, a, e] = T.words[i]; const p = pairs(w)[0]; if (!p) continue;
      const said = p[0], su = unit((T.words[i + 1] || [''])[0].toLowerCase().replace(/[^a-z%]/g, ''));
      const f = Math.min(total - 1, Math.round((e + 0.15) * fps));
      const onScreen = await page.evaluate(f => { globalThis.__shown = []; window.renderFrame(f); return globalThis.__shown; }, f);
      const nums = onScreen.flatMap(pairs);
      const same = nums.filter(([n, u]) => !u || unit(u) === su);
      const mark = !nums.length ? '·  nothing on screen' : same.some(([n]) => n === said) ? '✓' : same.length ? (bad++, `✗  screen shows ${onScreen.join(' | ')}`) : `·  other number on screen: ${onScreen.join(' | ')}`;
      console.log(`${(w + ' ' + su).padStart(16)} at ${e.toFixed(2)} s  ${mark}`);
    }
    console.log(bad ? `${bad} number(s) on screen differ from the voice` : 'numbers on screen match the voice');
    process.exitCode = bad ? 1 : 0;
  } else if (args.includes('--shots')) {
    // animatic: one still per shot (40 % into it), numbered, tiled into one sheet
    let shots = await page.evaluate('window.SHOTS || null');
    if (!shots) { const T = JSON.parse(fs.readFileSync(path.join(SCENE_DIR, 'timing.json'), 'utf8')); shots = T.cuts.slice(0, -1).map((t0, i) => ({ i, cue: T.cues?.[i] ?? '', t0, t1: T.cuts[i + 1] })); }
    const dir = path.resolve(opt('--outdir', path.join(SCENE_DIR, 'shots'))); fs.mkdirSync(dir, { recursive: true });
    for (const s of shots) {
      const f = Math.round((s.t0 + (s.t1 - s.t0) * 0.4) * fps);
      await page.evaluate((f, n) => { window.renderFrame(f); const g = document.querySelectorAll('#stage canvas')[1].getContext('2d');
        g.save(); g.font = '900 120px SF'; g.textBaseline = 'top'; g.lineWidth = 18; g.strokeStyle = '#000'; g.fillStyle = '#ffe14d'; g.strokeText(n, 40, 40); g.fillText(n, 40, 40); g.restore(); }, f, String(s.i + 1));
      await stage.screenshot({ path: path.join(dir, `s${String(s.i + 1).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 85 });
      console.log(`shot ${s.i + 1}  ${s.t0.toFixed(2)}-${s.t1.toFixed(2)} s  ${s.cue}`);
    }
    const cols = Math.min(6, shots.length), rows = Math.ceil(shots.length / cols), sheet = path.join(dir, 'sheet.jpg');
    const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(dir, 's%02d.jpg'), '-vf',
      `scale=270:480,tile=${cols}x${rows}:padding=6:color=black`, '-frames:v', '1', sheet], { stdio: 'inherit' });
    await new Promise(r => ff.on('close', r)); console.log('sheet ->', sheet);
  } else if (stills) {
    const dir = path.resolve(opt('--outdir', path.join(SCENE_DIR, 'stills'))); fs.mkdirSync(dir, { recursive: true });
    for (const f of stills.split(',').map(Number)) { await page.evaluate(f => window.renderFrame(f), f); await stage.screenshot({ path: path.join(dir, `f${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 88 }); }
    console.log('stills ->', dir);
  } else {
    const from = parseInt(opt('--from', '0')), to = parseInt(opt('--to', String(total)));
    const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', String(fps), '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = from; f < to; f++) {
      await page.evaluate(f => window.renderFrame(f), f);
      const buf = await stage.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((f - from) % 30 === 0) console.log(`frame ${f}/${to}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log('done', out);
  }
} finally { await browser.close(); server.close(); }
