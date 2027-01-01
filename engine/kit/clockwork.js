// clockwork.js: buildings that put themselves together. Materials, parts (merged per material: thousands of pieces = a few draw calls), shapes, walls, roofs, gears, turntables and the move itself (mech).
// How to build with it: references/CLOCKWORK.md. Examples: scenes/eiffel (one tower), scenes/london (four places and a medallion).
import { THREE, RoundedBoxGeometry, canvasTex } from '/engine/cine.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const cl = (x) => Math.min(1, Math.max(0, x));
/** a machine's move: eased start, quick middle, a small overshoot that rings out. 0 before a, 1 after b */
export const mech = (t, a, b, over = 0.018) => { const x = (t - a) / (b - a); if (x <= 0) return 0; if (x < 1) { const e = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; return 0.3 * e + 0.7 * x ** 2.6; } const s = t - b; return 1 + over * Math.sin(s * 26) * Math.exp(-s * 9); };

// surface with grain in object space (no uv needed): colour, roughness and a fine bump
const grain = (m, { col = 0.12, rough = 0.2, bump = 0.02, scale = 3, joints = 0 } = {}) => { m.onBeforeCompile = (s) => {
  s.vertexShader = 'varying vec3 vOP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position;');
  s.fragmentShader = `varying vec3 vOP; float gh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
   float gn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }
   float gf(vec3 p){ return gn(p) * 0.5 + gn(p * 2.7 + 3.1) * 0.3 + gn(p * 7.3 + 9.2) * 0.2; }\n` + s.fragmentShader
   .replace('#include <color_fragment>', `#include <color_fragment>\n float gA = gf(vOP * ${scale.toFixed(2)}); diffuseColor.rgb *= 1.0 + (gA - 0.5) * ${(col * 2).toFixed(3)};
     ${joints ? `{ float r = floor(vOP.y / ${joints.toFixed(3)}); float jy = abs(fract(vOP.y / ${joints.toFixed(3)}) - 0.5); float u = (vOP.x + vOP.z) / ${(joints * 2.1).toFixed(3)} + 0.5 * mod(r, 2.0); float jx = abs(fract(u) - 0.5); float j = max(smoothstep(0.44, 0.5, jy), smoothstep(0.47, 0.5, jx)); diffuseColor.rgb *= 1.0 - 0.28 * j; diffuseColor.rgb *= 0.92 + 0.16 * gh(vec3(floor(u), r, 1.0)); }` : ''}`)
   .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (gf(vOP * ${(scale * 1.7).toFixed(2)} + 5.0) - 0.5) * ${(rough * 2).toFixed(3)}, 0.06, 1.0);`)
   .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float b = gf(vOP * ${(scale * 4).toFixed(2)}) * ${bump.toFixed(4)}; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 gr = sign(det) * (dFdx(b) * r1 + dFdy(b) * r2); vec3 nn = abs(det) * normal - gr; float nl = dot(nn, nn); if (nl > 1e-24) normal = nn * inversesqrt(nl); }`); };
  m.customProgramCacheKey = () => 'grain' + [col, rough, bump, scale, joints].join(); return m; };
