// How a hero is drawn: a 2D card, design space 600 x 1000, soles at y = 975. kit/hero.js animates it.
// Parts: tapered limbs with real elbows and knees, hands with five fingers (HANDS below), layered clothes, shaded
// hair and hats, a face whose brows, lids and eyes work separately. The style stays the comic print one: tall tile
// head, skin colours, navy ink, halftone crescent on the right, a light rim on the left.
import { weave, loadCloth, clothReady } from './cloth.js';
export { loadCloth, clothReady };
export const INK = '#16163a';
const TAU = 7;

// ---------- paint helpers ----------
const hex = (c) => { const n = parseInt(c.slice(1).length === 3 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
/** mix two hex colours; k = 1 gives b */
export const mixc = (a, b, k) => { const p = hex(a), q = hex(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const dark = (c, k = 0.28) => mixc(c, '#2a1a4a', k), light = (c, k = 0.3) => mixc(c, '#ffffff', k);
const lerp = (a, b, k) => a + (b - a) * k, L2 = (p, q, k) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
function rr(g, x, y, w, h, r) { g.roundRect(x, y, w, h, r); }
function dotsIn(g, x0, x1, y0, y1) { g.beginPath(); for (let y = y0 - 20; y < y1 + 20; y += 12) for (let x = x0 - 20; x < x1 + 20; x += 12) { const px = x + (Math.floor(y / 12) % 2) * 6; g.moveTo(px + 3.6, y); g.arc(px, y, 3.6, 0, TAU); } g.fill(); }
/** where the painted light comes from: 1 = the left (the drawing as it always was), -1 = the right, between them the shading gets narrow */
let DT = false, CK = null;   // detail: real cloth and combed hair (film({ detail: true })); the cloth of the part that is painted now
let LS = 1; const onLeft = (s) => (LS < 0 ? -s : s) < 0;
/** one solid part: fill, whatever is painted on it, light from the upper left, halftone on the right, then its ink line */
function part(g, fill, ol, build, { box, paint, rim = 0.5, dots = true, grad = 0.2, ink = true, crescent = 0.2, cloth, at = [170, 540, 260, 280] } = {}) {
  const p = new Path2D(); build(p); g.fillStyle = fill; g.fill(p);
  if (box) { const [x0, y0, x1, y1] = box; g.save(); g.clip(p); if (paint) paint(g); const ck = DT && (cloth === undefined ? CK : cloth); if (ck) weave(g, ck, { box: [x0 - 20, y0 - 20, x1 - x0 + 40, y1 - y0 + 40] });
    if (grad) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, `rgba(255,255,255,${grad * 0.7})`); gr.addColorStop(0.45, 'rgba(120,100,160,0)'); gr.addColorStop(1, `rgba(22,22,58,${grad})`); g.fillStyle = gr; g.fillRect(x0 - 60, y0 - 60, x1 - x0 + 120, y1 - y0 + 120); }
    const out = (dx, dy) => { const q = new Path2D(); q.rect(x0 - 500, y0 - 500, x1 - x0 + 1000, y1 - y0 + 1000); q.addPath(p, new DOMMatrix().translate(dx, dy)); return q; };
    if (rim) { g.save(); g.clip(out((ol / 2 + 9) * LS, 5), 'evenodd'); g.fillStyle = `rgba(255,255,255,${rim})`; g.fillRect(LS < 0 ? x1 - (x1 - x0) * 0.62 : x0 - 60, y0 - 60, (x1 - x0) * 0.62 + 60, y1 - y0 + 120); g.restore(); }
    if (dots) { const sh = (x1 - x0) * crescent; g.save(); g.clip(out(-sh * LS, -sh * 0.3), 'evenodd'); g.fillStyle = 'rgba(22,22,58,0.15)'; g.fillRect(x0 - 60, y0 - 60, x1 - x0 + 120, y1 - y0 + 120); g.fillStyle = 'rgba(22,22,58,0.3)'; dotsIn(g, x0, x1, y0, y1); g.restore(); }
    g.restore(); }
  else if (DT && cloth) { g.save(); g.clip(p); weave(g, cloth, { box: at }); g.restore(); }
  if (ink) { g.lineWidth = ol; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.stroke(p); }
  return p;
}
const shape = (g, fill, ol, build) => part(g, fill, ol, build);
const line = (g, w, fn, col = INK) => { g.beginPath(); fn(g); g.lineWidth = w; g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const stitch = (g, fn, col = 'rgba(255,255,255,.65)', w = 4) => { g.save(); g.setLineDash([11, 9]); g.lineCap = 'butt'; g.beginPath(); fn(g); g.lineWidth = w; g.strokeStyle = col; g.stroke(); g.restore(); };
const button = (g, x, y, r, col = '#ffc93c') => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = col; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.32, 0, TAU); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill(); };
const buckle = (g, x, y, w = 40, h = 34) => { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 6); g.lineWidth = 15; g.strokeStyle = INK; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#ffc93c'; g.stroke(); };
const pocket = (g, x, y, w, h, col, flap = true, cloth = CK) => { part(g, col, 5, (p) => rr(p, x, y, w, h, 8), { cloth }); if (flap) { shape(g, col, 5, (p) => { p.moveTo(x - 3, y); p.lineTo(x + w + 3, y); p.lineTo(x + w + 1, y + h * 0.26); p.lineTo(x + w / 2, y + h * 0.46); p.lineTo(x - 1, y + h * 0.26); p.closePath(); }); button(g, x + w / 2, y + h * 0.27, 5); } };

// ---------- builds ----------
// how the body (everything below the neck) is scaled around the soles; the head keeps its size
export const BUILD = { normal: [1, 1], kid: [0.8, 0.6], slim: [0.86, 1.02], wide: [1.24, 0.98], tall: [0.96, 1.1], old: [1.0, 0.93], giant: [1.6, 1.0] };
const bld = (b) => BUILD[b ?? 'normal'] ?? BUILD.normal;
/** upper body placement b = { x, y, rot }: shift of the hips and rotation around them (design units, radians) */
const rotB = (b, x, y, inv) => { if (!b) return [x, y]; const a = inv ? -(b.rot ?? 0) : b.rot ?? 0, c = Math.cos(a), s = Math.sin(a), bx = b.x ?? 0, by = b.y ?? 0; if (inv) { x -= bx; y -= by; } const dx = x - 300, dy = y - 700, X = 300 + dx * c - dy * s, Y = 700 + dx * s + dy * c; return inv ? [X, Y] : [X + bx, Y + by]; };
/** design point on the body -> the same point after the build (and head points -> moved with the neck).
 *  limb: the point belongs to an arm; a raised hand is as high as the head but is scaled with the body */
export function onBuild(build, x, y, b, limb = false) { const [sx, sy] = bld(build);
  const put = (X, Y) => [300 + (X - 300) * sx, 975 - (975 - Y) * sy];
  if (limb) return put(...rotB(b, x, y)); if (y > 455) { const [X, Y] = y < 712 ? rotB(b, x, y) : [x, y]; return put(X, Y); }
  if (!b) return [x, y + (975 - 505 * sy) - 470];
  const n = put(...rotB(b, 300, 470)), n0 = put(300, 470), a = b.rot ?? 0, dx = x - 300, dy = y - 470; return [n[0] + dx * Math.cos(a) - dy * Math.sin(a), n[1] + dx * Math.sin(a) + dy * Math.cos(a)]; }
export function offBuild(build, x, y, b, limb = false) { const [sx, sy] = bld(build), un = (X, Y) => [300 + (X - 300) / sx, 975 - (975 - Y) / sy]; if (limb) return rotB(b, ...un(x, y), true);
  const n = onBuild(build, 300, 470, b), a = -(b?.rot ?? 0), dx = x - n[0], dy = y - n[1], hx = 300 + dx * Math.cos(a) - dy * Math.sin(a), hy = 470 + dx * Math.sin(a) + dy * Math.cos(a);
  if (hy <= 455) return [hx, hy]; return rotB(b, ...un(x, y), true); }

// ---------- limbs ----------
/** two-bone joint: p and q joined by two halves of a limb of rest length len, bent toward side s (+1 / -1) by at least h0 */
export function joint(p, q, len, s, h0 = 0) { const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, L = Math.max(len, d * 1.005), h = Math.max(h0, Math.sqrt(Math.max(0, L * L / 4 - d * d / 4))); return [(p[0] + q[0]) / 2 - dy / d * h * s, (p[1] + q[1]) / 2 + dx / d * h * s]; }
const bendSide = (p, m, q) => Math.sign((q[0] - p[0]) * (m[1] - p[1]) - (q[1] - p[1]) * (m[0] - p[0])) || 1;
/** centre line through a rounded joint, n points */
function spine(a, j, b, r = 0.5, n = 22) { const m1 = L2(a, j, 1 - r), m2 = L2(j, b, r), out = []; for (let i = 0; i <= 5; i++) out.push(L2(a, m1, i / 5)); for (let i = 1; i < n - 10; i++) { const k = i / (n - 10); out.push(L2(L2(m1, j, k), L2(j, m2, k), k)); } for (let i = 0; i <= 5; i++) out.push(L2(m2, b, i / 5)); return out; }
function tube(pts, w0, w1, k0 = 0, k1 = 1, cap = false) { const N = pts.length - 1, i0 = Math.round(k0 * N), i1 = Math.round(k1 * N), A = [], B = [];
  for (let i = i0; i <= i1; i++) { const p = pts[i], q = pts[Math.min(N, i + 1)], o = pts[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], d = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, i / N) / 2; A.push([p[0] - dy / d * w, p[1] + dx / d * w]); B.push([p[0] + dy / d * w, p[1] - dx / d * w]); }
  return (g) => { A.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); B.slice().reverse().forEach(p => g.lineTo(...p)); g.closePath(); if (!i0 && cap) { g.moveTo(pts[0][0] + w0 / 2, pts[0][1]); g.arc(pts[0][0], pts[0][1], w0 / 2, 0, Math.PI * 2, true); } }; }
/** a limb: ink, fill, light edge on the left and shade on the right of each half */
const longer = (pts, d = 40) => { const e = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], l = Math.hypot(x, y) || 1; return [a[0] + x / l * d, a[1] + y / l * d]; }; return [e(pts[0], pts[1]), ...pts, e(pts.at(-1), pts.at(-2))]; };
/** cloth along a limb: the threads turn with each of its two bones */
function weaveLimb(g, pts, w0, w1, kind) { if (!DT || !kind) return; const N = pts.length - 1, m = N >> 1; for (const [a, b] of [[0, m], [m, N]]) { const p = new Path2D(), k0 = a / N, k1 = b / N; tube(pts, w0, w1, Math.max(0, k0 - 0.01), k1, a === 0)(p); const A = Math.atan2(pts[b][1] - pts[a][1], pts[b][0] - pts[a][0]) - Math.PI / 2; g.save(); g.clip(p); weave(g, kind, { at: pts[a], ang: A, box: [-60, -60, 120, 420] }); g.restore(); } }
function limb(g, pts, w0, w1, col, ol, cap) {
  const p = new Path2D(); tube(pts, w0, w1, 0, 1, cap)(p); const ln = longer(pts); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = ol * 2; g.stroke(p); g.fillStyle = col; g.fill(p);
  g.save(); g.clip(p); const run = (dx, dy, c, lw) => { g.beginPath(); ln.forEach((q, i) => i ? g.lineTo(q[0] + dx, q[1] + dy) : g.moveTo(q[0] + dx, q[1] + dy)); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); };
  run(w0 * 0.42 * LS, w0 * 0.2, 'rgba(22,22,58,0.22)', w0 * 0.42); run(-w0 * 0.36 * LS, -w0 * 0.24, 'rgba(255,255,255,0.26)', w0 * 0.16); g.restore(); return p; }

// ---------- hands ----------
// Local space: the wrist at x = -34, fingers along +x, thumb on the +y side. Each finger is three points (knuckle,
// joint, tip): pinky, ring, middle, index; th = thumb. curl: the fingers lie over the palm. Shapes blend into each
// other, so a hand opens and closes instead of switching.
const F = (...a) => a;
export const HANDS = {
  ball: { f: [F([14, -21], [36, -24], [46, -13]), F([18, -8], [45, -10], [56, 2]), F([18, 6], [46, 6], [55, 17]), F([14, 19], [38, 22], [46, 31])], th: F([-10, 22], [10, 42], [27, 42]) },
  open: { f: [F([14, -21], [33, -33], [50, -46]), F([20, -9], [46, -17], [69, -24]), F([21, 6], [50, 6], [76, 5]), F([16, 19], [42, 27], [66, 35])], th: F([-12, 20], [2, 44], [18, 62]) },
  flat: { f: [F([14, -22], [38, -24], [57, -23]), F([20, -8], [48, -9], [70, -8]), F([21, 6], [50, 7], [74, 7]), F([16, 20], [44, 22], [66, 21])], th: F([-12, 20], [2, 42], [22, 52]) },
  fist: { curl: true, f: [F([12, -23], [24, -23], [27, -22]), F([14, -8], [29, -8], [32, -7]), F([14, 7], [30, 7], [33, 8]), F([12, 21], [26, 22], [29, 22])], th: F([-12, 24], [4, 36], [20, 30]) },
  point: { curl: true, f: [F([10, -23], [22, -23], [25, -22]), F([12, -9], [27, -9], [30, -8]), F([12, 5], [28, 5], [31, 6]), F([12, 21], [46, 22], [78, 22])], th: F([-10, 24], [8, 28], [24, 12]) },
  two: { curl: true, f: [F([10, -23], [22, -23], [25, -22]), F([12, -9], [26, -9], [29, -8]), F([14, 6], [46, -2], [76, -9]), F([12, 21], [44, 28], [73, 37])], th: F([-10, 24], [6, 18], [20, -2]) },
  thumb: { curl: true, f: [F([12, -23], [26, -23], [29, -22]), F([14, -8], [31, -8], [34, -7]), F([14, 7], [32, 7], [35, 8]), F([12, 21], [28, 22], [31, 22])], th: F([-8, 20], [-6, 48], [-2, 74]) },
  pinch: { f: [F([14, -21], [36, -30], [52, -34]), F([18, -8], [46, -14], [63, -12]), F([18, 6], [46, 8], [63, 16]), F([14, 19], [42, 22], [58, 40])], th: F([-12, 20], [16, 46], [50, 48]) },
  grip: { curl: true, f: [F([10, -23], [32, -24], [36, -20]), F([12, -8], [37, -9], [41, -5]), F([12, 7], [37, 7], [41, 10]), F([10, 21], [32, 22], [36, 25])], th: F([-12, 22], [8, 44], [32, 40]) },
  cup: { curl: true, f: [F([4, -26], [28, -27], [40, -25]), F([8, -9], [34, -9], [48, -8]), F([8, 8], [34, 8], [47, 9]), F([4, 24], [28, 25], [40, 25])], th: F([-12, 22], [0, 44], [16, 50]) },
  claw: { f: [F([12, -22], [36, -40], [50, -28]), F([18, -8], [50, -18], [62, -4]), F([18, 6], [50, 14], [60, 2]), F([14, 19], [38, 36], [52, 26])], th: F([-12, 20], [6, 52], [28, 52]) },
};
const shapeOf = (k) => { if (typeof k !== 'object') return HANDS[k] ?? HANDS.ball; const a = HANDS[k.a] ?? HANDS.ball, b = HANDS[k.b] ?? HANDS.ball, m = (p, q) => p.map((v, i) => L2(v, q[i], k.k)); return { curl: k.k < 0.5 ? a.curl : b.curl, f: a.f.map((f, i) => m(f, b.f[i])), th: m(a.th, b.th) }; };
/** hand with its centre at p, fingers along a; side +1 / -1: which side the thumb is on.
 *  front: only the parts that close over a held prop (the thumb, and the curled fingers of a fist or a grip) */
export function drawHand(g, p, a, kind, skin, side, { ol = 12, held = null, glove = false, scale = 1, front = false, thumb = false } = {}) {
  const S = shapeOf(kind), shade = dark(skin, 0.24), lit = light(skin, 0.28), w = [18, 20, 21, 20], tw = 22;
  g.save(); g.translate(...p); g.rotate(a); g.scale(scale, side * scale); g.lineCap = g.lineJoin = 'round';
  const palm = (q) => { q.moveTo(-46, -20); q.bezierCurveTo(-26, -22, -20, -36, 2, -35); q.bezierCurveTo(26, -35, 31, -18, 31, 0); q.bezierCurveTo(31, 20, 24, 34, 2, 34); q.bezierCurveTo(-18, 34, -26, 24, -46, 20); q.closePath(); };
  const run = (pts, lw, c, o = 0) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1] + o); g.quadraticCurveTo(pts[1][0], pts[1][1] + o, pts[2][0], pts[2][1] + o); g.lineWidth = lw; g.strokeStyle = c; g.stroke(); };
  const up = side * Math.cos(a) >= 0 ? -1 : 1;   // which local side faces the light above
  const fin = (pts, lw, sep = 5) => { run(pts, lw + sep * 2, INK); run(pts, lw, shade); run(pts, lw - 5, skin, up * 2.2); run(pts, lw * 0.22, lit, up * lw * 0.24); };
  const pp = new Path2D(); palm(pp);
  const body = () => { g.fillStyle = skin; g.fill(pp); g.save(); g.clip(pp); const gr = g.createRadialGradient(-8, up * 14, 6, 0, 0, 50); gr.addColorStop(0, lit); gr.addColorStop(0.5, skin); gr.addColorStop(1, shade); g.fillStyle = gr; g.fillRect(-60, -60, 120, 120); g.restore(); };
  // silhouette ink first, so the outside line is heavy and the lines between the fingers stay thin
  const outer = ol * 2 - 3, wrap = S.curl && kind !== 'cup';
  if (front) { const o2 = outer - 6; if (wrap && !thumb) { for (let i = 0; i < 4; i++) run(S.f[i], w[i] + o2, INK); run(S.th, tw + o2, INK); for (let i = 0; i < 4; i++) fin(S.f[i], w[i], 3.5); } else run(S.th, tw + o2, INK); fin(S.th, tw, 3.5); g.restore(); return; }
  for (let i = 0; i < 4; i++) run(S.f[i], w[i] + outer, INK); run(S.th, tw + outer, INK); g.lineWidth = outer; g.strokeStyle = INK; g.stroke(pp);
  if (!S.curl) { for (let i = 0; i < 4; i++) fin(S.f[i], w[i]); body(); run(S.th, tw + 8, 'rgba(22,22,58,.55)'); fin(S.th, tw, 0);
    g.globalAlpha = 0.5; for (let i = 0; i < 3; i++) { const q = L2(S.f[i][0], S.f[i + 1][0], 0.5); line(g, 4, c => { c.moveTo(q[0] + 8, q[1]); c.lineTo(q[0] - 3, q[1] + 0.5); }); } g.globalAlpha = 1; line(g, 4, c => { c.moveTo(-14, 10); c.quadraticCurveTo(-4, 6, 4, 14); }, shade);
    if (held) held(g); }
  else { body(); if (held) held(g); for (let i = 0; i < 4; i++) fin(S.f[i], w[i], 3.5); fin(S.th, tw, 3.5); }
  if (glove) { for (const y of [-11, 1, 13]) line(g, 4, c => { c.moveTo(-18, y); c.lineTo(-4, y * 0.9); }, shade); }
  g.restore();
}

