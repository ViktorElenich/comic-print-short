// film.js: the frame of every look-v2 film, so a scene file only holds its world and its shots.
//
//   const F = await film({ fov: 30, light: ['day', 'night'] });       // renderer, scene, cam, g2, timing, lights
//   const { THREE, scene, cam } = F;
//   ... build the world, heroes (F.people(...)) ...
//   F.run([
//     { cue: 'He filled the railway', light: 'day', shot: (lt, len, k) => { F.move(k, [p0], [p1], [look0], [look1]); return { focus: 8, coc: 4 }; } },
//     ...
//   ], { reset(t) {...}, update(t, lt, s) {...}, overlay(g2, t, s) {...} });
//
// Timing: shots take their cuts from scene/timing.json (audio/voice.py, one cut per line of cues.txt).
// Without a voice yet, each shot lasts its `len` (default 2.2 s), so the film renders as an animatic from day one.
// Every shot function gets lt (seconds into the shot), len (its length) and k = lt / len.
import { relight, lampsOf } from './kit/herolight.js';
import { THREE, cineSetup, sky, sunLight, cinePost, W, H } from './cine.js';
import { loadTiming, wordSubs } from './timing.js';
import { io, lerp } from './anim.js';
import { loadCloth } from './cloth.js';
import { auditor } from './audit.js';
import { printer } from './print.js';
import { rich as richLook, setKnobs } from './rich.js';

// light presets measured on approved films (rail day / storm night, gas station noon); golden is a starting point
export const LIGHTS = {
  day: { exposure: 3.0, fog: ['#dfe4ea', 250, 2600],
    sky: { top: '#2a66d0', mid: '#7aa8e6', hor: '#f3e6d2', ground: '#6a7a60', sunDir: [-0.45, 0.34, 0.83], sunCol: '#ffe6c0', sunSize: 0.0012, sunGlow: 1.0, cover: 0.5, cloudScale: 0.9, cloudLit: '#fff8ee', cloudShade: '#98a2c0', envK: 1.25 },
    sun: { dir: [-0.45, 0.34, 0.83], color: '#ffe9cc', k: 4.4, fill: '#b9d2f5', fillK: 1.4, groundCol: '#6a7a50', size: 16, soft: 4 }, tint: [0.95, 0.92, 0.95] },
  noon: { exposure: 3.2, fog: ['#e4ecf4', 200, 2200],
    sky: { top: '#2a6fe0', mid: '#79acef', hor: '#eaf1f6', ground: '#8a7060', sunDir: [0.5, 0.62, 0.6], sunCol: '#fff1d8', sunSize: 0.0012, sunGlow: 1.0, cover: 0.48, cloudScale: 0.8, cloudLit: '#ffffff', cloudShade: '#9aa8c8', envK: 1.25 },
    sun: { dir: [0.5, 0.62, 0.6], color: '#fff0d8', k: 4.2, fill: '#b9d2f5', fillK: 1.5, groundCol: '#9a7050', size: 14, soft: 4 }, tint: [0.95, 0.93, 0.95] },
  golden: { exposure: 2.6, fog: ['#f3d9c4', 170, 2000],
    sky: { top: '#2f62b8', mid: '#86a8dc', hor: '#ffc48c', ground: '#5a6070', sunDir: [-0.6, 0.14, 0.78], sunCol: '#ffb870', sunSize: 0.0016, sunGlow: 1.2, cover: 0.46, cloudScale: 0.9, cloudLit: '#ffd9bc', cloudShade: '#8a84a8', envK: 1.2 },
    sun: { dir: [-0.6, 0.24, 0.76], color: '#ffd0a0', k: 4.2, fill: '#a4bcee', fillK: 1.5, groundCol: '#6a6064', size: 16, soft: 4 }, tint: [1.0, 0.93, 0.88] },
  // inside a room: daylight through the window, warm fill; walls do the rest
  indoor: { exposure: 2.7, fog: ['#e8e0d4', 60, 400],
    sky: { top: '#3a78d8', mid: '#88b6ee', hor: '#f2ead8', ground: '#7a7060', sunDir: [0.35, 0.5, -0.8], sunCol: '#fff0d8', sunSize: 0.001, sunGlow: 0.8, cover: 0.4, cloudScale: 0.9, cloudLit: '#ffffff', cloudShade: '#a8b0c8', envK: 1.0 },
    sun: { dir: [0.35, 0.55, 0.75], color: '#ffe8c8', k: 3.0, fill: '#ffe6cc', fillK: 1.9, groundCol: '#8a7058', size: 14, soft: 5 }, tint: [0.97, 0.94, 0.92] },
  // open space: black sky with stars, one hard white sun, almost no fill
  space: { exposure: 2.6, fog: ['#000000', 4000, 9000],
    sky: { top: '#000004', mid: '#02030a', hor: '#060814', ground: '#000000', sunDir: [0.6, 0.3, 0.74], sunCol: '#fff6e8', sunSize: 0.002, sunGlow: 0.5, cover: 0.0, cloudScale: 1, cloudLit: '#000000', cloudShade: '#000000', stars: 1.4, envK: 0.45 },
    sun: { dir: [0.6, 0.62, 0.5], color: '#f4f6ff', k: 9.5, fill: '#5a74b0', fillK: 0.7, groundCol: '#1a1c24', size: 16, soft: 2 }, tint: [0.92, 0.92, 0.98] },
  // rain, storm, blue hour: a pale even sky carries the picture, lamps are only accents (use it instead of night in rich films)
  rainy: { exposure: 3.6, fog: ['#5c6c84', 16, 160],
    sky: { top: '#4a5a74', mid: '#66788f', hor: '#8294a8', ground: '#4a4c52', sunDir: [0.35, 0.8, 0.5], sunCol: '#d8e0ff', sunSize: 0.0005, sunGlow: 0.2, cover: 1, cloudScale: 1.1, cloudLit: '#8c9cb2', cloudShade: '#46566a', envK: 1.0 },
    sun: { dir: [0.35, 0.8, 0.5], color: '#c4d2e6', k: 2.2, fill: '#b4c4d8', fillK: 4.0, groundCol: '#74727a', size: 16, soft: 12 }, tint: [0.84, 0.86, 0.92] },
  night: { exposure: 3.4, fog: ['#1c2434', 30, 420],
    sky: { top: '#0a1228', mid: '#1a2846', hor: '#46526e', ground: '#20242c', sunDir: [0.35, 0.45, -0.82], sunCol: '#d8e0ff', sunSize: 0.0005, sunGlow: 0.5, cover: 0.86, cloudScale: 1.1, cloudLit: '#6a7898', cloudShade: '#121828', envK: 1.0 },
    sun: { dir: [-0.3, 0.55, 0.78], color: '#aabcf0', k: 1.6, fill: '#3a4a78', fillK: 0.9, groundCol: '#1a1c22', size: 16, soft: 4 }, tint: [0.5, 0.56, 0.78] },
};

