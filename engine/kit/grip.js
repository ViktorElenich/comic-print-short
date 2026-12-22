// Hands on things and bodies on seats, measured from the thing itself. No numbers found by eye.
//   const HAM = grip(await model('sledgehammer_01'));              // measures it: where the handle is, how thick, where the head
//   take(hero, 'R', HAM, { dir: 90 });                             // before draw(): dir = where the head points, degrees on the card, 90 = up
//   carry(hero, BOX, { at: [300, 640] });                          // two hands: a box, a sheet, a tray; at = its middle in design units
//   both(hero, BROOM, { at: [300, 600], dir: 100, gap: 0.16 });    // two hands on one shaft
//   const CH = seat(chair);  pose = { ...sitOn(hero, CH, cam), ... }   // bottom on the seat, feet on the floor or hanging
//   const IN = cabin(car);   pose = { ...rideIn(hero, IN, { side: -1 }), ... }   // head under the roof, face in the window, hands on a wheel
//   rest(hero, 'L', [x, y, z])  ->  value for handTo: a hand lying ON a table in front of the hero (the arm is drawn over the table)
// kinds: stick (hammer, spoon, torch) | glass (bottle, can: open hand round it) | handle (mug, jug) | top (bucket, basket: hangs from the hand)
//        plate (phone, cookie, paper: held by the edge) | ball (lies on the palm) | box (two hands)
import * as THREE from 'three';

const V = (...a) => new THREE.Vector3(...a), HUMAN = 1.75;   // props have real sizes, heroes are drawn taller: a prop grows with its hero
const CLOSED = 0.085, OPEN = 0.2;                            // the thickest thing a fist closes round / an open hand holds, metres next to a 1.75 m person
const root = (o) => o.isObject3D ? o : o.g;

/** points spread evenly over the surface of a thing, in the axes of the thing itself */
export function cloud(obj, N = 6000) {
  const o = root(obj); o.updateMatrixWorld(true); const inv = o.matrixWorld.clone().invert(), tri = [], a = V(), b = V(), c = V(); let area = 0;
  o.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry?.attributes?.position) return; const P = m.geometry.attributes.position, I = m.geometry.index, M = inv.clone().multiply(m.matrixWorld), n = (I ? I.count : P.count) / 3;
    const at = (v, i) => { if (m.isSkinnedMesh) m.getVertexPosition(i, v); else v.fromBufferAttribute(P, i); return v.applyMatrix4(M); };
    for (let i = 0; i < n; i++) { const [x, y, z] = [0, 1, 2].map(k => I ? I.getX(i * 3 + k) : i * 3 + k); at(a, x); at(b, y); at(c, z); const s = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2; if (s > 0) { area += s; tri.push([area, a.toArray(), b.toArray(), c.toArray()]); } } });
  const out = []; let k = 0; for (let i = 0; i < N && tri.length; i++) { const want = (i + 0.5) / N * area; while (k < tri.length - 1 && tri[k][0] < want) k++; const [, p, q, r] = tri[k]; let u = (i * 0.7548776662) % 1, v = (i * 0.5698402910) % 1; if (u + v > 1) { u = 1 - u; v = 1 - v; } out.push(p.map((w, j) => w + (q[j] - w) * u + (r[j] - w) * v)); }
  return out;
}
const span = (pts, d, cut = 0) => { const s = pts.map(p => p[0] * d[0] + p[1] * d[1] + p[2] * d[2]).sort((x, y) => x - y), i = Math.floor(s.length * cut); return [s[i], s[s.length - 1 - i]]; };
/** own axes of a point cloud, longest first (Jacobi) */
function axes(pts) { const n = pts.length, m = [0, 1, 2].map(i => pts.reduce((s, p) => s + p[i], 0) / n), A = [0, 1, 2].map(i => [0, 1, 2].map(j => pts.reduce((s, p) => s + (p[i] - m[i]) * (p[j] - m[j]), 0) / n)), E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 24; it++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) { if (Math.abs(A[p][q]) < 1e-12) continue; const th = 0.5 * Math.atan2(2 * A[p][q], A[p][p] - A[q][q]), c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) { const x = A[k][p], y = A[k][q]; A[k][p] = c * x + s * y; A[k][q] = -s * x + c * y; } for (let k = 0; k < 3; k++) { const x = A[p][k], y = A[q][k]; A[p][k] = c * x + s * y; A[q][k] = -s * x + c * y; } for (let k = 0; k < 3; k++) { const x = E[k][p], y = E[k][q]; E[k][p] = c * x + s * y; E[k][q] = -s * x + c * y; } }
  return [0, 1, 2].map(i => ({ d: E.map(r => r[i]), v: A[i][i] })).sort((x, y) => y.v - x.v).map(x => x.d); }

