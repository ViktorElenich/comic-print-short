// Town street along +x: asphalt road with markings and a zebra, curbs, tiled pavements, two rows of facades
// (brick / stucco, cornices, windows that light up at night, shop fronts with awnings and signs), street lamps, trees,
// parked cars, benches, bins, a hydrant, a traffic light, a bus stop. 25+ object kinds, textured near ground.
//   const S = street(scene, { night: false,  // S.night(true/false) switches windows, signs and lamps per shot
//                              palette: ['#c8664a', ...], shops: ['BAKERY', 'BANK'], seed: 3 })
//   S.marks.a / .b / .c   standing points on the far pavement (z -4.6), camera on the road side (z < 6.3); S.marks.road
//   S.update(t)           lamps flicker, trees sway (call from film update)
import { THREE, MAT, M, surface, canvasTex, scatter, lamp, RoundedBoxGeometry } from '../cine.js';

const rndf = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const PAL = ['#c8664a', '#e0b070', '#8fb0c8', '#d88a8a', '#a8c090', '#e8d6b0', '#b07a5a', '#9a9ab8'];

export function car(o = {}) {
  const g = new THREE.Group(), paint = MAT.paint(o.color ?? '#d23a2a', { r: 0.35 }), dark = MAT.glass('#1a2230');
  M(new RoundedBoxGeometry(3.9, 0.75, 1.75, 4, 0.22), paint, [0, 0.62, 0], [0, 0, 0], g);
  M(new RoundedBoxGeometry(2.1, 0.62, 1.6, 4, 0.2), paint, [-0.25, 1.22, 0], [0, 0, 0], g);
  M(new RoundedBoxGeometry(2.0, 0.5, 1.64, 2, 0.12), dark, [-0.25, 1.24, 0], [0, 0, 0], g);
  for (const [x, z] of [[1.25, 0.82], [1.25, -0.82], [-1.25, 0.82], [-1.25, -0.82]]) {
    M(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 24), MAT.rubber(), [x, 0.34, z], [Math.PI / 2, 0, 0], g);
    M(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 16), MAT.chrome(), [x, 0.34, z], [Math.PI / 2, 0, 0], g); }
  for (const z of [0.6, -0.6]) { M(new THREE.SphereGeometry(0.1, 12, 8), MAT.glow('#fff2d0', o.lights ? 5 : 0.6), [1.95, 0.72, z], [0, 0, 0], g);
    M(new THREE.BoxGeometry(0.05, 0.12, 0.3), MAT.glow('#ff3a2a', o.lights ? 4 : 0.8), [-1.96, 0.75, z], [0, 0, 0], g); }
  M(new THREE.BoxGeometry(0.06, 0.12, 1.2), MAT.chrome(), [1.98, 0.42, 0], [0, 0, 0], g); M(new THREE.BoxGeometry(0.06, 0.12, 1.2), MAT.chrome(), [-1.98, 0.42, 0], [0, 0, 0], g);
  return g;
}