const S = (color, roughness, metalness, g, x = {}) => grain(new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...x }), g);
export const MATS = () => ({
  stone: S('#e2d0aa', 0.62, 0.0, { col: 0.16, rough: 0.15, bump: 0.006, scale: 2.2, joints: 0.24 }),
  pale: S('#f6e8c8', 0.5, 0.05, { col: 0.1, rough: 0.15, bump: 0.008, scale: 3 }),
  gold: S('#ffc75c', 0.2, 1, { col: 0.12, rough: 0.1, bump: 0.0012, scale: 5 }),
  dgold: S('#c98a3a', 0.3, 1, { col: 0.22, rough: 0.14, bump: 0.002, scale: 4 }),
  copper: S('#c06034', 0.32, 1, { col: 0.25, rough: 0.16, bump: 0.002, scale: 3 }),
  steel: S('#a9c0d6', 0.24, 1, { col: 0.12, rough: 0.16, bump: 0.004, scale: 4 }),
  iron: S('#2b3138', 0.42, 0.85, { col: 0.25, rough: 0.2, bump: 0.01, scale: 4 }),
  slate: S('#33434d', 0.4, 0.55, { col: 0.25, rough: 0.2, bump: 0.01, scale: 5 }),
  night: S('#101a2a', 0.28, 0.35, { col: 0.2, rough: 0.1, bump: 0.0005, scale: 5 }, { clearcoat: 1, clearcoatRoughness: 0.12 }),
  blue: S('#2f86c0', 0.28, 0.3, { col: 0.12, rough: 0.08, bump: 0.0005, scale: 4 }, { clearcoat: 1, clearcoatRoughness: 0.1 }),
  lead: S('#7f97a6', 0.32, 0.75, { col: 0.18, rough: 0.14, bump: 0.002, scale: 4 }),
  letter: S('#ffd070', 0.34, 0.45, { col: 0.04, rough: 0.05, bump: 0.0003, scale: 4 }, { emissive: '#d08a28', emissiveIntensity: 0.4 }),
  red: S('#a30f1c', 0.25, 0.25, { col: 0.12, rough: 0.08, bump: 0.0004, scale: 4 }, { clearcoat: 1, clearcoatRoughness: 0.08 }),
  green: S('#0c5a45', 0.25, 0.3, { col: 0.12, rough: 0.08, bump: 0.0004, scale: 4 }, { clearcoat: 1, clearcoatRoughness: 0.08 }),
  cream: S('#f4ead6', 0.22, 0.0, { col: 0.05, rough: 0.06, bump: 0.0003, scale: 4 }, { clearcoat: 1, clearcoatRoughness: 0.08 }),
});
export const glow = (color = '#ffb45a', off = '#1a1712') => { const m = new THREE.MeshStandardMaterial({ color: off, roughness: 0.2, metalness: 0.1, emissive: color, emissiveIntensity: 0 }); return m; };

export class Part {
  constructor(parent) { this.g = new THREE.Group(); parent?.add(this.g); this.b = new Map(); this.pre = null; }
  add(mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = 1) { let q = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])))); if (this.pre) q.applyMatrix4(this.pre); if (!this.b.has(mat)) this.b.set(mat, []); this.b.get(mat).push(q); return this; }
  box(mat, w, h, d, x = 0, y = 0, z = 0, r = [0, 0, 0], bev) { const e = Math.min(bev ?? 0.02, w * 0.3, h * 0.3, d * 0.3); return this.add(mat, new RoundedBoxGeometry(w, h, d, 1, e), [x, y, z], r); }
  cyl(mat, r0, r1, h, x = 0, y = 0, z = 0, n = 16, r = [0, 0, 0]) { return this.add(mat, new THREE.CylinderGeometry(r0, r1, h, n), [x, y, z], r); }
  ring(mat, R, r, x = 0, y = 0, z = 0, rot = [0, 0, 0], n = 48, k = 8) { return this.add(mat, new THREE.TorusGeometry(R, r, k, n), [x, y, z], rot); }
  ball(mat, r, x, y, z, n = 14) { return this.add(mat, new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), [x, y, z]); }
  lathe(mat, pts, x = 0, y = 0, z = 0, n = 96) { return this.add(mat, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), [x, y, z]); }
  ext(mat, shape, d, p, r = [0, 0, 0], bev = 0.015, seg = 8, bs = 1, bt = bev) { let g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bt, bevelSegments: bs, bevelOffset: bs > 1 ? -bev : 0, curveSegments: seg }); if (bs > 1) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); } return this.add(mat, g, p, r); }
  sides(fn, n = 4) { for (let i = 0; i < n; i++) { this.pre = new THREE.Matrix4().makeRotationY(i * 2 * Math.PI / n); fn(i); } this.pre = null; return this; }
  done() { for (const [m, l] of this.b) { const q = new THREE.Mesh(mergeGeometries(l), m); q.castShadow = q.receiveShadow = true; this.g.add(q); } this.b.clear(); return this.g; }
}
// ---- shapes
export const lancet = (w, h, C = THREE.Shape) => { const s = new C(), a = w / 2, y = h - w * 0.95; s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, y); s.quadraticCurveTo(a, y + w * 0.6, 0, h); s.quadraticCurveTo(-a, y + w * 0.6, -a, y); s.closePath(); return s; };
export const archFrame = (w, h, b) => { const s = lancet(w + 2 * b, h + 1.6 * b), i = lancet(w, h, THREE.Path); s.holes.push(i); return s; };
export const poly = (...p) => { const s = new THREE.Shape(); p.forEach((q, i) => i ? s.lineTo(...q) : s.moveTo(...q)); s.closePath(); return s; };
const circle = (r, C = THREE.Shape, x = 0, y = 0) => { const s = new C(); s.absarc(x, y, r, 0, Math.PI * 2, false); return s; };
export const annulus = (R, r) => { const s = circle(R); s.holes.push(circle(r, THREE.Path)); return s; };
/** a gear lying in the xz plane, centre at the origin of its own group */
export function gear(parent, mat, R, { h = 0.16, n = Math.round(R * 14), spokes = 6, hub, trim } = {}) {
  const P = new Part(parent), td = Math.min(0.16, R * 0.12), s = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, d = 2 * Math.PI / n, q = (r, b) => [Math.cos(b) * r, Math.sin(b) * r]; const pts = [q(R - td, a), q(R - td, a + d * 0.28), q(R, a + d * 0.4), q(R, a + d * 0.72), q(R - td, a + d * 0.86)]; pts.forEach((p, k) => i || k ? s.lineTo(...p) : s.moveTo(...p)); } s.closePath();
  const ri = R - td - R * 0.13; s.holes.push(circle(ri, THREE.Path)); const f = [-Math.PI / 2, 0, 0];
  P.ext(mat, s, h, [0, 0, 0], f, 0.012, 32); for (let i = 0; i < spokes; i++) { const a = i / spokes * 2 * Math.PI, L = ri - R * 0.14; P.add(mat, new RoundedBoxGeometry(L + 0.06, h * 0.6, R * 0.09, 1, 0.01), [Math.cos(a) * (R * 0.14 + L / 2), h * 0.5, -Math.sin(a) * (R * 0.14 + L / 2)], [0, a, 0]); }
  P.cyl(hub ?? mat, R * 0.19, R * 0.21, h * 1.5, 0, h * 0.6, 0, 24); P.cyl(trim ?? mat, R * 0.08, R * 0.1, h * 2.1, 0, h * 0.75, 0, 16); P.ring(trim ?? mat, ri + R * 0.05, R * 0.018, 0, h + 0.02, 0, [Math.PI / 2, 0, 0], 64, 6); return P.done(); }