/** a mug's or a jug's handle: a loop that stands out of a round body on one side */
function loopOf(pts) { const [y0, y1] = span(pts, [0, 1, 0]), mid = pts.filter(p => p[1] > y0 + (y1 - y0) * 0.15 && p[1] < y1 - (y1 - y0) * 0.1), c = [0, 2].map(i => { const s = mid.map(p => p[i]).sort((a, b) => a - b); return s[s.length >> 1]; }), B = 36, far = Array(B).fill(0), pol = mid.map(p => { const x = p[0] - c[0], z = p[2] - c[1], a = Math.atan2(z, x), r = Math.hypot(x, z), b = Math.floor((a / Math.PI / 2 + 1) * B) % B; far[b] = Math.max(far[b], r); return [a, r, p]; });
  const R = [...far].sort((a, b) => a - b)[B >> 1]; let best = null; for (let b = 0; b < B; b++) if (far[b] > R * 1.22 && (!best || far[b] > best[1])) best = [b, far[b]]; if (!best) return null;
  if (far.filter(r => r > R * 1.15).length > B * 0.34) return null;
  const a0 = (best[0] + 0.5) / B * Math.PI * 2, near = pol.filter(([a, r]) => Math.cos(a - a0) > 0.88 && r > R * 1.08); if (near.length < 12) return null;
  const tip = near.filter(([, r]) => r > R + (best[1] - R) * 0.72), y = tip.reduce((s, q) => s + q[2][1], 0) / tip.length, band = near.filter(q => Math.abs(q[2][1] - y) < (y1 - y0) * 0.09), full = band.filter(([, r]) => r < R + (best[1] - R) * 0.55).length / Math.max(1, band.length); if (full > 0.35) return null;   // a spout is not a loop
  const r = tip.reduce((s, q) => s + q[1], 0) / tip.length; return { p: [c[0] + Math.cos(a0) * r, y, c[1] + Math.sin(a0) * r], a: a0 }; }

/**
 * Measures a prop and wraps it so that its origin is the place to hold it by.
 *   by    'auto' or one of the kinds above when the guess is wrong;   at: [x, y, z] in the axes of the prop: hold it exactly here
 *   kg    its weight, when the size does not tell it
 *   size  its longest side in metres next to a 1.75 m person, when the model has the wrong size;   flip: head and tail change places, a plate shows its other face;   yaw: extra turn round its own height
 * Returns { g, kind, r (half depth), hw, hh (half width and height seen from the front), thick }, metres of the prop.
 */
