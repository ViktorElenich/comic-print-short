// Interiors for look v2: a room shell (floor, back wall with a real window, side walls, skirting, pendant lamps, a
// view outside) and two furnished sets on it: kitchen() and lab(). Light preset 'indoor' (film.js).
// Room: x across (width W), back wall at z = -D/2, open toward +z where the camera works. No ceiling: the sun comes
// in from the front-right, as from a big window behind the camera. Heroes stand around z = 0.3 (marks.a/b/c).
//   const K = kitchen(scene, { seed: 2 });   K.fridge (group, cutaway target), K.burners[i].set(k), K.kettle, K.update(t)
//   const Lb = lab(scene, { board: (c, W, H) => { ...draw on the whiteboard... } });   Lb.flasks[i].set(k) glow, Lb.flame
import { THREE, MAT, M, surface, canvasTex, lamp, motes, RoundedBoxGeometry } from '../cine.js';
import { put, swap } from './model.js';

const rndf = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** room shell. o: { W, D, H, floor: material, wall: material, win: [x0, x1, y0, y1] in the back wall, lamps: [x...] } */
export function shell(scene, o = {}) {
  const W = o.W ?? 9, D = o.D ?? 6.5, H = o.H ?? 3.4, g = new THREE.Group(); scene.add(g); const z0 = -D / 2;
  M(new THREE.PlaneGeometry(W, D + 6), o.floor ?? surface('planks', { color: '#b0784a', rep: [W / 2.4, (D + 6) / 2.4], bump: 3 }), [0, 0, 3], [-Math.PI / 2, 0, 0], g);
  const wall = o.wall ?? surface('stucco', { color: '#e8dcc4', rep: [W / 3, H / 3], bump: 1.5 });
  const [wx0, wx1, wy0, wy1] = o.win ?? [-1.6, 0.6, 1.15, 2.55];
  // back wall around a real hole
  const part = (x0, x1, y0, y1) => M(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.25), wall, [(x0 + x1) / 2, (y0 + y1) / 2, z0 - 0.125], [0, 0, 0], g);
  part(-W / 2, wx0, 0, H); part(wx1, W / 2, 0, H); part(wx0, wx1, 0, wy0); part(wx0, wx1, wy1, H);
  // window frame, cross bars, sill
  const fr = MAT.paint('#f4f1ea', { r: 0.5 });
  for (const [x, y, w, h] of [[(wx0 + wx1) / 2, wy0, wx1 - wx0 + 0.12, 0.08], [(wx0 + wx1) / 2, wy1, wx1 - wx0 + 0.12, 0.08], [wx0, (wy0 + wy1) / 2, 0.08, wy1 - wy0], [wx1, (wy0 + wy1) / 2, 0.08, wy1 - wy0],
    [(wx0 + wx1) / 2, (wy0 + wy1) / 2, 0.05, wy1 - wy0], [(wx0 + wx1) / 2, (wy0 + wy1) / 2 + 0.2, wx1 - wx0, 0.05]]) M(new THREE.BoxGeometry(w, h, 0.12), fr, [x, y, z0 + 0.02], [0, 0, 0], g);
  M(new THREE.BoxGeometry(wx1 - wx0 + 0.3, 0.05, 0.28), fr, [(wx0 + wx1) / 2, wy0 - 0.04, z0 + 0.1], [0, 0, 0], g);
  // outside: a bright sky the window glows with, a lawn, real trees and shrubs (models), far houses in the haze
  const out = new THREE.Group(); g.add(out); const r = rndf((o.seed ?? 2) * 911);
  const skyT = canvasTex(512, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#a8d0f0'); gr.addColorStop(0.7, '#eef6fa'); gr.addColorStop(1, '#fff8ea'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  M(new THREE.PlaneGeometry(120, 40), new THREE.MeshBasicMaterial({ map: skyT, fog: false, toneMapped: true }), [0, 14, z0 - 40], [0, 0, 0], out).castShadow = false;
  M(new THREE.PlaneGeometry(80, 40), MAT.matte('#7a9a5a', 1), [0, -0.2, z0 - 20], [-Math.PI / 2, 0, 0], out);
  const OLD = [];
  for (let i = 0; i < 6; i++) { const x = -14 + i * 5.6 + r() * 1.5, z = z0 - 22 - r() * 8, h = 3 + r() * 4; OLD.push(M(new THREE.BoxGeometry(3.5, h, 3), MAT.matte(['#e0c8a0', '#c89070', '#e8d6b0', '#a8bcc8'][i % 4], 1), [x, h / 2, z], [0, 0, 0], out)); }
  const fallbackTrees = []; for (let i = 0; i < 4; i++) { const x = -6 + i * 4 + r(), z = z0 - 6 - r() * 4;
    fallbackTrees.push(M(new THREE.CylinderGeometry(0.15, 0.2, 2, 6), MAT.matte('#5a4030'), [x, 1, z], [0, 0, 0], out), M(new THREE.IcosahedronGeometry(1.3 + r(), 2), MAT.matte('#5a8a44', 0.9), [x, 2.8, z], [0, 0, 0], out)); }
  const viewReady = Promise.all([
    put(out, 'island_tree_01', [-4.5, 0, z0 - 7], { height: 6.5, rot: 0.4 }), put(out, 'island_tree_02', [2.5, 0, z0 - 9.5], { height: 7.5, rot: 2 }),
    put(out, 'tree_small_02', [-0.8, 0, z0 - 5.2], { height: 3.2 }), put(out, 'island_tree_03', [7, 0, z0 - 12], { height: 8 }),
    ...[-3, -1.2, 0.8, 2.6].map((x, i) => put(out, `shrub_0${i + 1}`, [x, 0, z0 - 3.2 - (i % 2) * 0.6], { height: 1.1, rot: i })),
  ]).then(ms => { if (ms.some(Boolean)) fallbackTrees.forEach(m => m.visible = false); });
  // ceiling: lets the sun through (no shadow), only closes the top of the frame
  const ceil = M(new THREE.PlaneGeometry(W + 0.5, D), MAT.matte(o.ceil ?? '#f2eee6', 0.9), [0, H, 0], [Math.PI / 2, 0, 0], g); ceil.castShadow = false;
  // side walls with skirting
  for (const s of [-1, 1]) M(new THREE.BoxGeometry(0.25, H, D), wall, [s * (W / 2 + 0.125), H / 2, 0], [0, 0, 0], g);
  const sk = MAT.paint(o.skirt ?? '#f4f1ea', { r: 0.6 });
  M(new THREE.BoxGeometry(W, 0.12, 0.03), sk, [0, 0.06, z0 + 0.015], [0, 0, 0], g);
  for (const s of [-1, 1]) M(new THREE.BoxGeometry(0.03, 0.12, D), sk, [s * (W / 2 - 0.015), 0.06, 0], [0, 0, 0], g);
  // pendant lamps: cable up out of frame, warm shade, real light
  const LAMPS = [];
  for (const x of o.lamps ?? [-1.5, 1.8]) {
    M(new THREE.CylinderGeometry(0.008, 0.008, 1.2, 4), MAT.matte('#222'), [x, H - 0.1, -0.6], [0, 0, 0], g);
    M(lathe([[0.02, 0.2], [0.07, 0.18], [0.22, 0.0], [0.23, -0.02]]), MAT.paint(o.lampCol ?? '#2a5a4a', { r: 0.4, x: { side: THREE.DoubleSide } }), [x, H - 0.92, -0.6], [0, 0, 0], g);
    LAMPS.push(lamp(g, [x, H - 0.98, -0.6], { color: '#ffcf8a', k: 2.5, dist: 6, bulb: 0.06, glowK: 6 }));
  }
  // curtains: folded cloth either side of the window
  const cl = MAT.matte(o.curtain ?? '#e8d0a0', 0.95, { x: { side: THREE.DoubleSide } });
  for (const sd of [-1, 1]) { const cg = new THREE.PlaneGeometry(0.55, wy1 - wy0 + 0.75, 24, 1), cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 34) * 0.04); cg.computeVertexNormals();
    M(cg, cl, [sd < 0 ? wx0 - 0.12 : wx1 + 0.12, (wy0 + wy1) / 2 + 0.25, z0 + 0.12], [0, 0, 0], g); }
  M(new THREE.CylinderGeometry(0.015, 0.015, wx1 - wx0 + 1.1, 8), MAT.brass(), [(wx0 + wx1) / 2, wy1 + 0.6, z0 + 0.14], [0, 0, Math.PI / 2], g);
  return { g, W, D, H, z0, LAMPS, viewReady, marks: { a: [-0.8, 0, 0.3], b: [0, 0, 0.3], c: [0.8, 0, 0.3] } };   // 0.8 m apart: two fit a vertical frame
}

