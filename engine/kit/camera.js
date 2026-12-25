// camera.js: one camera path for the whole film. The camera flies through one world, arrives at the thing on the word
// that names it, stands while the thing acts, and flies on. No cut per phrase, no drift, no swinging.
//
//   const CAM = camera(F, [
//     { at: 0,          on: BOB,            size: 'medium', az: 20 },
//     { at: 'card',     on: [0.1, 1.05, 0], size: 'hand',   az: -30, up: 12, hold: 0.8 },     // arrives on the word "card"
//     { at: 'inside',   on: [0, 0.8, -0.2], size: 'macro',  az: -60, hold: 1.2, fly: 0.7 },   // leaves only 0.7 s before
//     { at: ['bank', 1, 0.2], on: t => TRUCK(t), size: 'wide', az: -80, up: 25 },             // 2nd "bank", 0.2 s later; follows
//     { at: 14.2,       eye: [2, 1.5, 3],   on: [0, 1, 0],  cut: true },                      // a hard cut, when one is needed
//   ]);
//   F.run(shots, { camera: CAM });          // the shots only act, they never touch the camera
//
//   at    seconds | 'word' | ['word', which one, seconds later] | { shot: i, after: s }
//   on    a hero (his face, chest or whole body by size) | [x, y, z] | a function of t for a thing that moves
//   size  what fits into the height of the frame: a name from SIZE or metres.   az: degrees round the subject (0 = +z side; 300 to 380 goes
//         through 360: write the way round you want).   up: degrees above the subject (89 = straight from above)
//   eye   the exact place of the camera, instead of size/az/up (looking out of someone's eyes, over a shoulder)
//   hold  seconds the camera stands there; creep: the slow push that stays in it (0.05 = 5 % a second, 0 = dead still, for a thing that changes a lot).   fly: seconds of flight before `at`; without it the whole gap is one slow move
//   through: true  the way there goes through a wall, a glass or a shell on purpose
import { THREE } from '../cine.js';
import { drawHand } from '../hero2d.js';

export const SIZE = { macro: 0.24, hand: 0.5, face: 0.85, medium: 1.5, full: 2.5, group: 3.6, wide: 6.5, street: 14, aerial: 45, map: 160 };
export const HERO = { face: 1.85, medium: 2.35, full: 3.2 };   // our heroes have heads a metre wide: the same names, wider
const D2R = Math.PI / 180, clean = (w) => String(w).toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');