function facade(x0, w, h, side, col, r, night, shop, SW) {
  const g = new THREE.Group(); const z = side * 6.6, face = -side;   // front faces the road
  const kind = r() < 0.5 ? 'brick' : 'stucco';
  const wall = surface(kind, { color: col, rep: [w / 3, h / 3], bump: kind === 'brick' ? 4 : 2, seed: Math.floor(r() * 99) });
  M(new THREE.BoxGeometry(w - 0.08, h, 4), wall, [x0 + w / 2, h / 2, z + side * 2], [0, 0, 0], g);
  M(new THREE.BoxGeometry(w + 0.1, 0.35, 0.5), MAT.matte('#e8e2d4'), [x0 + w / 2, h - 0.2, z + face * 0.05], [0, 0, 0], g);   // cornice
  M(new THREE.BoxGeometry(w - 0.08, 0.6, 3.6), MAT.matte('#5a4a44'), [x0 + w / 2, h + 0.3, z + side * 2], [0, 0, 0], g);     // roof
  const cols = Math.max(1, Math.floor(w / 1.7));
  for (let fl = 1; fl * 3 + 1 < h - 0.6; fl++) for (let c = 0; c < cols; c++) {
    const wx = x0 + (c + 0.5) * w / cols, wy = fl * 3 + 1.2;
    M(new THREE.BoxGeometry(0.95, 1.4, 0.12), MAT.matte('#f2efe6'), [wx, wy, z + face * 0.02], [0, 0, 0], g);                 // frame
    const pane = M(new THREE.PlaneGeometry(0.8, 1.25), SW.day, [wx, wy, z + face * 0.09], [0, side > 0 ? Math.PI : 0, 0], g); if (r() < 0.55) SW.panes.push(pane);
    M(new THREE.BoxGeometry(1.1, 0.08, 0.25), MAT.matte('#e8e2d4'), [wx, wy - 0.75, z + face * 0.1], [0, 0, 0], g);          // sill
    if (r() < 0.25) M(new THREE.BoxGeometry(0.9, 0.18, 0.22), MAT.matte('#8a4a2a'), [wx, wy - 0.62, z + face * 0.2], [0, 0, 0], g); // flower box
  }
  // ground floor: shop window + door, awning, sign
  SW.shops.push(M(new THREE.PlaneGeometry(w * 0.55, 1.9), SW.shopDay, [x0 + w * 0.38, 1.35, z + face * 0.03], [0, side > 0 ? Math.PI : 0, 0], g));
  M(new THREE.BoxGeometry(1.1, 2.3, 0.1), MAT.paint(r() < 0.5 ? '#2a4a3a' : '#5a2a2a'), [x0 + w * 0.82, 1.15, z + face * 0.04], [0, 0, 0], g);
  M(new THREE.SphereGeometry(0.04, 8, 6), MAT.brass(), [x0 + w * 0.82 + 0.38, 1.1, z + face * 0.1], [0, 0, 0], g);
  const stripe = r() < 0.5 ? ['#d8402a', '#f4efe2'] : ['#2a6a4a', '#f4efe2'];
  const aw = canvasTex(256, 64, (c, W, H) => { for (let i = 0; i < 8; i++) { c.fillStyle = stripe[i % 2]; c.fillRect(i * W / 8, 0, W / 8, H); } });
  const awn = M(new THREE.PlaneGeometry(w * 0.75, 1.1), new THREE.MeshStandardMaterial({ map: aw, roughness: 0.9, side: THREE.DoubleSide }), [x0 + w * 0.4, 2.75, z + face * 0.5], [face * 0.9, 0, 0], g);
  awn.rotation.x = -side * 0.9 + (side > 0 ? 0 : 0);
  if (shop) { const t = canvasTex(512, 96, (c, W, H) => { c.fillStyle = '#1e2a3a'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffe9b0'; c.font = '900 62px SF, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(shop, W / 2, H / 2 + 3); });
    M(new THREE.PlaneGeometry(Math.min(w * 0.7, 3.2), 0.6), SW.sign(t), [x0 + w * 0.45, 3.55, z + face * 0.08], [0, side > 0 ? Math.PI : 0, 0], g); }
  return g;
}