// ---------- arms ----------
/** shoulder, elbow hint, hand centre -> the geometry of the arm (constant length, the elbow folds) */
function armGeo(sh, el, hd, o) {
  const ang = o.ang, d0 = Math.hypot(hd[0] - sh[0], hd[1] - sh[1]) || 1;
  const s = -bendSide(sh, el, hd), off = Math.abs((hd[0] - sh[0]) * (el[1] - sh[1]) - (hd[1] - sh[1]) * (el[0] - sh[0])) / d0;
  const wrOf = (a) => [hd[0] - Math.cos(a) * 36, hd[1] - Math.sin(a) * 36];
  // ang: where the fingers point. undefined = along the forearm, a number = fixed, { a, b, k } = on the way from a to b
  const solve = (a) => joint(sh, wrOf(a), 158, -s, Math.min(off, 90)); let a = Math.atan2(hd[1] - el[1], hd[0] - el[0]), j = solve(a); a = Math.atan2(hd[1] - j[1], hd[0] - j[0]) + (o.wrist ?? 0);
  if (typeof ang === 'number') a = ang; else if (ang) { const A = ang.a ?? a, B = ang.b ?? a; let d = (B - A) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; a = A + d * ang.k; }
  const wr = wrOf(a); j = solve(a);
  return { sh, j, wr, hd, a, pts: spine(sh, j, wr, 0.46) };
}
function drawArm(g, A, col, body, { w = 54, ol = 12, bare = null, cuff = null, plain = false, stripe = null, open = true, cloth = null, detail = DT } = {}) {
  const { sh, pts, wr } = A, wc = plain ? w - 14 : w, we = plain ? 34 : w - 12;
  const fc = plain ? bare ?? col : col, ink = () => { const p = new Path2D(); tube(pts, wc, we, 0, 1, true)(p); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = ol * 2; g.stroke(p); };
  if (body && open) {   // the sleeve grows out of the body: no line across the shoulder
    const out = new Path2D(); out.rect(-400, -400, 1400, 1800); body(out); g.save(); g.clip(out, 'evenodd'); ink(); g.restore();
    const low = new Path2D(); tube(pts, wc + ol * 2 + 4, we + ol * 2 + 4, 0.26, 1)(low); g.save(); g.clip(low); ink(); g.restore(); } else ink();
  limbTop(g, pts, wc, we, fc);
  if (stripe) { g.save(); const q = new Path2D(); tube(pts, wc, we)(q); g.clip(q); for (const k of [0.3, 0.45, 0.6, 0.75, 0.9]) { const N = pts.length - 1, p = pts[Math.round(k * N)], n = pts[Math.min(N, Math.round(k * N) + 1)], a = Math.atan2(n[1] - p[1], n[0] - p[0]); g.save(); g.translate(...p); g.rotate(a); g.fillStyle = stripe; g.fillRect(-6, -60, 12, 120); g.restore(); } g.restore(); }
  if (cloth && !plain) { const k = DT; DT = detail; weaveLimb(g, pts, wc - ol * 0, we, cloth); DT = k; }
  if (bare && !plain) { const q = pts.slice(Math.round(0.42 * (pts.length - 1))); limb(g, q, we - 2, 34, bare, ol - 2); const n = Math.round(0.42 * (pts.length - 1)), p = pts[n], m = pts[n - 1], a = Math.atan2(p[1] - m[1], p[0] - m[0]); g.save(); g.translate(...p); g.rotate(a); shape(g, col, ol - 3, c => rr(c, -20, -we / 2 - 8, 26, we + 16, 8)); stitch(g, c => { c.moveTo(-2, -we / 2 - 4); c.lineTo(-2, we / 2 + 4); }, 'rgba(22,22,58,.4)', 4); g.restore(); }
  if (!bare && !plain) { const N = pts.length - 1, j = pts[Math.round(N * 0.5)], q = pts[Math.round(N * 0.5) + 2], a = Math.atan2(q[1] - j[1], q[0] - j[0]), bent = Math.abs(Math.atan2(pts[3][1] - pts[0][1], pts[3][0] - pts[0][0]) - A.a) % 6.283;   // folds in the crook of the elbow
    if (bent > 0.6) { g.save(); g.translate(...j); g.rotate(a); for (const [x, l] of [[-9, 12], [3, 16], [14, 10]]) line(g, 5, c => { c.moveTo(x, -l * 0.5); c.quadraticCurveTo(x + 4, 0, x, l * 0.5); }, 'rgba(22,22,58,.45)'); g.restore(); } }
}
function limbTop(g, pts, w0, w1, col) { const p = new Path2D(), ln = longer(pts); tube(pts, w0, w1, 0, 1, true)(p); g.fillStyle = col; g.fill(p); g.save(); g.clip(p); const run = (dx, dy, c, lw) => { g.beginPath(); ln.forEach((q, i) => i ? g.lineTo(q[0] + dx, q[1] + dy) : g.moveTo(q[0] + dx, q[1] + dy)); g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.stroke(); }; run(w0 * 0.42 * LS, w0 * 0.2, 'rgba(22,22,58,0.22)', w0 * 0.42); run(-w0 * 0.36 * LS, -w0 * 0.24, 'rgba(255,255,255,0.26)', w0 * 0.16); g.restore(); }
/** the end of the sleeve: sits over the wrist. kind: band (shirt, hoodie rib) | turn (turned-up, with a button) */
function drawCuff(g, A, col, { kind = 'turn', ol = 11, btn = null, rib = false } = {}) {
  g.save(); g.translate(...A.wr); g.rotate(A.a); const h = kind === 'turn' ? 33 : 26, w = kind === 'turn' ? 30 : 22;
  part(g, col, ol, (c) => { c.moveTo(-w, -h + 5); c.quadraticCurveTo(-w * 0.3, -h, 8, -h - 1); c.quadraticCurveTo(15, 0, 8, h + 1); c.quadraticCurveTo(-w * 0.3, h, -w, h - 5); c.quadraticCurveTo(-w + 5, 0, -w, -h + 5); c.closePath(); }, { box: [-w, -h, 10, h], dots: false, rim: 0.3, grad: 0.18 });
  if (rib) for (const y of [-16, -5, 6, 17]) line(g, 4, c => { c.moveTo(-w + 5, y * 0.9); c.lineTo(6, y); }, 'rgba(22,22,58,.5)');
  if (btn) button(g, -8, 13, 6, btn);
  g.restore();
}

// ---------- shoes ----------
function drawShoe(g, kind, c, ol, d) {   // at the ankle, toe toward d
  g.save(); g.scale(d, 1); const b = [-40, -40, 70, 40], col = c.shoe, sole = c.sole ?? (kind === 'sneaker' ? '#ffffff' : dark(col, 0.45));
  if (kind === 'boot') { part(g, col, ol, p => { p.moveTo(-33, -46); p.lineTo(29, -46); p.lineTo(30, -12); p.quadraticCurveTo(66, -8, 68, 22); p.lineTo(68, 36); p.lineTo(-36, 36); p.closePath(); }, { box: b, rim: 0.35 }); shape(g, sole, 7, p => rr(p, -38, 25, 108, 14, 5)); shape(g, dark(col, 0.2), 7, p => rr(p, -37, -54, 70, 18, 8)); for (const y of [-28, -14, 0]) line(g, 5, p => { p.moveTo(2, y - 6); p.lineTo(26, y + 5); p.moveTo(26, y - 6); p.lineTo(2, y + 5); }, c.lace ?? '#f2e2b8'); }
  else if (kind === 'heel') { part(g, col, ol - 1, p => { p.moveTo(-26, -8); p.quadraticCurveTo(4, 6, 26, 8); p.quadraticCurveTo(62, 14, 64, 36); p.lineTo(14, 36); p.quadraticCurveTo(0, 22, -14, 22); p.lineTo(-17, 37); p.lineTo(-27, 37); p.closePath(); }, { box: b, dots: false, rim: 0.4 }); }
  else if (kind === 'dress') { part(g, col, ol, p => { p.moveTo(-32, -18); p.lineTo(24, -18); p.quadraticCurveTo(64, -6, 66, 24); p.lineTo(66, 36); p.lineTo(-36, 36); p.closePath(); }, { box: b, rim: 0.4 }); shape(g, sole, 6, p => rr(p, -38, 27, 106, 11, 4)); if (c.buckle) buckle(g, 8, -2, 26, 22); else line(g, 5, p => { p.moveTo(2, -6); p.lineTo(20, 2); p.moveTo(-2, 4); p.lineTo(18, 11); }); line(g, 5, p => { p.moveTo(38, -8); p.quadraticCurveTo(30, 8, 36, 24); }, 'rgba(22,22,58,.6)'); }
  else { part(g, col, ol, p => { p.moveTo(-34, -20); p.quadraticCurveTo(-6, -12, 20, -22); p.quadraticCurveTo(34, -6, 50, -4); p.quadraticCurveTo(70, 2, 70, 24); p.lineTo(70, 36); p.lineTo(-38, 36); p.closePath(); }, { box: b, rim: 0.3, crescent: 0.14 }); shape(g, sole, 7, p => rr(p, -41, 22, 113, 17, 8)); const st = c.accent ?? dark(col, 0.28);
    g.save(); g.globalAlpha = 0.9; line(g, 9, p => { p.moveTo(-26, 14); p.quadraticCurveTo(-6, 12, 14, -4); }, st); g.restore(); line(g, 5, p => { p.moveTo(16, -10); p.lineTo(32, 2); p.moveTo(26, -13); p.lineTo(42, -1); p.moveTo(52, 2); p.quadraticCurveTo(46, 12, 50, 20); }); }
  g.restore();
}

// ---------- hair and hats ----------
export const HATS = new Set(['cap', 'captain', 'driver', 'beanie', 'fedora', 'cowboy', 'hardhat', 'chef', 'crown', 'hijab', 'tricorn', 'tophat', 'flatcap', 'bowler', 'straw', 'army', 'police', 'aviator']);
/** fill + light + strands (hair) or sheen (hat) + ink, all from one path function */
// Combed hair (detail): every lock is a thin leaf from the root to the tip, along the way this style is combed, with a broken ring of light across them.
let HS = '', HX = 1, FY = 0; const hsh = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const FLOW = {   // u 0..1 across the head -> [root, bend, tip]
  '': (u) => { const a = (u - 0.5) * 2; return [[-12 + a * 34, -218], [a * 150 - 6, -216 + Math.abs(a) * 26], [a * 172, -96 + Math.abs(a) ** 2 * 120]]; },
  sidepart: (u) => u < 0.22 ? [[-84, -182], [-150 + u * 200, -176], [-162 + u * 330, -66 - u * 200]] : (u = (u - 0.22) / 0.78, [[-86 + u * 30, -172 - u * 40], [lerp(10, 120, u), lerp(-138, -286, u)], [lerp(60, 164, Math.min(1, u * 1.8)), lerp(-122, -56, Math.max(0, u * 1.6 - 0.6))]]),
  quiff: (u) => [[lerp(-150, 140, u), lerp(-70, -120, Math.sin(u * 3.1))], [lerp(-150, 60, u), -230], [lerp(-96, 176, u), lerp(-236, -270, Math.sin(u * 2.6))]],
  spiky: (u) => [[lerp(-140, 140, u), -96], [lerp(-134, 134, u), -170], [lerp(-150, 150, u), -262]],
  bun: (u) => { const a = (u - 0.5) * 2; return [[a * 172, -96 + Math.abs(a) ** 2 * 130], [a * 160, -200 + Math.abs(a) * 40], [a * 34, -226]]; },
  wig: (u) => { const a = (u - 0.5) * 2, s = Math.sign(a) || 1, v = Math.abs(a); return [[s * 5, lerp(-152, -214, v)], [s * lerp(60, 150, v), lerp(-168, -312, v)], [s * lerp(96, 158, v), lerp(-140, -58, v * v)]]; },
  balding: (u) => { const s = u < 0.5 ? -1 : 1, v = (u * 2) % 1; return [[s * (148 + v * 34), -132 + v * 18], [s * (164 + v * 34), -60], [s * (150 + v * 30), 22 - v * 20]]; },
  mohawk: (u) => [[lerp(-46, 46, u), -140], [lerp(-60, 60, u), -210], [lerp(-104, 104, u), lerp(-262, -336, Math.sin(u * 3.14))]],
  back: (u) => [[lerp(-176, 176, u), -110], [lerp(-196, 196, u), 90], [lerp(-184, 184, u), 312]],
  tail: (u) => [[128, -186 + u * 22], [lerp(276, 196, u), lerp(-190, -110, u)], [lerp(250, 206, u), 122]],
  pig: (u) => [[HX * 152, -84 + u * 20], [HX * lerp(290, 190, u), lerp(-100, -40, u)], [HX * lerp(238, 202, u), 112]],
};
const Q = (a, b, c, t) => { const s = 1 - t; return [s * s * a[0] + 2 * s * t * b[0] + t * t * c[0], s * s * a[1] + 2 * s * t * b[1] + t * t * c[1]]; };
const leaf = (g, a, b, c, w, col) => { const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(b[0] + nx, b[1] + ny, ...c); g.quadraticCurveTo(b[0] - nx, b[1] - ny, ...a); g.fillStyle = col; g.fill(); };
function comb(g, style, n = 30) { const f = FLOW[style] ?? FLOW['']; g.save();
  for (let i = 0; i < n; i++) { const u = (i + 0.2 + hsh(i) * 0.6) / n, [a, b, c] = f(u), j = (hsh(i, 1) - 0.5) * 12; leaf(g, [a[0] + j * 0.4, a[1]], [b[0] + j, b[1] + j * 0.5], c, 3 + hsh(i, 2) * 4.5, i % 3 === 1 ? 'rgba(255,255,255,.17)' : `rgba(22,22,58,${0.2 + hsh(i, 3) * 0.16})`); }
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, e = LS < 0 ? 1 - u : u; if (e > 0.72 || hsh(i, 4) < 0.16) continue; const [a, b, c] = f(u), t0 = 0.3 + hsh(i, 5) * 0.07, t1 = t0 + 0.12 + hsh(i, 6) * 0.13; leaf(g, Q(a, b, c, t0), Q(a, b, c, (t0 + t1) / 2), Q(a, b, c, t1), 3.6 + hsh(i, 7) * 2.6, `rgba(255,255,255,${e < 0.5 ? 0.5 : 0.28})`); }
  g.restore(); }
const HATCLOTH = { beanie: 'knit', flatcap: 'wool', fedora: 'fleece', bowler: 'fleece', tophat: 'velvet', tricorn: 'fleece', cap: 'denim', straw: 'straw', cowboy: 'leather', aviator: 'leather', captain: 'linen', driver: 'linen', police: 'linen', chef: 'linen', hijab: 'linen' };
const hairPart = (g, ol, soft) => (fn) => { const pth = () => { g.beginPath(); fn(); g.closePath(); }; pth(); g.fill(); g.save(); g.clip(); const lw = g.lineWidth, ss = g.strokeStyle;
  const gr = g.createLinearGradient(0, -290, 0, 10); gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(0.5, 'rgba(255,255,255,.02)'); gr.addColorStop(1, 'rgba(22,22,58,.24)'); g.fillStyle = gr; const keep = g.fillStyle; g.fillRect(-320, -420, 640, 800); if (LS < 0) g.scale(-1, 1);
  if (DT && !soft && HATCLOTH[HS]) weave(g, HATCLOTH[HS], { force: 0.85, box: [-270, -360, 540, 720] });
  if (DT && soft) comb(g, HS);
  else if (soft) { g.lineCap = 'round'; for (let i = -7; i <= 7; i++) { if (!i) continue; g.beginPath(); g.moveTo(i * 5 - 10, -222); g.quadraticCurveTo(i * 24 - 8, -212, i * 25 + Math.sign(i) * 6, -70 + (i % 3) * 14); g.lineWidth = i % 2 ? 5 : 4; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.24)' : 'rgba(22,22,58,.26)'; g.stroke(); }
    g.beginPath(); g.moveTo(-108, -150); g.quadraticCurveTo(-70, -196, -18, -198); g.lineWidth = 13; g.strokeStyle = 'rgba(255,255,255,.28)'; g.stroke(); }
  else { g.beginPath(); g.moveTo(-104, -176); g.quadraticCurveTo(-92, -226, -44, -240); g.lineWidth = 15; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.38)'; g.stroke(); }
  g.restore(); g.lineWidth = lw; g.strokeStyle = ss; g.lineJoin = 'round'; pth(); g.stroke(); };
