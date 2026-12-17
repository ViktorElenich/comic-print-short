// Comic-print renderer: serves a scene page + the engine, drives headless Chrome, pipes frames to ffmpeg.
// Usage:
//   node render.mjs <scene.html> <out.mp4> [--scale 0.5] [--from F] [--to F]     full or partial video
//   node render.mjs <scene.html> <out.mp4> --draft                                quick look: half size, 15 fps, no motion blur
//   node render.mjs <scene.html> --stills 0,45,120 [--outdir dir]                 JPEG stills
//   any mode + --gentle   runs in the background with pauses, about 2.5 times slower: the Mac stays usable
//   node render.mjs <scene.html> --shots [--outdir dir]                           animatic: one still per shot + sheet.jpg
//   node render.mjs <scene.html> --check                                          text on faces, safe zone, reading time, hidden heads, spoken numbers vs screen
// Scene contract: window.READY === true, window.FRAMES (total), window.FPS (default 30), window.renderFrame(f), #stage 1080x1920.
// URL map: /engine/* = this folder, /three/* = node_modules/three, /fonts/SF.ttf = system SF font, /scene/* = the scene's folder.
import os from 'node:os';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ENGINE, NM, chrome, chromeArgs, ffmpeg, font } from './platform.mjs';
const FONT = font(), FFMPEG = ffmpeg(), CHROME = chrome();
if (!CHROME || !FFMPEG || !fs.existsSync(path.join(NM, 'puppeteer-core'))) { console.error('Something is missing (Chrome, ffmpeg or the node packages). Run: node engine/doctor.mjs'); process.exit(1); }
const { default: puppeteer } = await import(pathToFileURL(path.join(NM, 'puppeteer-core/lib/esm/puppeteer/puppeteer-core.js')));

const args = process.argv.slice(2);
// --look horse,rat out.jpg : a sheet of models from the catalog (both sides, real size, a hero for scale)
const look = args[0] === '--look' ? args[1] : null; if (look) args.splice(0, 2, path.join(ENGINE, 'look.html'));
const scene = path.resolve(args[0]); const SCENE_DIR = path.dirname(scene);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const stills = opt('--stills'); const out = stills ? null : path.resolve(args[1]);
const draft = args.includes('--draft'), scale = parseFloat(opt('--scale', draft ? '0.5' : '1')), STEP = draft ? 2 : 1;
if (!fs.existsSync(scene)) { console.error('no scene at ' + scene); process.exit(1); }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const route = (u) => {
  if (u === '/fonts/SF.ttf') return FONT;
  for (const [pre, root] of [['/engine/', ENGINE], ['/three/', path.join(NM, 'three')], ['/scene/', SCENE_DIR], ['/models/', path.join(ENGINE, '../models/files')]]) if (u.startsWith(pre)) { const p = path.join(root, u.slice(pre.length)); return p.startsWith(root) ? p : null; }
  return null;
};
// a model the scene asks for that is in the catalog but not on the disk yet is downloaded right here, one at a time
const MODELS_DIR = path.join(ENGINE, '../models'), used = new Set(), tried = new Map(); let queue = Promise.resolve();
const CATALOG = new Map(JSON.parse(fs.readFileSync(path.join(MODELS_DIR, 'catalog.json'), 'utf8')).models.map(m => [m.id, m]));
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const fetchModel = (id) => { if (!tried.has(id)) tried.set(id, queue = queue.then(() => new Promise(ok => { console.log(`·  downloading the model ${id}${CATALOG.get(id).mb ? ` (${CATALOG.get(id).mb} MB)` : ''}`);
  const c = spawn(PY, [path.join(MODELS_DIR, '../scripts/get_models.py'), id], { stdio: ['ignore', 'inherit', 'inherit'] }); c.on('error', ok); c.on('exit', ok); }))); return tried.get(id); };