export function street(scene, o = {}) {
  const r = rndf((o.seed ?? 3) * 7919), night = false, pal = o.palette ?? PAL, L = o.len ?? 140, x0 = -L / 2;
  const g = new THREE.Group(); scene.add(g);
  // day/night switch: windows, shop fronts, signs, lamps all swap in S.night(b)
  const SW = { lit: MAT.glow('#ffcf7a', 2.6), day: MAT.glass('#26344a', { env: 1.8 }), shopLit: MAT.glow('#ffd89a', 1.6), shopDay: MAT.glass('#2a3a50', { env: 2 }), panes: [], shops: [], signs: [],
    sign(t) { const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(0.15, 0.15, 0.15), roughness: 0.6 }); this.signs.push(m); return m; } };
  // road, markings, zebra
  M(new THREE.PlaneGeometry(L + 40, 7), surface('slabs', { color: '#4a4a50', rep: [60, 3], bump: 2, seed: 2 }), [0, 0.0, 0], [-Math.PI / 2, 0, 0], g);
  for (let x = x0; x < -x0; x += 4.5) M(new THREE.PlaneGeometry(2.2, 0.14), MAT.matte('#f2eee0', 0.7), [x, 0.012, 0], [-Math.PI / 2, 0, 0], g);
  for (let i = 0; i < 8; i++) M(new THREE.PlaneGeometry(0.5, 5.8), MAT.matte('#f4f2ea', 0.7), [8 + i * 0.95, 0.012, 0], [-Math.PI / 2, 0, 0], g);
  // curbs + pavements
  for (const s of [1, -1]) {
    M(new THREE.BoxGeometry(L + 40, 0.16, 0.3), MAT.matte('#bab4a8'), [0, 0.08, s * 3.6], [0, 0, 0], g);
    M(new THREE.BoxGeometry(L + 40, 0.15, 3.0), surface('tiles', { color: '#b8b0a4', rep: [(L + 40) / 1.2, 2.5], bump: 2, seed: 5 + s }), [0, 0.075, s * 5.15], [0, 0, 0], g);
  }
  scatter(g, [x0, -3.4, -x0, 3.4], { n: 900, r: [0.01, 0.03], mat: MAT.matte('#3a3a40'), seed: 7 });        // grit on the road
  // facades both sides
  for (const s of [1, -1]) { let x = x0; let k = 0;
    while (x < -x0) { const w = 5 + Math.floor(r() * 4), h = 7 + Math.floor(r() * 3) * 3, shop = (o.shops ?? ['BAKERY', 'CAFE', 'BANK', 'BOOKS', 'PHARMACY', 'HARDWARE'])[k++ % 6];
      g.add(facade(x, w, h, s, pal[Math.floor(r() * pal.length)], r, night, s > 0 ? null : shop, SW)); x += w; } }
  // lamps, trees, benches, bins, hydrant, traffic light, bus stop, parked cars
  const LAMPS = [];
  for (let x = x0 + 6; x < -x0; x += 14) for (const s of [1, -1]) {
    const px = x + (s > 0 ? 7 : 0);
    M(new THREE.CylinderGeometry(0.07, 0.1, 4.4, 10), MAT.paint('#1e2a30', { r: 0.5 }), [px, 2.2, s * 3.95], [0, 0, 0], g);
    M(new THREE.CylinderGeometry(0.22, 0.12, 0.35, 12), MAT.paint('#1e2a30'), [px, 4.5, s * 3.95], [0, 0, 0], g);
    const l = lamp(g, [px, 4.25, s * 3.95], { color: '#ffd08a', k: 14, dist: 12, bulb: 0.13, glowK: 7 }); LAMPS.push(l);
  }
  const TREES = [];
  for (let x = x0 + 13; x < -x0; x += 14) for (const s of [1, -1]) {
    const tx = x + (s > 0 ? 3 : -4); const tr = new THREE.Group(); tr.position.set(tx, 0.15, s * 4.4); g.add(tr);
    M(new THREE.CylinderGeometry(0.1, 0.16, 2.4, 8), MAT.matte('#5a4030'), [0, 1.2, 0], [0, 0, 0], tr);
    const leaf = MAT.matte(r() < 0.5 ? '#4a7a34' : '#5a8a3c', 0.9);
    for (let i = 0; i < 5; i++) M(new THREE.IcosahedronGeometry(0.75 + r() * 0.35, 1), leaf, [(r() - 0.5) * 1.1, 2.7 + r() * 0.9, (r() - 0.5) * 1.1], [r(), r(), r()], tr);
    M(new THREE.BoxGeometry(1.0, 0.04, 1.0), MAT.matte('#3a3028'), [0, 0.01, 0], [0, 0, 0], tr); TREES.push(tr);
  }
  for (let x = x0 + 9; x < -x0; x += 21) {
    const b = new THREE.Group(); b.position.set(x, 0.15, -5.9); b.rotation.y = Math.PI; g.add(b);   // bench on the far pavement, facing the road
    for (let i = 0; i < 3; i++) M(new THREE.BoxGeometry(1.6, 0.05, 0.12), MAT.matte('#9a6236'), [0, 0.45, -0.15 + i * 0.13], [0, 0, 0], b);
    for (let i = 0; i < 2; i++) M(new THREE.BoxGeometry(1.6, 0.12, 0.04), MAT.matte('#9a6236'), [0, 0.7 + i * 0.16, 0.22], [0, 0, 0], b);
    for (const sx of [-0.7, 0.7]) M(new THREE.BoxGeometry(0.06, 0.45, 0.5), MAT.paint('#1e2a30'), [sx, 0.22, 0], [0, 0, 0], b);
    M(new THREE.CylinderGeometry(0.25, 0.22, 0.8, 16), MAT.paint('#2a5a3a', { r: 0.5 }), [x + 2.2, 0.55, -5.9], [0, 0, 0], g);            // bin
  }
  M(new THREE.CylinderGeometry(0.13, 0.16, 0.7, 12), MAT.paint('#d8302a', { r: 0.4 }), [3, 0.5, -3.95], [0, 0, 0], g);                    // hydrant
  M(new THREE.SphereGeometry(0.14, 12, 8), MAT.paint('#d8302a'), [3, 0.88, -3.95], [0, 0, 0], g);
  { const tl = new THREE.Group(); tl.position.set(7.3, 0.15, -3.9); g.add(tl);                                                            // traffic light at the zebra
    M(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), MAT.paint('#2a2a2e'), [0, 1.6, 0], [0, 0, 0], tl);
    M(new RoundedBoxGeometry(0.34, 0.95, 0.3, 2, 0.06), MAT.paint('#1e1e22'), [0, 3.4, 0], [0, 0, 0], tl);
    ['#ff3a2a', '#ffb02a', '#3aff6a'].forEach((c, i) => M(new THREE.CircleGeometry(0.09, 16), MAT.glow(c, i === 2 ? 4 : 0.25), [0, 3.7 - i * 0.29, 0.16], [0, 0, 0], tl)); }
  { const bs = new THREE.Group(); bs.position.set(-18, 0.15, -5.4); g.add(bs);                                                          // bus stop, far pavement
    M(new THREE.BoxGeometry(3, 0.08, 1.3), MAT.paint('#2a3a5a'), [0, 2.5, 0], [0, 0, 0], bs);
    M(new THREE.PlaneGeometry(3, 2.3), MAT.glass('#a8c0d0', { op: 0.3 }), [0, 1.25, -0.6], [0, 0, 0], bs);
    for (const sx of [-1.45, 1.45]) M(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), MAT.chrome(), [sx, 1.25, 0.5], [0, 0, 0], bs); }
  const CARS = ['#d23a2a', '#2a5ab8', '#e8c040', '#3a8a5a', '#e8e4dc', '#8a3a8a'];
  for (let i = 0, x = x0 + 4; x < -x0 - 4; x += 9 + r() * 6, i++) { if (Math.abs(x - 10) < 6) continue;
    const s = r() < 0.5 ? 1 : -1, c = car({ color: CARS[i % CARS.length], lights: night }); c.position.set(x, 0, s * 2.45); if (s < 0) c.rotation.y = Math.PI; g.add(c); }
  // far end: hills / sky gap so the street does not end in a wall
  M(new THREE.PlaneGeometry(400, 400), MAT.matte('#6a7a5a', 1), [0, -0.05, 0], [-Math.PI / 2, 0, 0], g);
  // heroes stand on the FAR pavement facing the road; the camera works from the road and the near pavement (z < 6.3:
  // past that it is inside the near row of houses)
  const marks = { a: [-2, 0.15, -4.6], b: [0, 0.15, -4.6], c: [2, 0.15, -4.6], road: [0, 0, 0], zebra: [11.5, 0, 0], bench: [x0 + 9, 0.15, -5.6], camMaxZ: 6.3 };
  const LAMPON = LAMPS[0].bulb.material, LAMPOFF = MAT.glass('#e8e0c8', { env: 1.2 });
  let NIGHT = null;
  const S = { g, marks, ground: 0.15,
    night(b) { if (NIGHT === b) return S; NIGHT = b;
      SW.panes.forEach(p => p.material = b ? SW.lit : SW.day); SW.shops.forEach(p => p.material = b ? SW.shopLit : SW.shopDay);
      SW.signs.forEach(m => m.emissive.setRGB(b ? 1.4 : 0.15, b ? 1.3 : 0.15, b ? 1.1 : 0.15));
      LAMPS.forEach(l => { l.visible = b; l.bulb.material = b ? LAMPON : LAMPOFF; }); return S; },
    update(t) { TREES.forEach((tr, i) => tr.rotation.z = Math.sin(t * 0.8 + i) * 0.012); LAMPS.forEach((l, i) => l.intensity = 14 * (0.96 + 0.04 * Math.sin(t * 13 + i * 3))); } };
  return S.night(!!o.night);
}