export function grip(obj, o = {}) { const G = measure(obj, o), v = (G.x[1] - G.x[0]) * (G.y[1] - G.y[0]) * (G.z[1] - G.z[0]); G.kg = o.kg ?? 50 * Math.pow(Math.max(1e-6, v), 0.6); G.g.userData.kg = G.kg; G.g.userData.tip = G.y[1]; return G; }   // kg: the weight (action.js, life()); guessed from the size, so name it for lead, foam and empty boxes
function measure(obj, { by = 'auto', at = null, size = null, flip = false, yaw = 0 } = {}) {
  const src = root(obj); src.parent?.remove(src); src.position.set(0, 0, 0); src.rotation.set(0, 0, 0); const hold = new THREE.Group(); hold.add(src);
  let pts = cloud(hold); const k = size ? size / Math.max(...[0, 1, 2].map(i => { const s = span(pts, [+(i === 0), +(i === 1), +(i === 2)]); return s[1] - s[0]; })) : 1; if (k !== 1) { src.scale.multiplyScalar(k); pts = cloud(hold); }
  const box = [0, 1, 2].map(i => span(pts, [+(i === 0), +(i === 1), +(i === 2)])), E = axes(pts), ext = E.map(d => { const s = span(pts, d, 0.004); return s[1] - s[0]; }), ord = [0, 1, 2].sort((a, b) => ext[b] - ext[a]), [L, M, S] = ord.map(i => ext[i]), [dL, dM, dS] = ord.map(i => E[i]);
  // thickness along the longest axis: a handle is the longest thin stretch of it
  const BN = 36, [l0] = span(pts, dL, 0.004), bins = Array.from({ length: BN }, () => []); for (const p of pts) { const q = Math.floor((p[0] * dL[0] + p[1] * dL[1] + p[2] * dL[2] - l0) / L * BN); if (q >= 0 && q < BN) bins[q].push(p); }
  const th = bins.map(b => b.length < 4 ? 0 : Math.max(...[dM, dS].map(d => { const s = span(b, d, 0.02); return s[1] - s[0]; }))), run = (lim) => { let best = [0, -1], a = 0; for (let i = 0; i <= BN; i++) if (i === BN || th[i] > lim) { if (i - a > best[1] - best[0] + 1) best = [a, i - 1]; a = i + 1; } return best; };
  let [r0, r1] = run(CLOSED); const long = (r1 - r0 + 1) / BN * L, loop = by === 'handle' || (by === 'auto' && L < M * 2.2 && box[1][1] - box[1][0] > 0.03) ? loopOf(pts) : null;
  const thin = th.slice(r0, r1 + 1).sort((a, b) => a - b)[(r1 - r0) >> 1] ?? 9, shaft = L > M * 1.5 && long > L * 0.42 && (M > thin * 1.5 || L > M * 4);   // most of its length is a thin handle: hammers, lenses, wrenches; the neck of a bottle is shorter
  const upright = Math.abs(dL[1]) > 0.85, W = box.map(b => b[1] - b[0]), round = Math.max(W[0], W[2]);
  const kind = by !== 'auto' ? by : loop ? 'handle' : shaft ? 'stick' : S < 0.05 && S < M * 0.3 && L < M * 2.6 ? (M > 0.42 ? 'box' : 'plate') : upright && round <= OPEN && round > CLOSED * 0.7 && W[1] > round * 1.1 ? 'glass' : L > M * 2.2 && long > Math.max(0.05, L * 0.16) ? 'stick' : Math.max(L, M) <= OPEN * 1.25 ? 'ball' : 'box';
  const mid = box.map(b => (b[0] + b[1]) / 2), basis = new THREE.Matrix4(), place = (x, y, z, o) => { if (V(...x).cross(V(...y)).dot(V(...z)) < 0) z = z.map(v => -v); basis.makeBasis(V(...x), V(...y), V(...z)).invert(); hold.applyMatrix4(basis); hold.position.copy(V(...o).applyMatrix4(basis)).negate(); };
  let r, thick = 0;
  if (kind === 'stick') { const head = (() => { const A = th.slice(0, r0), B = th.slice(r1 + 1), s = (q) => q.reduce((a, b) => a + b, 0); return s(A) === s(B) ? (dL[1] >= 0 ? 1 : -1) : s(B) > s(A) ? 1 : -1; })() * (flip ? -1 : 1); if (r1 < r0) [r0, r1] = [0, BN - 1];
    const part = head > 0 ? r0 + (r1 - r0) * 0.3 : r1 - (r1 - r0) * 0.3, bin = pts.filter(p => { const q = (p[0] * dL[0] + p[1] * dL[1] + p[2] * dL[2] - l0) / L * BN; return Math.abs(q - part - 0.5) < 1.6; }), c = (d) => { const s = span(bin, d, 0.02); return (s[0] + s[1]) / 2; }, l = l0 + (part + 0.5) / BN * L, o = at ?? [0, 1, 2].map(i => dL[i] * l + dM[i] * c(dM) + dS[i] * c(dS));
    thick = Math.max(...[dM, dS].map(d => { const s = span(bin, d, 0.02); return s[1] - s[0]; })); r = (span(bin, dS, 0.02)[1] - span(bin, dS, 0.02)[0]) / 2; place(dM, dL.map(v => v * head), dS, o); }
  else if (kind === 'plate' || (kind === 'box' && S < 0.05 && S < M * 0.3)) { const up = Math.abs(dM[1]) > Math.abs(dL[1]) ? [dL, dM] : [dM, dL], s = Math.sign(up[1][1]) || 1; place(up[0].map(v => v * s), up[1].map(v => v * s), dS, at ?? mid); if (flip) { const q = hold; const t = new THREE.Group(); t.add(q); t.rotation.y = Math.PI; return fin({ g: (() => { const w = new THREE.Group(); w.add(t); const g = new THREE.Group(); g.add(w); return g; })(), kind, r: S / 2, thick: S, yaw }); } r = S / 2; thick = S; }
  else if (kind === 'handle') { const q = loop ?? { p: at ?? [box[0][0], mid[1], mid[2]], a: Math.PI }; hold.position.set(...(at ?? q.p)).negate(); const w = new THREE.Group(); w.add(hold); w.userData.loop = q.a; r = 0.012; thick = 0.03; const g = new THREE.Group(); g.add(w); return fin({ g, kind, r, thick, hw: round / 2, hh: W[1] / 2, w, yaw }); }
  else { const top = kind === 'top', o = at ?? (top ? [mid[0], box[1][1] - 0.012, mid[2]] : mid); hold.position.set(...o).negate(); r = top ? 0.012 : W[2] / 2; thick = kind === 'glass' ? W[0] : 0; }
  const w = new THREE.Group(); w.add(hold); w.rotation.y = yaw; const g = new THREE.Group(); g.add(w); return fin({ g, kind, r, thick, w, yaw });
}
/** outline seen from the front, for the hands to find its edge */
function fin(G) { const p = cloud(G.g, 2500); G.x = span(p, [1, 0, 0], 0.002); G.y = span(p, [0, 1, 0], 0.002); G.z = span(p, [0, 0, 1], 0.002); G.hw = (G.x[1] - G.x[0]) / 2; G.hh = (G.y[1] - G.y[0]) / 2; G.pts = p.filter((_, i) => i % 3 === 0); return G; }