/** Roman numeral as pieces of metal, centred, height h, in the xy plane */
export function roman(P, mat, txt, h, d, put) { const w = { I: 0.26, V: 0.72, X: 0.74 }, tot = [...txt].reduce((a, c) => a + w[c] * h, 0); let x = -tot / 2; for (const c of txt) { const cw = w[c] * h, m = x + cw / 2, b = h * 0.13; if (c === 'I') put(m, 0, b, h, 0); if (c === 'V') { put(m - h * 0.15, 0, b, h * 1.03, 0.29); put(m + h * 0.15, 0, b * 0.55, h * 1.03, -0.29); } if (c === 'X') { put(m, 0, b, h * 1.12, 0.52); put(m, 0, b * 0.55, h * 1.12, -0.52); } if (c === 'I') { put(m, h * 0.5, b * 1.9, h * 0.06, 0); put(m, -h * 0.5, b * 1.9, h * 0.06, 0); } x += cw; } }
export const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** a Gothic wall in the xy plane, front = +z, x centred, y from 0 to h */
export function gothic(P, m, w, h, { bays = 5, rows = 3, glass, cornice = true } = {}) {
  P.box(m.stone, w, h, 0.18, 0, h / 2, -0.09, [0, 0, 0], 0.01); const bw = (w - 0.36) / bays, rh = (h - 0.4) / rows, x0 = -(w - 0.36) / 2;
  for (let i = 0; i <= bays; i++) { P.box(m.pale, 0.07, h - 0.3, 0.13, x0 + i * bw, h / 2, 0.05); P.box(m.gold, 0.022, h - 0.36, 0.02, x0 + i * bw, h / 2, 0.122, [0, 0, 0], 0.004); }
  for (let r = 0; r < rows; r++) { const y = 0.22 + r * rh, wh = rh * 0.68, sp = rh * 0.2;
    P.box(m.pale, w, 0.07, 0.2, 0, y, 0.06); P.box(m.gold, w, 0.025, 0.05, 0, y + 0.055, 0.14, [0, 0, 0], 0.006);
    for (let i = 0; i < bays; i++) { const x = x0 + (i + 0.5) * bw, ww = bw - 0.19;
      P.ring(m.gold, Math.min(sp, bw) * 0.24, 0.016, x, y + sp * 0.62, 0.035, [0, 0, 0], 14, 5); P.ball(m.gold, 0.028, x, y + sp * 0.62, 0.03, 8);
      P.ext(m.pale, archFrame(ww, wh, 0.035), 0.06, [x, y + sp + 0.04, 0.0], [0, 0, 0], 0.008, 5); P.ext(glass, lancet(ww, wh), 0.01, [x, y + sp + 0.04, 0.004], [0, 0, 0], 0, 5);
      P.box(m.dgold, 0.016, wh * 0.9, 0.02, x, y + sp + 0.04 + wh * 0.45, 0.025, [0, 0, 0], 0.003); for (const q of [0.3, 0.6]) P.box(m.dgold, ww, 0.014, 0.02, x, y + sp + 0.04 + wh * q, 0.025, [0, 0, 0], 0.003); } }
  if (cornice) { P.box(m.pale, w + 0.06, 0.1, 0.28, 0, h - 0.14, 0.08); P.box(m.gold, w + 0.12, 0.05, 0.34, 0, h - 0.06, 0.1); const n = Math.round(w / 0.15); for (let i = 0; i < n; i++) P.box(m.gold, 0.06, 0.07, 0.07, -w / 2 + (i + 0.5) * w / n, h - 0.23, 0.12, [0, 0, 0], 0.01); }
}
/** an octagonal corner turret standing at the origin */
export function turret(P, m, r, h, x, z, { cap = 0, bands = 6 } = {}) { P.cyl(m.stone, r, r, h, x, h / 2, z, 8, [0, Math.PI / 8, 0]); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; P.box(m.pale, 0.045, h, 0.045, x + Math.cos(a + Math.PI / 8) * r, h / 2, z + Math.sin(a + Math.PI / 8) * r, [0, -a, 0], 0.01); }
  for (let i = 0; i <= bands; i++) { const y = 0.05 + (h - 0.1) * i / bands; P.cyl(m.pale, r * 1.18, r * 1.18, 0.07, x, y, z, 8, [0, Math.PI / 8, 0]); P.cyl(m.gold, r * 1.24, r * 1.24, 0.025, x, y + 0.045, z, 8, [0, Math.PI / 8, 0]); }
  if (cap) { P.cyl(m.gold, r * 1.35, r * 1.1, 0.1, x, h + 0.05, z, 8); P.cyl(m.pale, 0.02, r * 0.95, cap, x, h + 0.1 + cap / 2, z, 8); for (let i = 1; i < 5; i++) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, q = r * 0.95 * (1 - i / 5); P.ball(m.gold, 0.035, x + Math.cos(a) * q, h + 0.1 + cap * i / 5, z + Math.sin(a) * q, 6); } P.ball(m.gold, 0.07, x, h + 0.12 + cap, z, 10); P.cyl(m.gold, 0.006, 0.018, 0.3, x, h + 0.3 + cap, z, 6); } }