export function camera(F, keys, o = {}) {
  const { cam, T } = F, creep = o.creep ?? 0.05, FOV = o.fov ?? cam.fov; let P = null;
  const when = (a) => { if (typeof a === 'number') return a; if (a && typeof a === 'object' && !Array.isArray(a)) return (F.C[a.shot] ?? 0) + (a.after ?? 0);
    const [w, n = 0, d = 0] = [a].flat(), hit = (T?.words ?? []).filter(q => clean(q[0]) === clean(w))[n]; if (!hit) throw new Error(`camera: the voice never says "${w}"${n ? ` ${n + 1} times` : ''}`); return hit[1] + d; };
  const spot = (on, h) => { if (typeof on === 'function') return on; if (Array.isArray(on)) return () => on; if (on?.d2w) { const p = on.home ?? on.group.position.toArray(), top = Math.abs(on.d2w(300, 975)[1] - on.d2w(300, 280)[1]) || 1.4, y = p[1] + top * (h < 1.1 ? 1 : h < 2.1 ? 0.93 : h < 2.6 ? 0.82 : 0.62); return () => [p[0], y, p[2]]; }
    const v = new THREE.Vector3(); on.updateWorldMatrix(true, false); on.getWorldPosition(v); const a = v.toArray(); return () => a; };
  const build = () => { let az = 0, up = 6; const list = []; P = [];
    for (const k of keys) { const fov = k.fov ?? FOV, nm = k.size ?? 'medium', h = typeof nm === 'number' ? nm : (k.on?.d2w && HERO[nm]) || SIZE[nm]; if (!h) throw new Error(`camera: no size "${k.size}" (${Object.keys(SIZE).join(', ')})`);
      const at = when(k.at), on = spot(k.on, h); let r = h / 2 / Math.tan(fov * D2R / 2);
      if (k.eye) { const c = on(at), d = k.eye.map((v, i) => v - c[i]); r = Math.hypot(...d); let a = Math.atan2(d[0], d[2]) / D2R; a += Math.round((az - a) / 360) * 360; az = k.az ?? a; up = Math.asin(d[1] / r) / D2R; } else { az = k.az ?? az; up = k.up ?? (k.size === 'aerial' ? 48 : k.size === 'map' ? 60 : list.length ? up : 6); }
      const e = { t: at, on, v: [az, Math.min(89, up), Math.log(r), fov], h, k }; if (k.cut || !list.length) P.push([]); const S = P.at(-1), last = S.at(-1);
      if (last && k.fly && at - k.fly > last.t + 0.05) S.push({ ...last, t: at - k.fly, v: last.v.with(2, last.v[2] - (last.k.creep ?? creep) * (at - k.fly - last.t)), k: { ...last.k, stay: true } });
      if (S.length && e.t <= S.at(-1).t) throw new Error(`camera: key at ${at.toFixed(2)} s comes before the camera has left the one before it (${S.at(-1).t.toFixed(2)} s): shorten its hold or fly`);
      S.push(e); list.push(e); if (k.hold) S.push({ ...e, t: at + k.hold, v: e.v.with(2, e.v[2] - (k.creep ?? creep) * k.hold), k: { ...k, stay: true } }); }
    for (const S of P) { const n = S.length, sl = (i, j) => (S[i + 1].v[j] - S[i].v[j]) / (S[i + 1].t - S[i].t); S.forEach((q, i) => q.m = q.v.map((_, j) => { if (!i || i === n - 1) return 0; const a = sl(i - 1, j), b = sl(i, j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); })); }   // monotone: never overshoots
  };
  const at = (t) => { if (!P) build(); let S = P[0]; for (const q of P) if (t >= q[0].t - 1e-6) S = q; const n = S.length; t = Math.min(S[n - 1].t, Math.max(S[0].t, t)); if (n === 1) return { c: S[0].on(t), v: S[0].v, A: S[0], B: S[0] };
    let i = 0; while (i < n - 2 && t > S[i + 1].t) i++; const A = S[i], B = S[i + 1], h = B.t - A.t, u = (t - A.t) / h, u2 = u * u, u3 = u2 * u, H = [2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u, 3 * u2 - 2 * u3, u3 - u2];
    const v = A.v.map((a, j) => H[0] * a + H[1] * h * A.m[j] + H[2] * B.v[j] + H[3] * h * B.m[j]);
    // the subject: the same curve over its places at this very moment, so a moving thing is followed without lag
    const pt = (q) => q.on(t), a = pt(A), b = pt(B), z = i ? pt(S[i - 1]) : null, y = i < n - 2 ? pt(S[i + 2]) : null, sl = (p, q, dt) => (q - p) / dt;
    const g = (p, q, dt1, r, dt2) => { const s1 = sl(p, q, dt1), s2 = sl(q, r, dt2); return s1 * s2 <= 0 ? 0 : 2 * s1 * s2 / (s1 + s2); };
    const c = a.map((_, j) => H[0] * a[j] + H[1] * h * (z ? g(z[j], a[j], A.t - S[i - 1].t, b[j], h) : 0) + H[2] * b[j] + H[3] * h * (y ? g(a[j], b[j], h, y[j], S[i + 2].t - B.t) : 0));
    // a long way between two close views: the camera steps back in the middle instead of racing past a blur
    const way = Math.hypot(...a.map((_, j) => b[j] - a[j])), hop = B.k.hop ?? Math.max(0, Math.log(way / (2.2 * Math.max(A.h, B.h)))); v[2] += hop * Math.sin(Math.PI * u) ** 2;
    return { c, v, A, B, u }; };
  const eye = ({ c, v }) => { const r = Math.exp(v[2]), a = v[0] * D2R, e = v[1] * D2R; return [c[0] + Math.sin(a) * Math.cos(e) * r, c[1] + Math.sin(e) * r, c[2] + Math.cos(a) * Math.cos(e) * r]; };
  /** put the camera where it is at time t; returns focus and blur for the frame */
  const rig = (t) => { const q = at(t), r = Math.exp(q.v[2]), h = 2 * r * Math.tan(q.v[3] * D2R / 2); if (cam.fov !== q.v[3]) { cam.fov = q.v[3]; cam.updateProjectionMatrix(); } F.look(eye(q), q.c); return { focus: r, coc: h < 0.6 ? 7 : h < 2 ? 5 : h < 5 ? 3 : 0 }; };
  rig.reset = () => { P = null; }; rig.at = (t) => { const q = at(t); return { eye: eye(q), look: q.c, dist: Math.exp(q.v[2]), az: q.v[0], through: !!(q.B.k.through || q.A.k.through) }; };
  /** what a viewer would complain about, read off the path before anything is drawn */
  rig.review = (end) => { if (!P) build(); const out = [], dt = 0.1, s = []; for (let t = 0; t < end; t += dt) { const q = at(t); s.push({ t, e: eye(q), c: q.c, v: q.v, S: P.findLast(z => t >= z[0].t - 1e-6) }); }
    let still = 0, turn = null; for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; if (a.S !== b.S) { still = 0; turn = null; continue; } const f = b.v[3] * D2R, d = (p, q) => { const x = new THREE.Vector3(...p.c).sub(new THREE.Vector3(...p.e)).normalize(); return x.angleTo(new THREE.Vector3(...q.c).sub(new THREE.Vector3(...q.e)).normalize()); };
      const pan = d(a, b) / f / dt, zoom = Math.abs(b.v[2] - a.v[2]) / dt, side = Math.hypot(...b.c.map((v, j) => v - a.c[j])) / (2 * Math.exp(b.v[2]) * Math.tan(f / 2)) / dt, fast = Math.max(pan / 2.6, zoom / 3.2, side / 3.2);
      if (fast > 1 && !(out.at(-1)?.kind === 'fast' && b.t - out.at(-1).t < 1)) out.push({ kind: 'fast', t: b.t, msg: 'the flight is a blur: give it more time or a view in between' });
      still = pan < 0.03 && zoom < 0.05 && side < 0.03 ? still + dt : 0; if (still >= 3 && still < 3 + dt) out.push({ kind: 'still', t: b.t - 3, msg: 'the camera stands for over 3 s' });
      const w = b.v[0] - a.v[0]; if (Math.abs(w) > 0.4) { const g = Math.sign(w); if (turn && turn.g !== g && Math.abs(turn.sum) > 8 && b.t - turn.end < 1.2) out.push({ kind: 'swing', t: b.t, msg: 'the camera turns back the way it came: keep going round one way, or stand between the two moves' }); if (!turn || turn.g !== g) turn = { g, sum: 0 }; turn.sum += w; turn.end = b.t; } }
    return out; };
  /** the camera is on its way: a face may cross the edge of the frame now */
  rig.flying = (t) => { const a = at(t - 0.05), b = at(t + 0.05), h = 2 * Math.exp(b.v[2]) * Math.tan(b.v[3] * D2R / 2); return Math.hypot(...b.c.map((v, j) => v - a.c[j])) / h > 0.012 || Math.abs(b.v[2] - a.v[2]) > 0.02 || Math.abs(b.v[0] - a.v[0]) > 1; };
  /** the view at time t is blocked by something solid (for the audit) */
  const RC = new THREE.Raycaster();
  rig.blocked = (t, solids) => { const q = rig.at(t); if (q.through) return null; const c = new THREE.Vector3(...q.look), d = new THREE.Vector3(...q.eye).sub(c), L = d.length(); RC.set(new THREE.Vector3(...q.eye), d.negate().normalize()); RC.near = 0.02; RC.far = L * 0.8; RC.camera = cam; return RC.intersectObjects(solids, false)[0] ?? null; };
  return rig;
}