const GR = Math.PI / 180, scaleOf = (hero, G, s) => { const k = hero.height / HUMAN * (s ?? 1); G.g.scale.setScalar(k); return k; };
/** how far the thing goes from its origin in a direction of the card, when it stands turned by rz */
const reachOf = (G, k, a, rz) => { const c = Math.cos(a - rz), s = Math.sin(a - rz); let m = 0; for (const p of G.pts) m = Math.max(m, p[0] * c + p[1] * s); return m * k; };

/**
 * One hand takes a measured prop; call before draw(), every frame. The prop keeps the direction it is given, the hand turns to fit it.
 *   dir: where its head points on the card, degrees (90 = up, 0 = to the right of the picture);  scale: extra size;  lift: turn round its own long axis
 */
export function take(hero, side, G, { dir = 90, scale = 1, lift = 0, ...o } = {}) {
  const k = scaleOf(hero, G, scale), h = hero.height, d = dir * GR, s = side === 'R' ? 1 : -1; if (G.w) G.w.rotation.y = (G.kind === 'handle' ? G.w.userData.loop + (s > 0 ? Math.PI : 0) - s * 0.5 : 0) + G.yaw + lift;
  if (G.kind === 'box') { if (!G.told) console.warn('take(): this thing is too big for one hand, both hands take it (carry)'); G.told = true; return carry(hero, G, { scale }); }
  const r = G.r * k, base = { r, turn: false, rot: [0, 0, d - Math.PI / 2], dir: d };
  if (G.kind === 'stick') hero.hold(side, G.g, { ...base, hand: G.thick * k > h * 0.034 ? 'grip' : 'fist', at: [h * 0.014 + G.thick * k * 0.2, 0], ...o });
  else if (G.kind === 'handle') hero.hold(side, G.g, { ...base, hand: 'grip', r: h * 0.008, at: [h * 0.02, 0], ...o });
  else if (G.kind === 'top') hero.hold(side, G.g, { ...base, dir: undefined, ang: Math.PI / 2, hand: 'fist', rot: [0, 0, 0], at: [h * 0.02, 0], ...o });
  else if (G.kind === 'glass') hero.hold(side, G.g, { ...base, hand: 'grip', thumb: true, at: [G.thick * k * 0.5 + h * 0.002, 0], ...o });
  else if (G.kind === 'ball') { const a = o.ang ?? (s > 0 ? -60 : -120) * GR; hero.hold(side, G.g, { ...base, dir: undefined, ang: a, hand: 'cup', at: [reachOf(G, k, a, 0) * 0.8 + h * 0.012, 0], ...o }); }
  else { const a = o.ang ?? (s > 0 ? -115 : -65) * GR; hero.hold(side, G.g, { ...base, dir: undefined, ang: a, hand: 'grip', thumb: true, at: [Math.max(0, reachOf(G, k, a, base.rot[2]) - h * 0.03), 0], ...o }); }
  return G; }