/** the picture of the clock's glass */
export const dialTex = () => canvasTex(1024, 1024, (x, w) => { const c = w / 2; x.fillStyle = '#fff3d2'; x.fillRect(0, 0, w, w); const g = x.createRadialGradient(c, c, 40, c, c, c); g.addColorStop(0, '#fffaf0'); g.addColorStop(0.6, '#fdeac0'); g.addColorStop(1, '#e9c684'); x.fillStyle = g; x.fillRect(0, 0, w, w); x.translate(c, c); x.strokeStyle = '#1b2a4a';
  const ring = (r, l) => { x.lineWidth = l; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }; ring(498, 18); ring(440, 7); ring(326, 7); ring(312, 3); ring(120, 5); ring(70, 4);
  for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * Math.PI / 30); x.lineWidth = i % 5 ? 5 : 16; x.beginPath(); x.moveTo(0, -442); x.lineTo(0, -492); x.stroke(); x.restore(); }
  for (let i = 0; i < 12; i++) { x.save(); x.rotate(i * Math.PI / 6); x.lineWidth = 3; x.beginPath(); x.moveTo(0, -120); x.lineTo(0, -312); x.stroke(); x.beginPath(); x.ellipse(0, -215, 26, 80, 0, 0, 7); x.stroke(); x.rotate(Math.PI / 12); x.beginPath(); x.moveTo(0, -120); x.lineTo(0, -312); x.stroke(); x.beginPath(); x.arc(0, -285, 24, 0, 7); x.stroke(); x.restore();
    x.save(); x.rotate(i * Math.PI / 6); x.fillStyle = '#16264a'; x.font = "700 98px Baskerville, 'Libre Baskerville', 'Times New Roman', serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.scale(0.82, 1); x.fillText(ROMAN[i], 0, -381); x.restore(); } });

// ---- small helpers
export const PI = Math.PI; export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const ss = (t, a, b) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
export const RY = (a) => new THREE.Matrix4().makeRotationY(a); export const TR = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z); export const MAX = (...q) => q.reduce((a, b) => a.multiply(b), new THREE.Matrix4());
export const flat = [PI / 2, 0, 0]; export const on = (t, a) => { const x = t - a; return x < 0 ? 0 : x < 0.35 ? (Math.sin(x * 70) > 0 ? 0.35 : 0.9) : 1; };
export const oct = (P, mat, x, y, z, s, r = [0, 0, 0]) => P.add(mat, new THREE.OctahedronGeometry(1, 0), [x, y, z], r, s);
export const roundTop = (w, h, C = THREE.Shape) => { const s = new C(), a = w / 2; s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, h - a); s.absarc(0, h - a, a, 0, PI, false); s.lineTo(-a, 0); return s; };
export const roundFrame = (w, h, b) => { const s = roundTop(w + 2 * b, h + b); s.holes.push(roundTop(w, h, THREE.Path)); return s; };