function cabinets(g, x0, x1, z, { col, top, upper = [], handle } = {}) {
  const body = MAT.paint(col, { r: 0.5 }), h = handle ?? MAT.chrome({ r: 0.2 }), n = Math.max(1, Math.round((x1 - x0) / 0.6)), w = (x1 - x0) / n;
  M(new THREE.BoxGeometry(x1 - x0, 0.1, 0.55), MAT.matte('#2a2a2a'), [(x0 + x1) / 2, 0.05, z + 0.28], [0, 0, 0], g);   // kick plate
  for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w;
    M(new RoundedBoxGeometry(w - 0.02, 0.76, 0.6, 2, 0.015), body, [x, 0.48, z + 0.3], [0, 0, 0], g);
    M(new THREE.BoxGeometry(0.16, 0.02, 0.03), h, [x, 0.78, z + 0.61], [0, 0, 0], g); }
  M(new THREE.BoxGeometry(x1 - x0 + 0.04, 0.05, 0.64), top, [(x0 + x1) / 2, 0.885, z + 0.32], [0, 0, 0], g);
  for (const [u0, u1] of upper) { const m = Math.max(1, Math.round((u1 - u0) / 0.6)), uw = (u1 - u0) / m;
    for (let i = 0; i < m; i++) { const x = u0 + (i + 0.5) * uw; M(new RoundedBoxGeometry(uw - 0.02, 0.7, 0.35, 2, 0.015), body, [x, 1.85, z + 0.175], [0, 0, 0], g);
      M(new THREE.BoxGeometry(0.02, 0.14, 0.03), h, [x + uw * 0.35, 1.6, z + 0.36], [0, 0, 0], g); } }
}

