// Retro two-door car, built like the locomotive: a real side profile with wheel arches and tumblehome, a glass
// cabin with an interior, painted roof and pillars, chrome bumpers, oval grille, ringed headlights, whitewall
// tyres with hubcaps, door seams, handles, mirrors, plates, side trim, hood ornament, exhaust.
// Units: metres, nose along +x, wheels on y = 0. Length 4.25 m.
//   const c = car({ color: '#d8342a', roof: '#f2ead8', plate: 'KST 214', seed: 2 });   c.g (group)
//   c.lights(on)      headlights + tail lights;  c.drive(dist)  spins the wheels for a distance travelled
//   c.wheels, c.doorL / c.doorR (hinged groups, .rotation.y to open), c.tank (local box of the fuel tank for cutaway)
import { THREE, MAT, M, canvasTex, noiseTex, RoundedBoxGeometry } from '../cine.js';

const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** smooth body surface lofted through superellipse sections along x. prof(x) -> { w, top, bot } (half-width, top y,
 * bottom y); p = squareness. Returns geometry with per-face material groups from cls(face centre, normal) -> 0 | 1.
 * arch: [[x, y, r], ...] wheel arches pushed out of the lower sides. */
function loft(prof, x0, x1, { N = 140, Mn = 96, p = 4.2, arch = [], cls = () => 0, tuck = 0 } = {}) {
  const pos = [], uv = [];
  for (let i = 0; i <= N; i++) { const x = x0 + (x1 - x0) * i / N, { w, top, bot } = prof(x), yc = (top + bot) / 2, h = Math.max(1e-4, (top - bot) / 2);
    for (let j = 0; j < Mn; j++) { const a = j / Mn * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      let z = w * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), y = yc + h * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / p);
      z *= 1 - tuck * Math.max(0, (y - yc) / h) ** 2;
      let xx = x;
      for (const [ax, ay, ar] of arch) { const dx = xx - ax, dy = y - ay, d = Math.hypot(dx, dy); if (d < ar && Math.abs(z) > w * 0.35) { const k = ar / Math.max(d, 1e-4); xx = ax + dx * k; y = ay + dy * k; if (y < bot) y = bot; } }
      pos.push(xx, y, z); uv.push(i / N, j / Mn); } }
  const idx0 = [], idx1 = [], P = (k) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  for (let i = 0; i < N; i++) for (let j = 0; j < Mn; j++) { const a = i * Mn + j, b = i * Mn + (j + 1) % Mn, c = (i + 1) * Mn + j, d = (i + 1) * Mn + (j + 1) % Mn;
    const pa = P(a), pd = P(d), ctr = pa.clone().add(pd).multiplyScalar(0.5); const nrm = P(c).sub(pa).cross(P(b).sub(pa)).normalize();
    (cls(ctr, nrm) ? idx1 : idx0).push(a, c, b, b, c, d); }
  // end caps: fan to the section centre
  const capS = (i, flip) => { const { top, bot } = prof(x0 + (x1 - x0) * i / N); const ci = pos.length / 3; pos.push(x0 + (x1 - x0) * i / N, (top + bot) / 2, 0); uv.push(i / N, 0.5);
    for (let j = 0; j < Mn; j++) { const a = i * Mn + j, b = i * Mn + (j + 1) % Mn; flip ? idx0.push(ci, a, b) : idx0.push(ci, b, a); } };
  capS(0, false); capS(N, true);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex([...idx0, ...idx1]); geo.addGroup(0, idx0.length, 0); geo.addGroup(idx0.length, idx1.length, 1); geo.computeVertexNormals(); return geo;
}
const smooth = (pts) => (x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; const t = (x - a) / (b - a), e = t * t * (3 - 2 * t); return va + (vb - va) * e; } return pts.at(-1)[1]; };

function tube(pts, r, mat, parent, closed = false) { return M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)), closed), 64, r, 12, closed), mat, [0, 0, 0], [0, 0, 0], parent); }