/** a classical wall: columns, round-topped windows, balustrade; front = +z, x centred, y from 0 to h */
export const classic = (P, m, w, h, { bays, glass, rows = 2 }) => { P.box(m.stone, w, h, 0.16, 0, h / 2, -0.08, [0, 0, 0], 0.01); const bw = w / bays, rh = h / rows; for (let r = 0; r < rows; r++) { const y = r * rh; P.box(m.pale, w + 0.04, 0.12, 0.16, 0, y + 0.06, 0.05); P.box(m.pale, w + 0.06, 0.1, 0.24, 0, y + rh - 0.12, 0.07); P.box(m.gold, w + 0.1, 0.045, 0.3, 0, y + rh - 0.04, 0.09, [0, 0, 0], 0.01);
    for (let i = 0; i <= bays; i++) for (const s of i && i < bays ? [-0.07, 0.07] : [0]) { const x = clamp(-w / 2 + i * bw + s, -w / 2 + 0.06, w / 2 - 0.06); P.cyl(m.pale, 0.045, 0.052, rh - 0.4, x, y + rh / 2 - 0.02, 0.06, 10); P.box(m.gold, 0.13, 0.08, 0.13, x, y + rh - 0.22, 0.06, [0, 0, 0], 0.02); P.box(m.pale, 0.12, 0.07, 0.12, x, y + 0.16, 0.06, [0, 0, 0], 0.01); }
    for (let i = 0; i < bays; i++) { const x = -w / 2 + (i + 0.5) * bw, ww = Math.min(0.4, bw * 0.42); P.ext(m.gold, roundFrame(ww, rh * 0.52, 0.045), 0.05, [x, y + rh * 0.23, 0.0], [0, 0, 0], 0.008, 8); P.ext(glass, roundTop(ww, rh * 0.52), 0.012, [x, y + rh * 0.23, 0.0], [0, 0, 0], 0, 8); P.box(m.dgold, 0.018, rh * 0.5, 0.02, x, y + rh * 0.48, 0.02, [0, 0, 0], 0.003); P.box(m.dgold, ww, 0.018, 0.02, x, y + rh * 0.45, 0.02, [0, 0, 0], 0.003); } }
  const n = Math.round(w / 0.16); for (let i = 0; i < n; i++) P.cyl(m.pale, 0.03, 0.04, 0.2, -w / 2 + (i + 0.5) * w / n, h + 0.1, 0.05, 6); P.box(m.gold, w + 0.06, 0.05, 0.12, 0, h + 0.22, 0.05, [0, 0, 0], 0.01); };