/** drinks from a mug, a glass, a bottle: k 0 = held at the chest, 1 = at the mouth. Gives handTo for the pose: { ...sip(hero, 'R', MUG, k) }. The mug turns to the face on the way, so it never goes through the cheek or the hair */
export function sip(hero, side, G, k, { dir = 90, tilt = 36 } = {}) { const s = side === 'R' ? 1 : -1, q = Math.min(1, k * 1.25); take(hero, side, G, { dir: dir + s * tilt * Math.max(0, k * 2 - 1), lift: G.kind === 'handle' ? -s * Math.PI * 0.8 * q : 0 });
  return { handTo: { [side]: { p: hero.d2w(300 + s * 70, 348, 0.05 / hero.height), k, bend: s > 0 ? [60, -60] : [-60, 60] } } }; }

/** two hands: the thing is put in front of the chest and the hands find its two edges. at: its middle, design units;  tilt: degrees;  low: share of its height the hands are below the middle */
export function carry(hero, G, { at = [300, 650], tilt = 0, scale = 1, low = 0.12, thumbs = null, abs = false, k: near = 1 } = {}) { const k = scaleOf(hero, G, scale), u = 1000 / hero.height / hero.scaleY;
  at = [at[0], Math.max(at[1], Math.min(432 + G.y[1] * k * u, 960 + G.y[0] * k * u))];   // a tall thing goes down until the face is free, but not into the floor
  const rz = tilt * GR, y = -(G.y[1] - G.y[0]) * k * low, thin = G.r * k < hero.height * 0.02;
  const edge = (s) => { let m = 0; const band = (G.y[1] - G.y[0]) * 0.12; for (const p of G.pts) if (Math.abs(p[1] * k - y) < band * k + 0.01) m = s > 0 ? Math.max(m, p[0] * k) : Math.min(m, p[0] * k); const x = m - s * hero.height * 0.012; return [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)]; };
  hero.load(G.g, { at, abs, near, rot: [0, 0, rz], r: (G.z[1] - G.z[0]) / 2 * k, L: { off: edge(-1), ang: -rz, hand: 'grip', thumb: thumbs ?? thin }, R: { off: edge(1), ang: Math.PI - rz, hand: 'grip', thumb: thumbs ?? thin } }); return G; }
/** two hands on one shaft: a broom, a shovel, a sign, a hammer lifted for a blow. gap: between the hands, share of the hero's height;  top: which hand is nearer the head */
export function both(hero, G, { at = [300, 640], dir = 90, gap = 0.15, top = 'R', scale = 1 } = {}) { if (G.kind !== 'stick' || G.thick > CLOSED * 1.4) { if (!G.told) console.warn('both(): this thing has no shaft to close the hands round, carry() is used'); G.told = true; return carry(hero, G, { scale }); } const k = scaleOf(hero, G, scale), d = dir * GR, g = gap * hero.height / 2, u = [Math.cos(d), Math.sin(d)], one = (s) => ({ off: [u[0] * g * s, u[1] * g * s], dir: d, hand: G.thick * k > hero.height * 0.034 ? 'grip' : 'fist' });
  const other = top === 'R' ? 'L' : 'R'; hero.load(G.g, { at, rot: [0, 0, d - Math.PI / 2], r: G.r * k, [top]: one(1), [other]: one(-1) }); return G; }

// ---------- sitting ----------
const RC = new THREE.Raycaster(), solid = (o) => { const q = []; o.traverse(m => { if (!m.isMesh) return; const a = [].concat(m.material)[0]; if (!(a.transparent && ((a.opacity ?? 1) < 0.95 || /glass|window/i.test(a.name))) && !(a.transmission > 0)) q.push(m); }); return q; };
const shoot = (list, from, dir, far = 50) => { RC.set(from, dir); RC.near = 0; RC.far = far; const old = []; for (const o of list) for (const m of [].concat(o.material)) if (m.side !== THREE.DoubleSide) { old.push([m, m.side]); m.side = THREE.DoubleSide; } const r = RC.intersectObjects(list, false); for (const [m, s] of old) m.side = s; return r; };
/** measures a chair, a sofa, a bench, a stool where it stands now: height of the seat, its front, where the back is. n: how many people sit side by side */
export function seat(obj) { const o = root(obj); o.updateMatrixWorld(true); const list = solid(o), b = new THREE.Box3().setFromObject(o, true), z = b.getSize(V()), N = 22, hit = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = b.min.x + (i + 0.5) / N * z.x, q = b.min.z + (j + 0.5) / N * z.z, h = shoot(list, V(x, b.max.y + 1, q), V(0, -1, 0))[0]; if (h && h.point.y > b.min.y + z.y * 0.1) hit.push([x, h.point.y, q]); }
  const ys = hit.map(p => p[1]).sort((x, y) => x - y), band = z.y * 0.09; let best = [0, 0]; for (const y of ys) { const n = ys.filter(q => q >= y && q < y + band).length; if (n > best[0] * 1.05) best = [n, y]; }
  const S = hit.filter(p => p[1] >= best[1] && p[1] < best[1] + band), mean = (a, i) => a.reduce((s, p) => s + p[i], 0) / a.length, c = [mean(S, 0), mean(S, 1), mean(S, 2)], up = hit.filter(p => p[1] > c[1] + z.y * 0.2);
  // the back is behind: the higher part that lies off the middle; arm rests lie on both sides and cancel out
  let f = null; if (up.length > 3) { const d = [c[0] - mean(up, 0), c[2] - mean(up, 2)], m = Math.hypot(...d); if (m > Math.max(z.x, z.z) * 0.08) f = [d[0] / m, d[1] / m]; }
  return { obj: o, y: c[1], c, front: f, pts: S, floor: b.min.y }; }