const server = http.createServer(async (req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]), p = u === '/catalog.json' ? path.join(MODELS_DIR, 'catalog.json') : route(u), id = u.match(/^\/models\/([^/]+)\/scene\.gltf$/)?.[1];
  if (id && CATALOG.has(id)) { if (!fs.existsSync(p) && !args.includes('--no-download')) await fetchModel(id); if (fs.existsSync(p)) used.add(id); }
  if (!p || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
// --gentle: leave the machine usable. macOS background priority, lowest nice, two encoder threads, and a rest after every
// frame 1.5 times as long as the frame took (the GPU has no priorities, only pauses help it).
const gentle = args.includes('--gentle');
if (gentle) { try { os.setPriority(19); } catch {} if (process.platform === 'darwin') spawn('taskpolicy', ['-b', '-p', String(process.pid)], { stdio: 'ignore' }); }
let t1 = Date.now(); const rest = async () => { if (!gentle) return; await new Promise(r => setTimeout(r, Math.min(3000, (Date.now() - t1) * 1.5))); t1 = Date.now(); };
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new', protocolTimeout: 1800000,
  args: chromeArgs(),
  defaultViewport: { width: 1080, height: 1920, deviceScaleFactor: scale },
});
try {
  const page = await browser.newPage();
  const noModel = new Set(); process.on('exit', () => { if (noModel.size) console.log(`·  ${noModel.size} 3D model(s) are not downloaded, simple objects stand in for them: python3 scripts/get_models.py ${noModel.size < 6 ? [...noModel].join(' ') : ''}`); });
  page.on('console', m => { const t = m.text(); const md = t.match(/^model (\S+) Error: fetch for /); if (md) { noModel.add(md[1]); return; } if (!t.includes('Failed to load resource')) console.log('[page]', t); });
  let broken = () => {}; const crash = new Promise((_, no) => { broken = no; }); crash.catch(() => {});
  page.on('pageerror', e => { console.log('[pageerror]', e.message); broken(new Error('the scene has an error, see above')); });
  await page.goto(`http://127.0.0.1:${port}/scene/${encodeURIComponent(path.basename(scene))}${look ? `?ids=${encodeURIComponent(look)}` : draft ? '?draft' : ''}`, { waitUntil: 'networkidle0', timeout: 1500000 });
  await Promise.race([page.waitForFunction('window.READY === true', { timeout: 1500000 }), crash]);   // slow machines need minutes to load the models; a broken scene stops at once
  const stage = await page.$('#stage');
  const total = await page.evaluate('window.FRAMES'); const fps = await page.evaluate('window.FPS || 30');
  if (args.includes('--check')) {
    // what a viewer would stumble on, frame by frame: text on faces, text outside the safe zone, too small or too quick to
    // read, heads cut off or hidden by the set, shots that are too long; then spoken numbers against numbers on screen
    const found = []; let cur = new Map();
    const say = (f, key, msg) => { const e = cur.get(key); if (e && f - e.f1 <= gap * 1.5) { e.f1 = f; return; } const n = { f0: f, f1: f, msg }; cur.set(key, n); found.push(n); };
    const gap = Math.max(1, Math.round(fps / 5)), shots = await page.evaluate('window.SHOTS || []'), spans = new Map();
    for (let f = 0; f < total; f += gap) {
      const deep = f % (gap * 3) === 0, sh = shots.findIndex(s => f / fps >= s.t0 && f / fps < s.t1);
      const R = await page.evaluate((f, deep) => { globalThis.__boxes = []; globalThis.__shown = []; window.renderFrame(f); return { boxes: globalThis.__boxes, faces: window.FACES ? window.FACES(deep) : [] }; }, f, deep);
      for (const b of R.boxes) {
        for (const q of R.faces) { const w = Math.min(b.x1, q.x1) - Math.max(b.x0, q.x0), h = Math.min(b.y1, q.y1) - Math.max(b.y0, q.y0);
          const k = w > 0 && h > 0 ? w * h / ((q.x1 - q.x0) * (q.y1 - q.y0)) : 0; if (k > 0.015) say(f, `face ${b.kind} ${q.hero}`, `${b.kind} "${b.text}" covers the face of hero ${q.hero} (${Math.round(k * 100)} %)`); }
        if (b.kind === 'subtitle') continue;
        const id = b.kind + '|' + (/\d/.test(b.text) ? b.kind : b.text) + '|' + sh, sp = spans.get(id) || { f0: f, text: b.text, kind: b.kind }; sp.f1 = f; sp.text = b.text; spans.set(id, sp);
        if (f - sp.f0 < gap * 2) continue;      // still popping in
        if (b.x0 < 50 || b.x1 > 1030 || b.y0 < 200 || b.y1 > 1600) say(f, 'safe ' + b.text, `${b.kind} "${b.text}" leaves the safe zone (x ${Math.round(b.x0)}-${Math.round(b.x1)}, y ${Math.round(b.y0)}-${Math.round(b.y1)}; keep 50-1030, 200-1600)`);
        if (b.size < 44) say(f, 'small ' + b.text, `${b.kind} "${b.text}" is small (${Math.round(b.size)} px; at least 44)`);
      }
      for (const q of R.faces) { const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2, big = q.x1 - q.x0 > 90;
        if (big && cx > -60 && cx < 1140 && cy > 0 && cy < 1920) { const v = Math.max(0, Math.min(1080, q.x1) - Math.max(0, q.x0)) * Math.max(0, Math.min(1920, q.y1) - Math.max(0, q.y0)) / ((q.x1 - q.x0) * (q.y1 - q.y0));
          if (v > 0.02 && v < 0.85) say(f, `cut ${q.hero}`, `the face of hero ${q.hero} is cut by the edge of the frame`); }
        if (deep && big && q.hidden >= 0.4) say(f, `hid ${q.hero}`, `something in the set hides the face of hero ${q.hero}`); }
    }
    for (const s of spans.values()) { const d = (s.f1 - s.f0 + gap) / fps, need = 0.35 + s.text.split(/\s+/).length * 0.22; if (d < need) found.push({ f0: s.f0, f1: s.f1, msg: `${s.kind} "${s.text}" stays ${d.toFixed(1)} s, too quick to read (needs about ${need.toFixed(1)} s)` }); }
    for (const s of shots) if (s.t1 - s.t0 > 4.5) found.push({ f0: s.t0 * fps, f1: s.t1 * fps, msg: `shot ${s.i + 1} lasts ${(s.t1 - s.t0).toFixed(1)} s: split it or turn the camera` });
    const keep = found.filter(x => x.f1 - x.f0 >= gap || !/cut by|hides/.test(x.msg)).sort((x, y) => x.f0 - y.f0);   // one sample of a passing edge is fine
    for (const x of keep) { const i = shots.findIndex(s => x.f0 / fps >= s.t0 - 1e-6 && x.f0 / fps < s.t1); console.log(`✗ ${(x.f0 / fps).toFixed(1)}-${(x.f1 / fps).toFixed(1)} s${i >= 0 ? `  shot ${i + 1}` : ''}  ${x.msg}`); }
    if (!keep.length) console.log('✓ text and faces: clean');
    const TP = path.join(SCENE_DIR, 'timing.json'); let bad = 0;
    const T = fs.existsSync(TP) ? JSON.parse(fs.readFileSync(TP, 'utf8')) : { words: [] };
    // a number and the word after it: "2,000 GALLONS" -> ['2000', 'gallons']
    const pairs = (s) => [...s.matchAll(/(\d[\d,.]*)\s*([A-Za-z%]*)/g)].map(m => [m[1].replace(/[,.]+$/, '').replace(/,/g, ''), m[2].toLowerCase()]);
    const unit = (u) => u.replace(/s$/, '');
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
    console.log(bad ? `✗ ${bad} number(s) on screen differ from the voice` : '✓ numbers on screen match the voice');
    process.exitCode = bad || keep.length ? 1 : 0;
  } else if (look || args.includes('--shots')) {
    // animatic: one still per shot (40 % into it), numbered, tiled into one sheet
    let shots = await page.evaluate('window.SHOTS || null');
    if (!shots) { const T = JSON.parse(fs.readFileSync(path.join(SCENE_DIR, 'timing.json'), 'utf8')); shots = T.cuts.slice(0, -1).map((t0, i) => ({ i, cue: T.cues?.[i] ?? '', t0, t1: T.cuts[i + 1] })); }
    const dir = look ? fs.mkdtempSync(path.join(os.tmpdir(), 'look-')) : path.resolve(opt('--outdir', path.join(SCENE_DIR, 'shots'))); fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (/^s\d+\.jpg$/.test(f)) fs.unlinkSync(path.join(dir, f));   // stills of an older cut would land in the sheet
    for (const s of shots) {
      const f = Math.round((s.t0 + (s.t1 - s.t0) * 0.4) * fps);
      await page.evaluate((f, n) => { window.renderFrame(f); const g = document.querySelectorAll('#stage canvas')[1].getContext('2d');
        g.save(); g.font = '900 120px SF'; g.textBaseline = 'top'; g.lineWidth = 18; g.strokeStyle = '#000'; g.fillStyle = '#ffe14d'; g.strokeText(n, 40, 40); g.fillText(n, 40, 40); g.restore(); }, f, String(s.i + 1));
      await stage.screenshot({ path: path.join(dir, `s${String(s.i + 1).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 85 });
      await rest(); console.log(`shot ${s.i + 1}  ${s.t0.toFixed(2)}-${s.t1.toFixed(2)} s  ${s.cue}`);
    }
    const cols = Math.min(6, shots.length), rows = Math.ceil(shots.length / cols), sheet = look ? path.resolve(args[1]) : path.join(dir, 'sheet.jpg');
    const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(dir, 's%02d.jpg'), '-vf',
      `scale=270:480,tile=${cols}x${rows}:padding=6:color=black`, '-frames:v', '1', sheet], { stdio: 'inherit' });
    await new Promise(r => ff.on('close', r)); if (look) fs.rmSync(dir, { recursive: true, force: true }); console.log('sheet ->', sheet);
  } else if (stills) {
    const dir = path.resolve(opt('--outdir', path.join(SCENE_DIR, 'stills'))); fs.mkdirSync(dir, { recursive: true });
    for (const f of stills.split(',').map(Number)) { await page.evaluate(f => window.renderFrame(f), f); await stage.screenshot({ path: path.join(dir, `f${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 88 }); await rest(); }
    console.log('stills ->', dir);
  } else {
    const from = parseInt(opt('--from', '0')), to = parseInt(opt('--to', String(total)));
    const rate = String(fps / STEP);
    const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', rate, '-c:v', draft ? 'mjpeg' : 'png', '-i', '-',
      ...(draft ? ['-vf', 'scale=in_range=full:out_range=tv'] : []),   // JPEG frames are full range: without this the draft comes out washed out
      '-c:v', 'libx264', '-preset', draft ? 'ultrafast' : 'slow', '-crf', draft ? '26' : '16', ...(gentle ? ['-threads', '2'] : []), '-pix_fmt', 'yuv420p', '-r', rate, '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now(), n = Math.ceil((to - from) / STEP);
    for (let i = 0; i < n; i++) {
      const f = from + i * STEP;
      await page.evaluate(f => window.renderFrame(f), f);
      const buf = await stage.screenshot(draft ? { type: 'jpeg', quality: 80, optimizeForSpeed: true } : { type: 'png', optimizeForSpeed: true });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      await rest();
      if (i % 30 === 29) { const s = (Date.now() - t0) / 1000; console.log(`frame ${f}/${to}  ${s.toFixed(0)}s, about ${(s / (i + 1) * (n - i - 1)).toFixed(0)}s left`); }
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(`done ${out}  (${n} frames, ${((Date.now() - t0) / n).toFixed(0)} ms each)`);
    // the names that must stand under the film: CC-BY asks for nothing else
    const by = [...used].map(id => CATALOG.get(id)).filter(m => m.license !== 'CC0').map(m => `${m.name} by ${m.author} (${m.license}) ${m.link}`);
    if (by.length) { const cf = out.replace(/\.\w+$/, '') + '.credits.txt'; fs.writeFileSync(cf, '3D models:\n' + by.join('\n') + '\n'); console.log(`credits ${cf}  (${by.length} CC-BY models: paste it under the video)`); }
  }
} finally { await browser.close(); server.close(); }
