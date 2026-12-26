// Comic-print renderer: serves a scene page + the engine, drives headless Chrome, pipes frames to ffmpeg.
// Usage:
//   node render.mjs <scene.html> <out.mp4> [--scale 0.5] [--from F] [--to F]     full or partial video
//   node render.mjs <scene.html> <out.mp4> --draft                                quick look: half size, 15 fps, no motion blur
//   node render.mjs <scene.html> --stills 0,45,120 [--outdir dir]                 JPEG stills
//   any mode + --gentle   runs in the background with pauses, about 2.5 times slower: the Mac stays usable
//   node render.mjs <scene.html> --shots [--outdir dir]                           animatic: one still per shot + sheet.jpg
//   node render.mjs <scene.html> --check                                          text on faces, safe zone, reading time, hidden heads, spoken numbers vs screen
//   node render.mjs <scene.html> --audit [--only 3,7]                             physics: arms, hands, props, bodies through things, feet
//                        writes audit.jpg (every defect in close-up) and contacts.jpg (every hand on a thing, to be looked at)
//   node render.mjs --memory                                                      does the audit still catch every mistake people once noticed (memory.json)
//   Full renders are made shot by shot: <out>.shots.json remembers the prints of every shot, and the next render into the same
//   file draws only the shots whose picture changed and glues them to the old ones without recompressing. A stopped render
//   continues where it stopped.  --changed = only say which shots changed;  --fresh = draw everything again
//   The full render runs the same audit first and does not start while anything is wrong. (--no-audit is for engine tests only.)
// Scene contract: window.READY === true, window.FRAMES (total), window.FPS (default 30), window.renderFrame(f), #stage 1080x1920.
// URL map: /engine/* = this folder, /three/* = node_modules/three, /fonts/SF.ttf = system SF font, /scene/* = the scene's folder.
import os from 'node:os';
import crypto from 'node:crypto';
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
const memory = args[0] === '--memory'; if (memory) args.splice(0, 1, path.join(ENGINE, '../scenes/_memory/index.html'), '--audit', '--scale', '0.35');
const scene = path.resolve(args[0]); const SCENE_DIR = path.dirname(scene);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const stills = opt('--stills'); const out = stills || !args[1] ? null : path.resolve(args[1]);
const draft = args.includes('--draft'), scale = parseFloat(opt('--scale', draft ? '0.5' : '1')), STEP = draft ? 2 : 1;
if (!fs.existsSync(scene)) { console.error('no scene at ' + scene); process.exit(1); }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const route = (u) => {
  if (u === '/fonts/SF.ttf') return FONT;
  for (const [pre, root] of [['/engine/', ENGINE], ['/three/', path.join(NM, 'three')], ['/scene/', SCENE_DIR], ['/scans/', path.join(ENGINE, '../models/files/_scans')], ['/models/', path.join(ENGINE, '../models/files')]]) if (u.startsWith(pre)) { const p = path.join(root, u.slice(pre.length)); return p.startsWith(root) ? p : null; }
  return null;
};
// a model the scene asks for that is in the catalog but not on the disk yet is downloaded right here, one at a time
const MODELS_DIR = path.join(ENGINE, '../models'), used = new Set(), tried = new Map(); let queue = Promise.resolve();
const CATALOG = new Map(JSON.parse(fs.readFileSync(path.join(MODELS_DIR, 'catalog.json'), 'utf8')).models.map(m => [m.id, m]));
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const fetchModel = (id) => { if (!tried.has(id)) tried.set(id, queue = queue.then(() => new Promise(ok => { console.log(`·  downloading the model ${id}${CATALOG.get(id).mb ? ` (${CATALOG.get(id).mb} MB)` : ''}`);
  const c = spawn(PY, [path.join(MODELS_DIR, '../scripts/get_models.py'), id], { stdio: ['ignore', 'inherit', 'inherit'] }); c.on('error', ok); c.on('exit', ok); }))); return tried.get(id); };