// the same night for a rich film: the moonlit sky fills the shadows, so that texture can be read; a scene that has set LIGHTS.night itself keeps its own
const NIGHT0 = JSON.stringify(LIGHTS.night), RICHNIGHT = { ...LIGHTS.night, exposure: 4.0, fog: ['#2c3850', 30, 420], sky: { ...LIGHTS.night.sky, top: '#16223e', mid: '#2c3e62', hor: '#64749a', ground: '#343a46', envK: 1.2 }, sun: { ...LIGHTS.night.sun, color: '#b8c8f0', k: 2.2, fill: '#8fa2cc', fillK: 2.8, groundCol: '#4a4e5c' }, tint: [0.6, 0.66, 0.84] };

export async function film({ fov = 30, tone = 'neutral', light = ['day'], post = {}, len = 2.2, subs = true, heroLight = false, alive = false, detail = false, rich = false } = {}) {
  const lightOf = (n) => rich && n === 'night' && JSON.stringify(LIGHTS.night) === NIGHT0 ? RICHNIGHT : LIGHTS[n], exposure = lightOf(light[0]).exposure;
  const { renderer, scene, cam, g2 } = cineSetup({ exposure, fov, tone });
  await document.fonts.load('900 60px SF');
  const X = rich ? richLook(renderer, scene, cam, rich === true ? {} : rich) : null;   // before anything is built: the kits ask RICH.on
  if (detail) await loadCloth();
  const T = await loadTiming();
  scene.fog = new THREE.Fog('#dfe4ea', 250, 2600);
  const L = {};
  for (const name of light) { const p = lightOf(name); const s = sky(renderer, scene, p.sky); const sun = sunLight(scene, p.sun); L[name] = { ...p, cfg: p.sun, s, sun }; }
  const PEOPLE = [];
  let cur = null, flashK = 0;
  const F = {
    THREE, renderer, scene, cam, g2, T, W, H, LIGHTS: L, PEOPLE, rich: X,
    /** register hero cards so they get the light's tint, are hidden between shots and skip AO */
    people(...hs) { for (const h of hs) { h.mesh.userData.noAO = true; if (h.shadow) h.shadow.visible = false; PEOPLE.push(h); if (heroLight) h.light(); h.alive = alive; h.detail = detail; h.rich = !!X; } return hs; },
    /** switch light preset; f = extra flash (lightning) 0..1 */
    mood(name, f = 0) {
      const p = L[name];
      if (cur !== name) { cur = name;
        for (const [n, q] of Object.entries(L)) { q.s.dome.visible = n === name; q.sun.visible = q.sun.hemi.visible = q.sun.target.visible = n === name; }
        scene.environment = p.s.env; renderer.toneMappingExposure = p.exposure;
        scene.fog.color.set(p.fog[0]); const hz = F.haze ?? 1; scene.fog.near = p.fog[1] * hz; scene.fog.far = p.fog[2] * hz; }
      p.sun.hemi.intensity = p.cfg.fillK; p.sun.intensity = p.cfg.k; flashK = f;
      if (f) { p.sun.hemi.intensity += f * 5; p.sun.intensity += f * 6; p.s.u.k.value = 1 + f * 2.5; } else p.s.u.k.value = 1;
      const tn = p.tint; PEOPLE.forEach(h => h.mesh.material.emissive.setRGB(...tn.map(v => Math.min(1, v + f * 0.4))));
      return p;
    },
    /** camera at p looking at l; push 0..1 slides the camera toward the target */
    look(p, l, push = 0) { p = p.map((v, i) => v + (l[i] - v) * push); cam.position.set(...p); cam.lookAt(...l); cam.updateMatrixWorld(); },
    /** eased move over the shot: k = lt/len from the shot. Positions and targets are [x,y,z]. */
    move(k, p0, p1, l0, l1 = l0, ease = io) { const e = ease(Math.min(1, Math.max(0, k))); F.look(p0.map((v, i) => lerp(v, p1[i], e)), l0.map((v, i) => lerp(v, l1[i], e))); },
    /** orbit around c: radius r, height h, angle from a0 to a1 (degrees, 0 = +z side) */
    orbit(k, c, r, a0, a1, h = 1.6, lookY = c[1]) { const a = lerp(a0, a1, io(Math.min(1, Math.max(0, k)))) * Math.PI / 180; F.look([c[0] + Math.sin(a) * r, h, c[2] + Math.cos(a) * r], [c[0], lookY, c[2]]); },
    /** focus distance to a point or object (for the returned { focus, coc }) */
    dist(p) { const v = p.isObject3D ? p.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(...p); return cam.position.distanceTo(v); },
    run(shots, { reset = () => {}, update = () => {}, overlay = () => {}, grade, blur, bloom, camera: rig, knobs } = {}) {
      if (X && knobs) X.knobs = knobs;
      let C;
      if (T && T.cuts && T.cuts.length === shots.length + 1) C = T.cuts;
      else {
        if (T && T.cuts) console.log(`film: timing.json has ${T.cuts.length - 1} cuts but the film has ${shots.length} shots; using shot lengths`);
        C = [0]; for (const s of shots) C.push(+(C.at(-1) + (s.len ?? len)).toFixed(3));
      }
      F.C = C; if (rig) { rig.reset(); rig.review(C.at(-1)).forEach(q => console.log(`camera: ${q.t.toFixed(1)} s, ${q.msg}`)); } window.FPS = 30; window.RICHLOOK = !!X; window.FRAMES = Math.round(C.at(-1) * 30);
      let S = { focus: 10, coc: 0 }, idx = 0;
      const shotAt = (t) => { let i = C.findIndex((c, j) => j < shots.length && t >= c && t < C[j + 1]); return t < 0 ? 0 : i < 0 ? shots.length - 1 : i; };
      const setTime = (t) => {
        idx = shotAt(t); const s = shots[idx], lt = t - C[idx], ln = C[idx + 1] - C[idx];
        globalThis.__film = { T, t, cam };   // life() reads the voice here
        if (X) X.before(t);
        PEOPLE.forEach(h => { if (h.contact) h.contact.visible = false; if (h.loose) { h.loose.visible = false; h.loose = null; } h.hit = undefined; h.group.visible = false; h.group.rotation.z = 0; h.body = null; h.mesh.position.y = 0; });
        reset(t, idx);
        F.mood(s.light ?? light[0], s.flash ? s.flash(lt, t) : 0);
        const R0 = rig ? rig(t) : null; S = { ...(R0 ?? S), ...(s.shot(lt, ln, lt / ln, t) || {}) };   // one path (kit/camera.js) sets the camera before anyone turns to it
        update(t, lt, idx); PEOPLE.forEach(h => h.fit?.(cam, H));
        const p = L[cur]; if (X) X.after(t, cur, p, flashK); if (heroLight) { scene.updateMatrixWorld(); /* the shadows on the floor need the things where they stand now */ const lamps = lampsOf(scene); PEOPLE.forEach(h => { if (h.group.visible && relight(h, p, lamps, scene)) h.fit?.(cam, H); }); /* the light changed sides: drawn again, so fitted again */ } p.s.follow(cam); p.s.u.time.value = t; p.sun.fit([cam.position.x, 0, cam.position.z - 6], p.cfg.size ?? 16);
      };
      // motion blur stays inside its own shot: at a cut the shutter must not catch the neighbour
      let on = 0; const inShot = (t) => setTime(Math.min(Math.max(t, C[on]), C[on + 1] - 1e-6));
      if (X) { const eye = new THREE.Vector3(), dir = new THREE.Vector3();   // every light is measured once, at a fixed second, so no frame depends on the order of drawing
        scene.updateMatrixWorld(true); X.bakes.forEach(f => f(renderer)); for (const name of new Set(shots.map(s => s.light ?? light[0]))) { const i = shots.findIndex(s => (s.light ?? light[0]) === name); setTime(X.bakeAt[name] ?? (C[i] + C[i + 1]) / 2); setKnobs({}); if (!X.box) { cam.getWorldDirection(dir); eye.copy(cam.position).addScaledVector(dir, Math.min(9, S.focus || 6)); X.area([eye.x, Math.max(eye.y, 2.6), eye.z]); }
          const off = []; scene.traverse(o => { if (o.visible && (o.userData.heroCard || o.userData.noBake)) { off.push(o); o.visible = false; } }); scene.updateMatrixWorld(true); X.bounce.bake(name, { box: X.box, sky: L[name].s, sun: L[name].sun, lampsOn: X.lampsOn }); off.forEach(o => o.visible = true); } }
      const P = cinePost(renderer, scene, cam, inShot, { rich: X, blur: blur ?? [6, 0.4], bloom: bloom ?? [0.3, 0.4, 1.3],
        grade: grade ?? { sat: 1.12, con: 1.1, split: 0.04, vig: 0.2, shadowTint: '#4a5a90', hiTint: '#fff4e6' }, ...post });
      F.post = P;
      const G0 = X && Object.fromEntries(Object.entries({ sat: 1, con: 1, split: 0, vig: 0, lift: 0.015 }).map(([k, v]) => [k, [v, P.grade[k].value]])), B0 = P.bloom.strength;
      window.renderFrame = (f) => {
        const t = f / 30; on = shotAt(t); setTime(t); const fk = X ? X.K.focus.value : 1; if (X) { for (const [k, [a, b]] of Object.entries(G0)) P.grade[k].value = lerp(a, b, X.K.colour.value); P.bloom.strength = B0 * X.K.glow.value; P.grade.open.value = X.open; }
        P.dof.set(S.focus, (S.coc ?? 0) * fk, (S.coc ?? 0) * 1.6 * fk, 1.4); P.render(t);
        overlays(t);
      };
      const overlays = (t) => { g2.clearRect(0, 0, W, H); overlay(g2, t, idx, t - C[idx]); if (subs && T && T.words) wordSubs(g2, t, T.words); };
      // fingerprint of a frame (print.js), nothing is drawn: render.mjs draws again only the shots whose prints changed
      const still = (g) => Object.fromEntries(Object.entries(g).filter(([k]) => !/^(t|time|uTime|tDiffuse)$/.test(k)).map(([k, u]) => [k, u?.value]));
      const PR = printer({ scene, cam, g2, extra: () => ({ S: [S.focus, S.coc ?? 0], e: renderer.toneMappingExposure, o: JSON.stringify([blur, bloom, post]), g: still(P.grade), ...(X ? { x: X.state(), xt: idx } : {}), b: [P.bloom.strength, P.bloom.radius, P.bloom.threshold] }) });
      if (PR) window.PRINT = (f, why) => { setTime(f / 30); overlays(f / 30); return PR(why); };   // why = [] collects [thing, number] pairs
      // faces on screen after renderFrame: eyes-to-mouth box in pixels, share of it hidden by the set; for render.mjs --check
      const RC = new THREE.Raycaster();
      window.FACES = (deep = true) => PEOPLE.filter(h => h.group.visible).map((h) => {
        const pr = (x, y) => { const v = new THREE.Vector3(...h.d2w(x, y)).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; };
        const a = pr(175, 175), b = pr(425, 400); if (a[2] > 1 || b[2] > 1) return null;
        const r = { hero: PEOPLE.indexOf(h) + 1, x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]), hidden: 0 };
        if (deep && r.x1 > 0 && r.x0 < W && r.y1 > 0 && r.y0 < H) for (const [x, y] of [[238, 250], [362, 250], [300, 365], [200, 330], [400, 330]]) {
          const p = new THREE.Vector3(...h.d2w(x, y)), d = p.clone().sub(cam.position), L = d.length(); RC.set(cam.position, d.normalize()); RC.near = 0.1; RC.far = L - 0.2; RC.camera = cam;
          const hit = RC.intersectObjects(scene.children, true).some(q => { let o = q.object, vis = true; for (let n = o; n; n = n.parent) { if (!n.visible || PEOPLE.some(z => z.group === n)) vis = false; } const m = [].concat(o.material)[0]; return vis && o.isMesh && !o.userData.glassy && !o.isInstancedMesh && m && !(m.transparent && (m.opacity ?? 1) < 0.95) && !m.alphaTest && m.depthWrite !== false; });
          if (hit) r.hidden += 0.2; }
        return r; }).filter(Boolean);
      // physics of the frame (audit.js), without drawing it: hands, props, bodies, feet; for render.mjs --audit
      const AU = auditor({ scene, cam, PEOPLE });
      window.AUDIT = (f, deep) => { if (f === 0) AU.reset(); const t = f / 30; setTime(t); scene.updateMatrixWorld(true); const out = AU.quick(idx, shots[idx].light ?? light[0]); if (rig && f % 6 === 0) { const q = rig.blocked(t, AU.solids()); if (q) out.push({ kind: 'camera', who: q.object.name || q.object.parent?.name || 'something', msg: `stands between the camera and what it looks at (${q.distance.toFixed(2)} m away)`, at: [W / 2, H / 2], r: 300 }); } if (rig?.flying(t)) for (let i = out.length; i--;) if (out[i].kind === 'edge') out.splice(i, 1); if (!deep) return { issues: out, contacts: [] }; const d = AU.deep(shots[idx].light ?? light[0]); if (rig?.flying(t)) d.issues = d.issues.filter(q => q.kind !== 'edge'); return { issues: [...out, ...d.issues, ...AU.hanging(t, idx)], contacts: d.contacts }; };
      window.AUDIT_ACTS = (i) => AU.acts(i); window.AUDIT_LOOK = (f) => { setTime(f / 30); scene.updateMatrixWorld(true); return { smooth: AU.smooth(renderer), cast: AU.cast(), light: shots[idx].light ?? light[0] }; };
      window.SHOTS = shots.map((s, i) => ({ i, cue: s.cue ?? '', t0: C[i], t1: C[i + 1], ok: s.ok ?? {}, must: s.must }));   // for render.mjs --shots
      window.READY = true;
    },
  };
  return F;
}