/** Your own hands in the frame, for a view out of someone's eyes. Call H.pose after the camera of the frame is set.
 *    const H = ownHands(F, { skin: '#e9b48c', sleeve: '#466a94' });
 *    H.pose({ R: { at: [0.3, -0.35], a: -1.2, kind: 'point', size: 0.5 }, L: null })   // at: -1..1 across the frame; a: where the fingers point (0 = right, -1.57 = up)
 *    H.R.position is where the hand is in the world: put the held thing there. */
export function ownHands(F, o = {}) {
  const { cam, scene } = F, D = o.dist ?? 0.55, H = {}, S = 640;
  for (const s of ['L', 'R']) { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, depthTest: o.front ?? false, depthWrite: false, fog: false, toneMapped: false })); m.renderOrder = 50; m.visible = false; m.userData.noAO = true; scene.add(m); H[s] = m; m.userData.g = g; }
  H.pose = (p) => { for (const s of ['L', 'R']) { const m = H[s], q = p?.[s]; m.visible = !!q; if (!q) continue; const g = m.userData.g, key = [q.kind, q.a].join(); const hh = 2 * D * Math.tan(cam.fov * D2R / 2), hw = hh * cam.aspect;
      if (m.userData.key !== key) { m.userData.key = key; g.clearRect(0, 0, S, S); const x = S / 2, k = 2.1, a = q.a ?? -1.57, w = [x - Math.cos(a) * 30 * k, x - Math.sin(a) * 30 * k], e = [w[0] - Math.cos(a) * S, w[1] - Math.sin(a) * S]; g.lineCap = 'butt';
        const lim = (f, wd, col) => { g.beginPath(); g.moveTo(w[0] + (e[0] - w[0]) * f, w[1] + (e[1] - w[1]) * f); g.lineTo(...e); g.lineWidth = wd; g.strokeStyle = col; g.stroke(); };
        lim(0, 98, '#16163a'); lim(0, 76, o.skin ?? '#e9b48c'); lim(0.1, 148, '#16163a'); lim(0.115, 126, o.sleeve ?? '#466a94'); drawHand(g, [x, x], a, q.kind ?? 'open', o.skin ?? '#e9b48c', s === 'L' ? 1 : -1, { scale: k, ol: 11 }); m.material.map.needsUpdate = true; }
      m.scale.setScalar(hh * (q.size ?? 0.5)); m.quaternion.copy(cam.quaternion); m.position.set(q.at[0] * hw / 2, q.at[1] * hh / 2, -D).applyMatrix4(cam.matrixWorld); } };
  return H;
}