/** a bar from point a to point b, w thick: girders, cables, lattice */
export const bar = (P, mat, a, b, w, d = w) => { const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); return P.add(mat, new THREE.BoxGeometry(w, L, d), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z]); };
/** an iron mast with lattice on its sides between heights ys: at(y) = [centre x, centre z, half width] */
export const lattice = (P, edge, web, ys, at, { w = 0.07, t = 0.035 } = {}) => { const q = (y, i) => { const [x, z, h] = at(y); return [x + [1, 1, -1, -1][i] * h, y, z + [1, -1, -1, 1][i] * h]; }; for (let k = 0; k < ys.length; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, y = ys[k], n = ys[k + 1]; bar(P, edge, q(y, i), q(y, j), t * 1.3); if (n == null) continue; bar(P, edge, q(y, i), q(n, i), w); bar(P, web, q(y, i), q(n, j), t); bar(P, web, q(y, j), q(n, i), t); } };
/** a lattice beam along +x, L long, h high, at depth z */
export const truss = (P, m, L, h, z, mat, trim) => { P.box(mat, L, 0.12, 0.1, L / 2, h, z); P.box(mat, L, 0.12, 0.1, L / 2, 0, z); P.box(trim, L, 0.04, 0.12, L / 2, h + 0.08, z, [0, 0, 0], 0.008); const n = Math.max(2, Math.round(L / h)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) P.box(m.cream, 0.06, Math.hypot(L / n, h), 0.06, (i + 0.5) * L / n, h / 2, z, [0, 0, s * Math.atan(L / n / h)], 0.01); };
/** a four-leaf roof that shuts like a flower: leaf.piv.rotation.x = -leaf.lean when shut, + PI * 0.6 when open. w0 wide below, w1 above, h high; dorm = [[x, y along the slope, size]] */
export const petals = (parent, m, w0, w1, h, dorm = [], glass) => [0, 1, 2, 3].map(i => { const turn = new THREE.Group(); turn.rotation.y = i * PI / 2; parent.add(turn); const piv = new THREE.Group(); piv.position.set(0, 0, w0 / 2); turn.add(piv); const lean = Math.atan((w0 - w1) / 2 / h), L = Math.hypot(h, (w0 - w1) / 2), P = new Part(piv);
  P.ext(m.slate, poly([-w0 / 2, 0], [w0 / 2, 0], [w1 / 2, L], [-w1 / 2, L]), 0.05, [0, 0, -0.06], [0, 0, 0], 0.01); const n = Math.round(L / 0.2); for (let k = 1; k < n; k++) { const q = k / n, w = w0 + (w1 - w0) * q; P.box(k % 4 === 0 ? m.gold : m.iron, w - 0.04, k % 4 === 0 ? 0.045 : 0.03, 0.05, 0, q * L, 0.01, [0, 0, 0], 0.008); }
  for (const s of [-1, 1]) { const a = Math.atan((w0 - w1) / 2 / L); P.box(m.gold, 0.1, Math.hypot(L, (w0 - w1) / 2), 0.12, s * (w0 + w1) / 4, L / 2, 0, [0, 0, s * a]); for (let k = 1; k < 9; k++) P.ball(m.gold, 0.05, s * (w0 + (w1 - w0) * k / 9) / 2, L * k / 9, 0.09, 7); } P.box(m.gold, w0 + 0.1, 0.09, 0.16, 0, 0.03, 0);
  for (const [x, y, s] of dorm) { P.ext(m.gold, archFrame(0.2 * s, 0.42 * s, 0.045 * s), 0.16, [x, y, 0.0], [0, 0, 0], 0.01, 6); P.ext(glass, lancet(0.2 * s, 0.42 * s), 0.02, [x, y, 0.08], [0, 0, 0], 0, 6); P.add(m.gold, new THREE.OctahedronGeometry(0.05 * s, 0), [x, y + 0.6 * s, 0.1], [0, 0, 0], [1, 2.2, 1]); } P.done(); return { piv, lean }; });