export function car(o = {}) {
  const g = new THREE.Group(), seed = o.seed ?? 2;
  const paint = MAT.paint(o.color ?? '#d8342a', { r: 0.28, cr: 0.04, x: { roughnessMap: noiseTex({ cells: 18, oct: 5, lo: 0.6, hi: 1.0, seed }), clearcoatRoughness: 0.05 } });
  const roofP = MAT.paint(o.roof ?? '#f2ead8', { r: 0.3, cr: 0.05 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#f2f4f8', metalness: 1, roughness: 0.07, envMapIntensity: 1.8, side: THREE.DoubleSide }), dark = MAT.matte('#141416', 0.6), rubber = new THREE.MeshStandardMaterial({ color: '#2a2a2f', roughness: 0.62, envMapIntensity: 0.9 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#020406', roughness: 0.04, metalness: 0.0, clearcoat: 0, specularIntensity: 0.6, envMapIntensity: 1.0, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const W = 1.74, R = 0.34, WX = 1.3;
  // ---- body: one lofted surface, fenders swell over the wheels, arches cut, nose and tail rounded in plan
  const L0 = -2.22, L1 = 2.22;
  const topF = smooth([[-2.22, 0.56], [-2.12, 0.82], [-1.85, 0.95], [-1.3, 0.98], [0.7, 0.99], [1.5, 0.94], [2.02, 0.84], [2.22, 0.56]]);
  const botF = smooth([[-2.22, 0.4], [-2.0, 0.3], [-1.6, 0.27], [1.6, 0.27], [2.0, 0.3], [2.22, 0.4]]);
  const plan = (x) => { const e = Math.max(0, 1 - Math.pow(Math.abs(x) / 2.24, 6)); return Math.pow(e, 0.28); };
  const fend = (x) => 0.035 * (Math.exp(-(((x - WX) / 0.55) ** 2)) + Math.exp(-(((x + WX) / 0.55) ** 2)));
  const bodyGeo = loft((x) => ({ w: (W / 2 + fend(x)) * plan(x), top: topF(x), bot: botF(x) }), L0, L1, { N: 160, Mn: 112, p: 4.6, tuck: 0.12, arch: [[-WX, R + 0.02, 0.45], [WX, R + 0.02, 0.45]] });
  { const P = bodyGeo.attributes.position, col = []; for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k);
      let c = 1 - 0.32 * ss(0.5, 0.29, y) - 0.5 * ss(0.31, 0.27, y);                                   // road dust on the sills, dark belly
      for (const ax of [-WX, WX]) { const d = Math.hypot(x - ax, y - R); c -= 0.22 * ss(0.62, 0.45, d) * ss(0.25, 0.6, Math.abs(z)); }   // spray around the arches
      c = Math.max(0.12, c); col.push(c, c * 0.97, c * 0.93); }
    bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); paint.vertexColors = true; }
  const body = M(bodyGeo, [paint, paint], [0, 0, 0], [0, 0, 0], g);
  for (const x of [-WX, WX]) for (const z of [-1, 1]) M(new THREE.CylinderGeometry(0.44, 0.44, 0.36, 40, 1, true), MAT.matte('#0c0c0e', 0.9, { x: { side: THREE.DoubleSide } }), [x, R + 0.02, z * 0.66], [Math.PI / 2, 0, 0], g).castShadow = false;
  // ---- cabin ("greenhouse"), built like a real sedan: flat glass panes leaning in (tumblehome), a roof slab with a
  // rounded edge, thin A and B pillars, a solid C pillar, chrome frames on every pane, wipers on the cowl
  const roofBack = roofP.clone(); roofBack.side = THREE.BackSide; const inner = MAT.matte('#2a2420', 0.9, { x: { side: THREE.BackSide } }), innerF = MAT.matte('#2a2420', 0.9);
  const BELT = 1.0, ROOF = 1.47, ZB = 0.79, ZR = 0.66;                         // belt and roof heights, half-widths
  const zw = (y) => ZB + (ZR - ZB) * (y - BELT) / (ROOF - BELT);              // side plane leans in with height
  const AX = (y) => 0.8 - (y - BELT) / (ROOF - BELT) * 0.56;                   // A pillar line: cowl 0.80 -> roof 0.24
  const CX = (y) => -1.4 + (y - BELT) / (ROOF - BELT) * 0.46;                  // C pillar line: deck -1.40 -> roof -0.94
  const onSide = (geo, zs, off = 0) => { const P = geo.attributes.position; for (let k = 0; k < P.count; k++) { const y = P.getY(k); P.setZ(k, zs * (zw(y) + off)); } geo.computeVertexNormals(); return geo; };
  const sideShape = (pts) => { const sh = new THREE.Shape(); sh.moveTo(...pts[0]); for (const p of pts.slice(1)) sh.lineTo(...p); return sh; };
  const rounded = (pts, rr) => { const sh = new THREE.Shape(), n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), r1 = Math.min(rr, da / 2, db / 2);
      const p1 = [p[0] + (a[0] - p[0]) / da * r1, p[1] + (a[1] - p[1]) / da * r1], p2 = [p[0] + (b[0] - p[0]) / db * r1, p[1] + (b[1] - p[1]) / db * r1];
      i ? sh.lineTo(...p1) : sh.moveTo(...p1); sh.quadraticCurveTo(p[0], p[1], ...p2); } sh.closePath(); return sh; };
  // painted side panels (pillars and the band under the roof), then glass on top of them
  for (const zs of [-1, 1]) {
    const geo = new THREE.ShapeGeometry(sideShape([[AX(BELT), BELT], [AX(ROOF), ROOF], [CX(ROOF), ROOF], [CX(BELT), BELT]]), 1); onSide(geo, zs);
    M(geo, [roofP], [0, 0, 0], [0, 0, 0], g).material = zs > 0 ? roofP : roofBack; M(geo, zs > 0 ? inner : innerF, [0, 0, 0], [0, 0, 0], g);
    const yT = ROOF - 0.07, yB = BELT + 0.035;
    const front = [[AX(yB) - 0.05, yB], [AX(yT) - 0.04, yT], [-0.33, yT], [-0.33, yB]], rear = [[-0.43, yB], [-0.43, yT], [CX(yT) + 0.2, yT], [CX(yB) + 0.42, yB]];
    for (const pts of [front, rear]) { const sh = rounded(pts, 0.07);
      M(onSide(new THREE.ShapeGeometry(sh, 8), zs, 0.004), glass, [0, 0, 0], [0, 0, 0], g);
      const op = sh.getPoints(8).map(([x, y]) => [x, y, zs * (zw(y) + 0.008)]); tube(op, 0.011, chrome, g, true); } }
  // windscreen and back light: panes on the slopes between the side planes, slightly wrapped at the corners
  const slope = (x0, y0, x1, y1, inset, wrap, mat) => { const seg = 24, pos = [], idx = [];
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= seg; j++) { const s = i / seg, t = j / seg * 2 - 1, y = y0 + (y1 - y0) * s, x = x0 + (x1 - x0) * s, w = zw(y) - inset;
      pos.push(x - wrap * t ** 4, y, t * w); }
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = M(geo, mat, [0, 0, 0], [0, 0, 0], g); return m; };
  for (const [xa, xb, k] of [[AX(BELT), AX(ROOF), 1], [CX(BELT), CX(ROOF), -1]]) { slope(xa, BELT, xb, ROOF, 0, 0, k > 0 ? roofBack : roofP); slope(xa, BELT, xb, ROOF, 0, 0, k > 0 ? innerF : inner); }
  M(new THREE.BoxGeometry(AX(ROOF) - CX(ROOF), 0.01, ZR * 2 - 0.04), MAT.matte('#3a3430', 0.9), [(AX(ROOF) + CX(ROOF)) / 2, ROOF - 0.035, 0], [0, 0, 0], g);   // headliner
  const ws = slope(AX(BELT + 0.03) + 0.012, BELT + 0.03, AX(ROOF - 0.04) + 0.012, ROOF - 0.04, 0.07, 0.05, glass);
  const bl = slope(CX(BELT + 0.1) - 0.012, BELT + 0.1, CX(ROOF - 0.05) - 0.012, ROOF - 0.05, 0.16, -0.04, glass);
  for (const [xa, ya, xb, yb, ins, wr] of [[AX(BELT + 0.03) + 0.016, BELT + 0.03, AX(ROOF - 0.04) + 0.016, ROOF - 0.04, 0.07, 0.05], [CX(BELT + 0.1) - 0.016, BELT + 0.1, CX(ROOF - 0.05) - 0.016, ROOF - 0.05, 0.16, -0.04]]) {
    const ring = []; const P = (s, t) => { const y = ya + (yb - ya) * s, x = xa + (xb - xa) * s; return [x - wr * t ** 4, y, t * (zw(y) - ins)]; };
    for (let j = 0; j <= 16; j++) ring.push(P(0, -1 + j / 8)); for (let i = 1; i <= 8; i++) ring.push(P(i / 8, 1)); for (let j = 1; j <= 16; j++) ring.push(P(1, 1 - j / 8)); for (let i = 7; i >= 1; i--) ring.push(P(i / 8, -1));
    tube(ring, 0.012, chrome, g, true); }
  // roof slab with a soft edge and rain gutters
  { const rw = ZR * 2 + 0.04, rl = AX(ROOF) - CX(ROOF) + 0.06; M(new RoundedBoxGeometry(rl, 0.07, rw, 4, 0.034), roofP, [(AX(ROOF) + CX(ROOF)) / 2, ROOF + 0.005, 0], [0, 0, 0], g);
    for (const zs of [-1, 1]) tube([[AX(ROOF) + 0.02, ROOF - 0.02, zs * (ZR + 0.02)], [CX(ROOF) - 0.02, ROOF - 0.02, zs * (ZR + 0.02)]], 0.009, chrome, g); }
  // pillars: round the sharp edges of the greenhouse
  for (const zs of [-1, 1]) { tube([[AX(BELT), BELT, zs * ZB], [AX(ROOF), ROOF, zs * ZR]], 0.032, roofP, g); tube([[CX(BELT), BELT, zs * ZB], [CX(ROOF), ROOF, zs * ZR]], 0.032, roofP, g);
    M(new THREE.BoxGeometry(0.1, ROOF - BELT, 0.02), roofP, [-0.38, (ROOF + BELT) / 2, zs * (zw((ROOF + BELT) / 2) + 0.003)], [zs * 0.27, 0, 0], g); }
  // wipers resting on the cowl, chrome belt line
  for (const z of [-0.34, 0.12]) { const wp = new THREE.Group(); wp.position.set(AX(BELT + 0.04) + 0.03, BELT + 0.05, z); wp.rotation.z = Math.atan2(ROOF - BELT, AX(BELT) - AX(ROOF)) - Math.PI / 2; g.add(wp);
    M(new THREE.BoxGeometry(0.012, 0.02, 0.48), MAT.matte('#101012', 0.5), [0, 0.012, 0.2], [0, 0.18, 0], wp); M(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12), chrome, [0, 0, 0], [0, 0, 0], wp); }
  for (const zs of [-1, 1]) tube([[0.95, BELT + 0.003, zs * (ZB + 0.004)], [-1.5, BELT + 0.003, zs * (ZB + 0.004)]], 0.012, chrome, g);
  // interior: seats, wheel, dash (seen through the glass)
  const seat = MAT.matte(o.seat ?? '#7a2a1a', 0.7);
  for (const z of [-0.38, 0.38]) { M(new THREE.BoxGeometry(0.5, 0.14, 0.52), seat, [0.0, 0.78, z], [0, 0, 0], g); M(new THREE.BoxGeometry(0.14, 0.55, 0.52), seat, [-0.28, 1.05, z], [0, 0, -0.15], g); }
  M(new THREE.BoxGeometry(0.4, 0.14, 1.3), seat, [-0.85, 0.82, 0], [0, 0, 0], g);
  M(new THREE.BoxGeometry(0.22, 0.12, 1.2), MAT.matte('#2a1a14', 0.5), [0.45, 0.97, 0], [0, 0, 0], g);
  M(new THREE.TorusGeometry(0.15, 0.016, 8, 32), MAT.matte('#e8e0d0', 0.4), [0.26, 1.1, 0.36], [0, Math.PI / 2, 0.45], g);
  // ---- doors: seams, handles, hinged groups (open with doorL.rotation.y)
  const seamM = MAT.matte('#1a0c0a', 0.8), doors = [];
  for (const zs of [-1, 1]) {
    const zz = zs * (W / 2 - 0.015);
    M(new THREE.BoxGeometry(0.008, 0.62, 0.01), seamM, [0.78, 0.66, zz], [0, 0, 0.03], g); M(new THREE.BoxGeometry(0.008, 0.62, 0.01), seamM, [-0.66, 0.66, zz], [0, 0, -0.05], g);
    M(new THREE.CapsuleGeometry(0.014, 0.14, 4, 8), chrome, [-0.5, 0.86, zz + zs * 0.015], [0, 0, Math.PI / 2], g);
    const d = new THREE.Group(); d.position.set(0.78, 0, zz); g.add(d); doors.push(d);
    // side trim spear + fuel cap
    tube([[1.95, 0.7, zs * (W / 2 - 0.05)], [0.6, 0.72, zs * (W / 2 - 0.005)], [-1.2, 0.7, zs * (W / 2 - 0.01)], [-1.98, 0.66, zs * (W / 2 - 0.08)]], 0.011, chrome, g);
    // mirror
    M(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 6), chrome, [0.62, 1.04, zs * (W / 2 + 0.03)], [zs * 0.6, 0, 0], g);
    M(lathe([[0.001, 0], [0.06, 0.0], [0.065, 0.03], [0.001, 0.045]], 20), chrome, [0.62, 1.1, zs * (W / 2 + 0.08)], [zs * Math.PI / 2, 0, 0], g);
  }
  M(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20), chrome, [-1.6, 0.86, W / 2 - 0.02], [Math.PI / 2, 0, 0], g);
  // panel seams: bonnet and boot lid, fender vents
  const bodyY = (x, z) => { const w = (W / 2 + fend(x)) * plan(x), top = topF(x), bot = botF(x), yc = (top + bot) / 2, h = (top - bot) / 2;
    const c = Math.pow(Math.min(0.999, Math.abs(z) / w), 4.6 / 2), sn = Math.sqrt(1 - c * c); return yc + h * Math.pow(sn, 2 / 4.6); };
  const seamOn = (x0, x1, z) => { const pts = []; for (let i = 0; i <= 20; i++) { const x = x0 + (x1 - x0) * i / 20; pts.push([x, bodyY(x, z) + 0.001, z]); } tube(pts, 0.004, seamM, g); };
  for (const zs of [-1, 1]) { seamOn(0.86, 2.06, zs * 0.56); seamOn(-1.42, -2.08, zs * 0.6);
    for (let k = 0; k < 3; k++) M(new THREE.CapsuleGeometry(0.009, 0.16, 4, 8), chrome, [0.72 + k * 0.05, 0.6 - k * 0.0, zs * (W / 2 + 0.02)], [0, 0, Math.PI / 2 - 0.25], g); }
  for (const x of [0.86]) { const pts = []; for (let i = 0; i <= 16; i++) { const z = -0.56 + 1.12 * i / 16; pts.push([x, bodyY(x, z) + 0.001, z]); } tube(pts, 0.004, seamM, g); }
  for (const z of [-0.62, 0.62]) { M(new THREE.CapsuleGeometry(0.035, 0.08, 6, 12), new THREE.MeshPhysicalMaterial({ color: '#f0a020', emissive: '#ff9a10', emissiveIntensity: 0.1, roughness: 0.15, clearcoat: 1 }), [2.18, 0.5, z], [Math.PI / 2, 0, 0], g); }
  M(new THREE.CapsuleGeometry(0.014, 0.22, 4, 8), chrome, [-2.1, 0.78, 0], [Math.PI / 2, 0, 0], g);                    // boot handle
  M(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 24), MAT.paint('#c81e1e', { r: 0.2 }), [2.275, 0.55, 0], [0, 0, Math.PI / 2], g);   // badge on the grille
  // ---- front: grille, bumper, headlights, ornament
  const gr = new THREE.Group(); gr.position.set(2.255, 0.55, 0); g.add(gr);
  { const pts = []; for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; pts.push([0.01, Math.sin(a) * 0.125, Math.cos(a) * 0.5]); } tube(pts, 0.022, chrome, gr, true); }
  M(new THREE.CircleGeometry(0.21, 40), dark, [-0.01, 0, 0], [0, Math.PI / 2, 0], gr).scale.set(2.4, 0.6, 1);
  for (let i = -3; i <= 3; i++) M(new THREE.CapsuleGeometry(0.007, 0.92 * Math.sqrt(1 - (i / 4) ** 2), 2, 6), chrome, [0.005, i * 0.03, 0], [Math.PI / 2, 0, 0], gr);
  const bump = (x, sx) => { tube([[x - sx * 0.1, 0.36, -0.88], [x, 0.36, -0.7], [x + sx * 0.02, 0.37, 0], [x, 0.36, 0.7], [x - sx * 0.1, 0.36, 0.88]], 0.055, chrome, g);
    for (const z of [-0.45, 0.45]) M(lathe([[0.001, 0], [0.035, 0.015], [0.03, 0.1], [0.001, 0.12]], 16), chrome, [x + sx * 0.03, 0.38, z], [0, 0, 0], g); };
  bump(2.33, 1); bump(-2.27, -1);
  const HL = [];
  for (const z of [-0.6, 0.6]) {
    const hl = new THREE.Group(); hl.position.set(2.11, 0.72, z); hl.rotation.z = -0.25; g.add(hl);
    M(new THREE.TorusGeometry(0.105, 0.022, 10, 32), chrome, [0, 0, 0], [0, Math.PI / 2, 0], hl);
    const lens = M(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshPhysicalMaterial({ color: '#f4f0e0', emissive: '#fff2c8', emissiveIntensity: 0.05, roughness: 0.05, transmission: 0, clearcoat: 1, envMapIntensity: 2 }), [0.0, 0, 0], [0, 0, -Math.PI / 2], hl); lens.scale.y = 0.4;
    HL.push(lens);
  }
  const TL = []; for (const z of [-0.66, 0.66]) { const t = M(new THREE.CapsuleGeometry(0.045, 0.12, 6, 12), new THREE.MeshPhysicalMaterial({ color: '#b01010', emissive: '#ff2a1a', emissiveIntensity: 0.15, roughness: 0.1, clearcoat: 1 }), [-2.22, 0.72, z], [0, 0, 0], g); TL.push(t);
    M(new THREE.TorusGeometry(0.05, 0.012, 6, 20), chrome, [-2.235, 0.72, z], [0, Math.PI / 2, 0], g).scale.set(1, 2.2, 1); }
  M(lathe([[0.001, 0], [0.03, 0.01], [0.012, 0.09], [0.001, 0.12]], 16), chrome, [2.02, 0.93, 0], [0, 0, -1.2], g);   // hood ornament
  M(new THREE.CylinderGeometry(0.003, 0.004, 0.9, 4), chrome, [-1.5, 1.4, 0.7], [0, 0, 0.25], g);                    // antenna
  M(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 12), MAT.metal('#8a8a8a', 0.4), [-2.2, 0.22, 0.45], [0, 0, Math.PI / 2], g);   // exhaust
  // plates
  const plateTex = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#f4d23a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1a1a1a'; x.lineWidth = 6; x.strokeRect(4, 4, w - 8, h - 8);
    x.fillStyle = '#1a1a1a'; x.font = '900 40px SF, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.plate ?? 'KST 214', w / 2, h / 2 + 2); });
  const pm = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4, metalness: 0.2 });
  M(new THREE.PlaneGeometry(0.42, 0.105), pm, [2.43, 0.36, 0], [0, Math.PI / 2, 0], g); M(new THREE.PlaneGeometry(0.42, 0.105), pm, [-2.25, 0.5, 0], [0, -Math.PI / 2, 0], g);
  // ---- wheels: whitewall tyres, chrome hubcaps
  const wheels = [], TREAD = new THREE.BoxGeometry(0.022, 0.007, 0.17), TREADM = MAT.matte('#232327', 0.9);
  for (const x of [-WX, WX]) for (const zs of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(x, R, zs * (W / 2 - 0.09)); g.add(w); const sp = new THREE.Group(); w.add(sp);
    const ty = M(lathe([[0.2, -0.1], [0.27, -0.115], [0.33, -0.1], [R, 0], [0.33, 0.1], [0.27, 0.115], [0.2, 0.1]], 48), rubber, [0, 0, 0], [Math.PI / 2, 0, 0], sp);
    M(new THREE.RingGeometry(0.25, 0.272, 64), (o.whitewall === false ? rubber : MAT.matte('#f4f1ea', 0.5)), [0, 0, zs * 0.118], [0, zs < 0 ? Math.PI : 0, 0], sp);
    M(new THREE.RingGeometry(0.2, 0.251, 64), rubber, [0, 0, zs * 0.116], [0, zs < 0 ? Math.PI : 0, 0], sp);
    M(new THREE.CircleGeometry(0.33, 40), MAT.matte('#0e0e10', 0.9), [0, 0, 0], [0, zs < 0 ? Math.PI : 0, 0], sp);          // closes the tyre: no body seen through it
    M(new THREE.CircleGeometry(0.21, 40), MAT.paint(o.rim ?? '#2a2a30', { r: 0.4 }), [0, 0, zs * 0.1], [0, zs < 0 ? Math.PI : 0, 0], sp);
    M(new THREE.TorusGeometry(0.205, 0.012, 8, 48), chrome, [0, 0, zs * 0.112], [0, 0, 0], sp);                        // beauty ring
    M(new THREE.CircleGeometry(0.035, 24), MAT.paint('#c81e1e', { r: 0.2 }), [0, 0, zs * 0.181], [0, zs < 0 ? Math.PI : 0, 0], sp);   // emblem
    { const tr = new THREE.InstancedMesh(TREAD, TREADM, 60), d = new THREE.Object3D(); for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2; d.position.set(Math.cos(a) * (R - 0.003), Math.sin(a) * (R - 0.003), 0); d.rotation.set(0, 0, a); d.updateMatrix(); tr.setMatrixAt(k, d.matrix); } tr.receiveShadow = true; sp.add(tr); }   // tread blocks
    const hub = M(lathe([[0.001, 0.075], [0.07, 0.07], [0.15, 0.045], [0.19, 0.012], [0.2, 0.0]], 40), chrome, [0, 0, zs * 0.105], [zs * Math.PI / 2, 0, 0], sp);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; M(new THREE.BoxGeometry(0.012, 0.09, 0.01), MAT.matte('#2a2a2e'), [Math.cos(a) * 0.12, Math.sin(a) * 0.12, zs * 0.155], [0, 0, a + Math.PI / 2], sp); }
    wheels.push(sp);
  }
  // soft contact shadow
  const sh = M(new THREE.PlaneGeometry(4.6, 2.2), new THREE.MeshBasicMaterial({ map: canvasTex(128, 64, (x, w, h) => { const gd = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gd.addColorStop(0, 'rgba(0,0,0,0.55)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gd; x.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false }), [0, 0.01, 0], [-Math.PI / 2, 0, 0], g);
  sh.castShadow = false; sh.receiveShadow = false; sh.userData.noAO = true;
  const C = { g, wheels, doorL: doors[1], doorR: doors[0], tank: [[-1.75, 0.22, -0.55], [-0.95, 0.5, 0.55]],
    lights(on) { HL.forEach(l => l.material.emissiveIntensity = on ? 6 : 0.05); TL.forEach(l => l.material.emissiveIntensity = on ? 4 : 0.15); return C; },
    drive(dist) { wheels.forEach(w => w.rotation.z = -dist / R); return C; } };
  return C.lights(!!o.lights);
}