function drawHairBack(g, style, c, ol, sway = 0) {
  if (DT && backHair(g, style, c, ol, sway)) return;
  const back = style === 'straw' ? c.under ?? '#6a3a1e' : c.hair; g.fillStyle = back; g.strokeStyle = INK; g.lineWidth = ol; g.lineJoin = 'round'; const P0 = hairPart(g, ol, !(DT && style === 'hijab')), P = (fn, x = 0, y = -150) => { g.save(); g.translate(x, y); g.rotate(-sway); g.translate(-x, -y); g.fillStyle = back; P0(fn); g.restore(); };
  const lock = (n, a, b, y0, y1) => { for (let i = 0; i < n; i++) { const x = lerp(a, b, i / (n - 1)); line(g, 5, p => { p.moveTo(x, y0); p.quadraticCurveTo(x * 1.08, (y0 + y1) / 2, x * 0.98, y1); }, i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(22,22,58,.3)'); } };
  if (style === 'long' || style === 'straw') { P(() => { g.moveTo(-158, -130); g.quadraticCurveTo(-176, -110, -176, -60); g.bezierCurveTo(-190, 60, -205, 190, -188, 300); g.quadraticCurveTo(-120, 330, -70, 290); g.lineTo(70, 290); g.quadraticCurveTo(120, 330, 188, 300); g.bezierCurveTo(205, 190, 190, 60, 176, -60); g.quadraticCurveTo(176, -110, 158, -130); }); lock(4, -176, -130, 60, 270); lock(4, 130, 176, 60, 270); }
  else if (style === 'ponytail') P(() => { g.moveTo(110, -190); g.bezierCurveTo(230, -230, 275, -110, 248, 10); g.bezierCurveTo(240, 70, 250, 100, 225, 130); g.bezierCurveTo(190, 90, 180, 20, 178, -60); g.bezierCurveTo(176, -110, 150, -140, 110, -150); }, 130, -165);
  else if (style === 'afro') P(() => { for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 218 + (i % 2) * 14; g.lineTo(Math.cos(a) * r, -78 + Math.sin(a) * r * 0.92); } });
  else if (style === 'hijab') P(() => { g.moveTo(-182, -40); g.bezierCurveTo(-185, 120, -190, 210, -120, 260); g.lineTo(120, 260); g.bezierCurveTo(190, 210, 185, 120, 182, -40); });
  else if (style === 'pigtails') for (const s of [-1, 1]) P(() => { g.moveTo(s * 150, -90); g.bezierCurveTo(s * 270, -130, s * 280, 60, s * 215, 120); g.bezierCurveTo(s * 190, 60, s * 190, 0, s * 150, -50); }, s * 150, -75);
  else if (style === 'braids') for (const s of [-1, 1]) for (let i = 6; i >= 0; i--) P(() => g.ellipse(s * (172 + Math.sin(i) * 3 - i * 2), -30 + i * 38, 30 - i * 1.6, 25, s * 0.5 * (i % 2 ? 1 : -1), 0, TAU), s * 150, -60);
  else if (style === 'wig') { for (const s of [-1, 1]) P(() => { g.moveTo(s * 120, 60); g.quadraticCurveTo(s * 200, 120, s * 150, 190); g.quadraticCurveTo(s * 90, 200, s * 80, 130); }); }
}
const LIFT = { beanie: -38, hardhat: -38, fedora: -40, cowboy: -42, chef: -20, bowler: -42, tophat: -40, straw: -40, army: -30, tricorn: -46, captain: -38, driver: -38, police: -38, flatcap: -34, cap: -30, aviator: -10 };   // hats sit above the brows
function drawHair(g, style, c, ol, k = 0, sway = 0, helmet = false) { HS = style; g.save(); if (DT && helmet) inHelmet(g, true); g.translate(k * 9, LIFT[style] ?? 0); if (DT && !HATS.has(style) && LOOSE.has(style)) g.transform(1, 0, -sway * 0.24, 1, -sway * 0.24 * 130, 0);   // what stands up on the head lags behind it
  if (!DT || !topHair(g, style, c, ol)) hairFront(g, style, c, ol); g.restore(); HS = ''; }
/** a round helmet presses the hair down, nothing comes through the glass */
const inHelmet = (g, top) => { g.beginPath(); g.ellipse(0, -30, 216, 216, 0, 0, TAU); g.clip(); if (top) { g.translate(0, -110); g.scale(1, 0.66); g.translate(0, 110); } };
const EARLESS = new Set(['bob', 'bun', 'long', 'pigtails', 'ponytail', 'braids', 'hijab', 'curly', 'aviator']);   // the hair lies over the ears
const LOOSE = new Set(['spiky', 'messy', 'quiff', 'mohawk', 'curly', 'afro', 'bun']);
const fly = (g, list, w = 5) => { for (const [a, b, c] of list) line(g, w, p => { p.moveTo(...a); p.quadraticCurveTo(...b, ...c); }); };   // single hairs that will not lie down
const hairLock = (g, col, ol, style, build, box) => part(g, col, ol, build, { box, dots: false, rim: 0.22, grad: 0.24, crescent: 0.24, cloth: null, paint: (g) => comb(g, style, style === 'back' ? 44 : 22) });
const AFRO = (p, a0, a1, n) => { for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n), m = (a + b) / 2, P = (q, r) => [Math.cos(q) * r, -78 + Math.sin(q) * r * 0.92]; if (!i) p.moveTo(...P(a, 214)); p.quadraticCurveTo(...P(m, 246), ...P(b, 214)); } };
const coils = (g, n, y1) => { for (let i = 0; i < n; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / n) * 226, x = Math.cos(a) * r, y = -78 + Math.sin(a) * r * 0.92; if (y > y1) continue; const lit = (x * LS + y * 0.8) < -60; line(g, 5, p => p.arc(x, y, 10, a, a + 4), 'rgba(8,8,30,.42)'); line(g, 4, p => p.arc(x - 2 * LS, y - 2, 7, a + 1, a + 3.4), lit ? 'rgba(255,255,255,.34)' : 'rgba(255,255,255,.13)'); } };
/** what hangs behind the head: separate locks, each a little slower or quicker than the next */
function backHair(g, style, c, ol, sway) {
  const col = style === 'straw' ? c.under ?? '#6a3a1e' : c.hair, sw = (k, x, y, fn) => { g.save(); g.translate(x, y); g.rotate(-sway * k - Math.sign(x) * FY * k * (style === 'long' || style === 'straw' ? 0.4 : 1.3)); g.translate(-x, -y); fn(); g.restore(); };
  if (style === 'long' || style === 'straw') { sw(0.8, 0, -150, () => hairLock(g, dark(col, 0.16), ol, 'back', p => { p.moveTo(-158, -130); p.bezierCurveTo(-196, -60, -190, 190, -160, 296); p.quadraticCurveTo(0, 330, 160, 296); p.bezierCurveTo(190, 190, 196, -60, 158, -130); p.closePath(); }, [-196, -130, 196, 320]));
    for (const [s, x0, x1, len, k] of [[-1, 120, 176, 268, 1.25], [1, 120, 176, 268, 1.1], [-1, 150, 196, 318, 0.95], [1, 150, 196, 318, 1.4]]) sw(k, s * 150, -140, () => hairLock(g, col, ol - 2, 'back', p => { p.moveTo(s * 110, -130); p.bezierCurveTo(s * (x1 + 6), -80, s * (x1 + 14), 120, s * (x1 - 6), len - 50); p.quadraticCurveTo(s * (x1 - 14), len - 6, s * (x0 + 8), len); p.quadraticCurveTo(s * (x0 + 6), len - 70, s * (x0 - 8), 60); p.quadraticCurveTo(s * (x0 - 14), -60, s * 110, -130); p.closePath(); }, [Math.min(s * x0, s * x1) - 30, -130, Math.max(s * x0, s * x1) + 30, len])); return true; }
  if (style === 'ponytail') { for (const [k, d] of [[1.35, 18], [0.95, 0]]) sw(k, 130, -165, () => hairLock(g, d ? dark(col, 0.14) : col, ol - 1, 'tail', p => { p.moveTo(110, -190); p.bezierCurveTo(230, -232 + d, 278 + d, -110, 250 + d, 10); p.bezierCurveTo(240 + d, 66, 252 + d, 100, 222 + d, 134 + d); p.bezierCurveTo(192, 90, 180, 20, 178, -60); p.bezierCurveTo(176, -110, 150, -140, 110, -150); p.closePath(); }, [110, -230, 280, 150])); return true; }
  if (style === 'pigtails') { for (const s of [-1, 1]) for (const [k, d] of [[1.4, 16], [0.95, 0]]) sw(k, s * 150, -75, () => { HX = s; hairLock(g, d ? dark(col, 0.14) : col, ol - 1, 'pig', p => { p.moveTo(s * 150, -92); p.bezierCurveTo(s * (270 + d), -134, s * (284 + d), 56, s * (214 + d), 124 + d); p.bezierCurveTo(s * 190, 60, s * 190, 0, s * 150, -50); p.closePath(); }, s < 0 ? [-280, -130, -150, 130] : [150, -130, 280, 130]); }); return true; }
  if (style === 'braids') { for (const s of [-1, 1]) for (let i = 7; i >= 0; i--) sw(0.8 + i * 0.07, s * 150, -60, () => { const x = s * (174 + Math.sin(i) * 3 - i * 2), y = -34 + i * 35, w = 32 - i * 1.7; if (i === 7) { shape(g, c.band ?? '#ff5a8a', 6, p => rr(p, x - 13, y - 26, 26, 14, 5)); shape(g, col, 7, p => { p.moveTo(x - 11, y - 12); p.quadraticCurveTo(x - 18, y + 14, x, y + 28); p.quadraticCurveTo(x + 18, y + 14, x + 11, y - 12); p.closePath(); }); return; }
    part(g, col, 8, p => p.ellipse(x, y, w, 24, s * 0.5 * (i % 2 ? 1 : -1), 0, TAU), { box: [x - w, y - 24, x + w, y + 24], dots: false, rim: 0.3, grad: 0.2, cloth: null }); const q = (i % 2 ? 1 : -1) * s; for (const d of [-8, 1, 10]) line(g, 4, p => { p.moveTo(x - 18, y - q * 9 + d); p.quadraticCurveTo(x, y + d - 3, x + 18, y + q * 9 + d); }, d === 1 ? 'rgba(255,255,255,.3)' : 'rgba(8,8,30,.4)'); }); return true; }
  if (style === 'afro') { const p = new Path2D(); AFRO(p, 0, Math.PI * 2, 26); p.closePath(); g.fillStyle = col; g.fill(p); g.save(); g.clip(p); coils(g, 190, 400); g.restore(); g.lineWidth = ol; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(p); return true; }
  HS = style === 'hijab' ? style : 'back'; return false;
}
/** the styles that are drawn anew for detail; the others keep their outline and get combed */
function topHair(g, style, c, ol) { const col = c.hair;
  if (style === 'mohawk') { g.save(); const cap = new Path2D(); cap.moveTo(-143, -92); cap.bezierCurveTo(-143, -158, -106, -184, -40, -184); cap.lineTo(40, -184); cap.bezierCurveTo(106, -184, 143, -158, 143, -92); cap.quadraticCurveTo(120, -128, 60, -138); cap.lineTo(-60, -138); cap.quadraticCurveTo(-120, -128, -143, -92); g.clip(cap); g.fillStyle = mixc(col, INK, 0.45) + '66'; g.fillRect(-160, -200, 320, 120); g.fillStyle = 'rgba(22,22,58,.5)'; for (let i = 0; i < 170; i++) { g.beginPath(); g.arc(-150 + hsh(i) * 300, -188 + hsh(i, 1) * 104, 2.2, 0, TAU); g.fill(); } g.restore();
    const T = [[-104, -236], [-74, -286], [-40, -318], [4, -336], [46, -318], [80, -284], [106, -232]]; hairLock(g, col, ol, 'mohawk', p => { p.moveTo(-62, -146); p.quadraticCurveTo(-92, -180, ...T[0]); T.forEach(([x, y], i) => { if (!i) return; const [a, b] = T[i - 1], mx = (a + x) / 2 * 0.86, my = (b + y) / 2 + 44; p.quadraticCurveTo(lerp(a, mx, 0.6), lerp(b, my, 0.5), mx, my); p.quadraticCurveTo(lerp(mx, x, 0.3), lerp(my, y, 0.6), x, y); }); p.quadraticCurveTo(92, -180, 62, -146); p.quadraticCurveTo(0, -122, -62, -146); p.closePath(); }, [-106, -336, 106, -130]); return true; }
  if (style === 'bun') { part(g, col, ol, p => p.ellipse(4, -256, 66, 56, 0, 0, TAU), { box: [-62, -312, 70, -200], dots: false, rim: 0.3, grad: 0.22, cloth: null, paint: (g) => { for (let i = 0; i < 5; i++) line(g, i % 2 ? 4 : 6, p => p.ellipse(4 + i * 3, -252 + i * 2, 60 - i * 12, 48 - i * 9, 0.3, 2.4 + i * 0.5, 6.6 + i * 0.4), i % 2 ? 'rgba(255,255,255,.36)' : 'rgba(22,22,58,.34)'); } }); fly(g, [[[56, -292], [78, -300], [84, -284]]]);
    hairLock(g, col, ol, 'bun', p => { p.moveTo(-164, 26); p.quadraticCurveTo(-182, -216, 0, -216); p.quadraticCurveTo(182, -216, 164, 26); p.quadraticCurveTo(146, 6, 146, -50); p.quadraticCurveTo(140, -128, 34, -136); p.quadraticCurveTo(0, -122, -26, -140); p.quadraticCurveTo(-140, -128, -146, -50); p.quadraticCurveTo(-146, 6, -164, 26); p.closePath(); }, [-176, -216, 176, 26]); part(g, c.band ?? '#ff5a8a', 7, p => p.ellipse(4, -212, 40, 12, 0, 0, TAU)); return true; }
  if (style === 'curly') { const B = [[-150, -30, 34], [150, -30, 34], [-160, -84, 42], [160, -84, 42], [-146, -142, 46], [146, -142, 46], [-104, -190, 48], [104, -190, 48], [-54, -222, 48], [54, -222, 48], [0, -234, 48], [-60, -176, 44], [60, -176, 44], [0, -184, 46], [-112, -126, 38], [112, -126, 38], [-70, -138, 34], [70, -138, 34], [-24, -146, 34], [26, -144, 34]];
    g.lineWidth = ol * 2; g.strokeStyle = INK; for (const [x, y, r] of B) { g.beginPath(); g.arc(x, y, r - 6, 0, TAU); g.stroke(); }
    B.forEach(([x, y, r], i) => part(g, col, 4, p => p.arc(x, y, r, 0, TAU), { ink: false, box: [x - r, y - r, x + r, y + r], dots: false, rim: 0, grad: 0.24, cloth: null, paint: (g) => { const s = i % 2 ? 1 : -1; line(g, 6, p => { for (let j = 0; j < 22; j++) { const a = s * j * 0.36 + i, q = r * (0.86 - j * 0.034); p.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } }, 'rgba(22,22,58,.34)'); line(g, 5, p => p.arc(x, y, r * 0.66, LS < 0 ? -1.3 : 3.4, LS < 0 ? 0.1 : 4.8), 'rgba(255,255,255,.4)'); } })); return true; }
  if (style === 'afro') { const A0 = Math.PI * 0.93, A1 = Math.PI * 2.07, line1 = (p, mv) => { const pts = []; for (let i = 0; i <= 9; i++) pts.push([lerp(150, -150, i / 9), -112 - Math.sin(i / 9 * Math.PI) * 26]); if (mv) p.moveTo(156, -40); else p.lineTo(156, -40); p.quadraticCurveTo(158, -90, ...pts[0]); for (let i = 1; i < 10; i++) p.quadraticCurveTo((pts[i][0] + pts[i - 1][0]) / 2, (pts[i][1] + pts[i - 1][1]) / 2 + 20, ...pts[i]); p.quadraticCurveTo(-158, -90, -156, -40); };
    const out = new Path2D(); AFRO(out, A0, A1, 15); const p = new Path2D(out); line1(p); p.closePath(); g.fillStyle = col; g.fill(p); g.save(); g.clip(p); coils(g, 190, 400); g.restore(); g.lineWidth = ol; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round'; g.save(); const cl = new Path2D(); cl.rect(-400, -500, 800, 440); g.clip(cl); g.stroke(out); g.restore(); const h = new Path2D(); line1(h, true); g.lineWidth = ol - 4; g.stroke(h); return true; }
  return false;
}
function hairFront(g, style, c, ol) {
  g.fillStyle = c.hair; g.strokeStyle = INK; g.lineWidth = ol; g.lineJoin = 'round';
  const P = hairPart(g, ol, !HATS.has(style) && style !== 'afro'), F = (col, fn, lw = ol) => { g.fillStyle = col; g.lineWidth = lw; g.strokeStyle = INK; P(fn); };
  const H = c.hair, trim = c.trim ?? '#ffc93c', tuft = c.under ?? '#4a2e1e';
  if (['cap', 'flatcap', 'bowler', 'tophat', 'army', 'police', 'tricorn', 'driver', 'captain'].includes(style) && c.under !== null || ['fedora', 'cowboy', 'straw', 'beanie', 'hardhat', 'chef'].includes(style) && c.under) for (const s of [-1, 1]) F(tuft, () => { g.moveTo(s * 152, -120); g.quadraticCurveTo(s * 164, -60, s * 148, -12); g.quadraticCurveTo(s * 128, -40, s * 126, -120); }, 9);
  g.fillStyle = H; g.lineWidth = ol;
  if (style === 'spiky') P(() => { g.moveTo(-148, -84); g.quadraticCurveTo(-162, -178, -92, -206); g.lineTo(-98, -238); g.lineTo(-38, -216); g.lineTo(6, -262); g.lineTo(38, -214); g.lineTo(98, -240); g.lineTo(98, -200); g.quadraticCurveTo(160, -180, 148, -84); g.quadraticCurveTo(134, -120, 104, -126); g.lineTo(82, -104); g.lineTo(52, -138); g.lineTo(22, -112); g.lineTo(-14, -142); g.lineTo(-50, -114); g.lineTo(-76, -138); g.quadraticCurveTo(-130, -124, -148, -84); });
  else if (style === 'messy') P(() => { g.moveTo(-152, -50); g.lineTo(-180, -78); g.lineTo(-160, -104); g.lineTo(-186, -146); g.lineTo(-140, -168); g.lineTo(-144, -218); g.lineTo(-80, -212); g.lineTo(-52, -254); g.lineTo(-4, -216); g.lineTo(44, -258); g.lineTo(70, -212); g.lineTo(134, -224); g.lineTo(136, -172); g.lineTo(184, -150); g.lineTo(162, -104); g.lineTo(180, -72); g.lineTo(152, -50); g.quadraticCurveTo(140, -110, 112, -124); g.lineTo(86, -92); g.lineTo(60, -132); g.lineTo(20, -96); g.lineTo(-12, -136); g.lineTo(-58, -90); g.lineTo(-84, -130); g.quadraticCurveTo(-136, -116, -152, -50); });
  else if (style === 'quiff') P(() => { g.moveTo(-152, -56); g.quadraticCurveTo(-164, -160, -112, -188); g.bezierCurveTo(-130, -270, 30, -320, 128, -262); g.bezierCurveTo(176, -230, 166, -190, 138, -176); g.quadraticCurveTo(160, -140, 152, -56); g.quadraticCurveTo(140, -116, 108, -134); g.quadraticCurveTo(0, -160, -96, -126); g.quadraticCurveTo(-138, -108, -152, -56); });
  else if (style === 'bob' || style === 'bun') {
    if (style === 'bun') P(() => g.arc(0, -216, 50, 0, TAU));
    P(() => { g.moveTo(-168, 40); g.lineTo(-166, -105); g.quadraticCurveTo(-160, -218, 0, -214); g.quadraticCurveTo(160, -218, 166, -105); g.lineTo(168, 40); g.quadraticCurveTo(140, 44, 132, -60); g.quadraticCurveTo(125, -128, 40, -130); g.quadraticCurveTo(0, -100, -30, -135); g.quadraticCurveTo(-125, -128, -132, -60); g.quadraticCurveTo(-140, 44, -168, 40); });
  } else if (style === 'curly') {
    const pts = [[-140, -70], [-150, -130], [-115, -185], [-60, -212], [0, -222], [60, -212], [115, -185], [150, -130], [140, -70]];
    g.beginPath(); for (const [x, y] of pts) { g.moveTo(x + 46, y); g.arc(x, y, 46, 0, TAU); } g.stroke(); g.beginPath(); for (const [x, y] of pts) { g.moveTo(x + 46, y); g.arc(x, y, 46, 0, TAU); } g.fill();
    g.beginPath(); g.moveTo(-150, -80); g.quadraticCurveTo(0, -160, 150, -80); g.lineTo(150, -150); g.lineTo(-150, -150); g.fill();
    pts.forEach(([x, y], i) => { line(g, 5, p => p.arc(x, y - 4, 22, 2.6 + i * 0.1, 5.4), 'rgba(255,255,255,.28)'); line(g, 5, p => p.arc(x + 4, y + 4, 30, -0.4, 1.4), 'rgba(22,22,58,.35)'); });
  } else if (style === 'cap') {
    P(() => { g.moveTo(-150, -95); g.quadraticCurveTo(-150, -230, 0, -232); g.quadraticCurveTo(150, -230, 150, -95); g.quadraticCurveTo(0, -125, -150, -95); });
    line(g, 5, p => { p.moveTo(0, -226); p.lineTo(0, -114); p.moveTo(-6, -228); p.quadraticCurveTo(-92, -210, -92, -108); p.moveTo(6, -228); p.quadraticCurveTo(92, -210, 92, -108); }, 'rgba(22,22,58,.45)');
    if (c.logo !== null) { g.fillStyle = c.logo ?? '#fff'; g.beginPath(); g.arc(0, -162, 25, 0, TAU); g.fill(); line(g, 6, p => p.arc(0, -162, 25, 0, TAU)); }
    F(c.capBrim ?? mixc(H, INK, 0.12), () => { g.moveTo(-40, -108); g.quadraticCurveTo(120, -140, 225, -92); g.quadraticCurveTo(140, -70, -30, -92); });
    stitch(g, p => { p.moveTo(-10, -104); p.quadraticCurveTo(110, -124, 196, -95); }, 'rgba(255,255,255,.55)', 4);
    F('#fff', () => g.arc(0, -232, 12, 0, TAU), 8);
  } else if (style === 'captain' || style === 'driver' || style === 'police') {
    const top = style === 'captain' ? '#f4f4f0' : H, band = style === 'captain' ? '#1d1d2a' : c.capBand ?? mixc(H, INK, 0.45);
    F(top, () => { g.moveTo(-160, -120); g.quadraticCurveTo(-232, -200, -150, -236); g.quadraticCurveTo(0, -282, 150, -236); g.quadraticCurveTo(232, -200, 160, -120); g.quadraticCurveTo(0, -95, -160, -120); });
    line(g, 5, p => { p.moveTo(-188, -186); p.quadraticCurveTo(0, -150, 188, -186); }, 'rgba(22,22,58,.35)');
    F(band, () => { g.moveTo(-152, -136); g.quadraticCurveTo(0, -108, 152, -136); g.lineTo(152, -94); g.quadraticCurveTo(0, -68, -152, -94); });
    line(g, 6, p => { p.moveTo(-146, -124); p.quadraticCurveTo(0, -97, 146, -124); p.moveTo(-146, -102); p.quadraticCurveTo(0, -77, 146, -102); }, trim);
    g.fillStyle = trim; g.beginPath(); if (style === 'police') { for (let i = 0; i < 10; i++) { const r = i % 2 ? 15 : 32, a = i / 10 * Math.PI * 2 - Math.PI / 2; g.lineTo(Math.cos(a) * r, -164 + Math.sin(a) * r); } g.closePath(); } else g.arc(0, -158, 22, 0, TAU); g.fill(); line(g, 6, p => { if (style === 'police') { for (let i = 0; i <= 10; i++) { const r = i % 2 ? 15 : 32, a = i / 10 * Math.PI * 2 - Math.PI / 2; p.lineTo(Math.cos(a) * r, -164 + Math.sin(a) * r); } } else { p.arc(0, -158, 22, 0, TAU); p.moveTo(-10, -158); p.lineTo(10, -158); p.moveTo(0, -168); p.lineTo(0, -148); } });
    if (style !== 'police') for (const s of [-1, 1]) line(g, 6, p => { p.moveTo(s * 32, -160); p.lineTo(s * 66, -170); p.moveTo(s * 32, -151); p.lineTo(s * 58, -156); }, trim);
    F('#1d1d2e', () => { g.moveTo(-124, -92); g.quadraticCurveTo(0, -64, 124, -92); g.quadraticCurveTo(96, -34, 0, -32); g.quadraticCurveTo(-96, -34, -124, -92); }); line(g, 7, p => { p.moveTo(-78, -62); p.quadraticCurveTo(-30, -48, 30, -48); }, 'rgba(255,255,255,.55)');
  } else if (style === 'long' || style === 'pigtails' || style === 'ponytail' || style === 'braids') {
    P(() => { g.moveTo(-166, 10); g.quadraticCurveTo(-185, -215, 0, -216); g.quadraticCurveTo(185, -215, 166, 10); g.quadraticCurveTo(150, -70, 118, -112); g.quadraticCurveTo(40, -104, -20, -165); g.quadraticCurveTo(-60, -110, -124, -104); g.quadraticCurveTo(-152, -60, -166, 10); });
    if (style !== 'long') { g.fillStyle = c.band ?? '#ff5a8a'; for (const s of style === 'ponytail' ? [1] : [-1, 1]) { g.beginPath(); g.ellipse(s * (style === 'ponytail' ? 132 : 158), style === 'ponytail' ? -165 : -78, 18, 26, s * 0.5, 0, TAU); g.fill(); g.lineWidth = 8; g.stroke(); } }
  } else if (style === 'afro') {
    g.lineWidth = 1; P(() => { g.moveTo(-158, -40); g.quadraticCurveTo(-160, -190, 0, -200); g.quadraticCurveTo(160, -190, 158, -40); for (let i = 0; i <= 10; i++) g.lineTo(150 - i * 30, -112 - Math.sin(i / 10 * Math.PI) * 18 + (i % 2) * 12); });
    for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 60 + (i * 37 % 130), x = Math.cos(a) * r, y = -190 + Math.sin(a) * r * 0.5; line(g, 5, p => p.arc(x, y, 9, a, a + 3.4), i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.35)'); }
  } else if (style === 'sidepart') {
    P(() => { g.moveTo(-158, -60); g.quadraticCurveTo(-168, -190, -70, -206); g.quadraticCurveTo(40, -262, 130, -198); g.quadraticCurveTo(172, -160, 158, -60); g.quadraticCurveTo(140, -118, 100, -130); g.quadraticCurveTo(0, -118, -82, -172); g.quadraticCurveTo(-130, -130, -158, -60); });
    line(g, 5, p => { p.moveTo(-82, -174); p.quadraticCurveTo(-60, -200, -30, -212); });
  } else if (style === 'mohawk') {
    P(() => { g.moveTo(-48, -150); g.lineTo(-66, -268); g.lineTo(-28, -236); g.lineTo(-8, -300); g.lineTo(22, -240); g.lineTo(62, -276); g.lineTo(48, -150); g.quadraticCurveTo(0, -132, -48, -150); });
  } else if (style === 'balding') {
    for (const s of [-1, 1]) P(() => { g.moveTo(s * 146, -128); g.quadraticCurveTo(s * 206, -120, s * 190, -52); g.quadraticCurveTo(s * 196, 0, s * 160, 22); g.quadraticCurveTo(s * 142, -50, s * 146, -128); });
    for (const s of [-1, 1]) line(g, 5, p => { p.moveTo(s * 160, -108); p.quadraticCurveTo(s * 182, -60, s * 168, -6); }, 'rgba(22,22,58,.3)');
    line(g, 7, p => { p.moveTo(-20, -192); p.quadraticCurveTo(0, -228, 34, -206); p.moveTo(4, -192); p.quadraticCurveTo(30, -214, 58, -190); });
  } else if (style === 'beanie') {
    P(() => { g.moveTo(-158, -112); g.quadraticCurveTo(-160, -262, 0, -262); g.quadraticCurveTo(160, -262, 158, -112); });
    for (let x = -120; x <= 120; x += 30) line(g, 5, p => { for (let y = -240 + Math.abs(x) * 0.35; y < -150; y += 22) { p.moveTo(x * 0.96 - 7, y); p.lineTo(x * 0.98, y + 10); p.lineTo(x + 7, y); } }, 'rgba(22,22,58,.28)');
    F(c.band ?? H, () => rr(g, -170, -146, 340, 56, 24)); for (let x = -140; x <= 140; x += 28) line(g, 6, p => { p.moveTo(x, -136); p.lineTo(x, -102); }, 'rgba(22,22,58,.6)');
    F(c.pom ?? '#ffffff', () => g.arc(0, -274, 32, 0, TAU)); for (let i = 0; i < 7; i++) line(g, 4, p => { const a = i * 0.9; p.moveTo(Math.cos(a) * 10, -274 + Math.sin(a) * 10); p.lineTo(Math.cos(a) * 22, -274 + Math.sin(a) * 22); }, 'rgba(22,22,58,.3)');
  } else if (['fedora', 'cowboy', 'bowler', 'tophat', 'straw'].includes(style)) {
    const cow = style === 'cowboy';
    P(() => { if (style === 'bowler') { g.moveTo(-130, -124); g.bezierCurveTo(-140, -290, 140, -290, 130, -124); } else if (style === 'tophat') { g.moveTo(-112, -124); g.lineTo(-128, -336); g.quadraticCurveTo(0, -356, 128, -336); g.lineTo(112, -124); } else { g.moveTo(-118, -128); g.bezierCurveTo(-124, -240, -96, -292, -46, -284); g.quadraticCurveTo(0, -262, 46, -284); g.bezierCurveTo(96, -292, 124, -240, 118, -128); } });
    if (style === 'fedora' || cow) line(g, 6, p => { p.moveTo(-30, -272); p.quadraticCurveTo(0, -226, 30, -272); p.moveTo(-84, -250); p.quadraticCurveTo(-74, -214, -84, -190); }, 'rgba(22,22,58,.4)');
    F(c.band ?? '#1d1d2a', () => { g.moveTo(-120, -164); g.quadraticCurveTo(0, -142, 120, -164); g.lineTo(119, -122); g.quadraticCurveTo(0, -100, -119, -122); });
    if (cow) { g.fillStyle = trim; for (const x of [-72, -24, 24, 72]) { g.beginPath(); g.arc(x, -134 - x * x * 0.0012, 7, 0, TAU); g.fill(); } } else if (style === 'fedora') F(mixc(c.band ?? '#1d1d2a', '#ffffff', 0.15), () => { g.moveTo(80, -156); g.lineTo(118, -166); g.lineTo(114, -122); g.lineTo(82, -114); }, 6);
    if (style === 'straw') { line(g, 4, p => { for (let y = -256; y < -170; y += 16) { const x = 104 + Math.min(10, (y + 256) * 0.2) - 8; p.moveTo(-x, y); p.quadraticCurveTo(0, y + 16, x, y); } }, 'rgba(120,70,10,.4)'); }
    F(H, () => cow ? (g.moveTo(-262, -176), g.quadraticCurveTo(-150, -108, 0, -108), g.quadraticCurveTo(150, -108, 262, -176), g.quadraticCurveTo(190, -78, 0, -76), g.quadraticCurveTo(-190, -78, -262, -176)) : g.ellipse(0, -112, style === 'bowler' ? 188 : style === 'straw' ? 250 : style === 'tophat' ? 190 : 226, style === 'straw' ? 34 : 27, 0, 0, TAU));
    if (cow) stitch(g, p => { p.moveTo(-232, -152); p.quadraticCurveTo(-150, -92, 0, -90); p.quadraticCurveTo(150, -92, 232, -152); }, 'rgba(255,235,200,.5)', 4);
    if (c.flower) for (let i = 0; i < 7; i++) { const q = i === 6 ? 0 : 21; g.beginPath(); g.arc(84 + Math.cos(i * 1.047) * q, -140 + Math.sin(i * 1.047) * q, q ? 15 : 12, 0, TAU); g.fillStyle = q ? c.flower : '#ffd23c'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); }
  } else if (style === 'tricorn') {
    F(mixc(H, INK, 0.35), () => { g.moveTo(-120, -120); g.bezierCurveTo(-120, -270, 120, -270, 120, -120); });
    const rim = () => { g.moveTo(-246, -206); g.quadraticCurveTo(-120, -96, 0, -84); g.quadraticCurveTo(120, -96, 246, -206); g.quadraticCurveTo(150, -196, 96, -232); g.quadraticCurveTo(40, -190, 0, -188); g.quadraticCurveTo(-40, -190, -96, -232); g.quadraticCurveTo(-150, -196, -246, -206); }; F(H, rim);
    line(g, 8, p => { p.moveTo(-226, -199); p.quadraticCurveTo(-146, -190, -96, -218); p.quadraticCurveTo(-40, -177, 0, -175); p.quadraticCurveTo(40, -177, 96, -218); p.quadraticCurveTo(146, -190, 226, -199); }, trim); button(g, 70, -150, 15, '#f4f0e0'); button(g, 70, -150, 7, '#ec3b3b');
  } else if (style === 'wig') {
    P(() => { g.moveTo(-150, -60); g.bezierCurveTo(-176, -230, -60, -260, 0, -216); g.bezierCurveTo(60, -260, 176, -230, 150, -60); g.quadraticCurveTo(128, -150, 0, -150); g.quadraticCurveTo(-128, -150, -150, -60); });
    for (const s of [-1, 1]) for (const [x, y, r] of [[172, -62, 34], [180, 2, 36], [168, 62, 32]]) { F(H, () => g.ellipse(s * x, y, r * 1.15, r, 0, 0, TAU), 9); line(g, 5, p => { for (let i = 0; i < 26; i++) { const a = i * 0.36, q = r * 0.72 * (1 - i / 28); p.lineTo(s * x + Math.cos(a) * q, y + Math.sin(a) * q * 0.9); } }, 'rgba(90,60,30,.6)'); }
  } else if (style === 'flatcap') {
    P(() => { g.moveTo(-166, -104); g.bezierCurveTo(-204, -206, -90, -262, 30, -250); g.bezierCurveTo(150, -242, 214, -170, 176, -116); g.quadraticCurveTo(20, -150, -166, -104); });
    line(g, 5, p => { p.moveTo(-20, -244); p.quadraticCurveTo(-60, -180, -70, -134); p.moveTo(20, -248); p.quadraticCurveTo(60, -190, 66, -138); p.moveTo(-70, -232); p.quadraticCurveTo(-130, -190, -134, -122); }, 'rgba(22,22,58,.42)'); button(g, 4, -250, 11, H);
    F(mixc(H, INK, 0.2), () => { g.moveTo(-60, -122); g.quadraticCurveTo(80, -160, 196, -112); g.quadraticCurveTo(214, -78, 168, -78); g.quadraticCurveTo(60, -104, -56, -92); }); stitch(g, p => { p.moveTo(-40, -106); p.quadraticCurveTo(80, -138, 180, -96); }, 'rgba(255,255,255,.5)', 4);
  } else if (style === 'army') {
    P(() => { g.moveTo(-182, -96); g.bezierCurveTo(-190, -290, 190, -290, 182, -96); g.quadraticCurveTo(0, -128, -182, -96); }); line(g, 10, p => { p.moveTo(-178, -106); p.quadraticCurveTo(0, -138, 178, -106); }, mixc(H, INK, 0.35)); if (c.star) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 13 : 30, a = i / 10 * Math.PI * 2 - Math.PI / 2; g.lineTo(Math.cos(a) * r, -190 + Math.sin(a) * r); } g.closePath(); g.fillStyle = c.star; g.fill(); }
    line(g, 12, p => { p.moveTo(-158, -100); p.quadraticCurveTo(-168, 80, -70, 148); p.moveTo(158, -100); p.quadraticCurveTo(168, 80, 70, 148); }, '#5a3a22');
  } else if (style === 'aviator') {
    P(() => { g.moveTo(-158, 60); g.quadraticCurveTo(-196, -20, -166, -120); g.quadraticCurveTo(-150, -226, 0, -228); g.quadraticCurveTo(150, -226, 166, -120); g.quadraticCurveTo(196, -20, 158, 60); g.quadraticCurveTo(126, 40, 130, -60); g.quadraticCurveTo(120, -112, 0, -112); g.quadraticCurveTo(-120, -112, -130, -60); g.quadraticCurveTo(-126, 40, -158, 60); });
    line(g, 16, p => { p.moveTo(-160, -150); p.quadraticCurveTo(0, -176, 160, -150); }, '#3a2a20'); for (const s of [-1, 1]) { F('#ffc93c', () => g.ellipse(s * 44, -162, 44, 34, 0, 0, TAU), 9); F('#7fd0d8', () => g.ellipse(s * 44, -162, 30, 21, 0, 0, TAU), 6); }
  } else if (style === 'hardhat') {
    F(c.hat ?? '#ffc41f', () => { g.moveTo(-164, -112); g.quadraticCurveTo(-160, -268, 0, -270); g.quadraticCurveTo(160, -268, 164, -112); });
    F(c.hat ?? '#ffc41f', () => { g.moveTo(-28, -114); g.lineTo(-28, -276); g.quadraticCurveTo(0, -292, 28, -276); g.lineTo(28, -114); }); F(c.hat ?? '#ffc41f', () => rr(g, -196, -128, 392, 34, 17));
    F('#fff', () => rr(g, 46, -214, 62, 44, 8), 6); line(g, 5, p => { p.moveTo(58, -200); p.lineTo(96, -200); p.moveTo(58, -186); p.lineTo(86, -186); }, '#3a8aff');
  } else if (style === 'chef') {
    F('#fbfbf6', () => { g.moveTo(-130, -150); g.bezierCurveTo(-230, -220, -170, -330, -90, -300); g.bezierCurveTo(-60, -370, 60, -370, 90, -300); g.bezierCurveTo(170, -330, 230, -220, 130, -150); }); F('#fbfbf6', () => rr(g, -142, -176, 284, 66, 14));
    line(g, 6, p => { for (const x of [-90, -45, 0, 45, 90]) { p.moveTo(x, -188); p.quadraticCurveTo(x * 1.1, -220, x * 1.2, -256); } }, 'rgba(22,22,58,.5)');
  } else if (style === 'crown') {
    (DT ? hairPart(g, ol, true) : P)(() => { g.moveTo(-154, -60); g.quadraticCurveTo(-160, -200, 0, -204); g.quadraticCurveTo(160, -200, 154, -60); g.quadraticCurveTo(130, -118, 0, -122); g.quadraticCurveTo(-130, -118, -154, -60); });
    F('#ffc93c', () => { g.moveTo(-122, -168); g.lineTo(-146, -292); g.lineTo(-74, -226); g.lineTo(0, -312); g.lineTo(74, -226); g.lineTo(146, -292); g.lineTo(122, -168); g.quadraticCurveTo(0, -146, -122, -168); });
    for (const [x, y] of [[-146, -296], [0, -316], [146, -296]]) button(g, x, y, 13, '#fff4c0'); for (const [x, y, q] of [[-70, -190, '#ec3b3b'], [0, -184, '#3a8aff'], [70, -190, '#ec3b3b']]) button(g, x, y, 14, q);
  } else if (style === 'hijab') {
    const ring = () => { g.beginPath(); g.moveTo(-186, -20); g.bezierCurveTo(-200, -250, 200, -250, 186, -20); g.bezierCurveTo(188, 90, 110, 196, 0, 206); g.bezierCurveTo(-110, 196, -188, 90, -186, -20); g.closePath(); g.moveTo(-136, -20); g.bezierCurveTo(-138, 80, -84, 148, 0, 150); g.bezierCurveTo(84, 148, 138, 80, 136, -20); g.bezierCurveTo(134, -148, -134, -148, -136, -20); g.closePath(); };
    ring(); g.fill('evenodd'); g.save(); g.clip('evenodd'); if (DT) weave(g, 'linen', { box: [-200, -260, 400, 480] }); for (const [r, al] of [[-30, .22], [-10, .16]]) line(g, 8, p => { p.ellipse(0, -10, 170 + r * 0.4, 196 + r, 0, 3.3, 5.6); }, `rgba(255,255,255,${al})`); line(g, 6, p => { p.moveTo(-160, 60); p.quadraticCurveTo(-60, 190, 60, 178); p.moveTo(150, 90); p.quadraticCurveTo(80, 170, 0, 172); }, 'rgba(22,22,58,.35)'); g.restore(); ring(); g.lineWidth = ol; g.strokeStyle = INK; g.stroke();
  } else if (style === 'bald') { line(g, 12, p => p.arc(-60, -120, 44, 3.5, 4.7), 'rgba(255,255,255,.55)'); }
}

