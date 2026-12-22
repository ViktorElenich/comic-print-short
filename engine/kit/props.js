// Small props that make a set feel lived-in (5-8 per set). All return Object3Ds already added to the scene.
import { THREE, toon, inked, rbox, mesh, canvasTex, INK } from '../comic.js';
import { card } from '../anim.js';

const put = (scene, o, p, r = 0) => { o.position.set(...p); o.rotation.y = r; scene.add(o); return o; };

/** paper sign / calendar / poster you can redraw every frame. draw(ctx, w, h, t) */
export function paper(scene, p, w, h, draw, { px = 600, frame = '#f4efe2', tilt = 0.03, nail = true } = {}) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const g = put(scene, new THREE.Group(), p); g.rotation.z = tilt;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon('#ffffff', { map: tex })); m.position.z = 0.02; m.castShadow = true; g.add(m);
  if (frame) g.add(rbox(w + 0.05, h + 0.05, 0.03, frame, 0.01, 0.01));
  if (nail) { const n = mesh(new THREE.SphereGeometry(0.025, 10, 8), '#888', 0.008); n.position.set(0, h / 2 + 0.02, 0.04); g.add(n); }
  const redraw = (t) => { draw(x, c.width, c.height, t); tex.needsUpdate = true; }; redraw(0);
  return { group: g, redraw };
}
/** month calendar: crosses = [k1,k2,...] 0..1 progress of the red X on days 2,3,4...; payday circled on day 1 */
export function drawCalendar(x, w, h, crosses = [], title = 'MONTH') {
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#ec3b3b'; x.fillRect(0, 0, w, 160); x.fillStyle = '#fff'; x.font = '900 110px SF'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(title, w / 2, 120);
  x.font = '800 54px SF'; x.fillStyle = INK; for (let i = 0; i < 28; i++) x.fillText(String(i + 1), 55 + (i % 7) * 82, 230 + Math.floor(i / 7) * 120);
  x.strokeStyle = '#16a34a'; x.lineWidth = 10; x.beginPath(); x.arc(55, 212, 42, 0, 7); x.stroke(); x.fillStyle = '#16a34a'; x.font = '900 26px SF'; x.fillText('PAY', 55, 280);
  x.strokeStyle = '#ec3b3b'; x.lineWidth = 13; x.lineCap = 'round';
  crosses.forEach((k, d) => { if (k <= 0) return; const px = 137 + d * 82, a = Math.min(1, k * 2), b = Math.max(0, Math.min(1, k * 2 - 1));
    x.beginPath(); x.moveTo(px - 28, 175); x.lineTo(px - 28 + 56 * a, 175 + 75 * a); x.stroke(); if (b > 0) { x.beginPath(); x.moveTo(px + 28, 175); x.lineTo(px + 28 - 56 * b, 175 + 75 * b); x.stroke(); } });
}
/** wall clock; call .tick(t) to move the second hand */
export function clock(scene, p, r = 0.2, rimCol = '#ec3b3b') {
  const g = put(scene, new THREE.Group(), p);
  const face = mesh(new THREE.CylinderGeometry(r, r, 0.06, 32), '#f4efe2', 0.012); face.rotation.x = Math.PI / 2; g.add(face);
  const rim = mesh(new THREE.TorusGeometry(r, r * 0.12, 10, 32), rimCol, 0.008); rim.position.z = 0.03; g.add(rim);
  const hand = (l, w, c) => { const h = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.01), new THREE.MeshBasicMaterial({ color: c })); m.position.y = l / 2; h.add(m); h.position.z = 0.045; g.add(h); return h; };
  const hH = hand(r * 0.5, 0.022, INK), hM = hand(r * 0.75, 0.016, INK), hS = hand(r * 0.8, 0.008, '#ec3b3b'); hH.rotation.z = -2.2; hM.rotation.z = -0.4;
  g.tick = (t) => { hS.rotation.z = -Math.floor(t) * 0.1047 - 0.6; }; return g;
}
/** wall shelf with books; returns the group, x = centre */
export function shelf(scene, p, w = 1.3, books = [['#ec3b3b', 0.3], ['#2d3a8c', 0.34], ['#ffc93c', 0.27], ['#3fbf5f', 0.31]]) {
  const g = put(scene, new THREE.Group(), p);
  g.add(rbox(w, 0.05, 0.28, '#b56a35', 0.01, 0.012));
  for (const sx of [-w * 0.42, w * 0.42]) { const br = rbox(0.04, 0.16, 0.2, '#f4efe2', 0.01, 0.008); br.position.set(sx, -0.1, -0.05); g.add(br); }
  books.forEach(([c, h], i) => { const bk = rbox(0.07, h, 0.2, c, 0.01, 0.008); bk.position.set(-w * 0.42 + i * 0.08, 0.025 + h / 2, 0); bk.rotation.z = i === books.length - 1 ? -0.25 : 0; g.add(bk); });
  return g;
}
/** glass jar with a label */
export function jar(scene, p, label = 'SAVINGS', lidCol = '#ffc93c', fill = null) {
  const g = put(scene, new THREE.Group(), p);
  const j = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 24), new THREE.MeshToonMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.45 })); g.add(inked(j, 0.01));
  if (fill) { const f = mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.3 * fill.k, 24), fill.color, 0); f.position.y = -0.15 + 0.15 * fill.k; g.add(f); }
  const lid = mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.04, 24), lidCol, 0.008); lid.position.y = 0.17; g.add(lid);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.08), toon('#ffffff', { map: canvasTex(256, 100, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.strokeStyle = INK; x.lineWidth = 8; x.strokeRect(0, 0, w, h); x.fillStyle = INK; x.font = `900 ${label.length > 7 ? 40 : 46}px SF`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, w / 2, h / 2 + 2); }) }));
  lab.position.z = 0.125; g.add(lab); g.lid = lid; return g;
}
export function plant(scene, p, leaves = 7, pot = '#e88a3a') {
  const g = put(scene, new THREE.Group(), p);
  const pt = mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 24), pot); pt.position.y = 0.2; g.add(pt);
  for (let i = 0; i < leaves; i++) { const lf = mesh(new THREE.SphereGeometry(0.2, 16, 12), i % 2 ? '#3fbf5f' : '#2fa04f', 0.018); lf.scale.set(0.6, 1.7, 0.35); lf.position.set(Math.sin(i * 1.3) * 0.18, 0.7 + i * 0.07, Math.cos(i * 1.3) * 0.12); lf.rotation.z = Math.sin(i * 1.3) * 0.6; g.add(lf); }
  return g;
}
export function sideTable(scene, p, top = '#7a4a2a') {
  const g = put(scene, new THREE.Group(), p);
  const t = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 32), top, 0.015); t.position.y = 0.75; g.add(t);
  const l = mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.75, 12), '#5c3620', 0.012); l.position.y = 0.375; g.add(l); return g;
}
export function piggy(parent, p, col = '#ff8fb1') {
  const g = new THREE.Group(); g.position.set(...p); parent.add(g);
  const b = mesh(new THREE.SphereGeometry(0.16, 24, 18), col, 0.014); b.scale.set(1.25, 1, 1); g.add(b);
  const dark = new THREE.Color(col).multiplyScalar(0.85).getStyle();
  const sn = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 18), dark, 0.01); sn.rotation.z = Math.PI / 2; sn.position.set(0.21, 0, 0); g.add(sn);
  for (const [x, z] of [[0.1, 0.08], [0.1, -0.08], [-0.1, 0.08], [-0.1, -0.08]]) { const lg = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 10), dark, 0.008); lg.position.set(x, -0.15, z); g.add(lg); }
  for (const z of [0.07, -0.07]) { const e = mesh(new THREE.ConeGeometry(0.04, 0.07, 10), dark, 0.008); e.position.set(0.12, 0.14, z); g.add(e); }
  return g;
}
export function mug(parent, p, col = '#2d3a8c') { const m = mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.13, 18), col, 0.01); m.position.set(...p); parent.add(m); return m; }
export function rug(scene, p, r = 1.2, cols = ['#e9b949', '#c4532c']) {
  const t = canvasTex(512, 512, (x) => { x.fillStyle = cols[0]; x.beginPath(); x.arc(256, 256, 250, 0, 7); x.fill(); x.strokeStyle = cols[1]; x.lineWidth = 18; for (const rr of [210, 150, 90]) { x.beginPath(); x.arc(256, 256, rr, 0, 7); x.stroke(); } });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), toon('#ffffff', { map: t, transparent: true })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return put(scene, m, [p[0], 0.008, p[2]]);
}
/** soft contact shadow under a character card */
export function blob(scene, p, r = 0.45) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set(1, 0.5, 1); return put(scene, m, [p[0], 0.01, p[2]]); }
// flat drawings for cards (300x170 canvas, centre x=150)
export const drawBill = (x) => { x.fillStyle = '#5cc26a'; x.strokeStyle = INK; x.lineWidth = 8; x.fillRect(80, 70, 140, 76); x.strokeRect(80, 70, 140, 76); x.fillStyle = INK; x.font = '900 52px SF'; x.textAlign = 'center'; x.fillText('$', 150, 128); };
export const drawMothBody = (x) => { x.fillStyle = '#8a7a66'; x.strokeStyle = INK; x.lineWidth = 8; x.beginPath(); x.ellipse(150, 100, 18, 45, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = INK; x.beginPath(); x.arc(141, 66, 5, 0, 7); x.arc(159, 66, 5, 0, 7); x.fill(); x.lineWidth = 5; x.beginPath(); x.moveTo(143, 58); x.quadraticCurveTo(130, 30, 115, 32); x.moveTo(157, 58); x.quadraticCurveTo(170, 30, 185, 32); x.stroke(); };
export const mothWing = (s) => (x) => { x.fillStyle = '#d9d2c0'; x.strokeStyle = INK; x.lineWidth = 8; x.beginPath(); x.ellipse(150 + s * 55, 85, 60, 42, s * 0.5, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#b9ae96'; x.beginPath(); x.arc(150 + s * 62, 82, 12, 0, 7); x.fill(); };
export function coin(scene, scale = 0.9, sym = '¢') { return card(scene, 140, 140, (x) => { x.fillStyle = '#ffc93c'; x.strokeStyle = INK; x.lineWidth = 10; x.beginPath(); x.arc(70, 70, 55, 0, 7); x.fill(); x.stroke(); x.fillStyle = INK; x.font = '900 60px SF'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sym, 70, 74); }, scale); }

/** a cup with a handle for a hero's hand. Its origin is the middle of the HANDLE, so the fingers go through it and the cup stands beside the fist:
 *  const c = cup({ color: '#e8352a' }); hero.hold('R', c, HANDLE);   left hand: cup({ side: 'L' }) */
export function cup({ color = '#e8352a', drink = '#3a1c10', r = 0.095, h = 0.25, side = 'R', yaw = 0.5 } = {}) {
  const out = new THREE.Group(), tilt = new THREE.Group(), s = side === 'R' ? 1 : -1, x = r + 0.085; out.add(tilt); tilt.rotation.y = -s * yaw;   // the cup stands a little in front of the hand, the handle points back to it
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35 }), add = (geo, m, pos, rot = [0, 0, 0]) => { const q = new THREE.Mesh(geo, m); q.position.set(...pos); q.rotation.set(...rot); q.castShadow = q.receiveShadow = true; tilt.add(q); return q; };
  add(new THREE.LatheGeometry([[0, -h / 2], [r * 0.86, -h / 2], [r * 0.92, -h / 2 + 0.012], [r, h / 2 - 0.006], [r * 0.97, h / 2], [r * 0.92, h / 2 - 0.006], [r * 0.88, h / 2 - 0.03]].map(p => new THREE.Vector2(...p)), 48), mat, [s * x, 0, 0]);
  add(new THREE.CircleGeometry(r * 0.9, 48), new THREE.MeshStandardMaterial({ color: drink, roughness: 0.2 }), [s * x, h / 2 - 0.028, 0], [-Math.PI / 2, 0, 0]);
  const c = new THREE.CatmullRomCurve3([[0.1, 0.11], [0.03, 0.117], [-0.005, 0.08], [-0.01, 0], [-0.005, -0.07], [0.03, -0.1], [0.1, -0.09]].map(([a, b]) => new THREE.Vector3(s * a, b * h / 0.25, 0))); add(new THREE.TubeGeometry(c, 48, 0.017, 14), mat, [0, 0, 0]);
  out.userData.handle = true; return out;
}
/** how to hold a handle: hero.hold('R', cup(), HANDLE) */
export const HANDLE = { hand: 'grip', r: 0.02, at: [0.05, 0], turn: false };