/**
 * Puts the hero on a measured seat and gives the pose for it: legs, bottom, hands on the knees. Spread it into life(): { ...sitOn(hero, CH, cam), mouth: 'smile' }.
 * The card stands at the front edge, so the legs hang in front of the seat and the back of the chair stays behind.   slide: -1..1 along the seat (a sofa for two);  turn: how much of the way to the camera the hero turns;  table: the table between hero and camera
 */
export function sitOn(hero, S, cam, { slide = 0, turn = 0.45, floor = S.floor, table = null } = {}) { const G = hero.group, h = hero.height, sy = hero.scaleY, f = S.front ?? (() => { const d = [cam.position.x - S.c[0], cam.position.z - S.c[2]], m = Math.hypot(...d); return [d[0] / m, d[1] / m]; })();
  const yF = Math.atan2(f[0], f[1]), yC = Math.atan2(cam.position.x - S.c[0], cam.position.z - S.c[2]); let dy = (yC - yF) % (Math.PI * 2); if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2; const ry = yF + Math.max(-1.1, Math.min(1.1, dy * turn)), n = [Math.sin(ry), Math.cos(ry)], x = [Math.cos(ry), -Math.sin(ry)];
  const side = [f[1], -f[0]], half = Math.max(...S.pts.map(p => Math.abs((p[0] - S.c[0]) * side[0] + (p[2] - S.c[2]) * side[1]))), c = [S.c[0] + side[0] * half * slide, S.c[2] + side[1] * half * slide], w = h * 0.12, near = S.pts.filter(p => Math.abs((p[0] - c[0]) * x[0] + (p[2] - c[1]) * x[1]) < w), edge = Math.max(0, ...near.map(p => (p[0] - c[0]) * n[0] + (p[2] - c[1]) * n[1]));
  // at a table the card stands behind its near edge: the table top never goes through the chest
  let out = edge; if (table) { const b = new THREE.Box3().setFromObject(root(table), true); for (const p of [[b.min.x, b.min.z], [b.min.x, b.max.z], [b.max.x, b.min.z], [b.max.x, b.max.z]]) out = Math.min(out, (p[0] - c[0]) * n[0] + (p[1] - c[1]) * n[1] - h * 0.03); }
  G.visible = true; G.position.set(c[0] + n[0] * (out + h * 0.012), floor, c[1] + n[1] * (out + h * 0.012)); G.rotation.set(0, ry, 0);
  // design units: soles 975, bottom of the trousers 728. Too high a seat and the legs hang; too low and the knees come up by themselves
  const bottom = 975 - ((S.y - floor) / h * 1000 - 0) / sy, y0 = bottom - 728, y = Math.max(-4, y0), hang = Math.max(0, 62 - y), lift = -hang; if (y0 < y) G.position.y += (y - y0) / 1000 * h * sy;   // a bar stool lifts the whole hero, the legs hang
   hero.seat = { y: S.y, on: S.obj };
  return { body: { x: 0, y, rot: 0 }, feet: { L: [-30, lift, 0], R: [30, lift, 0] }, armL: [[-46, 40], [-14, 176]], armR: [[46, 40], [14, 176]], handL: 'flat', handR: 'flat', handAngL: 1.45, handAngR: 1.69, steady: true }; }