// ---------- clothes ----------
const TORSO = (g) => { g.moveTo(190, 470); g.quadraticCurveTo(300, 420, 410, 470); g.quadraticCurveTo(424, 600, 430, 716); g.quadraticCurveTo(300, 745, 170, 716); g.quadraticCurveTo(176, 600, 190, 470); g.closePath(); };
const DRESS = (g) => { g.moveTo(195, 470); g.quadraticCurveTo(300, 425, 405, 470); g.quadraticCurveTo(398, 560, 396, 606); g.quadraticCurveTo(440, 700, 460, 800); g.quadraticCurveTo(300, 832, 140, 800); g.quadraticCurveTo(160, 700, 204, 606); g.quadraticCurveTo(202, 560, 195, 470); g.closePath(); };
const COAT = (g) => { g.moveTo(188, 470); g.quadraticCurveTo(300, 420, 412, 470); g.quadraticCurveTo(430, 640, 448, 820); g.quadraticCurveTo(300, 842, 152, 820); g.quadraticCurveTo(170, 640, 188, 470); g.closePath(); };
const LONG = new Set(['labcoat', 'trench', 'robe', 'frock']);
const shapeFor = (o) => o.outfit === 'dress' ? DRESS : LONG.has(o.outfit) ? COAT : TORSO;
const topCol = (o, c) => o.outfit === 'labcoat' ? c.coat ?? '#fbfbf8' : o.outfit === 'spacesuit' ? c.suit ?? '#f4f5f8' : o.outfit === 'vest' ? c.shirt ?? '#f6f0e2' : c.hoodie;
function pattern(g, o, c) {
  if (!o.pattern) return; g.save(); g.strokeStyle = g.fillStyle = c.stripe ?? '#e8eef8';
  if (o.pattern === 'pinstripe') { g.lineWidth = 5; for (let x = 150; x < 460; x += 22) { g.beginPath(); g.moveTo(x, 420); g.lineTo(x + (x - 300) * 0.08, 840); g.stroke(); } }
  else if (o.pattern === 'stripes') for (let y = 470; y < 840; y += 52) { g.beginPath(); g.moveTo(120, y); g.quadraticCurveTo(300, y + 16, 480, y); g.lineWidth = 24; g.stroke(); }
  else if (o.pattern === 'dots') { for (let y = 450; y < 840; y += 40) for (let x = 130; x < 480; x += 44) { g.beginPath(); g.arc(x + ((y / 40) % 2 | 0) * 22, y, 9, 0, TAU); g.fill(); } }
  else if (o.pattern === 'plaid') { g.globalAlpha = 0.5; for (let y = 456; y < 840; y += 62) g.fillRect(120, y, 360, 30); for (let x = 150; x < 470; x += 62) g.fillRect(x, 420, 30, 420); g.globalAlpha = 0.6; g.fillStyle = '#fff'; for (let y = 440; y < 840; y += 62) g.fillRect(120, y, 360, 3); for (let x = 134; x < 470; x += 62) g.fillRect(x, 420, 3, 420); }
  else if (o.pattern === 'flowers') for (let y = 460; y < 840; y += 58) for (let x = 150; x < 470; x += 62) { const X = x + ((y / 58) % 2 | 0) * 31; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(X + Math.cos(i * 1.257) * 8, y + Math.sin(i * 1.257) * 8, 6.5, 0, TAU); g.fill(); } g.save(); g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(X, y, 5, 0, TAU); g.fill(); g.restore(); }
  else if (o.pattern === 'knit') { g.lineWidth = 5; g.globalAlpha = 0.55; for (let x = 150; x < 460; x += 26) { g.beginPath(); for (let y = 440; y < 740; y += 18) { g.moveTo(x - 8, y); g.lineTo(x, y + 9); g.lineTo(x + 8, y); } g.stroke(); } }
  g.restore();
}
const lapels = (g, col, yb, w = 104) => { for (const s of [-1, 1]) part(g, col, 8, (p) => { p.moveTo(300 + s * 56, 448); p.lineTo(300 + s * w, 516); p.lineTo(300 + s * (w - 26), 526); p.lineTo(300 + s * (w - 22), 548); p.lineTo(300, yb + 8); p.closePath(); }, { box: [196, 440, 404, yb], rim: 0.25, dots: false, grad: 0.16 }); };
const shirtV = (g, col, yb) => shape(g, col, 7, (p) => { p.moveTo(246, 450); p.lineTo(300, yb); p.lineTo(354, 450); p.quadraticCurveTo(300, 434, 246, 450); p.closePath(); });
const collar = (g, col) => { for (const s of [-1, 1]) shape(g, col, 7, (p) => { p.moveTo(300 + s * 4, 486); p.lineTo(300 + s * 50, 450); p.lineTo(300 + s * 66, 488); p.lineTo(300 + s * 34, 520); p.closePath(); }); };
const hang = (g, sway, y0, fn) => { g.save(); g.transform(1, 0, sway, 1, -sway * y0, 0); fn(); g.restore(); };   // tie, scarf, laces: lag behind the body
// which scan an outfit is made of: [body, sleeves, trousers]; a design can say it itself: cloth, pantsCloth ('none' = smooth)
const CLOTH = { hoodie: ['jersey', 'jersey', 'denim'], sweater: ['knit', 'knit', 'denim'], puffer: [null, null, 'denim'], jacket: ['leather', 'leather', 'denim'], suit: ['wool', 'wool', 'wool'], vest: ['linen', 'linen', 'wool'], labcoat: ['linen', 'linen', 'wool'], uniform: ['wool', 'wool', 'wool'], frock: ['velvet', 'velvet', 'linen'], trench: ['denim', 'denim', 'wool'], robe: ['velvet', 'velvet', 'velvet'], apron: ['linen', 'linen', 'linen'], overalls: ['linen', 'linen', 'denim'], jersey: ['jersey', 'jersey', 'jersey'], tshirt: ['jersey', 'jersey', 'denim'], tank: ['jersey', null, 'denim'], shirt: ['linen', 'linen', 'denim'], dress: ['linen', 'linen', null], scrubs: ['linen', 'linen', 'linen'], hivis: ['linen', 'jersey', 'denim'], spacesuit: [null, null, null] };
const clothOf = (o, i) => { const v = (i === 2 ? o.pantsCloth : o.cloth) ?? CLOTH[o.outfit ?? 'hoodie']?.[i]; return v === 'none' ? null : v; };
function clothes(g, o, c, sway) { CK = clothOf(o, 0); clothes1(g, o, c, sway); CK = null; }
function clothes1(g, o, c, sway) {
  const f = o.outfit ?? 'hoodie', top = topCol(o, c), soft = 'rgba(22,22,58,.4)', tw = (o.bodyTurn ?? 0) * 18, gold = c.trim ?? '#ffc93c';
  const B = shapeFor(o), box = f === 'dress' || LONG.has(f) ? [140, 425, 460, 840] : [165, 425, 435, 745], hem = box[3] - 22;
  part(g, top, 13, B, { box, paint: (g) => { pattern(g, o, c); g.translate(tw, 0); under(); g.translate(-tw, 0);
    const sh = g.createLinearGradient(0, 430, 0, 540); sh.addColorStop(0, 'rgba(40,20,80,.42)'); sh.addColorStop(1, 'rgba(40,20,80,0)'); g.fillStyle = sh; g.fillRect(150, 420, 300, 130);   // the head's shadow on the chest
    for (const [x, y, dx, dy] of [[196, 560, 26, 18], [408, 590, -24, 20], [190, 660, 34, 10]]) line(g, 5, p => { p.moveTo(x, y); p.quadraticCurveTo(x + dx * 0.4, y + dy, x + dx, y + dy); }, 'rgba(22,22,58,.24)'); } });
  function under() {
    if (f === 'dress') { for (let i = -4; i <= 4; i++) line(g, 5, p => { p.moveTo(300 + i * 18, 622); p.quadraticCurveTo(300 + i * 30, 700, 300 + i * 38, 830); }, 'rgba(22,22,58,.26)'); }
    if (f === 'hoodie' || f === 'sweater' || f === 'jacket' || f === 'puffer') { g.fillStyle = 'rgba(22,22,58,.16)'; g.fillRect(150, 696, 300, 50); for (let x = 176; x < 432; x += 15) line(g, 4, p => { p.moveTo(x, 700); p.lineTo(x, 742); }, 'rgba(22,22,58,.35)'); line(g, 5, p => { p.moveTo(160, 694); p.quadraticCurveTo(300, 716, 440, 694); }); }
    if (f === 'puffer') for (const y of [512, 562, 612, 660]) line(g, 7, p => { p.moveTo(170, y); p.quadraticCurveTo(235, y + 20, 296, y + 6); p.moveTo(304, y + 6); p.quadraticCurveTo(365, y + 20, 430, y); }, 'rgba(22,22,58,.55)');
    if (f === 'tshirt' || f === 'tank' || f === 'jersey' || f === 'scrubs') stitch(g, p => { p.moveTo(160, hem - 4); p.quadraticCurveTo(300, hem + 12, 440, hem - 4); }, 'rgba(22,22,58,.4)', 4);
    if (f === 'trench' || f === 'robe' || f === 'frock') stitch(g, p => { p.moveTo(160, 806); p.quadraticCurveTo(300, 824, 442, 806); }, 'rgba(255,255,255,.4)', 4);
  }
  g.save(); g.translate(tw, 0);
  if (f === 'suit' || f === 'labcoat') { const yb = f === 'suit' ? 600 : 690; shirtV(g, c.shirt ?? '#ffffff', yb); if (f === 'labcoat' && !c.tie) line(g, 5, p => { p.moveTo(262, 452); p.quadraticCurveTo(300, 500, 338, 452); }, soft);
    if (c.tie) tie(); lapels(g, top, yb); line(g, 7, p => { p.moveTo(300, yb + 8); p.lineTo(300, f === 'suit' ? 728 : 830); }); for (const y of f === 'suit' ? [640, 684] : [728, 776]) button(g, 317, y, 8, f === 'suit' ? (c.button ?? gold) : '#dfe4ee');
    line(g, 7, p => { p.moveTo(352, f === 'suit' ? 590 : 600); p.lineTo(398, f === 'suit' ? 584 : 595); }); if (f === 'suit') { shape(g, c.square ?? '#ffffff', 5, p => { p.moveTo(356, 588); p.lineTo(364, 564); p.lineTo(374, 578); p.lineTo(384, 560); p.lineTo(392, 584); p.closePath(); }); line(g, 6, p => { p.moveTo(196, 664); p.lineTo(250, 670); p.moveTo(350, 670); p.lineTo(404, 664); }, soft); }
    else { for (const [x, q] of [[360, '#3a8aff'], [376, '#ec3b3b']]) shape(g, q, 4, p => rr(p, x, 568, 10, 36, 4)); pocket(g, 190, 716, 66, 72, top, false); pocket(g, 346, 716, 66, 72, top, false); shape(g, '#fff', 5, p => rr(p, 206, 576, 52, 34, 5)); g.fillStyle = '#3a8aff'; g.fillRect(212, 583, 14, 20); line(g, 4, p => { p.moveTo(232, 588); p.lineTo(251, 588); p.moveTo(232, 598); p.lineTo(246, 598); }); } }
  else if (f === 'vest') { shape(g, c.shirt ?? '#f6f0e2', 6, p => { p.moveTo(240, 450); p.lineTo(300, 566); p.lineTo(360, 450); p.quadraticCurveTo(300, 434, 240, 450); p.closePath(); }); if (c.tie) tie(); else collar(g, c.collar ?? '#ffffff');
    const V = (s) => (p) => { p.moveTo(300 + s * 74, 458); p.quadraticCurveTo(300 + s * 54, 520, 300, 566); p.lineTo(300, 718); p.lineTo(300 + s * 30, 742); p.lineTo(300 + s * 62, 728); p.lineTo(300 + s * 124, 720); p.quadraticCurveTo(300 + s * 108, 620, 300 + s * 94, 466); p.closePath(); };
    for (const s of [-1, 1]) part(g, c.hoodie, 8, V(s), { cloth: 'wool', box: s < 0 ? [176, 450, 300, 745] : [300, 450, 424, 745], rim: onLeft(s) ? 0.35 : 0, dots: !onLeft(s), grad: 0.2, crescent: 0.3 });
    for (const y of [592, 634, 676]) button(g, 300, y, 9, gold); line(g, 6, p => { p.moveTo(206, 654); p.lineTo(256, 660); p.moveTo(344, 660); p.lineTo(394, 654); }); line(g, 9, p => { p.moveTo(300, 634); p.quadraticCurveTo(340, 694, 370, 660); }); line(g, 4, p => { p.moveTo(300, 634); p.quadraticCurveTo(340, 694, 370, 660); }, gold); }
  else if (f === 'uniform') { part(g, top, 7, p => { p.moveTo(236, 468); p.lineTo(364, 468); p.lineTo(348, 724); p.lineTo(252, 724); p.closePath(); }, { box: [236, 468, 364, 724], rim: 0.2, dots: false, grad: 0.12 }); for (const y of [508, 556, 604, 690]) for (const x of [262, 338]) button(g, x, y, 10, gold);
    shape(g, c.collar ?? dark(top, 0.35), 8, p => { p.moveTo(244, 446); p.quadraticCurveTo(300, 430, 356, 446); p.lineTo(350, 482); p.quadraticCurveTo(300, 498, 250, 482); p.closePath(); }); line(g, 5, p => { p.moveTo(254, 472); p.quadraticCurveTo(300, 488, 346, 472); }, gold);
    belt(652, c.belt ?? '#4a2e1e'); for (const s of [-1, 1]) { shape(g, gold, 7, p => p.ellipse(300 + s * 96, 462, 34, 14, s * 0.18, 0, TAU)); line(g, 4, p => { for (let i = -2; i <= 2; i++) { p.moveTo(300 + s * 100 + i * 12, 470); p.lineTo(300 + s * 102 + i * 13, 488); } }, gold); } if (o.medal) medal(); }
  else if (f === 'frock') { shirtV(g, c.shirt ?? '#ffffff', 640); part(g, c.vest ?? '#e0a83c', 7, p => { p.moveTo(254, 500); p.lineTo(346, 500); p.lineTo(372, 760); p.lineTo(300, 726); p.lineTo(228, 760); p.closePath(); }, { box: [228, 500, 372, 760], dots: false, rim: 0.3 }); for (const y of [552, 598, 644, 690]) button(g, 300, y, 8, gold);
    for (const s of [-1, 1]) { line(g, 9, p => { p.moveTo(300 + s * 56, 470); p.quadraticCurveTo(300 + s * 60, 640, 300 + s * 94, 820); }, gold); line(g, 4, p => { p.moveTo(300 + s * 49, 470); p.quadraticCurveTo(300 + s * 53, 640, 300 + s * 87, 820); }); for (const y of [570, 620, 670, 720]) line(g, 5, p => { p.moveTo(300 + s * 70, y + 14); p.quadraticCurveTo(300 + s * 92, y + 8, 300 + s * 94, y - 14); }, gold); }
    shape(g, c.tie ?? '#ffffff', 7, p => { p.moveTo(270, 462); p.quadraticCurveTo(300, 480, 330, 462); p.lineTo(340, 530); p.lineTo(316, 548); p.lineTo(300, 590); p.lineTo(284, 548); p.lineTo(260, 530); p.closePath(); }); line(g, 4, p => { p.moveTo(288, 486); p.lineTo(282, 530); p.moveTo(312, 486); p.lineTo(318, 530); }, soft); }
  else if (f === 'trench') { shirtV(g, c.shirt ?? '#ffffff', 570); if (c.tie) tie(); lapels(g, top, 580, 118); line(g, 7, p => { p.moveTo(312, 590); p.lineTo(316, 830); }); for (const y of [612, 700, 750]) for (const x of [272, 352]) button(g, x, y, 9, c.button ?? '#6a4a2e'); belt(650, dark(top, 0.3)); pocket(g, 182, 712, 62, 66, top); pocket(g, 360, 712, 62, 66, top); }
  else if (f === 'robe') { shirtV(g, c.shirt ?? c.skin, 590); for (const s of [1, -1]) shape(g, c.collar ?? light(top, 0.35), 8, p => { p.moveTo(300 + s * 62, 446); p.lineTo(300 + s * 92, 462); p.lineTo(300 - s * 4, 640); p.lineTo(300 - s * 20, 610); p.closePath(); }); part(g, c.belt ?? '#ffc93c', 8, p => rr(p, 172, 634, 256, 34, 12), { box: [172, 634, 428, 668], dots: false }); hang(g, sway, 660, () => { for (const x of [286, 314]) shape(g, c.belt ?? '#ffc93c', 7, p => rr(p, x - 10, 664, 20, 84, 8)); }); }
  else if (f === 'apron') { part(g, c.apron ?? '#f6f2e6', 9, (p) => { p.moveTo(236, 520); p.lineTo(364, 520); p.lineTo(372, 600); p.lineTo(412, 612); p.lineTo(424, 790); p.quadraticCurveTo(300, 812, 176, 790); p.lineTo(188, 612); p.lineTo(228, 600); p.closePath(); }, { box: [176, 520, 424, 805], rim: 0.35 }); line(g, 9, p => { p.moveTo(240, 520); p.lineTo(262, 450); p.moveTo(360, 520); p.lineTo(338, 450); }); stitch(g, p => { p.moveTo(246, 532); p.lineTo(354, 532); p.moveTo(188, 780); p.quadraticCurveTo(300, 798, 412, 780); }, 'rgba(22,22,58,.4)');
    shape(g, '#c9ced8', 6, p => rr(p, 322, 612, 12, 60, 5)); shape(g, '#b8744a', 6, p => p.ellipse(278, 630, 17, 24, -0.15, 0, TAU)); shape(g, c.apron ?? '#f6f2e6', 7, p => rr(p, 246, 650, 108, 74, 16)); stitch(g, p => { p.moveTo(252, 664); p.lineTo(348, 664); }, 'rgba(22,22,58,.4)'); }
  else if (f === 'overalls') { for (const s of [-1, 1]) { line(g, 30, p => { p.moveTo(300 + s * 58, 572); p.lineTo(300 + s * 72, 462); }); line(g, 17, p => { p.moveTo(300 + s * 58, 572); p.lineTo(300 + s * 72, 462); }, c.pants); }
    part(g, c.pants, 9, (p) => { p.moveTo(232, 556); p.lineTo(368, 556); p.lineTo(378, 636); p.lineTo(428, 648); p.lineTo(432, 720); p.quadraticCurveTo(300, 747, 168, 720); p.lineTo(172, 648); p.lineTo(222, 636); p.closePath(); }, { cloth: 'denim', box: [168, 556, 432, 745], rim: 0.35 });
    stitch(g, p => { p.moveTo(242, 566); p.lineTo(358, 566); p.moveTo(234, 640); p.lineTo(366, 640); }); for (const s of [-1, 1]) button(g, 300 + s * 56, 574, 11, gold); pocket(g, 260, 586, 80, 50, light(c.pants, 0.1), false, 'denim'); stitch(g, p => { p.moveTo(266, 598); p.lineTo(334, 598); }); shape(g, '#ffd23c', 4, p => rr(p, 310, 572, 8, 30, 2)); shape(g, light(c.pants, 0.35), 5, p => rr(p, 186, 672, 42, 36, 4)); stitch(g, p => { p.rect(191, 677, 32, 26); }, 'rgba(22,22,58,.55)', 3); }
  else if (f === 'spacesuit') { part(g, c.hoodie, 8, (p) => rr(p, 238, 548, 124, 92, 14), { box: [238, 548, 362, 640], dots: false }); for (const [x, q] of [[266, '#ec3b3b'], [300, '#ffc93c'], [334, '#3a8aff']]) button(g, x, 576, 11, q); line(g, 6, p => { p.moveTo(256, 612); p.lineTo(344, 612); p.moveTo(256, 626); p.lineTo(316, 626); }); shape(g, '#c9ced8', 8, (p) => rr(p, 218, 448, 164, 34, 17)); line(g, 8, p => { p.moveTo(184, 690); p.quadraticCurveTo(300, 714, 416, 690); });
    for (const s of [-1, 1]) { line(g, 22, p => { p.moveTo(300 + s * 50, 640); p.bezierCurveTo(300 + s * 60, 690, 300 + s * 120, 690, 300 + s * 124, 600); }); line(g, 11, p => { p.moveTo(300 + s * 50, 640); p.bezierCurveTo(300 + s * 60, 690, 300 + s * 120, 690, 300 + s * 124, 600); }, '#9aa4b8'); } shape(g, '#2a5ad8', 5, p => rr(p, 350, 498, 46, 32, 4)); line(g, 5, p => { p.moveTo(354, 510); p.lineTo(392, 510); p.moveTo(354, 519); p.lineTo(392, 519); }, '#fff'); }
  else if (f === 'jersey') { g.font = '900 120px SF'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = INK; g.lineJoin = 'round'; g.fillStyle = c.stripe ?? '#ffffff'; g.strokeText(String(o.number ?? 7), 300, 618); g.fillText(String(o.number ?? 7), 300, 618); for (const s of [-1, 1]) line(g, 10, p => { p.moveTo(300 + s * 112, 500); p.quadraticCurveTo(300 + s * 118, 620, 300 + s * 122, 712); }, c.stripe ?? '#ffffff'); neck(c.stripe ?? '#ffffff'); }
  else if (f === 'shirt') { line(g, 5, p => { p.moveTo(286, 500); p.lineTo(286, 730); p.moveTo(314, 500); p.lineTo(314, 730); }, soft); for (const y of [548, 596, 644, 692]) button(g, 300, y, 7, c.button ?? '#ffffff'); pocket(g, 338, 556, 54, 58, top); collar(g, c.collar ?? light(top, 0.45)); if (c.tie) tie(); belt(724, '#5a3a22', true); }
  else if (f === 'jacket') { shirtV(g, c.shirt ?? '#ffffff', 560); line(g, 13, p => { p.moveTo(300, 556); p.lineTo(300, 734); }); line(g, 5, p => { p.moveTo(300, 560); p.lineTo(300, 732); }, '#d8dce8'); shape(g, '#d8dce8', 4, p => rr(p, 293, 560, 14, 24, 4)); for (const s of [-1, 1]) shape(g, dark(top, 0.14), 8, p => { p.moveTo(300 + s * 48, 446); p.lineTo(300 + s * 104, 470); p.lineTo(300 + s * 70, 540); p.lineTo(300 + s * 4, 560); p.closePath(); }); for (const s of [-1, 1]) line(g, 8, p => { p.moveTo(300 + s * 52, 640); p.lineTo(300 + s * 96, 606); }, '#d8dce8'); line(g, 6, p => { p.moveTo(342, 576); p.lineTo(398, 570); }); }
  else if (f === 'puffer') { line(g, 13, p => { p.moveTo(300, 470); p.lineTo(300, 734); }); line(g, 5, p => { p.moveTo(300, 480); p.lineTo(300, 732); }, '#d8dce8'); shape(g, dark(top, 0.14), 9, p => { p.moveTo(222, 452); p.quadraticCurveTo(300, 420, 378, 452); p.lineTo(372, 498); p.quadraticCurveTo(300, 522, 228, 498); p.closePath(); }); }
  else if (f === 'hivis') { for (const y of [596, 664]) { g.save(); const q = new Path2D(); TORSO(q); g.clip(q); g.fillStyle = '#e8eef4'; g.fillRect(150, y, 300, 26); line(g, 5, p => { p.moveTo(150, y); p.lineTo(450, y); p.moveTo(150, y + 26); p.lineTo(450, y + 26); }); g.restore(); } for (const s of [-1, 1]) { line(g, 30, p => { p.moveTo(300 + s * 70, 462); p.lineTo(300 + s * 70, 594); }); line(g, 20, p => { p.moveTo(300 + s * 70, 462); p.lineTo(300 + s * 70, 592); }, '#e8eef4'); } line(g, 9, p => { p.moveTo(300, 500); p.lineTo(300, 732); }); neck(c.shirt ?? '#3a4a6a'); }
  else if (f === 'scrubs') { shape(g, c.skin, 7, p => { p.moveTo(254, 450); p.lineTo(300, 534); p.lineTo(346, 450); p.closePath(); }); pocket(g, 340, 560, 54, 56, light(top, 0.1), false); if (o.steth !== false) { line(g, 14, p => { p.moveTo(240, 462); p.quadraticCurveTo(246, 610, 300, 612); p.quadraticCurveTo(352, 606, 360, 462); }); line(g, 6, p => { p.moveTo(240, 462); p.quadraticCurveTo(246, 610, 300, 612); p.quadraticCurveTo(352, 606, 360, 462); }, '#5a6a86'); button(g, 300, 634, 19, '#c9ced8'); } }
  else if (f === 'sweater') { shape(g, dark(top, 0.1), 8, p => { p.moveTo(236, 452); p.quadraticCurveTo(300, 428, 364, 452); p.lineTo(358, 486); p.quadraticCurveTo(300, 506, 242, 486); p.closePath(); }); for (let x = 254; x <= 346; x += 15) line(g, 4, p => { p.moveTo(x, 452); p.lineTo(x, 488); }, soft); for (const x of [236, 300, 364]) for (let y = 520; y < 680; y += 34) line(g, 6, p => { p.moveTo(x - 13, y); p.bezierCurveTo(x + 16, y + 10, x - 16, y + 24, x + 13, y + 34); p.moveTo(x + 13, y); p.bezierCurveTo(x - 16, y + 10, x + 16, y + 24, x - 13, y + 34); }, 'rgba(22,22,58,.34)'); }
  else if (f === 'hoodie') { part(g, dark(top, 0.08), 9, p => { p.moveTo(214, 462); p.quadraticCurveTo(236, 500, 300, 512); p.quadraticCurveTo(364, 500, 386, 462); p.quadraticCurveTo(360, 436, 300, 432); p.quadraticCurveTo(240, 436, 214, 462); p.closePath(); }, { box: [214, 432, 386, 512], dots: false, rim: 0.25 }); shape(g, dark(top, 0.5), 6, p => p.ellipse(300, 462, 52, 24, 0, 0, TAU)); part(g, light(top, 0.04), 8, p => { p.moveTo(232, 618); p.lineTo(368, 618); p.lineTo(392, 692); p.lineTo(208, 692); p.closePath(); }, { box: [208, 618, 392, 692], rim: 0, dots: false, grad: 0.12 }); line(g, 6, p => { p.moveTo(216, 690); p.lineTo(236, 626); p.moveTo(384, 690); p.lineTo(364, 626); });
    hang(g, sway, 505, () => { for (const s of [-1, 1]) { line(g, 13, p => { p.moveTo(300 + s * 24, 504); p.quadraticCurveTo(300 + s * 30, 540, 300 + s * 26, 576); }); line(g, 6, p => { p.moveTo(300 + s * 24, 504); p.quadraticCurveTo(300 + s * 30, 540, 300 + s * 26, 572); }, '#ffffff'); shape(g, '#c9ced8', 4, p => rr(p, 300 + s * 26 - 6, 572, 12, 18, 4)); } }); }
  else if (f === 'dress') { shape(g, c.collar ?? '#ffffff', 7, p => { p.moveTo(240, 456); p.quadraticCurveTo(300, 436, 360, 456); p.quadraticCurveTo(366, 498, 322, 502); p.lineTo(300, 480); p.lineTo(278, 502); p.quadraticCurveTo(234, 498, 240, 456); p.closePath(); }); button(g, 300, 494, 8, gold); shape(g, c.belt ?? dark(top, 0.35), 8, p => { p.moveTo(203, 594); p.quadraticCurveTo(300, 616, 397, 594); p.lineTo(399, 622); p.quadraticCurveTo(300, 646, 201, 622); p.closePath(); }); hang(g, sway * 0.6, 620, () => { for (const s of [-1, 1]) shape(g, c.belt ?? dark(top, 0.35), 6, p => p.ellipse(352 + s * 20, 618, 21, 13, s * 0.4, 0, TAU)); }); stitch(g, p => { p.moveTo(150, 786); p.quadraticCurveTo(300, 816, 450, 786); }, 'rgba(255,255,255,.7)', 5); }
  else if (f === 'tshirt' || f === 'tank') neck(dark(top, 0.2));
  function neck(col) { line(g, 22, p => { p.moveTo(244, 450); p.quadraticCurveTo(300, 512, 356, 450); }); line(g, 10, p => { p.moveTo(244, 450); p.quadraticCurveTo(300, 512, 356, 450); }, col); g.beginPath(); g.moveTo(252, 448); g.quadraticCurveTo(300, 498, 348, 448); g.closePath(); g.fillStyle = c.skin; g.fill(); }
  function tie() { hang(g, sway, 480, () => { part(g, c.tie, 7, (p) => { p.moveTo(288, 506); p.lineTo(312, 506); p.lineTo(325, 606); p.lineTo(300, 640); p.lineTo(275, 606); p.closePath(); }, { box: [270, 500, 330, 640], dots: false, rim: 0.3 }); line(g, 6, p => { p.moveTo(282, 562); p.lineTo(316, 536); p.moveTo(278, 600); p.lineTo(322, 568); }, 'rgba(255,255,255,.5)'); }); shape(g, c.tie, 7, p => { p.moveTo(280, 474); p.lineTo(320, 474); p.lineTo(312, 506); p.lineTo(288, 506); p.closePath(); }); }
  function belt(y, col, thin) { const h = thin ? 20 : 30; g.save(); const q = new Path2D(); B(q); g.clip(q); g.fillStyle = col; g.beginPath(); g.moveTo(140, y - 8); g.quadraticCurveTo(300, y + 12, 460, y - 8); g.lineTo(460, y - 8 + h); g.quadraticCurveTo(300, y + 12 + h, 140, y - 8 + h); g.closePath(); g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.restore(); if (!thin) buckle(g, 300, y + h / 2 + 2, 42, h + 8); }
  function medal() { shape(g, '#3a5ad8', 5, p => { p.moveTo(376, 540); p.lineTo(404, 540); p.lineTo(390, 568); p.closePath(); }); button(g, 390, 578, 14, gold); }
  if (o.medal && f !== 'uniform') medal();
  if (c.tie && !['suit', 'labcoat', 'vest', 'frock', 'trench', 'shirt'].includes(f)) tie();
  if (o.strap) { line(g, 28, p => { p.moveTo(206, 476); p.quadraticCurveTo(300, 580, 412, 676); }); line(g, 15, p => { p.moveTo(206, 476); p.quadraticCurveTo(300, 580, 412, 676); }, o.strap === true ? '#8a5a34' : o.strap); stitch(g, p => { p.moveTo(210, 480); p.quadraticCurveTo(303, 582, 410, 674); }, 'rgba(255,235,200,.7)', 3); hang(g, sway * 0.5, 660, () => { const s = o.strap === true ? '#8a5a34' : o.strap; part(g, s, 8, p => rr(p, 374, 664, 82, 70, 12), { box: [374, 664, 456, 734], dots: false }); shape(g, light(s, 0.12), 7, p => { p.moveTo(372, 664); p.lineTo(458, 664); p.lineTo(452, 694); p.quadraticCurveTo(415, 716, 378, 694); p.closePath(); }); button(g, 415, 702, 7, gold); }); }
  if (c.scarf) { hang(g, sway, 480, () => part(g, c.scarf, 8, (p) => { p.moveTo(322, 480); p.lineTo(362, 474); p.lineTo(372, 618); p.lineTo(330, 622); p.closePath(); }, { box: [322, 474, 372, 622], dots: false, paint: g => { g.fillStyle = 'rgba(255,255,255,.45)'; for (const y of [536, 580]) g.fillRect(318, y, 60, 12); } })); hang(g, sway, 480, () => line(g, 5, p => { for (let x = 336; x <= 368; x += 10) { p.moveTo(x, 622); p.lineTo(x + 1, 638); } })); part(g, c.scarf, 9, (p) => { p.moveTo(222, 456); p.quadraticCurveTo(300, 498, 378, 456); p.quadraticCurveTo(394, 486, 372, 508); p.quadraticCurveTo(300, 546, 228, 508); p.quadraticCurveTo(206, 486, 222, 456); p.closePath(); }, { box: [210, 450, 390, 530], dots: false, rim: 0.4 }); line(g, 5, p => { p.moveTo(246, 484); p.quadraticCurveTo(300, 516, 354, 486); }, soft); }
  if (o.belly) line(g, 8, p => { p.arc(300, 655, 92, 0.35, Math.PI - 0.35); });
  g.restore();
}