export function kitchen(scene, o = {}) {
  const lino = canvasTex(256, 256, (c, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#e8e0cc' : '#3a5a6a'; c.fillRect(i * 64, j * 64, 64, 64); }
    let q = 7; const rn = () => (q = q * 16807 % 2147483647) / 2147483647; for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(60,40,20,${rn() * 0.06})`; c.fillRect(rn() * w, rn() * h, 3, 3); } }, { rep: [9 / 1.2, 12.5 / 1.2] });
  const paper = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#f0e4c8'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2d0aa'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 10, h);
    c.fillStyle = '#c86a4a'; for (let x = 16; x < w; x += 64) for (let y = 16; y < h; y += 64) { c.beginPath(); c.arc(x + (y / 64 % 2) * 32, y, 4, 0, 7); c.fill(); } }, { rep: [9 / 0.7, 3.4 / 0.7] });
  const S = shell(scene, { lampCol: '#c8442a', floor: new THREE.MeshStandardMaterial({ map: lino, roughness: 0.45, envMapIntensity: 0.6 }), wall: new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }), ...o }), { g, W, z0 } = S;
  const tile = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d8d0c0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 5 === 0 ? '#5a8aa8' : '#f2efe6'; c.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); } }, { rep: [W / 0.6, 1] });
  M(new THREE.PlaneGeometry(W - 1.2, 0.6), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.3 }), [-0.6, 1.2, z0 + 0.005], [0, 0, 0], g);                       // backsplash
  const top = MAT.matte('#3a3a3e', 0.35, { env: 1.2 });
  cabinets(g, -W / 2 + 0.05, W / 2 - 1.2, z0, { col: o.cab ?? '#5a8a7a', top, upper: [[-W / 2 + 0.05, -1.75], [0.75, W / 2 - 1.2]] });
  // sink under the window
  M(new THREE.BoxGeometry(0.7, 0.04, 0.45), MAT.chrome({ r: 0.25 }), [-0.5, 0.9, z0 + 0.32], [0, 0, 0], g);
  M(new THREE.BoxGeometry(0.6, 0.02, 0.36), MAT.matte('#8a8e94', 0.4), [-0.5, 0.915, z0 + 0.32], [0, 0, 0], g);
  const tap = new THREE.Group(); tap.position.set(-0.5, 0.91, z0 + 0.1); g.add(tap);
  M(new THREE.CylinderGeometry(0.02, 0.025, 0.3, 12), MAT.chrome(), [0, 0.15, 0], [0, 0, 0], tap); M(new THREE.TorusGeometry(0.09, 0.018, 8, 16, Math.PI), MAT.chrome(), [0, 0.3, 0.09], [0, Math.PI / 2, 0], tap);
  // stove with four burners
  const BURN = [];
  M(new THREE.BoxGeometry(0.6, 0.02, 0.55), MAT.glass('#141416', { env: 1.5 }), [1.25, 0.92, z0 + 0.32], [0, 0, 0], g);
  for (const [dx, dz] of [[-0.14, -0.12], [0.14, -0.12], [-0.14, 0.12], [0.14, 0.12]]) {
    const m = M(new THREE.TorusGeometry(0.075, 0.012, 6, 24), MAT.glow('#ff4a1a', 0), [1.25 + dx, 0.935, z0 + 0.32 + dz], [Math.PI / 2, 0, 0], g);
    BURN.push({ m, set(k) { m.material.emissiveIntensity = k * 5; } }); }
  M(new THREE.BoxGeometry(0.6, 0.5, 0.02), MAT.glass('#0c0c10', { env: 1.6 }), [1.25, 0.55, z0 + 0.61], [0, 0, 0], g);                                                         // oven door
  M(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), MAT.chrome(), [1.25, 0.84, z0 + 0.65], [0, 0, Math.PI / 2], g);
  // pot and kettle
  const pot = new THREE.Group(); pot.position.set(1.11, 0.94, z0 + 0.2); g.add(pot);
  M(new THREE.CylinderGeometry(0.13, 0.12, 0.17, 24, 1, true), MAT.paint('#c8442a', { x: { side: THREE.DoubleSide } }), [0, 0.085, 0], [0, 0, 0], pot);
  M(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 24), MAT.chrome({ r: 0.3 }), [0, 0.18, 0], [0, 0, 0], pot);
  const kettle = new THREE.Group(); kettle.position.set(1.39, 0.94, z0 + 0.44); g.add(kettle);
  M(lathe([[0.001, 0], [0.11, 0.0], [0.12, 0.08], [0.1, 0.18], [0.05, 0.22], [0.001, 0.23]]), MAT.chrome({ r: 0.15 }), [0, 0, 0], [0, 0, 0], kettle);
  M(new THREE.TorusGeometry(0.07, 0.012, 6, 16, Math.PI), MAT.matte('#1a1a1a'), [0, 0.22, 0], [0, 0, 0], kettle);
  M(new THREE.CylinderGeometry(0.012, 0.025, 0.12, 8), MAT.chrome(), [0.12, 0.12, 0], [0, 0, -0.9], kettle);
  kettle.spout = [0.18, 0.17, 0];
  // fridge (tall, its own group: the cutaway target)
  const fridge = new THREE.Group(); fridge.position.set(W / 2 - 0.6, 0, z0 + 0.38); g.add(fridge);
  M(new RoundedBoxGeometry(0.9, 1.95, 0.72, 3, 0.04), MAT.paint(o.fridge ?? '#e8e4dc', { r: 0.35 }), [0, 0.975, 0], [0, 0, 0], fridge);
  M(new THREE.BoxGeometry(0.88, 0.012, 0.02), MAT.matte('#9a968e'), [0, 1.3, 0.365], [0, 0, 0], fridge);
  for (const y of [0.85, 1.55]) M(new THREE.BoxGeometry(0.03, 0.4, 0.04), MAT.chrome(), [-0.36, y, 0.39], [0, 0, 0], fridge);
  // magnets and a note
  ['#ec3b3b', '#ffc93c', '#2d6ab8'].forEach((c, i) => M(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 12), MAT.plastic(c), [0.1 + i * 0.09, 1.7 - i * 0.05, 0.37], [Math.PI / 2, 0, 0], fridge));
  M(new THREE.PlaneGeometry(0.16, 0.2), MAT.matte('#fff6c8'), [0.2, 1.52, 0.367], [0, 0, 0.05], fridge);
  // table with chairs and a fruit bowl, front-left
  const table = new THREE.Group(); table.position.set(-2.6, 0, 1.0); g.add(table); const wood = MAT.matte('#9a6236', 0.6);
  M(new RoundedBoxGeometry(1.3, 0.05, 0.85, 2, 0.02), wood, [0, 0.75, 0], [0, 0, 0], table);
  for (const [x, z] of [[-0.58, -0.35], [0.58, -0.35], [-0.58, 0.35], [0.58, 0.35]]) M(new THREE.CylinderGeometry(0.025, 0.02, 0.73, 8), wood, [x, 0.365, z], [0, 0, 0], table);
  for (const s of [-1, 1]) { const ch = new THREE.Group(); ch.position.set(s * 0.95, 0, 0); ch.rotation.y = -s * Math.PI / 2; table.add(ch);
    M(new THREE.BoxGeometry(0.42, 0.04, 0.42), MAT.paint('#f4c44a'), [0, 0.45, 0], [0, 0, 0], ch); M(new THREE.BoxGeometry(0.42, 0.42, 0.04), MAT.paint('#f4c44a'), [0, 0.68, -0.2], [0, 0, 0], ch);
    for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) M(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6), MAT.matte('#3a3a3a'), [x, 0.225, z], [0, 0, 0], ch); }
  M(lathe([[0.001, 0], [0.08, 0], [0.16, 0.08], [0.17, 0.09]]), MAT.plastic('#2d6ab8', 0.3, { x: { side: THREE.DoubleSide } }), [0, 0.775, 0], [0, 0, 0], table);
  ['#ec3b3b', '#ffc93c', '#7ac043', '#ff8a2a', '#ec3b3b'].forEach((c, i) => M(new THREE.SphereGeometry(0.045, 12, 8), MAT.plastic(c, 0.4), [Math.cos(i * 1.3) * 0.07, 0.83 + (i > 2 ? 0.04 : 0), Math.sin(i * 1.3) * 0.07], [0, 0, 0], table));
  // utensil rail, jars on the counter, a wall clock
  M(new THREE.CylinderGeometry(0.01, 0.01, 0.8, 6), MAT.chrome(), [0.9 - 2.8, 1.38, z0 + 0.05], [0, 0, Math.PI / 2], g);
  for (let i = 0; i < 4; i++) M(new THREE.BoxGeometry(0.04, 0.26, 0.01), MAT.chrome({ r: 0.3 }), [-2.2 + i * 0.18, 1.22, z0 + 0.06], [0, 0, 0], g);
  ['#e8c060', '#c8442a', '#7ac043'].forEach((c, i) => { M(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 16), MAT.glass('#cfe8f0', { op: 0.35 }), [-3.4 + i * 0.18, 1.01, z0 + 0.25], [0, 0, 0], g);
    M(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 16), MAT.matte(c), [-3.4 + i * 0.18, 0.97, z0 + 0.25], [0, 0, 0], g); M(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16), MAT.matte('#9a6236'), [-3.4 + i * 0.18, 1.125, z0 + 0.25], [0, 0, 0], g); });
  const clkG = new THREE.Group(); clkG.position.set(1.9, 2.75, z0 + 0.03); g.add(clkG);
  const clk = M(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 32), MAT.paint('#f4f1ea'), [0, 0, 0], [Math.PI / 2, 0, 0], clkG);
  M(new THREE.TorusGeometry(0.2, 0.02, 8, 32), MAT.paint('#c8442a'), [0, 0, 0.02], [0, 0, 0], clkG);
  const hand = M(new THREE.BoxGeometry(0.012, 0.15, 0.01), MAT.matte('#111'), [1.9, 2.75, z0 + 0.06], [0, 0, 0], g); hand.geometry.translate(0, 0.07, 0);
  // ready models over the code-made ones (await K.ready before F.run); missing models leave the code-made set
  const ready = Promise.all([
    swap(fridge, o.fridgeOpen ? 'fridge_zil' : 'fridge_retro', { height: o.fridgeOpen ? 1.7 : 1.85 }), swap(kettle, 'vintage_electric_kettle', { height: 0.26 }), swap(pot, 'pot_enamel_01', { height: 0.2 }),
    swap(table, 'dining_table', { height: 0.76 }).then(m => m && Promise.all([
      put(table, 'dining_chair_02', [-0.95, 0, 0], { rot: Math.PI / 2 }), put(table, 'dining_chair_02', [0.95, 0, 0], { rot: -Math.PI / 2 }),
      put(table, 'wooden_bowl_01', [0, 0.76, 0], { length: 0.3 }), put(table, 'food_apple_01', [0.05, 0.8, 0.03], { height: 0.08 }), put(table, 'food_apple_01', [-0.06, 0.8, -0.02], { height: 0.08, rot: 2 }),
      put(table, 'lemon', [0.0, 0.8, -0.07], { length: 0.09 }), put(table, 'tea_set_01', [0.35, 0.76, 0.15], { length: 0.45 }), put(table, 'croissant', [-0.35, 0.77, 0.2], { length: 0.14 })])),
    put(g, 'vintage_microwave', [2.55, 0.91, z0 + 0.32], { length: 0.5 }), put(g, 'wine_bottles_01', [-1.4, 0.91, z0 + 0.25], { height: 0.32 }),
    put(g, 'jug_01', [0.15, 0.91, z0 + 0.3], { height: 0.2 }), put(g, 'painted_wooden_shelves', [-W / 2 + 0.2, 0, -0.9], { height: 1.9, rot: Math.PI / 2 }),
    swap(clkG, 'wall_clock', { length: 0.42 }), S.viewReady,
    put(g, 'potted_plant_04', [-1.05, 1.13, z0 + 0.12], { height: 0.25 }), put(g, 'potted_plant_01', [0.3, 1.13, z0 + 0.12], { height: 0.3 }),
    put(g, 'potted_plant_02', [-W / 2 + 0.45, 0, 1.6], { height: 1.2 }), put(g, 'wicker_basket_01', [-3.0, 0.91, z0 + 0.3], { length: 0.35 }),
    put(g, 'bananas', [-2.95, 0.98, z0 + 0.3], { length: 0.2 }), put(g, 'hanging_picture_frame_01', [-2.7, 2.2, z0 + 0.03], { height: 0.5 }),
    put(g, 'fancy_picture_frame_01', [-W / 2 + 0.03, 1.8, 0.5], { height: 0.6, rot: Math.PI / 2 }), put(g, 'hanging_picture_frame_02', [3.2, 2.35, z0 + 0.03], { height: 0.4 }),
  ]);
  return { ...S, ready, fridge, burners: BURN, kettle, pot, table, clock: clk, update(t) { hand.rotation.z = -t * 0.6; } };
}

export function lab(scene, o = {}) {
  const S = shell(scene, { win: [0.2, 2.0, 1.15, 2.55], floor: surface('tiles', { color: '#dcd6cc', rep: [8, 9], bump: 1.5 }), wall: surface('tiles', { color: o.tile ?? '#dff0ee', rep: [12, 4], bump: 1 }), lampCol: '#e8ecee', skirt: '#2a6a7a', curtain: '#cfe0e6', ...o }), { g, W, z0 } = S, H = o.H ?? 3.4;
  const top = MAT.matte('#1e2226', 0.3, { env: 1.1 });
  cabinets(g, -W / 2 + 0.05, W / 2 - 1.6, z0, { col: '#f2f4f4', top, handle: MAT.matte('#2a6a7a') });
  // fume hood on the right
  const hood = new THREE.Group(); hood.position.set(W / 2 - 0.85, 0, z0 + 0.4); g.add(hood);
  M(new RoundedBoxGeometry(1.5, 2.4, 0.8, 2, 0.03), MAT.paint('#e8ecee', { r: 0.5 }), [0, 1.2, -0.02], [0, 0, 0], hood);
  M(new THREE.BoxGeometry(1.3, 0.9, 0.82), MAT.matte('#2a2e34', 0.8), [0, 1.35, 0], [0, 0, 0], hood);
  M(new THREE.PlaneGeometry(1.3, 0.75), MAT.glass('#bfe0e8', { op: 0.3 }), [0, 1.45, 0.42], [0, 0, 0], hood);
  M(new THREE.BoxGeometry(1.3, 0.05, 0.05), MAT.paint('#2a6a7a'), [0, 1.08, 0.43], [0, 0, 0], hood);
  const FL = [];
  // big glassware with liquid that reads on a phone: round flask on a stand, tall cylinder, erlenmeyer; all glow with set()
  const glassM = () => MAT.glass('#e4f8fa', { op: 0.4, env: 2.6 });
  const vessel = (pr, lq, col, x, y, z, sc, par) => { const b = M(lathe(pr, 40), glassM(), [x, y, z], [0, 0, 0], par); b.castShadow = false; b.scale.setScalar(sc); b.material.side = THREE.DoubleSide;
    const l = M(lathe(lq, 40), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, roughness: 0.15 }), [x, y, z], [0, 0, 0], par); l.scale.setScalar(sc * 0.95); l.castShadow = false; l.position.y += 0.004; FL.push({ m: l, set(k) { l.material.emissiveIntensity = 0.7 + k * 3; } }); return b; };
  const ERL = [[0.001, 0], [0.13, 0], [0.135, 0.02], [0.045, 0.24], [0.04, 0.33], [0.05, 0.34]], ERQ = [[0.001, 0.005], [0.125, 0.005], [0.085, 0.12], [0.001, 0.12]];
  const RND = [...Array(14)].map((_, i) => { const a = -Math.PI / 2 + i / 13 * Math.PI * 0.9; return [Math.max(0.001, Math.cos(a) * 0.13), 0.13 + Math.sin(a) * 0.13]; }).concat([[0.035, 0.27], [0.035, 0.4], [0.045, 0.41]]), RNQ = [...Array(9)].map((_, i) => { const a = -Math.PI / 2 + i / 8 * Math.PI * 0.55; return [Math.max(0.001, Math.cos(a) * 0.122), 0.13 + Math.sin(a) * 0.122]; }).concat([[0.001, 0.15]]);
  const CYL = [[0.001, 0], [0.1, 0], [0.1, 0.02], [0.05, 0.03], [0.05, 0.5], [0.06, 0.51]], CYQ = [[0.001, 0.03], [0.046, 0.03], [0.046, 0.32], [0.001, 0.32]];
  // shelves of them over the bench
  const cols = ['#3ac0ff', '#ff4aa0', '#7aff5a', '#ffb02a', '#a07aff', '#3ac0ff', '#ff6a3a'], KIND = [[ERL, ERQ, 0.95], [CYL, CYQ, 0.72], [RND, RNQ, 0.85]];
  for (const [y, n] of [[1.55, 7], [2.1, 6]]) {
    M(new THREE.BoxGeometry(3.6, 0.04, 0.34), MAT.matte('#9aa4aa', 0.5), [-2.2, y, z0 + 0.17], [0, 0, 0], g);
    for (let i = 0; i < n; i++) { const q = y > 2 ? i + 3 : i, [gl, lq, sc] = KIND[q % 3]; vessel(gl, lq, cols[q % cols.length], -3.75 + i * 0.5 + (y > 2 ? 0.25 : 0), y + 0.02, z0 + 0.19, sc, g); } }
  // on the bench: microscope, beaker on a stand with a burner, centrifuge, notebook
  const mic = new THREE.Group(); mic.position.set(-2.6, 0.91, z0 + 0.35); g.add(mic); const mp = MAT.paint('#f2f4f4', { r: 0.4 }), blk = MAT.matte('#1e2226', 0.4);
  M(new RoundedBoxGeometry(0.26, 0.04, 0.3, 2, 0.01), mp, [0, 0.02, 0], [0, 0, 0], mic); M(new THREE.BoxGeometry(0.06, 0.3, 0.06), mp, [0, 0.17, -0.1], [0.3, 0, 0], mic);
  M(new THREE.CylinderGeometry(0.03, 0.035, 0.2, 16), blk, [0, 0.32, -0.02], [0.5, 0, 0], mic); M(new THREE.BoxGeometry(0.16, 0.015, 0.14), blk, [0, 0.12, 0.03], [0, 0, 0], mic);
  const stand = new THREE.Group(); stand.position.set(-0.6, 0.91, z0 + 0.35); g.add(stand); const st = MAT.chrome({ r: 0.3 });
  M(new THREE.TorusGeometry(0.09, 0.008, 6, 24), st, [0, 0.22, 0], [Math.PI / 2, 0, 0], stand);
  for (let i = 0; i < 3; i++) { const a = i * 2.09; M(new THREE.CylinderGeometry(0.006, 0.006, 0.23, 6), st, [Math.cos(a) * 0.09, 0.11, Math.sin(a) * 0.09], [0, 0, 0], stand); }
  const beaker = M(lathe([[0.001, 0], [0.075, 0], [0.075, 0.18], [0.085, 0.2]]), MAT.glass('#d8f0f4', { op: 0.3 }), [0, 0.225, 0], [0, 0, 0], stand); beaker.castShadow = false;
  const brew = M(new THREE.CylinderGeometry(0.068, 0.068, 0.1, 24), new THREE.MeshStandardMaterial({ color: '#3ac0ff', emissive: '#3ac0ff', emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }), [0, 0.28, 0], [0, 0, 0], stand);
  M(new THREE.CylinderGeometry(0.03, 0.045, 0.08, 16), MAT.brass(), [0, 0.04, 0], [0, 0, 0], stand);
  const flame = M(new THREE.ConeGeometry(0.025, 0.1, 12), MAT.glow('#4a8aff', 4, { x: { transparent: true, opacity: 0.85 } }), [0, 0.13, 0], [0, 0, 0], stand); flame.castShadow = false;
  const cf = new THREE.Group(); cf.position.set(0.9, 0.91, z0 + 0.3); g.add(cf);
  M(new RoundedBoxGeometry(0.4, 0.22, 0.4, 3, 0.05), MAT.paint('#2a6a7a'), [0, 0.11, 0], [0, 0, 0], cf); M(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 24), MAT.glass('#1a2230'), [0, 0.225, 0], [0, 0, 0], cf);
  // whiteboard on the left wall, drawable
  const bw = 1.8, bh = 1.0, board = canvasTex(900, 500, (c, w, h) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h); if (o.board) o.board(c, w, h);
    else { c.strokeStyle = '#2a4ab8'; c.lineWidth = 6; c.font = '700 64px SF, sans-serif'; c.fillStyle = '#2a4ab8'; c.fillText('H₂O + CO₂', 60, 120); c.strokeStyle = '#d8302a'; c.beginPath(); c.moveTo(60, 300); for (let x = 0; x < 760; x += 10) c.lineTo(60 + x, 300 - Math.sin(x / 60) * 80); c.stroke(); } });
  M(new THREE.BoxGeometry(bw + 0.08, bh + 0.08, 0.04), MAT.matte('#9aa4aa'), [-W / 2 + 0.03, 1.75, -0.6], [0, Math.PI / 2, 0], g);
  const boardMesh = M(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ map: board, roughness: 0.25 }), [-W / 2 + 0.06, 1.75, -0.6], [0, Math.PI / 2, 0], g);
  // safety sign, eyewash, tall gas bottle
  const sign = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffd02a'; c.beginPath(); c.moveTo(w / 2, 20); c.lineTo(w - 20, h - 30); c.lineTo(20, h - 30); c.closePath(); c.fill(); c.lineWidth = 14; c.strokeStyle = '#111'; c.stroke(); c.fillStyle = '#111'; c.font = '900 120px SF, sans-serif'; c.textAlign = 'center'; c.fillText('!', w / 2, h - 60); });
  M(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshStandardMaterial({ map: sign, transparent: true, roughness: 0.6 }), [W / 2 - 1.75, 2.6, z0 + 0.01], [0, 0, 0], g);
  M(new THREE.CylinderGeometry(0.11, 0.11, 1.3, 16), MAT.paint('#3a8a5a'), [W / 2 - 0.2, 0.65, 0.8], [0, 0, 0], g); M(new THREE.SphereGeometry(0.11, 16, 8), MAT.paint('#3a8a5a'), [W / 2 - 0.2, 1.3, 0.8], [0, 0, 0], g);
  M(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), MAT.brass(), [W / 2 - 0.2, 1.43, 0.8], [0, 0, 0], g);
  // painted band on the wall, a periodic-table poster, a wall of light over the bench, an island in front
  const teal = MAT.paint(o.accent ?? '#1f8a8a', { r: 0.5 });
  M(new THREE.BoxGeometry(W, 0.5, 0.02), teal, [0, H - 0.42, z0 + 0.012], [0, 0, 0], g);
  M(new THREE.BoxGeometry(3.6, 0.03, 0.06), MAT.glow('#eafcff', 5), [-2.2, 1.52, z0 + 0.3], [0, 0, 0], g).castShadow = false;
  lamp(g, [-2.2, 1.45, z0 + 0.45], { color: '#e6faff', k: 2.2, dist: 3.5, bulb: 0.001, glowK: 0 });
  const PT = ['#ff8a6a', '#ffc95a', '#8ad06a', '#5ac8d8', '#8a9aff', '#d88aff'], poster = canvasTex(900, 560, (c, w, h) => { c.fillStyle = '#fbf8ee'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 7; r++) for (let q = 0; q < 18; q++) { if ((r === 0 && q > 0 && q < 17) || ((r === 1 || r === 2) && q > 1 && q < 12)) continue; c.fillStyle = PT[q < 2 ? 0 : q < 12 ? 1 + (q > 7) : 3 + (q > 14) + (q > 16)]; c.fillRect(30 + q * 47, 70 + r * 64, 42, 58); c.fillStyle = 'rgba(20,20,40,0.75)'; c.fillRect(42 + q * 47, 90 + r * 64, 18, 20); } c.fillStyle = '#16163a'; c.font = '900 40px SF, sans-serif'; c.textAlign = 'center'; c.fillText('PERIODIC TABLE', w / 2, 52); });
  M(new THREE.BoxGeometry(1.5, 0.95, 0.03), MAT.matte('#3a2a20'), [3.0, 2.25, z0 + 0.02], [0, 0, 0], g); M(new THREE.PlaneGeometry(1.42, 0.88), new THREE.MeshStandardMaterial({ map: poster, roughness: 0.7 }), [3.0, 2.25, z0 + 0.04], [0, 0, 0], g);
  const isl = new THREE.Group(); isl.position.set(o.islandX ?? -2.5, 0, 1.15); g.add(isl);   // left of the heroes, close to the lens
  M(new RoundedBoxGeometry(1.7, 0.86, 0.8, 2, 0.02), teal, [0, 0.43, 0], [0, 0, 0], isl); M(new RoundedBoxGeometry(1.8, 0.05, 0.9, 2, 0.015), top, [0, 0.89, 0], [0, 0, 0], isl);
  vessel(ERL, ERQ, '#ff3a8a', -0.45, 0.915, 0.05, 1.25, isl); vessel(CYL, CYQ, '#39d0ff', -0.1, 0.915, -0.18, 1.1, isl); vessel(RND, RNQ, '#8dff4a', 0.28, 0.99, 0.02, 1.2, isl);
  M(new THREE.TorusGeometry(0.08, 0.02, 8, 24), MAT.matte('#c89a5a'), [0.28, 0.935, 0.02], [Math.PI / 2, 0, 0], isl); M(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 24), MAT.matte('#c89a5a'), [0.28, 0.94, 0.02], [0, 0, 0], isl);
  vessel(ERL, ERQ, '#ffb52a', -1.75, 0.91, z0 + 0.45, 1.2, g); vessel(RND, RNQ, '#a060ff', -1.3, 0.93, z0 + 0.42, 1.0, g); vessel(CYL, CYQ, '#ff5a3a', 2.35, 0.91, z0 + 0.35, 1.0, g);
  const bub = motes(g, { n: 60, box: [0.3, 0.5, 0.2], center: [(o.islandX ?? -2.5) + 0.28, 1.7, 1.15], color: '#c8ffb0', size: 5, k: 2.2, drift: [0.02, 0.12, 0], seed: 5 });
  const ready = Promise.all([
    swap(cf, 'glassware', { height: 0.42 }), put(isl, 'vintage_microscope', [0.65, 0.915, 0.05], { height: 0.46, rot: -0.5 }), put(isl, 'clipboard', [-0.05, 0.917, 0.28], { length: 0.32, rot: 0.2 }),
    put(g, 'metal_office_desk', [W / 2 - 0.55, 0, 1.3], { length: 1.6, rot: -Math.PI / 2 }), put(g, 'desk_lamp_arm_01', [W / 2 - 0.5, 0.64, 1.8], { height: 0.6, rot: -2 }), put(g, 'alarm_clock_01', [W / 2 - 0.7, 0.64, 0.9], { height: 0.16, rot: -1.5 }),
    put(g, 'standing_chalkboard_01', [W / 2 - 1.1, 0, -0.9], { height: 1.7, rot: -0.7 }), put(g, 'potted_plant_01', [1.1, 1.13, z0 + 0.12], { height: 0.35 }), put(g, 'potted_plant_02', [-W / 2 + 0.5, 0, -1.9], { height: 1.15 }),
    put(g, 'wall_clock', [-0.15, 2.72, z0 + 0.03], { length: 0.42 }), put(g, 'industrial_microscope', [W / 2 - 0.85, 0.95, z0 + 0.5], { height: 0.5 }),
    ...[-1.1, 0.4].map(z => put(g, 'mounted_fluorescent_lights', [-0.6, H - 0.14, z], { length: 1.8, shadow: false })),
    ...[[0.48, 'cardboard_box_01', 0.45], [0.95, 'medical_box', 0.4], [1.42, 'wicker_basket_01', 0.4]].map(([y, id, l], i) => put(g, id, [-W / 2 + 0.35, y, 1.4 + (i - 1) * 0.2], { length: l, rot: Math.PI / 2 })),
    swap(mic, 'vintage_microscope', { height: 0.48 }),
    put(g, 'chemistry_set', [-2.2, 0.91, z0 + 0.28], { length: 0.95 }), put(g, 'retro_multimeter', [0.3, 0.91, z0 + 0.3], { length: 0.22, rot: 0.3 }),
    put(g, 'industrial_microscope', [1.75, 0.91, z0 + 0.32], { height: 0.45 }), put(g, 'desk_lamp_arm_01', [-3.4, 0.91, z0 + 0.25], { height: 0.55, rot: 0.4 }),
    put(g, 'clipboard', [-0.15, 0.915, z0 + 0.45], { length: 0.32, rot: 0.25 }), put(isl, 'magnifying_glass_01', [0.35, 0.917, 0.32], { length: 0.25, rot: 1 }),
    put(g, 'medical_box', [-4.1, 1.57, z0 + 0.17], { length: 0.32 }), put(g, 'flask', [-3.1, 0.91, z0 + 0.4], { height: 0.24 }), put(g, 'burette_stand', [-0.95, 0.91, z0 + 0.3], { height: 0.7 }),
    put(g, 'steel_frame_shelves_01', [-W / 2 + 0.35, 0, 1.4], { height: 2.0, rot: Math.PI / 2 }),
    put(g, 'metal_stool_01', [-2.0, 0, 0.6], { height: 0.65 }), put(g, 'metal_stool_01', [1.6, 0, 0.9], { height: 0.65, rot: 1 }),
  ]);
  return { ...S, ready, flasks: FL, beaker: stand, brew, flame, microscope: mic, centrifuge: cf, hood, board: boardMesh,
    island: isl,
    update(t) { if (bub.tick) bub.tick(t); flame.scale.set(1 + Math.sin(t * 31) * 0.08, 1 + Math.sin(t * 23) * 0.15, 1); brew.material.emissiveIntensity = 0.6 + Math.sin(t * 3) * 0.15; } };
}