/** measures a car from outside: roof, sill, the opening of the side window. The nose is on +x (kit/model.js puts it there) */
export function cabin(obj) { const o = root(obj); const keep = [o.parent, o.position.clone(), o.quaternion.clone()]; o.parent?.remove(o); o.position.set(0, 0, 0); o.quaternion.identity(); o.updateMatrixWorld(true);
  const list = solid(o), b = new THREE.Box3().setFromObject(o, true), z = b.getSize(V()), hs = [], N = 40; for (let i = 0; i < N; i++) { const x = b.min.x + (i + 0.5) / N * z.x, h = shoot(list, V(x, b.max.y + 1, z.z * 0.12), V(0, -1, 0))[0]; hs.push([x, h ? h.point.y : 0]); }
  const top = Math.max(...hs.map(h => h[1])), rf = hs.filter(h => h[1] > top - z.y * 0.09), x0 = rf[0][0], x1 = rf.at(-1)[0], open = [];
  const NX = 44; for (let i = 0; i < NX; i++) for (let j = 0; j < 26; j++) { const x = x0 + (x1 - x0) * (0.02 + 1.1 * i / (NX - 1)), y = b.min.y + z.y * (0.4 + 0.6 * j / 26), h = shoot(list, V(x, y, b.max.z + 1), V(0, 0, -1))[0], depth = h ? b.max.z - h.point.z : 9; if (depth > z.z * 0.2 && y < top - z.y * 0.06) open.push([x, y]); }
  // the glass of many models is solid: then the window is where the wall leans in above the widest line
  let sill = b.min.y + z.y * 0.62, head = top - z.y * 0.07; const solidGlass = open.length < 40; if (!solidGlass) { const col = {}; for (const [x, y] of open) (col[x.toFixed(3)] ??= []).push(y); const lo = Object.values(col).map(a => Math.min(...a)).sort((p, q) => p - q), hi = Object.values(col).map(a => Math.max(...a)).sort((p, q) => p - q); sill = lo[lo.length >> 1]; head = hi[hi.length >> 1]; }
  // windows from the back to the front: pillars wider than a hand divide them
  const step = (x1 - x0) * 1.1 / (NX - 1), cols = [...new Set(open.filter(p => p[1] > sill + 0.05 && p[1] < (sill + head) / 2 + 0.05).map(p => p[0]))].sort((a, b) => a - b), win = []; for (const x of cols) { const w = win.at(-1); if (w && x - w[1] < step * 1.6) w[1] = x; else win.push([x, x]); } for (const w of win) w[1] = Math.min(w[1], x1 + 0.1); const wide = win.filter(w => w[1] - w[0] > 0.42);   // a small vent window is not a place for a face, and the windscreen has no roof over it
  const up = shoot(list, V((x0 + x1) / 2, (sill + head) / 2, z.z * 0.18), V(0, 1, 0))[0]; o.position.copy(keep[1]); o.quaternion.copy(keep[2]); keep[0]?.add(o); o.updateMatrixWorld(true);
  if (solidGlass) console.warn('cabin(): the windows of this car are solid, nobody can be seen inside: take another model');
  return { obj: o, roof: up && up.point.y > (sill + top) / 2 + (top - sill) * 0.2 ? Math.min(top - 0.03, up.point.y) : top - 0.05, sill, head, windows: solidGlass || !wide.length ? [[x0, (x0 + x1) / 2], [(x0 + x1) / 2, x1]] : wide, wide: z.z, floor: b.min.y, solidGlass }; }
const GLASS = 0.16;   // tinted windows hide the face: somebody rides, so the glass of the car becomes clear
const clearGlass = (C) => { if (C.clear) return; C.clear = true; const isGlass = (m, o) => m.transparent && (m.opacity ?? 1) > GLASS && (m.opacity < 0.95 || /glass|window/i.test(m.name)) && !/light|lamp|lens|badge|plate/i.test(o.name.replace(/lights?_and_glass/i, '')) && !(/light|lamp|lens/i.test(m.name) && !/glass/i.test(m.name));
  // a copy for the windows only: many models share one material between the windows and the headlights
  C.obj.traverse(o => { if (!o.isMesh || o.userData.heroCard) return; const f = (m) => { if (!isGlass(m, o)) return m; const q = m.clone(); q.opacity = GLASS; return q; }; o.material = Array.isArray(o.material) ? o.material.map(f) : f(o.material); }); };