// ---------- face ----------
function eyes(g, o, c) {
  const ey = -30, er = o.eyeR ?? 62, sq = o.eyeSquash ?? 1, look = o.look ?? [0, 0], skinLid = dark(c.skin, 0.12);
  [-1, 1].forEach((s, i) => { const x = s * 62, kind = Array.isArray(o.eyeShape) ? o.eyeShape[i] : o.eyeShape, lids = Math.max(o.lids ?? 0, (s < 0 ? o.lidL : o.lidR) ?? 0);
    if (kind === 'happy') return line(g, 13, p => p.arc(x, ey + 12, er * 0.62, Math.PI * 1.15, Math.PI * 1.85));
    if (kind === 'closed') return line(g, 13, p => p.arc(x, ey - 8, er * 0.62, Math.PI * 0.18, Math.PI * 0.82));
    if (kind === 'squeeze') return line(g, 14, p => { p.moveTo(x + s * 34, ey - 30); p.lineTo(x - s * 24, ey + 2); p.lineTo(x + s * 34, ey + 32); });
    const R = er * 0.92, ry = er * sq, ball = (p) => p.ellipse(x, ey, R, ry, 0, 0, TAU), E = new Path2D(); ball(E); g.fillStyle = '#fff'; g.fill(E);
    g.save(); g.clip(E); const sh = g.createLinearGradient(0, ey - ry, 0, ey); sh.addColorStop(0, 'rgba(70,60,140,.3)'); sh.addColorStop(1, 'rgba(70,60,140,0)'); g.fillStyle = sh; g.fillRect(x - er, ey - ry, er * 2, ry * 2);
    const pr = o.pupil ?? 20, px = x + look[0] * (er - pr - 8), py = ey + look[1] * (ry - pr - 6);
    if (kind === 'dizzy') line(g, 8, p => { for (let k = 0; k < 40; k++) { const a = k * 0.36 + (o.spin ?? 0), q = k * 1.15; p.lineTo(x + Math.cos(a) * q, ey + Math.sin(a) * q); } });
    else if (kind === 'money') { g.font = `900 ${er * 1.25}px SF`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1f9a4a'; g.fillText('$', x, ey + 4); }
    else if (sq > 0.2) { g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(px - pr * 0.3, py - pr * 0.35, pr * 0.32, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(px + pr * 0.35, py + pr * 0.35, pr * 0.14, 0, TAU); g.fill(); }
    if (lids) { const y = ey - ry + 2 * ry * lids * (er / ry > 0 ? 0.5 : 0.5), tl = (o.lidTilt ?? 0) * s * 12; g.beginPath(); g.moveTo(x - er - 4, ey - ry - 6); g.lineTo(x + er + 4, ey - ry - 6); g.lineTo(x + er + 4, y + tl); g.lineTo(x - er - 4, y - tl); g.closePath(); g.fillStyle = skinLid; g.fill(); line(g, 10, p => { p.moveTo(x - er, y - tl); p.lineTo(x + er, y + tl); }); }
    if (o.lidLow) { const y = ey + ry - ry * o.lidLow; g.fillStyle = c.skin; g.beginPath(); g.moveTo(x - er, ey + ry + 4); g.lineTo(x - er, y + 8); g.quadraticCurveTo(x, y - 8, x + er, y + 8); g.lineTo(x + er, ey + ry + 4); g.closePath(); g.fill(); line(g, 8, p => { p.moveTo(x - er, y + 8); p.quadraticCurveTo(x, y - 8, x + er, y + 8); }); }
    g.restore(); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(E);
    if (o.lashes) line(g, 9, p => { for (const [a, l] of [[-0.62, 24], [-0.32, 26], [-0.02, 22]]) { const ca = Math.cos(a) * s, sa = Math.sin(a); p.moveTo(x + ca * R, ey + sa * ry); p.lineTo(x + ca * (R + l), ey + sa * (ry + l) - 5); } });
  });
  // brows: tapered, each side on its own. brows [L, R]: 1 angry .. -1 worried; browL / browR lift one side
  const b = o.brows ?? [0, 0]; for (const s of [-1, 1]) { const bi = -(s < 0 ? b[0] : b[1]), up = (o.browUp ?? 0) + ((s < 0 ? o.browL : o.browR) ?? 0), lo = Math.max(o.lids ?? 0, 0) * 16, yi = ey - er * sq - 27 - up + lo - bi * 12, yo = ey - er * sq - 18 - up + lo + bi * 14 - (bi < 0 ? -bi * 10 : 0);
    g.beginPath(); g.moveTo(s * 18, yi + 7); g.quadraticCurveTo(s * 62, (yi + yo) / 2 - 15, s * 110, yo + 4); g.quadraticCurveTo(s * 62, (yi + yo) / 2 + 3, s * 20, yi + 15); g.quadraticCurveTo(s * 12, yi + 12, s * 18, yi + 7); g.closePath(); g.fillStyle = c.brow ?? INK; g.fill(); g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = c.brow ?? INK; g.stroke(); if (c.brow) { g.lineWidth = 2; g.strokeStyle = 'rgba(22,22,58,.5)'; g.stroke(); } }
}
const MOUTH = {
  shock: (g) => hole(g, p => p.ellipse(0, 88, 40, 46, 0, 0, TAU), { tongue: [0, 128, 30, 22] }),
  o: (g) => hole(g, p => p.ellipse(0, 86, 19, 23, 0, 0, TAU)),
  grin: (g) => hole(g, p => { p.moveTo(-72, 66); p.quadraticCurveTo(0, 156, 72, 66); p.quadraticCurveTo(0, 85, -72, 66); p.closePath(); }, { teeth: [-76, 58, 152, 30], tongue: [0, 124, 30, 14] }),
  grit: (g) => { hole(g, p => rr(p, -56, 62, 112, 46, 20), { teeth: [-60, 60, 120, 50] }); line(g, 5, p => { for (const x of [-30, -8, 14, 36]) { p.moveTo(x, 66); p.lineTo(x, 104); } p.moveTo(-52, 85); p.lineTo(52, 85); }); },
  laugh: (g, o) => hole(g, p => { const d = 170 + (o.open ?? 0.5) * 28; p.moveTo(-80, 62); p.quadraticCurveTo(0, d, 80, 62); p.quadraticCurveTo(0, 80, -80, 62); p.closePath(); }, { teeth: [-84, 54, 168, 28], tongue: [0, 138, 36, 20] }),
  smirk: (g) => line(g, 11, p => { p.moveTo(-34, 92); p.quadraticCurveTo(18, 110, 50, 68); }),
  frown: (g) => line(g, 11, p => { p.moveTo(-44, 104); p.quadraticCurveTo(0, 66, 44, 104); }),
  pout: (g) => line(g, 11, p => { p.moveTo(-18, 96); p.quadraticCurveTo(0, 78, 18, 96); p.moveTo(-8, 110); p.lineTo(8, 110); }),
  skew: (g) => line(g, 11, p => { p.moveTo(-38, 84); p.quadraticCurveTo(-6, 100, 10, 88); p.quadraticCurveTo(26, 76, 42, 94); }),
  flat: (g) => line(g, 11, p => { p.moveTo(-36, 92); p.lineTo(36, 92); }),
  wobble: (g) => line(g, 11, p => { p.moveTo(-50, 90); for (let i = 0; i <= 8; i++) p.lineTo(-50 + i * 12.5, 90 + (i % 2 ? -9 : 9)); }),
  tongue: (g) => { line(g, 11, p => { p.moveTo(-46, 78); p.quadraticCurveTo(0, 112, 46, 78); }); shape(g, '#f07080', 8, p => { p.moveTo(4, 96); p.lineTo(38, 88); p.quadraticCurveTo(44, 128, 22, 130); p.quadraticCurveTo(4, 128, 4, 96); p.closePath(); }); },
  chew: (g, o) => { const k = Math.sin((o.open ?? 0) * 6.28) * 10; line(g, 11, p => { p.moveTo(-24 + k, 92); p.quadraticCurveTo(k, 98 + k * 0.4, 24 + k, 90); }); for (const s of [-1, 1]) line(g, 7, p => p.arc(s * 62 + k * 0.5, 84, 18, s > 0 ? -0.9 : 2.2, s > 0 ? 0.9 : 4)); },
  smile: (g) => line(g, 11, p => { p.moveTo(-46, 78); p.quadraticCurveTo(0, 118, 46, 78); p.moveTo(-54, 82); p.quadraticCurveTo(-50, 72, -42, 72); p.moveTo(54, 82); p.quadraticCurveTo(50, 72, 42, 72); }),
  // o.open 0..1 jaw, o.wide -1 (round: o, u) .. 1 (spread: ee, s); closed lips between words
  talk: (g, o) => { const op = Math.max(0, Math.min(1, o.open ?? 0.5)), wd = o.wide ?? 0, w = 44 + wd * 18 - (wd < 0 ? op * 4 : 0), h = 5 + op * 46, cy = 82 + h * 0.5;
    if (op < 0.07) return line(g, 11, p => { p.moveTo(-w * 0.8, 86); p.quadraticCurveTo(0, 96, w * 0.8, 86); });
    hole(g, (p) => { p.moveTo(-w, cy - h * 0.25); p.bezierCurveTo(-w * 0.6, cy - h * (0.75 - wd * 0.1), w * 0.6, cy - h * (0.75 - wd * 0.1), w, cy - h * 0.25); p.bezierCurveTo(w * 0.9, cy + h * 0.85, -w * 0.9, cy + h * 0.85, -w, cy - h * 0.25); p.closePath(); }, { teeth: h > 14 && wd > -0.6 ? [-w, cy - h, w * 2, h * 0.52 + 2] : null, tongue: op > 0.4 ? [0, cy + h * 0.62, w * 0.6, h * 0.34] : null }); },
};
function hole(g, fn, { teeth, tongue } = {}) { const p = new Path2D(); fn(p); g.fillStyle = '#5a1426'; g.fill(p); g.save(); g.clip(p); if (tongue) { g.fillStyle = '#f07080'; g.beginPath(); g.ellipse(...tongue, 0, 0, TAU); g.fill(); } if (teeth) { g.fillStyle = '#fff'; g.fillRect(...teeth); } g.restore(); g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(p); }

// ---------- the whole hero ----------
export const HERO = { skin: '#ffcf9e', hoodie: '#ec3b3b', pants: '#2d3a8c', shoe: '#ffffff', hair: '#2b1d1a' };
const SHOES = { suit: 'dress', vest: 'dress', uniform: 'boot', overalls: 'boot', hivis: 'boot', frock: 'dress', trench: 'dress', dress: 'heel', spacesuit: 'boot', jacket: 'boot', robe: 'dress' };
const CUFF = { hoodie: ['band', 1], sweater: ['band', 1], puffer: ['band', 1], suit: ['band'], labcoat: ['turn'], uniform: ['turn'], frock: ['turn'], trench: ['turn'], shirt: ['band'], vest: ['band'], jacket: ['band', 1], robe: ['turn'] };
/** Draws the hero. Returns where the hands ended up, in design space after build and body placement:
 *  { L: { p, a, side, kind, skin, m }, R: {...} } for props held in them (kit/hero.js hold()). */
export function drawHero(g, o = {}) {
  LS = o.lightSide ?? 1; DT = !!o.detail; CK = null; FY = o.fly ?? 0;   /* fly 0..1: a fall lifts loose hair */ const c = { ...HERO, ...o.colors }, ol = 13, armL = o.armL ?? [[-20, 0], [-60, 150]], armR = o.armR ?? [[20, 0], [60, 150]];
  const tilt = o.tilt ?? 0, build = o.build, [bsx, bsy] = bld(build), b = o.body ? { x: 0, y: 0, rot: 0, ...o.body } : { x: 0, y: 0, rot: 0 }, sway = o.sway ?? 0, out = {};
  const neck = onBuild(build, 300, 471, b), toHead = () => { if (o.headOnly) g.translate(300, 300); else { g.translate(...neck); g.rotate(b.rot); g.translate(build === 'old' ? 10 : 0, 0); g.translate(0, -40); g.rotate(tilt); if (o.headScale) g.scale(o.headScale, o.headScale); g.translate(0, -150); } if (o.headOnly) g.rotate(tilt); if (build === 'kid') g.scale(0.94, 0.94); };
  const inBuild = () => { g.translate(300, 975); g.scale(bsx, bsy); g.translate(-300, -975); }, inBody = () => { g.translate(300 + b.x, 700 + b.y); g.rotate(b.rot); g.translate(-300, -700); };
  g.save(); toHead(); g.translate((o.turn ?? 0) * -8, 0); if (DT && o.helmet) inHelmet(g); drawHairBack(g, o.hair ?? 'spiky', c, ol, sway); g.restore();   // long hair hangs behind the body
  let late = [];
  if (!o.headOnly) {
    const f = o.outfit ?? 'hoodie', B = shapeFor(o), top = topCol(o, c), wk = o.step, dir = o.stepDir ?? 1;
    g.save(); inBuild();
    // legs: two bones from the moving hip to a foot that stays where it is put. o.feet = { L: [dx, dy, turn], R: ... }
    const run = o.gait === 'run', A = run ? 150 : 115, amp = o.stepAmp ?? 1, foot = (s) => { const i = s < 0 ? 'L' : 'R', st = o.feet?.[i]; if (wk === undefined) return [300 + s * 55 + (st?.[0] ?? 0), 930 + (st?.[1] ?? 0), st?.[2] ?? 0, st?.[3] ?? s];
      let p = (wk + (s > 0 ? Math.PI : 0)) % (Math.PI * 2); if (p < 0) p += Math.PI * 2; const u = (p % Math.PI) / Math.PI, e = u * u * (3 - 2 * u), stance = p < Math.PI;   // stance: the foot goes back at ground speed, so it never slides
      const x = stance ? A - 2 * A * u : -A + 2 * A * e, y = stance ? 0 : -Math.sin(u * Math.PI) * (run ? 120 : 62), r = stance ? (u < 0.16 ? -0.34 * (1 - u / 0.16) : u > 0.75 ? (u - 0.75) * 2.2 : 0) : lerp(0.75, -0.34, e); return [300 + s * 16 + x * dir * amp, 930 + y * amp, r * dir * amp, dir]; };
    const hipOf = (s) => { const [x, y] = rotB(b, 300 + s * 44, 694); return [x, y]; }, shorts = o.shorts, kind = o.shoes ?? SHOES[f] ?? 'sneaker', skirt = f === 'dress', legCol = skirt && !c.tights ? c.skin : skirt ? c.tights : shorts ? c.skin : c.pants;
    for (const s of wk !== undefined && Math.cos(wk) > 0 ? [1, -1] : [-1, 1]) { const hip = hipOf(s), [fx, fy, fr, fd] = foot(s), ank = [fx, fy - 18], side = wk !== undefined ? dir : (o.knees ?? 1) * s, kn = joint(hip, ank, wk !== undefined ? 226 : 219, hip[1] < ank[1] ? -side : side, 0), pts = spine(hip, kn, ank, 0.4);
      const thin = skirt || shorts; limb(g, pts, thin ? 44 : 58, thin ? 36 : 48, legCol, ol - 1); const pk = clothOf(o, 2); if (!thin) weaveLimb(g, pts, 58, 48, pk);
      if (shorts) { const q = pts.slice(0, Math.round(pts.length * 0.56)); limb(g, q, 62, 60, c.pants, ol - 1); weaveLimb(g, q, 62, 60, pk); const e = q.at(-1), d = q.at(-2), a = Math.atan2(e[1] - d[1], e[0] - d[0]); g.save(); g.translate(...e); g.rotate(a); stitch(g, p => { p.moveTo(-9, -30); p.lineTo(-9, 30); }); g.restore(); if (kind === 'sneaker') limb(g, pts.slice(-5), 38, 38, '#ffffff', ol - 2); }
      else if (!skirt) { if (o.pattern === 'pinstripe') { g.save(); const q = new Path2D(); tube(pts, 58, 48)(q); g.clip(q); for (const d of [-14, 0, 14]) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + d, p[1]) : g.moveTo(p[0] + d, p[1])); g.lineWidth = 5; g.strokeStyle = c.stripe ?? '#e8eef8'; g.stroke(); } g.restore(); }
        line(g, 5, p => { const k = pts.slice(3, -3); k.forEach((q, i) => i ? p.lineTo(q[0] - 3, q[1]) : p.moveTo(q[0] - 3, q[1])); }, 'rgba(22,22,58,.2)'); const bend = Math.abs((kn[0] - (hip[0] + ank[0]) / 2)); if (bend > 22) line(g, 5, p => { const t = Math.sign(kn[0] - hip[0]) || 1; p.moveTo(kn[0] - t * 24, kn[1] - 10); p.lineTo(kn[0] - t * 2, kn[1] - 4); p.moveTo(kn[0] - t * 22, kn[1] + 10); p.lineTo(kn[0] - t * 2, kn[1] + 6); }, 'rgba(22,22,58,.45)'); }
      g.save(); g.translate(fx + (wk === undefined ? s * 4 : 0), fy); g.rotate(fr); CK = kind === 'boot' || kind === 'dress' ? 'leather' : null; drawShoe(g, kind, c, ol - 1, fd < 0 ? -1 : 1); CK = null; g.restore();
      if (!thin && kind !== 'boot') { const e = pts.at(-1), d = pts.at(-3), a = Math.atan2(e[1] - d[1], e[0] - d[0]); g.save(); g.translate(...e); g.rotate(a); part(g, c.pants, ol - 3, p => rr(p, -14, -28, 22, 56, 8), { cloth: pk, at: [-20, -34, 40, 70] }); g.restore(); } }
    g.save(); inBody();
    // arms
    const geo = (i) => { const s = i === 'L' ? -1 : 1, sh = [300 + s * 86, 494], s0 = [300 + s * 100, 490], a = i === 'L' ? armL : armR, hd = [s0[0] + a[1][0], s0[1] + a[1][1]]; const ang = i === 'L' ? o.handAngL : o.handAngR;
      return armGeo(sh, [s0[0] + a[0][0], s0[1] + a[0][1] + 75], hd, { ang, wrist: i === 'L' ? o.wristL : o.wristR }); };
    const bare = ['tshirt', 'jersey', 'scrubs', 'hivis'].includes(f) ? c.skin : null, sleeve = f === 'overalls' || f === 'apron' ? c.hoodie : f === 'hivis' ? c.shirt ?? '#3a4a6a' : top, gloved = f === 'spacesuit' || !!c.glove, hc = f === 'spacesuit' ? '#e8eaf0' : c.glove ?? c.skin;
    const armOpt = { bare: f === 'tank' ? c.skin : bare, plain: f === 'tank', w: f === 'puffer' || f === 'spacesuit' ? 64 : 54, stripe: o.pattern === 'stripes' && !bare ? c.stripe : null, cloth: clothOf(o, 1), detail: DT };
    const cuffed = !bare && f !== 'tank', [ck, rib] = CUFF[f] ?? ['band'], cc = c.cuff ?? (f === 'suit' ? '#ffffff' : f === 'spacesuit' ? c.hoodie : f === 'uniform' || f === 'frock' ? c.collar ?? dark(sleeve, 0.35) : f === 'labcoat' ? sleeve : dark(sleeve, 0.08));
    const one = (i) => { const G = geo(i), kindH = (i === 'L' ? o.handL : o.handR) ?? 'ball'; let a = G.a; const thumbUp = kindH === 'thumb' || kindH?.b === 'thumb'; if (thumbUp && (i === 'L' ? o.handAngL : o.handAngR) === undefined) a = i === 'L' ? Math.PI : 0;
      const flip = i === 'L' ? o.flipL : o.flipR, s = o['thumb' + i] ? o['thumb' + i] : thumbUp ? (i === 'L' ? 1 : -1) : (Math.sin(a) < 0.15 ? 1 : -1) * (i === 'L' ? 1 : -1) * (flip ? -1 : 1);
      out[i] = { p: G.hd, sh: G.sh, a, side: s, kind: kindH, skin: hc, glove: gloved, body: b, rot: b.rot, build, cuff: cuffed ? { G: { wr: G.wr, a: G.a }, cc, opt: { kind: ck, rib: !!rib, btn: ck === 'turn' ? c.trim ?? '#ffc93c' : null } } : null };
      return (g) => { drawArm(g, G, sleeve, B, armOpt);
        drawHand(g, G.hd, a, kindH, hc, s, { held: i === 'L' ? o.heldL : o.heldR, glove: gloved, scale: o.handScale ?? 1 }); if (cuffed) drawCuff(g, G, cc, out[i].cuff.opt); else if (c.glove) drawCuff(g, G, dark(c.glove, 0.15), { kind: 'band' }); if (o.watch === i) { drawCuff(g, G, '#3a2a20', { kind: 'band' }); button(g, ...G.wr, 13, '#f4f0e0'); } }; };
    const dL = one('L'), dR = one('R'), hid = o.armBehind ?? '';
    if (hid.includes('L')) dL(g); if (hid.includes('R')) dR(g);
    for (const [i, d] of [['L', dL], ['R', dR]]) out[i].again = (g) => { g.save(); g.translate(300, 975); g.scale(bsx, bsy); g.translate(-300, -975); g.translate(300 + b.x, 700 + b.y); g.rotate(b.rot); g.translate(-300, -700); d(g); g.restore(); };   // the same arm once more, for a card in front of a table
    clothes(g, { ...o, bodyTurn: o.bodyTurn ?? (o.turn ?? 0) * 0.5 }, c, sway);
    // a hand at the face goes over the head, an arm raised beside it stays behind
    const over = (i) => { const [x, y] = out[i].p, w = i === 'L' ? o.overL : o.overR; return w ?? (y < 462 && y > 60 && Math.abs(x - 300) < 178); };
    if (!hid.includes('L')) over('L') ? late.push(dL) : dL(g); if (!hid.includes('R')) over('R') ? late.push(dR) : dR(g);
    if (o.handsDraw) o.handsDraw(g, out.L.p, out.R.p);
    g.restore(); g.restore();
  }
  // head: tall rounded tile
  g.save(); toHead(); const turn = o.turn ?? 0, hstyle = o.hair ?? 'spiky';
  const head = (p) => { p.moveTo(-150, -80); p.bezierCurveTo(-150, -160, -110, -190, -40, -190); p.lineTo(40, -190); p.bezierCurveTo(110, -190, 150, -160, 150, -80); p.lineTo(148, 30); p.bezierCurveTo(146, 104, 104, 140, 36, 140); p.lineTo(-36, 140); p.bezierCurveTo(-104, 140, -146, 104, -148, 30); p.closePath(); };
  if (!o.headOnly) part(g, c.skin, ol, (p) => rr(p, -38, 112, 76, 78, 20), { box: [-38, 112, 38, 190], dots: false, rim: 0, grad: 0.1, paint: (g) => { g.fillStyle = 'rgba(60,20,70,.34)'; g.fillRect(-60, 112, 120, 46); } });
  if (!(DT && EARLESS.has(hstyle))) for (const s of [-1, 1]) { const x = s * 150 - turn * 14; part(g, c.skin, ol, (p) => p.ellipse(x, -8, 27, 40, 0, 0, TAU), { box: [x - 27, -48, x + 27, 32], dots: !onLeft(s), rim: onLeft(s) ? 0.35 : 0 }); line(g, 6, p => { p.arc(x + s * 3, -8, 15, s > 0 ? -1.7 : 1.4, s > 0 ? 1.5 : 4.8); }, dark(c.skin, 0.5)); }
  part(g, c.skin, ol, head, { box: [-150, -190, 150, 140], rim: 0.42, grad: 0.1, paint: (g) => {
    let q = g.createRadialGradient(-50 * LS, 0, 20, -20 * LS, 0, 210); q.addColorStop(0, light(c.skin, 0.34)); q.addColorStop(0.6, c.skin); q.addColorStop(1, dark(c.skin, 0.16)); g.fillStyle = q; g.fillRect(-160, -200, 320, 350);
    q = g.createLinearGradient(0, -190, 0, -36); q.addColorStop(0, 'rgba(70,24,90,.5)'); q.addColorStop(hstyle === 'bald' || hstyle === 'balding' ? 0.01 : 0.45, 'rgba(70,24,90,.3)'); q.addColorStop(1, 'rgba(70,24,90,0)'); if (hstyle !== 'bald' && hstyle !== 'balding') { g.fillStyle = q; g.fillRect(-160, -200, 320, 170); }   // the shadow under the hair or the hat
    if (o.stubble) { const q = g.createRadialGradient(0, 108, 20, 0, 108, 138); q.addColorStop(0, 'rgba(40,30,60,.36)'); q.addColorStop(0.65, 'rgba(40,30,60,.24)'); q.addColorStop(1, 'rgba(40,30,60,0)'); g.fillStyle = q; g.fillRect(-160, 10, 320, 140); } } });
  if (c.earring) for (const s of [-1, 1]) button(g, s * 160 - turn * 14, 44, 13, c.earring);
  const brim = LIFT[hstyle] !== undefined; if (!brim) drawHair(g, hstyle, c, ol, turn, sway, !!o.helmet && hstyle !== 'bald' && hstyle !== 'balding');   // hats go over the brows, hair under them
  // face features slide sideways when the head turns (o.turn -1..1)
  g.save(); g.translate(turn * 40, (o.nod ?? 0) * 18);
  const face = new Path2D(); head(face);
  if (o.blush) for (const s of [-1, 1]) { const q = g.createRadialGradient(s * 106, 58, 2, s * 106, 58, 32); const k = o.blush === true ? 0.55 : o.blush; q.addColorStop(0, `rgba(240,70,90,${k})`); q.addColorStop(1, 'rgba(240,70,90,0)'); g.fillStyle = q; g.fillRect(s * 106 - 34, 24, 68, 68); line(g, 5, p => { for (const d of [-9, 3]) { p.moveTo(s * 106 + d, 64); p.lineTo(s * 106 + d + 7, 52); } }, 'rgba(190,40,60,.6)'); }
  if (o.freckles) { g.fillStyle = dark(c.skin, 0.45); for (const s of [-1, 1]) for (const [x, y] of [[84, 46], [104, 40], [96, 58], [118, 52]]) { g.beginPath(); g.arc(s * x, y, 4, 0, TAU); g.fill(); } }
  if (o.dirt) { g.save(); g.fillStyle = `rgba(40,30,40,${0.34 * o.dirt})`; for (const [x, y, r, q] of [[-92, 62, 34, 20], [74, 36, 26, 15], [20, 116, 40, 13], [-40, -108, 36, 14]]) { g.beginPath(); g.ellipse(x, y, r, q, -0.4, 0, TAU); g.fill(); } g.restore(); }
  eyes(g, o, c);
  const er = o.eyeR ?? 62, sq = o.eyeSquash ?? 1, ey = -30;
  if (o.age === 'old' || build === 'old') { line(g, 6, p => { for (const s of [-1, 1]) { p.moveTo(...[s * 62 + Math.cos(s > 0 ? 0.5 : Math.PI - 0.5) * (er + 10), ey + 12 + Math.sin(0.5) * (er + 10)]); p.arc(s * 62, ey + 12, er + 10, s > 0 ? 0.5 : Math.PI - 0.5, s > 0 ? 1.15 : Math.PI - 1.15, s < 0); } }, dark(c.skin, 0.6)); }
  if (o.glasses) { const col = o.glasses === true || o.glasses === 'round' ? c.frame ?? INK : o.glasses; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * 62 - er - 6 + (s < 0 ? 0 : 4), ey - er * sq - 6, (er + 4) * 2, er * sq * 2 + 12, o.glasses === 'round' ? 70 : 26); g.fillStyle = 'rgba(190,225,255,.14)'; g.fill(); g.lineWidth = 11; g.strokeStyle = col; g.stroke(); line(g, 9, p => { p.moveTo(s * 62 - 34, ey - 22); p.lineTo(s * 62 - 14, ey - 46); p.moveTo(s * 62 - 20, ey - 12); p.lineTo(s * 62 + 6, ey - 44); }, 'rgba(255,255,255,.5)'); } }
  if (c.beard) part(g, c.beard, 10, (p) => { p.moveTo(-150, -6); p.bezierCurveTo(-160, 120, -100, 196, 0, 200); p.bezierCurveTo(100, 196, 160, 120, 150, -6); p.quadraticCurveTo(128, 46, 78, 46); p.quadraticCurveTo(30, 34, 0, 50); p.quadraticCurveTo(-30, 34, -78, 46); p.quadraticCurveTo(-128, 46, -150, -6); p.closePath(); }, { box: [-150, -6, 150, 200], rim: 0.25, paint: (g) => { for (let i = -6; i <= 6; i++) line(g, 5, p => { p.moveTo(i * 21, 66 + Math.abs(i) * -5); p.quadraticCurveTo(i * 22, 120, i * 15, 180 - Math.abs(i) * 8); }, i % 2 ? 'rgba(255,255,255,.2)' : 'rgba(22,22,58,.3)'); } });
  (MOUTH[o.mouth ?? 'smile'] ?? MOUTH.smile)(g, o);
  if (c.mustache) part(g, c.mustache, 8, (p) => { p.moveTo(0, 46); p.bezierCurveTo(-30, 26, -95, 36, -112, 66); p.bezierCurveTo(-120, 88, -96, 98, -84, 82); p.bezierCurveTo(-60, 70, -25, 80, 0, 64); p.bezierCurveTo(25, 80, 60, 70, 84, 82); p.bezierCurveTo(96, 98, 120, 88, 112, 66); p.bezierCurveTo(95, 36, 30, 26, 0, 46); }, { box: [-112, 30, 112, 98], rim: 0.2, dots: false, paint: (g) => { for (const s of [-1, 1]) for (const k of [0.3, 0.55, 0.8]) line(g, 4, p => { p.moveTo(s * 10, 50 + k * 8); p.quadraticCurveTo(s * 50, 44 + k * 18, s * 98 * k + s * 8, 62 + k * 18); }, 'rgba(255,255,255,.25)'); } });
  if (o.sweat) for (const [x, y, s] of o.sweat === true ? [[128, -80, 0.8], [-132, -40, 0.65]] : o.sweat) { shape(g, '#8fd8ff', 8, (p) => { p.moveTo(x, y - 30 * s); p.quadraticCurveTo(x + 22 * s, y + 5 * s, x, y + 16 * s); p.quadraticCurveTo(x - 22 * s, y + 5 * s, x, y - 30 * s); p.closePath(); }); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 4 * s, y + 2 * s, 4 * s, 0, TAU); g.fill(); }
  // tears: streams under open eyes; with laughing or shut eyes, drops that spring from the outer corners
  if (o.tears && o.eyeShape) for (const s of [-1, 1]) for (const [x, y, q] of [[112, -14, 1], [134, 10, 0.7]]) { const k = q * (0.7 + 0.5 * (o.tears === true ? 1 : o.tears)); g.save(); g.translate(s * x, y); g.rotate(-s * 0.7); shape(g, '#8fd8ff', 7, p => { p.moveTo(0, -24 * k); p.quadraticCurveTo(19 * k, 6 * k, 0, 15 * k); p.quadraticCurveTo(-19 * k, 6 * k, 0, -24 * k); p.closePath(); }); g.restore(); }
  else if (o.tears) for (const s of [-1, 1]) { const k = o.tears === true ? 1 : o.tears; shape(g, '#8fd8ff', 7, p => { p.moveTo(s * 70 - 12, 24); p.lineTo(s * 76 - 12, 24 + 90 * k); p.quadraticCurveTo(s * 76, 24 + 112 * k, s * 76 + 14, 24 + 90 * k); p.lineTo(s * 70 + 12, 24); p.closePath(); }); }
  if (o.vein) line(g, 9, p => { const x = 104, y = -128; for (const [a, d] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { p.moveTo(x + a * 6, y + d * 24); p.quadraticCurveTo(x + a * 7, y + d * 7, x + a * 24, y + d * 6); } }, '#ec3b3b');
  g.restore();
  if (brim) drawHair(g, hstyle, c, ol, turn);
  if (o.headphones) { const q = o.headphones === true ? '#ec3b3b' : o.headphones; line(g, 24, p => p.arc(0, -60, 176, Math.PI * 1.02, Math.PI * 1.98)); line(g, 11, p => p.arc(0, -60, 176, Math.PI * 1.02, Math.PI * 1.98), q); for (const s of [-1, 1]) part(g, q, ol, (p) => rr(p, s * 172 - 28, -70, 56, 110, 24), { box: [s * 172 - 28, -70, s * 172 + 28, 40], dots: s > 0 }); }
  if (o.helmet) { g.lineWidth = 34; g.strokeStyle = INK; g.beginPath(); g.ellipse(0, -30, 226, 226, 0, 0, TAU); g.stroke(); g.lineWidth = 16; g.strokeStyle = '#f4f5f8'; g.stroke(); g.fillStyle = 'rgba(170,215,255,0.16)'; g.fill(); line(g, 18, p => p.arc(0, -30, 182, Math.PI * 1.12, Math.PI * 1.36), 'rgba(255,255,255,.75)'); line(g, 18, p => p.arc(0, -30, 182, Math.PI * 1.42, Math.PI * 1.46), 'rgba(255,255,255,.75)'); }
  if (o.headDraw) o.headDraw(g);
  g.restore();
  if (late.length) { g.save(); inBuild(); inBody(); late.forEach(f => f(g)); g.restore(); }
  return out;
}
/** the fingers alone, centred in a 320 x 320 canvas: the layer that goes in front of a 3D prop */
export function drawFrontHand(g, h, thumb = false) { const [sx, sy] = bld(h.build); g.save(); g.translate(160, 160); g.scale(sx, sy); g.rotate(h.rot); g.translate(-h.p[0], -h.p[1]); drawHand(g, h.p, h.a, h.kind, h.skin, h.side, { front: true, thumb }); g.restore(); }
/** every name that exists; audit.js reports a name that is not here (it would be drawn as something else) */
export const HAIR = ['afro', 'army', 'aviator', 'bald', 'balding', 'beanie', 'bob', 'bowler', 'braids', 'bun', 'cap', 'captain', 'chef', 'cowboy', 'crown', 'curly', 'driver', 'fedora', 'flatcap', 'hardhat', 'hijab', 'long', 'messy', 'mohawk', 'pigtails', 'police', 'ponytail', 'quiff', 'sidepart', 'spiky', 'straw', 'tophat', 'tricorn', 'wig'];
export const OUTFITS = ['apron', 'dress', 'frock', 'hivis', 'hoodie', 'jacket', 'jersey', 'labcoat', 'overalls', 'puffer', 'robe', 'scrubs', 'shirt', 'spacesuit', 'suit', 'sweater', 'tank', 'trench', 'tshirt', 'uniform', 'vest'];
export const MOUTHS = Object.keys(MOUTH);