const fetchScan = (id) => { const k = 'scan ' + id; if (!tried.has(k)) tried.set(k, queue = queue.then(() => new Promise(ok => { console.log(`·  downloading the scanned surface ${id}`); const c = spawn(PY, [path.join(MODELS_DIR, '../scripts/get_scans.py'), id], { stdio: ['ignore', 'inherit', 'inherit'] }); c.on('error', ok); c.on('exit', ok); }))); return tried.get(k); };
const server = http.createServer(async (req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]), p = u === '/catalog.json' ? path.join(MODELS_DIR, 'catalog.json') : route(u), id = u.match(/^\/models\/([^/]+)\/scene\.gltf$/)?.[1];
  if (id && CATALOG.has(id)) { if (!fs.existsSync(p) && !args.includes('--no-download')) await fetchModel(id); if (fs.existsSync(p)) used.add(id); }
  const sc = u.match(/^\/scans\/([a-z0-9_]+)\/\w+\.jpg$/i)?.[1]; if (sc && !fs.existsSync(p) && !args.includes('--no-download')) await fetchScan(sc);
  if (!p || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  let data = null; for (let i = 0; i < 6 && !data; i++) try { data = await fs.promises.readFile(p); } catch (e) { if (i === 5) { console.log(`✗  cannot read ${p}: ${e.code}`); res.writeHead(500); return res.end(); } await new Promise(r => setTimeout(r, 500 * (i + 1))); }   // a file that iCloud moved off the disk comes back in a moment
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); res.end(data);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
// --gentle: leave the machine usable. macOS background priority, lowest nice, two encoder threads, and a rest after every
// frame 1.5 times as long as the frame took (the GPU has no priorities, only pauses help it).
const gentle = args.includes('--gentle');
if (gentle) { try { os.setPriority(19); } catch {} if (process.platform === 'darwin') spawn('taskpolicy', ['-b', '-p', String(process.pid)], { stdio: 'ignore' }); }
let t1 = Date.now(); const rest = async () => { if (!gentle) return; await new Promise(r => setTimeout(r, Math.min(3000, (Date.now() - t1) * 1.5))); t1 = Date.now(); };
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new', protocolTimeout: 1800000, timeout: 180000,
  args: chromeArgs(),
  defaultViewport: { width: 1080, height: 1920, deviceScaleFactor: scale },
});
try {
  const page = await browser.newPage();
  const noModel = new Set(); process.on('exit', () => { if (noModel.size) console.log(`·  ${noModel.size} 3D model(s) are not downloaded, simple objects stand in for them: python3 scripts/get_models.py ${noModel.size < 6 ? [...noModel].join(' ') : ''}`); });
  page.on('console', m => { const t = m.text(); const md = t.match(/^model (\S+) Error: fetch for /); if (md) { noModel.add(md[1]); return; } if (!t.includes('Failed to load resource')) console.log('[page]', t); });
  let broken = () => {}; const crash = new Promise((_, no) => { broken = no; }); crash.catch(() => {});
  page.on('pageerror', e => { console.log('[pageerror]', e.message); broken(new Error('the scene has an error, see above')); });
  if (out && !draft && !look && opt('--from') === undefined && opt('--to') === undefined) await page.evaluateOnNewDocument(fs.readFileSync(path.join(ENGINE, 'trace.js'), 'utf8'));
  await page.goto(`http://127.0.0.1:${port}/scene/${encodeURIComponent(path.basename(scene))}${look ? `?ids=${encodeURIComponent(look)}` : draft ? '?draft' : ''}`, { waitUntil: 'networkidle0', timeout: 1500000 });
  await Promise.race([page.waitForFunction('window.READY === true', { timeout: 1500000 }), crash]);   // slow machines need minutes to load the models; a broken scene stops at once
  const stage = await page.$('#stage');
  const total = await page.evaluate('window.FRAMES'); const fps = await page.evaluate('window.FPS || 30');
  /** the audit: { list, lines }. Heavy things (rays) every 5th frame, lengths and jumps on every frame; nothing is drawn. */
  const audit = async () => {
    const shots = await page.evaluate('window.SHOTS || []'), has = await page.evaluate('!!window.AUDIT'); if (!has) { console.log('·  this scene is not made with film(): no audit'); return []; }
    const only = opt('--only')?.split(',').map(n => +n - 1), list = [], acted = [], casts = new Map(), open = new Map(), touch = new Map(), GAP = 5, need = { arm: 3, jump: 1, cut: 3, loose: 4, reach: 6, sunk: 6, face: 6, through: 6, feet: 6, thick: 1, air: 1, edge: 14, wrist: 6, name: 1, look: 1, rain: 1, ghost: 1, label: 1, wire: 1 };
    for (let i = 0; i < shots.length; i++) { if (only && !only.includes(i)) continue; const a = Math.ceil(shots[i].t0 * fps - 1e-6), b = Math.min(total, Math.ceil(shots[i].t1 * fps - 1e-6));
      for (let f = a; f < b; f += 60) { const R = await page.evaluate((f, to, g) => { const r = []; for (; f < to; f++) { const d = f % g === 0, q = window.AUDIT(f, d); if (q.issues.length || q.contacts.length) r.push({ f, d, ...q }); } return r; }, f, Math.min(b, f + 60), GAP);
        for (const q of R) { for (const x of q.issues) { const key = [i, x.kind, x.who, x.msg.replace(/[\d.]+/g, '#')].join('|'), e = open.get(key); if (e && q.f - e.f1 <= GAP * 2) { e.f1 = q.f; const v = +(x.msg.match(/[\d.]+/)?.[0] ?? 0); if (v > e.v) Object.assign(e, { v, f: q.f, at: x.at, r: x.r, msg: x.msg }); } else { const n = { ...x, i, f: q.f, f0: q.f, f1: q.f, v: +(x.msg.match(/[\d.]+/)?.[0] ?? 0) }; open.set(key, n); list.push(n); } }
          for (const c of q.contacts) { const key = [i, c.who, c.s].join('|'), e = touch.get(key) ?? { ...c, i, fs: [] }; e.fs.push([q.f, c]); touch.set(key, e); } }
        await rest(); }
      for (const x of await page.evaluate(i => window.AUDIT_ACTS ? window.AUDIT_ACTS(i) : [], i)) acted.push({ ...x, i, f: a + x.n, f0: a + x.n, f1: a + x.n }); }
    const bad = [], allowed = []; for (const x of list) { if (x.f1 - x.f0 + (['arm', 'jump', 'cut'].includes(x.kind) ? 1 : GAP) < (x.kind === 'edge' && x.f1 >= Math.min(total, Math.ceil(shots[x.i].t1 * fps - 1e-6)) - GAP ? 1 : need[x.kind] ?? 1)) continue; /* a shot must not end on a face cut in two, however short */ const why = shots[x.i].ok?.[x.kind]; (why ? allowed : bad).push({ ...x, why }); }
    for (const x of acted) { const why = shots[x.i].ok?.[x.kind]; (why ? allowed : bad).push({ ...x, why }); }
    // can the face be read? Two real frames per shot: the white of the eyes tells how dark it is, burnt-out skin how bright
    for (let i = 0; i < shots.length; i++) { if (only && !only.includes(i)) continue; const seen = new Map(), pics = [];
      for (const k of [0.35, 0.8]) { const f = Math.min(total - 1, Math.round((shots[i].t0 + (shots[i].t1 - shots[i].t0) * k) * fps));
        const R = await page.evaluate((f) => { window.renderFrame(f); const a = document.querySelectorAll('#stage canvas')[0], q = a.width / 1080, o = document.createElement('canvas'); o.width = o.height = 48; const g = o.getContext('2d', { willReadFrequently: true });
          return (window.FACES ? window.FACES(true) : []).map(z => { const x0 = Math.max(0, z.x0), y0 = Math.max(0, z.y0), w = Math.min(1080, z.x1) - x0, h = Math.min(1920, z.y1) - y0; if (z.x1 - z.x0 < 70 || w < (z.x1 - z.x0) * 0.6 || h < (z.y1 - z.y0) * 0.6 || z.hidden >= 0.4) return null;
            g.drawImage(a, x0 * q, y0 * q, w * q, h * q, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data, l = []; let hot = 0; for (let n = 0; n < d.length; n += 4) { l.push((d[n] * 0.2126 + d[n + 1] * 0.7152 + d[n + 2] * 0.0722) / 255); if (Math.min(d[n], d[n + 1], d[n + 2]) > 249) hot++; } l.sort((p, q) => p - q);
            return { hero: z.hero, white: l[Math.floor(l.length * 0.94)], hot: hot / l.length, at: [(z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2], r: (z.x1 - z.x0) * 0.8 }; }).filter(Boolean); }, f);
        for (const z of R) { const e = seen.get(z.hero) ?? []; e.push({ ...z, f }); seen.set(z.hero, e); }
        pics.push(await page.evaluate((f) => { const a = document.querySelectorAll('#stage canvas')[0], o = document.createElement('canvas'); o.width = 54; o.height = 96; const g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(a, 0, 0, 54, 96); const d = g.getImageData(0, 0, 54, 96).data, l = []; for (let n = 0; n < d.length; n += 4) l.push((d[n] * 0.2126 + d[n + 1] * 0.7152 + d[n + 2] * 0.0722) / 255); l.sort((p, q) => p - q); return { f, mid: l[l.length >> 1], black: l.filter(v => v < 0.06).length / l.length, ...window.AUDIT_LOOK(f) }; }, f)); await rest(); }
      if (args.includes('--faces')) console.log(`·  shot ${i + 1}  picture ${pics.map(q => q.mid.toFixed(2) + '/' + q.black.toFixed(2)).join(' ')}  smooth ${pics.map(q => q.smooth.slice(0, 1).map(z => z.who + ' ' + z.share.toFixed(2)).join()).join(' | ')}`);
      { const put = (x) => { const why = shots[i].ok?.[x.kind]; (why ? allowed : bad).push({ ...x, i, why, r: x.r ?? 500 }); }, both = (g) => pics.length && pics.every(g), P = pics[0], span = { f: P?.f, f0: P?.f, f1: pics.at(-1)?.f };
        const DK = (await page.evaluate('!!window.RICHLOOK')) ? [0.24, 0.15] : [0.13, 0.55];   // black counts only in a dim picture: the ink of a face in close-up is black too. A rich film shows texture: measured against films that do
        if (both(q => q.light !== 'space' && (q.mid < DK[0] || (q.black > DK[1] && q.mid < 0.29)))) put({ ...span, kind: 'dark', who: 'the picture', at: [540, 960], msg: `is too dark to read: half of it is under ${Math.round(P.mid * 100)} % bright, ${Math.round(P.black * 100)} % is black (at least ${DK[0] * 100}, at most ${DK[1] * 100}): more soft light from the sky (fillK, F.rich.fill), paler lamps, lighter walls; exposure last` });
        if (both(q => q.smooth[0]?.share > 0.25)) put({ ...span, kind: 'smooth', who: P.smooth[0].who, at: P.smooth[0].at, msg: `${Math.round(P.smooth[0].share * 100)} % of the picture is one surface without a texture, it looks like soap: surface(kind) from cine.js` });
        for (const q of pics) for (const h of q.cast) if (!casts.has(h.hero)) casts.set(h.hero, { ...h, i, f: q.f }); }
      for (const [hero, e] of seen) { const dark = e.filter(z => z.white < 0.36), hot = e.filter(z => z.hot > 0.22), b = dark.length === e.length ? dark[0] : hot.length === e.length ? hot[0] : null; if (args.includes('--faces')) console.log(`·  shot ${i + 1}  hero ${hero}  white ${e.map(z => z.white.toFixed(2)).join(' ')}  burnt ${e.map(z => z.hot.toFixed(2)).join(' ')}`);
        if (!b) continue; const why = shots[i].ok?.light, x = { kind: 'light', who: `hero ${hero}`, i, f: b.f, f0: e[0].f, f1: e.at(-1).f, at: b.at, r: b.r, why, msg: dark.length === e.length ? `the face is too dark to read (the white of the eyes is ${Math.round(b.white * 100)} % bright, at least 36): put a lamp near it or turn the hero to the light` : `the face is burnt out (${Math.round(b.hot * 100)} % of it is pure white): less light or a lower exposure` }; (why ? allowed : bad).push(x); } }
    // heroes of the last films (cast.json next to their scene): a viewer knows them again
    if (casts.size && !only) { const born = (d) => { try { return fs.statSync(d).birthtimeMs; } catch { return 0; } }, up = path.dirname(SCENE_DIR), me = born(SCENE_DIR), old = []; const read = (f, name, when) => { try { old.push({ name, when, list: JSON.parse(fs.readFileSync(f, 'utf8')) }); } catch {} };
      for (const base of [up, path.dirname(up)]) for (const d of fs.existsSync(base) ? fs.readdirSync(base) : []) { const dir = path.join(base, d, base === up ? '' : path.basename(SCENE_DIR)); if (path.resolve(dir) !== SCENE_DIR && born(dir) && born(dir) < me && fs.existsSync(path.join(dir, 'cast.json'))) read(path.join(dir, 'cast.json'), d, born(dir)); }
      if (memory) read(path.join(SCENE_DIR, 'cast.before.json'), 'the last film', 0); else if (!SCENE_DIR.startsWith(path.resolve(ENGINE, '..'))) fs.writeFileSync(path.join(SCENE_DIR, 'cast.json'), JSON.stringify([...casts.values()].map(({ i, f, ...h }) => h)));
      const far = (a, b) => { if (!/^#\w{6}$/.test(a) || !/^#\w{6}$/.test(b)) return a === b ? 0 : 200; const p = (s) => [1, 3, 5].map(n => parseInt(s.slice(n, n + 2), 16)), q = p(b); return Math.hypot(...p(a).map((v, n) => v - q[n])); };
      for (const h of casts.values()) for (const o of old.sort((a, b) => b.when - a.when).slice(0, 3)) { const t = o.list.find(z => z.hair === h.hair && z.outfit === h.outfit && z.build === h.build && far(z.c[1], h.c[1]) < 70 && far(z.c[2], h.c[2]) < 70); if (!t) continue; const why = shots.map(s => s.ok?.twin).find(Boolean), x = { kind: 'twin', who: `hero ${h.hero}`, i: h.i, f: h.f, f0: h.f, f1: h.f, at: [540, 960], r: 450, why, msg: `the same ${h.hair} and ${h.outfit} in the same colours as in ${o.name}: another hair, outfit or colour` }; (why ? allowed : bad).push(x); break; } }
    if (memory) { const L = JSON.parse(fs.readFileSync(path.join(ENGINE, 'memory.json'), 'utf8')).list, tried = new Set(); let lost = 0;
      shots.forEach((s, i) => { const k = [...new Set(bad.filter(x => x.i === i).map(x => x.kind))], good = s.must ? k.includes(s.must) : !k.length; tried.add(s.cue); if (!good) lost++; console.log(`${good ? '✓' : '✗'} ${s.cue.padEnd(20)} ${s.must ? `must be caught as ${s.must}` : 'done right, must be clean'}${good ? '' : `: found ${k.join(', ') || 'nothing'}${s.must ? '' : ' - ' + bad.find(x => x.i === i).msg}`}`); });
      for (const m of L) if (m.kind && !tried.has(m.id)) { lost++; console.log(`✗ ${m.id}: no shot in scenes/_memory`); } console.log(lost ? `✗ ${lost} thing(s) the audit has forgotten` : `✓ all ${tried.size} remembered mistakes are still caught`); return Array(lost); }
    const line = (x) => `${(x.f0 / fps).toFixed(2)}-${((x.f1 + 1) / fps).toFixed(2)} s  shot ${x.i + 1}  ${x.kind.padEnd(7)} ${x.who}: ${x.msg}`;
    for (const x of allowed) console.log(`·  ${line(x)}  (allowed: ${x.why})`); for (const x of bad) console.log(`✗ ${line(x)}`);
    // close-ups: what is wrong, and every contact of a hand with a thing in the middle and at both ends of its time
    const crop = async (items, file) => { if (!items.length) { fs.rmSync(file, { force: true }); return; } const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-')); let n = 0, last = -1;
      for (const x of items.sort((p, q) => p.f - q.f)) { if (x.f !== last) await page.evaluate(f => window.renderFrame(f), x.f); last = x.f; const s = Math.round(Math.min(1080, Math.max(320, (x.r ?? 200) * 2.4))), cx = Math.min(1080 - s / 2, Math.max(s / 2, x.at[0])), cy = Math.min(1920 - s / 2, Math.max(s / 2, x.at[1]));
        const d = await page.evaluate((c, txt) => { const a = document.querySelectorAll('#stage canvas')[0], o = document.createElement('canvas'); o.width = o.height = 420; const g = o.getContext('2d'), k = a.width / 1080; g.drawImage(a, c[0] * k, c[1] * k, c[2] * k, c[2] * k, 0, 0, 420, 420); g.font = '700 24px SF'; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, 0, 420, 34); g.fillStyle = '#ffe14d'; g.fillText(txt, 8, 25); return o.toDataURL('image/jpeg', 0.9); }, [cx - s / 2, cy - s / 2, s], `${(x.f / fps).toFixed(2)}  sh${x.i + 1}  ${x.kind ?? x.who + ' ' + x.s}`);
        fs.writeFileSync(path.join(dir, `c${String(n++).padStart(3, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')); await rest(); }
      const cols = Math.min(5, n); const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(dir, 'c%03d.jpg'), '-vf', `tile=${cols}x${Math.ceil(n / cols)}:padding=6:color=black`, '-frames:v', '1', file], { stdio: 'inherit' }); await new Promise(r => ff.on('close', r)); fs.rmSync(dir, { recursive: true, force: true }); console.log(`   ${n} close-ups -> ${file}`); };
    if (bad.length) await crop(bad.slice(0, 40).map(x => ({ ...x })), path.join(SCENE_DIR, 'audit.jpg')); else fs.rmSync(path.join(SCENE_DIR, 'audit.jpg'), { force: true });
    if (args.includes('--audit')) { const it = []; for (const e of touch.values()) for (const k of e.fs.length > 6 ? [0.2, 0.8] : [0.5]) { const [f, c] = e.fs[Math.floor((e.fs.length - 1) * k)]; it.push({ ...c, i: e.i, f }); } await crop(it, path.join(SCENE_DIR, 'contacts.jpg')); }
    console.log(bad.length ? `✗ ${bad.length} defect(s): fix the shots, then run it again` : '✓ hands, props and bodies: clean'); return bad; };
  if (args.includes('--audit')) { process.exitCode = (await audit()).length ? 1 : 0; }
  else if (args.includes('--check')) {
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
    const whole = !draft && opt('--from') === undefined && opt('--to') === undefined && await page.evaluate('!!(window.PRINT && window.SHOTS)');
    const from = parseInt(opt('--from', '0')), to = parseInt(opt('--to', String(total)));
    if (!draft && !args.includes('--no-audit') && !args.includes('--changed') && opt('--from') === undefined && opt('--to') === undefined) { if ((await audit()).length) { console.log('The final render did not start. Fix what is marked ✗ (audit.jpg shows it), or allow it in the shot with the reason: ok: { feet: "why" }'); throw new Error('audit'); } }
    const rate = String(fps / STEP);
    /** frames a..b into one file; tick(frames done) after every frame */
    const encode = async (a, b, file, tick) => {
      const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', rate, '-c:v', draft ? 'mjpeg' : 'png', '-i', '-',
        ...(draft ? ['-vf', 'scale=in_range=full:out_range=tv'] : []),   // JPEG frames are full range: without this the draft comes out washed out
        '-c:v', 'libx264', '-preset', draft ? 'ultrafast' : 'slow', '-crf', draft ? '26' : '16', ...(gentle ? ['-threads', '2'] : []), '-pix_fmt', 'yuv420p', '-r', rate, '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
      for (let f = a; f < b; f += STEP) {
        await page.evaluate(f => window.renderFrame(f), f);
        const buf = await stage.screenshot(draft ? { type: 'jpeg', quality: 80, optimizeForSpeed: true } : { type: 'png', optimizeForSpeed: true });
        if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
        await rest(); tick();
      }
      ff.stdin.end(); if (await new Promise(r => ff.on('close', r))) throw new Error('ffmpeg could not write ' + file); };
    let t0 = Date.now(), n = Math.ceil((to - from) / STEP), i = 0;
    const tick = () => { if (++i % 30 === 0) { const s = (Date.now() - t0) / 1000; console.log(`frame ${i}/${n}  ${s.toFixed(0)}s, about ${(s / i * (n - i)).toFixed(0)}s left`); } };
    if (whole) await byShots(); else await encode(from, to, out, tick);
    async function byShots() {
      const run = (a) => new Promise((ok, no) => { const c = spawn(FFMPEG, ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' }); c.on('close', x => x ? no(new Error('ffmpeg failed')) : ok()); });
      const dice = fs.readdirSync(SCENE_DIR).filter(f => f.endsWith('.js') || f === path.basename(scene)).filter(f => fs.readFileSync(path.join(SCENE_DIR, f), 'utf8').includes('Math.random('));
      if (dice.length) console.log(`✗ Math.random() in ${dice.join(', ')}: the picture differs every time, so its shots are always drawn again. Use a seeded number`);
      const sha = (x) => crypto.createHash('sha1').update(x).digest('hex').slice(0, 16);
      const INDEX = out + '.shots.json', DIR = out + '.parts', list = (await page.evaluate('window.SHOTS')).map(s => ({ i: s.i, a: Math.ceil(s.t0 * fps - 1e-6), b: Math.min(total, Math.ceil(s.t1 * fps - 1e-6)) })).filter(s => s.b > s.a); list.at(-1).b = total;
      // the look of every shot depends on the post effects too, and the prints do not see them: their code is in the key
      const RICHF = ['rich.js', 'richstate.js', ...['water', 'glass', 'detail', 'pier', 'storm', 'rainy'].map(k => `kit/${k}.js`)], isRich = fs.readdirSync(SCENE_DIR).some(f => /\.(js|html)$/.test(f) && /rich:\s*true/.test(fs.readFileSync(path.join(SCENE_DIR, f), 'utf8')));   // the rich look has its own files: a change in them redraws only rich films
      const base = sha(fs.readFileSync(path.join(ENGINE, 'cine.js')) + (isRich ? RICHF.map(f => fs.readFileSync(path.join(ENGINE, f), 'utf8')).join('') : '') + `|${scale}|${fps}|slow16`);
      await page.evaluate(() => { window.PRINT(0); });   // the very first call only wakes things up
      for (const s of list) { s.p = []; for (let f = s.a; f < s.b; f += 30) { s.p.push(...await page.evaluate((f, to) => { const r = []; for (; f < to; f++) r.push(window.PRINT(f)); return r; }, f, Math.min(s.b, f + 30))); await rest(); } s.key = sha(base + s.p.join()); }
      const old = !args.includes('--fresh') && fs.existsSync(INDEX) && fs.existsSync(out) ? JSON.parse(fs.readFileSync(INDEX, 'utf8')) : null;
      const have = old && old.size === fs.statSync(out).size ? new Map(old.shots.map((s, j) => [s.key, j])) : new Map(), file = (s) => path.join(DIR, s.key + '.mp4');
      if (args.includes('--fresh')) fs.rmSync(DIR, { recursive: true, force: true });
      const todo = list.filter(s => !have.has(s.key) && !fs.existsSync(file(s))); n = todo.reduce((k, s) => k + s.b - s.a, 0);
      console.log(todo.length ? `·  ${todo.length} of ${list.length} shots to draw (${todo.map(s => s.i + 1).join(', ')}): ${n} of ${total} frames` : `·  nothing changed in ${list.length} shots`);
      // a shot drawn on its own must look as it does in the run of the film: nothing may stay on from the shots before it
      let left = 0; for (const s of list) for (const f of [s.a, s.b - 1]) if (await page.evaluate(f => window.PRINT(f), f) !== s.p[f - s.a]) {
        const what = await page.evaluate((f) => { const alone = [], run = []; window.PRINT(f, alone); for (let q = 0; q < f; q++) window.PRINT(q); window.PRINT(f, run); const n = new Map(); for (const [, v] of run) n.set(v, (n.get(v) ?? 0) + 1); return alone.filter(([, v]) => { const c = n.get(v) ?? 0; if (c) n.set(v, c - 1); return !c; }).map(q => q[0]).slice(0, 3).join(', '); }, f);
        console.log(`✗ shot ${s.i + 1} depends on the shots before it (frame ${f})${what ? ': ' + what : ''}. Set it in reset(), or hide it with visible = false`); left++; break; }
      if (args.includes('--changed')) return;
      if (left && !args.includes('--no-audit')) { console.log('The final render did not start.'); throw new Error('audit'); }
      if (!todo.length && old && have.size && old.shots.map(s => s.key).join() === list.map(s => s.key).join()) return;
      fs.mkdirSync(DIR, { recursive: true }); t0 = Date.now();
      for (const s of todo) { if (fs.existsSync(file(s))) continue;
        const tmp = path.join(DIR, 'now.mp4'); await encode(s.a, s.b, tmp, tick); fs.renameSync(tmp, file(s)); }
      // the shots that stay are cut out of the old film at their own key frames, nothing is compressed twice
      if (list.some(s => !fs.existsSync(file(s)))) { const cut = path.join(DIR, 'old'); fs.rmSync(cut, { recursive: true, force: true }); fs.mkdirSync(cut); let k = 0; const at = old.shots.slice(0, -1).map(s => k += s.n);
        await run(['-i', out, '-map', '0:v', '-c', 'copy', '-f', 'segment', ...(at.length ? ['-segment_frames', at.join()] : []), '-reset_timestamps', '1', path.join(cut, '%04d.mp4')]);
        for (const s of list) if (!fs.existsSync(file(s))) fs.copyFileSync(path.join(cut, String(have.get(s.key)).padStart(4, '0') + '.mp4'), file(s)); }
      const txt = path.join(DIR, 'list.txt'), made = path.join(DIR, 'film.mp4'); fs.writeFileSync(txt, list.map(s => `file '${s.key}.mp4'\nduration ${((s.b - s.a) / fps).toFixed(6)}`).join('\n') + '\n');
      await run(['-f', 'concat', '-safe', '0', '-i', txt, '-c', 'copy', '-video_track_timescale', '15360', '-movflags', '+faststart', made]);
      const got = await new Promise(r => { let o = ''; const c = spawn(FFMPEG, ['-hide_banner', '-i', made, '-map', '0:v', '-c', 'copy', '-f', 'null', '-'], { stdio: ['ignore', 'ignore', 'pipe'] }); c.stderr.on('data', d => o += d); c.on('close', () => r(+[...o.matchAll(/frame=\s*(\d+)/g)].at(-1)?.[1])); });
      if (got !== total) throw new Error(`the glued film has ${got} frames instead of ${total}; the shots are kept in ${DIR}`);
      fs.renameSync(made, out); fs.writeFileSync(INDEX, JSON.stringify({ size: fs.statSync(out).size, shots: list.map(s => ({ key: s.key, n: s.b - s.a })) })); fs.rmSync(DIR, { recursive: true, force: true });
    }
    if (!args.includes('--changed')) console.log(`done ${out}  (${i} frames drawn${i ? `, ${((Date.now() - t0) / i).toFixed(0)} ms each` : ''})`);
    // the names that must stand under the film: CC-BY asks for nothing else
    const by = [...used].map(id => CATALOG.get(id)).filter(m => m.license !== 'CC0').map(m => `${m.name} by ${m.author} (${m.license}) ${m.link}`);
    if (by.length && !args.includes('--changed')) { const cf = out.replace(/\.\w+$/, '') + '.credits.txt'; fs.writeFileSync(cf, '3D models:\n' + by.join('\n') + '\n'); console.log(`credits ${cf}  (${by.length} CC-BY models: paste it under the video)`); }
  }
} catch (e) { if (e.message !== 'audit') throw e; process.exitCode = 1;
} finally { await browser.close(); server.close(); }