/**
 * Puts the hero into a car: scaled so the head is under the roof and the whole face above the sill. The hero becomes a child of the car and drives with it.
 *   side: -1 | 1 (z of the seat, nose on +x: -1 is the driver's seat of most countries, 1 of Britain and Japan; look from that side);  row: 0 front, 1 back;  own: the model has a steering wheel of its own at that place;  face: which way the card looks, in the axes of the car: 'side' (camera at the window) | 'front' (through the windscreen) | an angle
 * Give the hero its height for life outside back with leaveCar(hero).
 */
export function rideIn(hero, C, { side = -1, row = 0, face = 'side', hat = null, wheel = row === 0, own = false } = {}) { clearGlass(C); const G = hero.group, tall = hat ?? (/cap|beanie|fedora|cowboy|bowler|tophat|straw|tricorn|hardhat|chef|crown|captain|driver|police|army|aviator/.test(hero.design.hair ?? '') || !!hero.design.helmet || hero.design.outfit === 'spacesuit'), top = tall ? -70 : 5, sy = hero.scaleY, d = (y) => (975 - y) * sy / 1000 + 0;
  const roof0 = C.roof - 0.025, h = Math.min(HUMAN, (roof0 - C.sill) / (d(top) - d(418))), roof = Math.min(roof0, C.sill + 0.03 + (d(top) - d(418)) * h), k = h / hero.height; hero.outside ??= G.parent; if (G.parent !== C.obj) C.obj.add(G); G.visible = true; hero.shadow.visible = false; hero.ride = k;
  const yaw = face === 'side' ? (side > 0 ? 0 : Math.PI) : face === 'front' ? Math.PI / 2 : face, win = C.windows[row ? Math.max(0, C.windows.length - 2) : C.windows.length - 1], x = win[1] - win[0] < h * 0.6 ? (win[0] + win[1]) / 2 : Math.min((win[0] + win[1]) / 2, win[0] + h * 0.36); G.position.set(x, roof - d(top) * h, side * C.wide * 0.19); G.rotation.set(0, yaw, 0); hero.inScale = k;
  const w = wheel ? (hero.wheel ??= (() => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 10, 40), new THREE.MeshStandardMaterial({ color: '#15151a', roughness: 0.5 })); m.castShadow = true; return m; })()) : null; if (hero.wheel) hero.wheel.visible = !!w && !own;
  if (w) { if (w.parent !== C.obj) C.obj.add(w); const n = V(Math.sin(yaw), 0, Math.cos(yaw)), sideOn = Math.abs(n.x) < 0.5, wx = x + (sideOn ? h * 0.3 : h * 0.12); w.position.set(wx, C.sill - 0.02, side * C.wide * 0.19 + (sideOn ? n.z * h * 0.03 : 0)); w.rotation.set(0, sideOn ? Math.PI / 2 - 0.3 : Math.PI / 2, 0); w.scale.setScalar(h / 1.3); }
  const pose = { ride: k, steady: true, energy: 0.6 }; if (w) { const R = 0.17 * h / 1.3, wp = (a) => C.obj.localToWorld(V(0, R * Math.sin(a), R * Math.cos(a)).applyAxisAngle(V(0, 1, 0), w.rotation.y - Math.PI / 2).add(w.position)).toArray(); const near = side > 0 === (yaw === 0) ? 1 : 1; pose.handR = pose.handL = 'fist'; pose.handTo = face === 'front' ? { L: { p: wp(2.7), hidden: true }, R: { p: wp(0.4), hidden: true } } : { L: { p: wp(1.2), bend: [20, 30], hidden: true }, R: { p: wp(0.2 * near), bend: [30, 40], hidden: true } }; }
  return pose; }
export function leaveCar(hero) { if (hero.outside) { hero.outside.add(hero.group); hero.outside = null; } hero.inScale = null; hero.shadow.visible = true; if (hero.wheel) hero.wheel.visible = false; }

/** the real height of a thing at x, z: folds, books and cloths included */
export const topOf = (obj, x, z) => { const o = root(obj); o.updateWorldMatrix(true, true); return shoot(solid(o), V(x, 60, z), V(0, -1, 0), 120)[0]?.point.y ?? null; };
/** a hand lying on a table or a counter in front of the hero: handTo: { L: rest(hero, 'L', point) }. The arm is drawn over the table top, so it never disappears under the edge */
export const rest = (hero, side, p, k = 1) => ({ p, k, over: true, bend: [70, -5] });