/** a round table with works in it, top at y = 0 */
export function table(parent, m, R, { plate = m.night, alt = m.copper, inner = 0.3, sectors = 24, wheels = 8, spin = 1 } = {}) {
  const g = new THREE.Group(); parent.add(g); const P = new Part(g), r0 = R * inner, r1 = R * 0.8;
  P.lathe(m.iron, [[0, -0.95], [R * 0.98, -0.95], [R, -0.7], [R, -0.1], [R * 0.98, 0.04], [R * 0.95, 0.04], [R * 0.95, -0.3]], 0, 0, 0, 128); P.lathe(m.iron, [[R * 0.96, -0.6], [r0 * 0.9, -0.6]]); P.lathe(m.steel, [[r0, -0.6], [r0, -0.02], [r0 * 0.97, 0.03], [0, 0.03]]);
  for (const [r, w] of [[R * 0.975, 0.06], [R * 1.0, 0.045], [r0, 0.045], [r0 * 0.86, 0.025]]) P.ring(m.gold, r, w, 0, r === R ? -0.35 : 0.05, 0, flat, 160); for (const r of [r0 + 0.35, (r0 + r1) * 0.5, r1 - 0.12]) P.lathe(m.gold, [[r + 0.06, -0.6], [r + 0.06, -0.54], [r - 0.06, -0.54], [r - 0.06, -0.6]]);
  for (let i = 0; i < sectors; i++) { P.pre = RY((i + 0.5) / sectors * 2 * PI); const a = r0 + 0.5, b = (r0 + r1) / 2 - 0.15, k = Math.tan(PI / sectors) * 0.86; P.ext(i % 2 ? alt : plate, poly([-a * k, a], [a * k, a], [b * k, b], [-b * k, b]), 0.03, [0, -0.58, 0], flat, 0.012); oct(P, m.gold, 0, -0.54, (a + b) / 2, [0.09, 0.05, (b - a) * 0.3]); const c = b + 0.3, d = r1 - 0.25; P.ext(i % 2 ? plate : m.steel, poly([-c * k, c], [c * k, c], [d * k, d], [-d * k, d]), 0.03, [0, -0.58, 0], flat, 0.012); }
  for (let i = 0; i < 72; i++) { P.pre = RY(i / 72 * 2 * PI); P.box(i % 6 ? m.steel : m.gold, 0.035, 0.03, r0 * (i % 6 ? 0.08 : 0.14), 0, 0.045, r0 * 0.93, [0, 0, 0], 0.006); } P.pre = null; P.done();
  const rim = new Part(g); rim.lathe(m.night, [[R * 0.955, -0.5], [R * 0.955, 0.05], [r1, 0.05], [r1, -0.5]], 0, 0, 0, 160); for (const r of [r1 + 0.04, R * 0.945]) rim.ring(m.gold, r, 0.035, 0, 0.06, 0, flat, 160, 6);
  for (let i = 0; i < 60; i++) { rim.pre = RY(i / 60 * 2 * PI); const c = (r1 + R * 0.955) / 2; if (i % 5) rim.box(m.gold, 0.035, 0.03, R * 0.03, 0, 0.065, R * 0.925, [0, 0, 0], 0.006); else { oct(rim, m.gold, 0, 0.07, c, [0.13, 0.07, R * 0.055]); rim.ball(m.cream, 0.05, 0.3, 0.07, c, 8); rim.ball(m.cream, 0.05, -0.3, 0.07, c, 8); } } for (let i = 0; i < 110; i++) { rim.pre = RY(i / 110 * 2 * PI); rim.box(m.gold, R * 0.018, 0.18, 0.18, 0, -0.14, r1 - 0.07, [0, 0, 0], 0.02); } rim.pre = null; rim.done();
  const G = []; for (let i = 0; i < wheels; i++) { const a = (i + 0.5) / wheels * 2 * PI, big = i % 2 === 0, r = (r1 - r0) * (big ? 0.31 : 0.2), d = big ? (r0 + r1) / 2 : r1 - r - 0.12, w = gear(g, [m.gold, m.steel, m.dgold, m.copper][i % 4], r, { trim: m.gold, hub: m.dgold, spokes: big ? 8 : 5 }); w.position.set(Math.sin(a) * d, big ? -0.4 : -0.28, Math.cos(a) * d); G.push([w, (big ? 0.8 : -1.4) * spin]); }
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb858').multiplyScalar(3) }); for (const r of [r0 * 1.06, r1 - 0.24]) { const q = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.07, 128), ringM); q.rotation.x = -PI / 2; q.position.y = -0.5; g.add(q); }
  return { g, turn(t) { G.forEach(([w, s]) => w.rotation.y = s * t); rim.g.rotation.y = -0.14 * t * spin; } };
}
