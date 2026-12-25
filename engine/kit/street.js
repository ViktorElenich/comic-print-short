// Town street along +x, built to the locomotive's level of detail.
//   road: real asphalt (speckle, patches, cracks), dashed and edge lines, zebra, manholes, drain grates; wet: true
//         makes it a mirror for lamps and windows (night rain look)
//   pavements: granite curbs, tiles, tree grates, bollards
//   facades: brick / stucco, pilasters, cornices with dentils, windows with frames, glazing bars, curtains and sills,
//         balconies with railings, flower boxes, drainpipes, chimneys with pots, shop fronts with a lit interior,
//         glazed doors, sign boards, scalloped striped awnings, potted plants
//   furniture: cast-iron lamps with lanterns, trees with branching canopies, benches, bins, pillar box, hydrant,
//         bicycle, street sign, bollards, traffic light, bus shelter with a poster
//   cars: the retro car (car.js), parked both sides
//   life: weeds at wall feet and in tree pits, fallen leaves, soot and rain streaks on every wall, shutters, poles and
//         sagging wires; o.season summer | autumn | spring; S.haze: put it on F.haze for aerial depth
//   S.wet(b) per shot: rain-soaked road; S.night(b) per shot: windows, shops, signs, lamps, car lights; S.update(t): trees sway, lamps flicker
// Heroes stand on the FAR pavement (z ≈ -4.6) facing the road; the camera works from the road and the near
// pavement (z < 6.3).
import { THREE, MAT, M, surface, canvasTex, noiseTex, scatter, lamp, normalFromHeight, grass, puddles, RoundedBoxGeometry } from '../cine.js';
import { car } from './car.js';
import { model } from './model.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export { car };

const rndf = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const PAL = ['#c8664a', '#e0b070', '#8fb0c8', '#d88a8a', '#a8c090', '#e8d6b0', '#b07a5a', '#9a9ab8', '#e8a85a', '#6a9a8a'];
const V = (p) => new THREE.Vector3(...p);

function asphalt(rep, wet, seed) {
  const S = 512, r = rndf(seed * 31 + 7), c = document.createElement('canvas'), hc = document.createElement('canvas'); c.width = c.height = hc.width = hc.height = S;
  const x = c.getContext('2d'), h = hc.getContext('2d');
  x.fillStyle = '#3c3d42'; x.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  for (let i = 0; i < 26000; i++) { const v = 40 + r() * 60 | 0, px = r() * S, py = r() * S, sz = 1 + r() * 2.2; x.fillStyle = `rgb(${v},${v},${v + 4})`; x.fillRect(px, py, sz, sz); h.fillStyle = `rgba(255,255,255,${r() * 0.5})`; h.fillRect(px, py, sz, sz); }
  for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(20,20,24,${0.25 + r() * 0.25})`; x.fillRect(r() * S, r() * S, 40 + r() * 120, 30 + r() * 70); }   // tar patches
  x.strokeStyle = 'rgba(15,15,18,0.7)'; h.strokeStyle = '#000'; x.lineWidth = h.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) { let px = r() * S, py = r() * S; x.beginPath(); h.beginPath(); x.moveTo(px, py); h.moveTo(px, py); for (let k = 0; k < 9; k++) { px += (r() - 0.5) * 40; py += (r() - 0.5) * 40; x.lineTo(px, py); h.lineTo(px, py); } x.stroke(); h.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(...rep); map.anisotropy = 8;
  const nrm = normalFromHeight(hc, 2.2); nrm.repeat.set(...rep);
  const m = new THREE.MeshPhysicalMaterial({ map, normalMap: nrm, normalScale: new THREE.Vector2(0.8, 0.8), clearcoatRoughness: 0.08 });
  const puddles = noiseTex({ cells: 6, lo: 0.25, hi: 1, seed: 5, rep: 6 });
  m.setWet = (b) => { m.roughness = b ? 0.22 : 0.86; m.roughnessMap = b ? puddles : null; m.clearcoat = b ? 0.8 : 0; m.color.set(b ? '#9a9aa2' : '#ffffff'); m.envMapIntensity = b ? 1.6 : 0.6; m.needsUpdate = true; };
  m.setWet(wet); return m;
}

export function streetLamp(g, x, z, face, SW) {
  const L = new THREE.Group(); L.position.set(x, 0.15, z); g.add(L); const iron = MAT.paint('#1c2a2a', { r: 0.45, cr: 0.3 }), brass = MAT.brass({ r: 0.3 });
  M(lathe([[0.2, 0], [0.2, 0.1], [0.15, 0.16], [0.15, 0.3], [0.11, 0.42], [0.09, 0.62], [0.11, 0.66], [0.07, 0.7]], 24), iron, [0, 0, 0], [0, 0, 0], L);
  M(new THREE.CylinderGeometry(0.055, 0.07, 3.6, 12), iron, [0, 2.45, 0], [0, 0, 0], L);
  for (const y of [1.0, 4.15]) M(new THREE.TorusGeometry(0.075, 0.02, 6, 16), brass, [0, y, 0], [Math.PI / 2, 0, 0], L);
  const arm = new THREE.CatmullRomCurve3([[0, 4.1, 0], [0, 4.45, 0.15 * face], [0, 4.5, 0.6 * face], [0, 4.4, 0.85 * face]].map(V));
  M(new THREE.TubeGeometry(arm, 24, 0.03, 8), iron, [0, 0, 0], [0, 0, 0], L);
  M(new THREE.TorusGeometry(0.1, 0.015, 6, 20, Math.PI * 1.5), iron, [0, 4.25, 0.2 * face], [0, Math.PI / 2, 0], L);
  const lant = new THREE.Group(); lant.position.set(0, 4.05, 0.85 * face); L.add(lant);
  M(lathe([[0.001, 0.36], [0.2, 0.3], [0.24, 0.26], [0.001, 0.26]], 6), iron, [0, 0, 0], [0, 0, 0], lant);
  M(new THREE.SphereGeometry(0.035, 8, 6), brass, [0, 0.38, 0], [0, 0, 0], lant);
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#f4ecd8', emissive: '#ffcf80', emissiveIntensity: 0, roughness: 0.15, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  M(lathe([[0.1, -0.06], [0.19, 0.24], [0.17, 0.26]], 6), glassM, [0, 0, 0], [0, 0, 0], lant);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; M(new THREE.BoxGeometry(0.012, 0.32, 0.012), iron, [Math.cos(a) * 0.145, 0.1, Math.sin(a) * 0.145], [Math.sin(a) * 0.27, 0, -Math.cos(a) * 0.27], lant); }
  M(lathe([[0.1, -0.06], [0.06, -0.14], [0.001, -0.16]], 6), iron, [0, 0, 0], [0, 0, 0], lant);
  const pl = lamp(lant, [0, 0.08, 0], { color: '#ffc87a', k: 18, dist: 14, bulb: 0.05, glowK: 10 });
  SW.lamps.push({ pl, glassM });
}

function tree(g, x, z, r, season) {
  const T = new THREE.Group(); T.position.set(x, 0.15, z); g.add(T); const bark = MAT.matte('#4e3c30', 0.95);
  M(new THREE.CylinderGeometry(0.08, 0.15, 2.6, 12), bark, [0, 1.3, 0], [0, 0, (r() - 0.5) * 0.06], T);
  const tips = [];
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + r(), L = 0.7 + r() * 0.5, c = new THREE.CatmullRomCurve3([[0, 1.9 + i * 0.2, 0], [Math.cos(a) * L * 0.45, 2.5 + i * 0.2, Math.sin(a) * L * 0.45], [Math.cos(a) * L, 2.9 + i * 0.25, Math.sin(a) * L]].map(V));
    M(new THREE.TubeGeometry(c, 12, 0.05 - i * 0.005, 6), bark, [0, 0, 0], [0, 0, 0], T); tips.push([Math.cos(a) * L, 2.9 + i * 0.25, Math.sin(a) * L]); }
  const PALS = { summer: ['#3f6e2c', '#5a8a36', '#79a446'], autumn: ['#c8641e', '#e0952a', '#f2c040'], spring: ['#5a9a3a', '#86c052', '#b8dc78'] };
  const [dk, md, lt] = (PALS[season] ?? PALS.summer).map(c => new THREE.Color(c)), cd = new THREE.Color(), leafM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const clumps = [...tips, [0, 3.6, 0], [0, 4.3, 0], [0.4, 3.9, 0.3], [-0.5, 3.8, -0.2]];
  for (let i = 0; i < clumps.length + 10; i++) { const base = clumps[i % clumps.length], s = 0.45 + r() * 0.4;
    const p = [base[0] + (r() - 0.5) * 0.7, base[1] + (r() - 0.3) * 0.6, base[2] + (r() - 0.5) * 0.7];
    let geo = new THREE.IcosahedronGeometry(s, 4); geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); geo = mergeVertices(geo); const P = geo.attributes.position, col = [];
    for (let k = 0; k < P.count; k++) { const v = new THREE.Vector3().fromBufferAttribute(P, k), n = v.clone().normalize();
      const bump = 1 + 0.16 * Math.sin(n.x * 11 + i) * Math.sin(n.y * 9 + n.z * 7) + 0.07 * Math.sin(n.x * 29 + n.z * 31 + i * 3); v.multiplyScalar(bump); P.setXYZ(k, v.x, v.y, v.z);
      const up = n.y * 0.5 + 0.5, h = (p[1] + v.y - 2.6) / 2.2, k2 = Math.min(1, Math.max(0, up * 0.7 + h * 0.4 + (bump - 1) * 1.5));
      cd.copy(dk).lerp(md, Math.min(1, k2 * 1.6)).lerp(lt, Math.max(0, k2 * 1.6 - 0.8)); col.push(cd.r, cd.g, cd.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    M(geo, leafM, p, [r(), r(), r()], T); }
  const gr = canvasTex(128, 128, (c) => { c.fillStyle = '#2a2a2c'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#141416'; c.lineWidth = 5; for (let k = 8; k < 64; k += 12) { c.beginPath(); c.arc(64, 64, k, 0, 7); c.stroke(); } });
  M(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshStandardMaterial({ map: gr, metalness: 0.5, roughness: 0.6 }), [0, 0.005, 0], [-Math.PI / 2, 0, 0], T);
  return T;
}

// soot and rain: dark band at the foot of the wall, streaks under every sill and the cornice, a few damp patches
function grime(w, h, wins, r) {
  return canvasTex(Math.round(w * 48), Math.round(h * 48), (c, W, H) => { const s = W / w;
    const gd = c.createLinearGradient(0, H, 0, H - 1.4 * s); gd.addColorStop(0, 'rgba(30,22,16,0.55)'); gd.addColorStop(1, 'rgba(30,22,16,0)'); c.fillStyle = gd; c.fillRect(0, 0, W, H);
    const st = (x, y, len, wd, a) => { const g2 = c.createLinearGradient(0, y, 0, y + len); g2.addColorStop(0, `rgba(28,24,20,${a})`); g2.addColorStop(1, 'rgba(28,24,20,0)'); c.fillStyle = g2; c.fillRect(x - wd / 2, y, wd, len); };
    for (const [wx, wy] of wins) for (let k = 0; k < 4; k++) st((wx + (r() - 0.5) * 0.9) * s, (h - wy + 0.84) * s, (0.4 + r() * 0.9) * s, (0.04 + r() * 0.1) * s, 0.18 + r() * 0.2);
    for (let k = 0; k < w * 3; k++) st(r() * W, 0.5 * s, (0.5 + r() * 1.8) * s, (0.05 + r() * 0.2) * s, 0.1 + r() * 0.15);
    for (let k = 0; k < 5; k++) { const x = r() * W, y = H - r() * 2 * s, rr = (0.3 + r() * 0.6) * s, g3 = c.createRadialGradient(x, y, 1, x, y, rr); g3.addColorStop(0, 'rgba(40,36,28,0.22)'); g3.addColorStop(1, 'rgba(40,36,28,0)'); c.fillStyle = g3; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); } });
}

export function facade(x0, w, h, side, col, r, shop, SW) {
  const g = new THREE.Group(); const zf = side * 6.6, face = -side, rot = side > 0 ? Math.PI : 0, kind = r() < 0.45 ? 'brick' : 'stucco';
  const wall = surface(kind, { color: col, rep: [w / 3, h / 3], bump: kind === 'brick' ? 4 : 2, seed: Math.floor(r() * 99) });
  const trim = MAT.matte(r() < 0.5 ? '#f2ede2' : '#e8dcc4', 0.7);
  M(new THREE.BoxGeometry(w - 0.04, h, 4), wall, [x0 + w / 2, h / 2, zf + side * 2], [0, 0, 0], g);
  for (const px of [x0 + 0.18, x0 + w - 0.18]) M(new THREE.BoxGeometry(0.32, h - 0.4, 0.14), trim, [px, h / 2 - 0.2, zf + face * 0.05], [0, 0, 0], g);
  M(new THREE.BoxGeometry(w, 0.22, 0.22), trim, [x0 + w / 2, 3.25, zf + face * 0.08], [0, 0, 0], g);
  M(new THREE.BoxGeometry(w + 0.1, 0.3, 0.42), trim, [x0 + w / 2, h - 0.25, zf + face * 0.16], [0, 0, 0], g);
  for (let dx = 0.2; dx < w - 0.1; dx += 0.3) M(new THREE.BoxGeometry(0.12, 0.1, 0.12), trim, [x0 + dx, h - 0.45, zf + face * 0.08], [0, 0, 0], g);
  M(new THREE.BoxGeometry(w, 0.7, 0.25), wall, [x0 + w / 2, h + 0.35, zf + side * 0.05], [0, 0, 0], g);
  M(new THREE.BoxGeometry(w - 0.04, 0.5, 3.6), MAT.matte('#5a4a44'), [x0 + w / 2, h + 0.2, zf + side * 2.2], [0, 0, 0], g);
  if (r() < 0.7) { const cx = x0 + w * (0.25 + r() * 0.5); M(new THREE.BoxGeometry(0.7, 1.4, 0.6), surface('brick', { color: '#a85a3a', rep: [0.4, 0.8], bump: 3 }), [cx, h + 0.9, zf + side * 1.6], [0, 0, 0], g);
    for (const dx of [-0.15, 0.15]) M(new THREE.CylinderGeometry(0.08, 0.1, 0.35, 10), MAT.matte('#b0603a'), [cx + dx, h + 1.75, zf + side * 1.6], [0, 0, 0], g); }
  M(new THREE.CylinderGeometry(0.045, 0.045, h, 8), MAT.paint('#3a3a40'), [x0 + w - 0.42, h / 2, zf + face * 0.1], [0, 0, 0], g);
  const WINS = [], shut = kind === 'stucco' && r() < 0.6 ? MAT.paint(['#2a5a3a', '#3a5a8a', '#8a3a2a', '#e8dcc4'][Math.floor(r() * 4)], { r: 0.5 }) : null;
  const cols = Math.max(2, Math.floor((w - 0.6) / 1.5)), curtain = ['#d8b07a', '#c86a5a', '#8aa8c8', '#e8d8b0'][Math.floor(r() * 4)];
  for (let fl = 1; fl * 3 + 1.2 < h - 0.6; fl++) { const wy = fl * 3 + 1.0, balc = r() < 0.3;
    for (let c = 0; c < cols; c++) { const wx = x0 + 0.4 + (c + 0.5) * (w - 0.8) / cols;
      M(new THREE.BoxGeometry(1.0, 1.55, 0.1), trim, [wx, wy, zf + face * 0.03], [0, 0, 0], g); WINS.push([wx - x0, wy]);
      if (shut && !balc) for (const sx of [-1, 1]) { const sh = new THREE.Group(); sh.position.set(wx + sx * 0.72, wy, zf + face * 0.06); sh.rotation.y = sx * face * 0.25; g.add(sh);
        M(new THREE.BoxGeometry(0.42, 1.5, 0.04), shut, [0, 0, 0], [0, 0, 0], sh); for (let k = -5; k <= 5; k++) M(new THREE.BoxGeometry(0.36, 0.03, 0.03), shut, [0, k * 0.12, face * 0.03], [0.5, 0, 0], sh); }
      M(new THREE.BoxGeometry(1.1, 0.14, 0.1), trim, [wx, wy + 0.86, zf + face * 0.06], [0, 0, 0], g);
      const pane = M(new THREE.PlaneGeometry(0.82, 1.36), SW.day, [wx, wy, zf + face * 0.085], [0, rot, 0], g); SW.panes.push([pane, r() < 0.55]);
      M(new THREE.PlaneGeometry(0.34, 1.3), MAT.matte(curtain, 0.9), [wx - 0.22, wy, zf + face * 0.07], [0, rot, 0], g);
      M(new THREE.BoxGeometry(0.03, 1.36, 0.03), trim, [wx, wy, zf + face * 0.1], [0, 0, 0], g); M(new THREE.BoxGeometry(0.82, 0.03, 0.03), trim, [wx, wy + 0.2, zf + face * 0.1], [0, 0, 0], g);
      M(new THREE.BoxGeometry(1.15, 0.07, 0.24), trim, [wx, wy - 0.8, zf + face * 0.12], [0, 0, 0], g);
      if (!balc && r() < 0.3) { M(new THREE.BoxGeometry(0.9, 0.18, 0.2), MAT.matte('#8a4a2a'), [wx, wy - 0.68, zf + face * 0.22], [0, 0, 0], g);
        for (let k = 0; k < 5; k++) M(new THREE.SphereGeometry(0.07, 8, 6), MAT.matte(['#e8402a', '#f4c43a', '#e86aa0'][k % 3], 0.6), [wx - 0.36 + k * 0.18, wy - 0.56, zf + face * 0.24], [0, 0, 0], g); } }
    if (balc) { const bw = Math.min(w - 1, 3.2), bx = x0 + w / 2; M(new THREE.BoxGeometry(bw, 0.12, 0.8), trim, [bx, wy - 0.85, zf + face * 0.4], [0, 0, 0], g);
      const iron = MAT.paint('#1c2a2a', { r: 0.5 }); M(new THREE.BoxGeometry(bw, 0.04, 0.04), iron, [bx, wy - 0.05, zf + face * 0.78], [0, 0, 0], g);
      for (let dx = -bw / 2; dx <= bw / 2 + 0.01; dx += 0.12) M(new THREE.BoxGeometry(0.02, 0.75, 0.02), iron, [bx + dx, wy - 0.43, zf + face * 0.78], [0, 0, 0], g); } }
  { const gm = new THREE.MeshStandardMaterial({ map: grime(w, h, WINS, r), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
    const gp = M(new THREE.PlaneGeometry(w - 0.04, h), gm, [x0 + w / 2, h / 2, zf + face * 0.004], [0, rot, 0], g); gp.castShadow = false; gp.userData.noAO = true; }
  // ground floor shop
  const sw = w * 0.58, sx = x0 + 0.35 + sw / 2;
  const inside = canvasTex(256, 192, (c, W, H) => { c.fillStyle = '#5a4030'; c.fillRect(0, 0, W, H); c.fillStyle = '#7a5a40'; for (let y = 40; y < H; y += 50) c.fillRect(0, y, W, 8);
    for (let i = 0; i < 40; i++) { c.fillStyle = PAL[Math.floor(r() * PAL.length)]; const y = 40 + Math.floor(r() * 3) * 50; c.fillRect(r() * W, y - 10 - r() * 26, 10 + r() * 16, 10 + r() * 26); } });
  const inM = new THREE.MeshStandardMaterial({ map: inside, emissiveMap: inside, emissive: '#ffffff', emissiveIntensity: 0.15, roughness: 0.9 });
  M(new THREE.PlaneGeometry(sw, 2.0), inM, [sx, 1.4, zf + side * 0.6], [0, rot, 0], g); SW.shops.push(inM);
  M(new THREE.BoxGeometry(sw + 0.1, 2.15, 0.6), MAT.matte('#1e1a18', 0.8, { x: { side: THREE.BackSide } }), [sx, 1.4, zf + side * 0.3], [0, 0, 0], g);
  M(new THREE.PlaneGeometry(sw, 2.0), MAT.glass('#a8c0d0', { op: 0.18, env: 2.2 }), [sx, 1.4, zf + face * 0.02], [0, rot, 0], g);
  const fcol = MAT.paint(['#2a4a3a', '#5a1e1e', '#1e2a4a', '#3a2a1a'][Math.floor(r() * 4)], { r: 0.35 });
  for (const fx of [sx - sw / 2, sx + sw / 2]) M(new THREE.BoxGeometry(0.12, 2.2, 0.14), fcol, [fx, 1.4, zf + face * 0.04], [0, 0, 0], g);
  M(new THREE.BoxGeometry(sw + 0.24, 0.5, 0.14), fcol, [sx, 0.25, zf + face * 0.04], [0, 0, 0], g);
  const dx = x0 + w - 1.0; M(new THREE.BoxGeometry(1.1, 2.5, 0.12), fcol, [dx, 1.25, zf + face * 0.03], [0, 0, 0], g);
  M(new THREE.PlaneGeometry(0.7, 1.2), MAT.glass('#26344a', { env: 2 }), [dx, 1.75, zf + face * 0.1], [0, rot, 0], g);
  M(new THREE.SphereGeometry(0.04, 10, 8), MAT.brass(), [dx - 0.38, 1.15, zf + face * 0.12], [0, 0, 0], g);
  M(new THREE.BoxGeometry(1.3, 0.12, 0.5), MAT.matte('#9a948a'), [dx, 0.06, zf + face * 0.25], [0, 0, 0], g);
  if (shop) { const t = canvasTex(1024, 160, (c, W, H) => { c.fillStyle = '#1e2a3a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#d8b060'; c.lineWidth = 8; c.strokeRect(10, 10, W - 20, H - 20);
      c.fillStyle = '#ffe9b0'; c.font = '900 96px SF, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(shop, W / 2, H / 2 + 4); });
    M(new THREE.BoxGeometry(w - 0.5, 0.6, 0.12), fcol, [x0 + w / 2, 2.9, zf + face * 0.08], [0, 0, 0], g);
    M(new THREE.PlaneGeometry(w - 0.7, 0.5), SW.sign(t), [x0 + w / 2, 2.9, zf + face * 0.145], [0, rot, 0], g); }
  const stripe = r() < 0.5 ? ['#d8402a', '#f4efe2'] : r() < 0.5 ? ['#2a6a4a', '#f4efe2'] : ['#2a4a8a', '#f4efe2'];
  const aw = canvasTex(512, 160, (c, W, H) => { for (let i = 0; i < 12; i++) { c.fillStyle = stripe[i % 2]; c.fillRect(i * W / 12, 0, W / 12, H * 0.8); } c.fillStyle = stripe[0];
    for (let i = 0; i < 12; i++) { c.beginPath(); c.arc((i + 0.5) * W / 12, H * 0.8, W / 24, 0, Math.PI); c.fill(); } });
  const awn = new THREE.Group(); awn.position.set(sx, 2.75, zf + face * 0.02); g.add(awn);
  const tilt = 0.95, ap = M(new THREE.PlaneGeometry(sw + 0.3, 1.25), new THREE.MeshStandardMaterial({ map: aw, roughness: 0.85, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 }), [0, -0.3, face * 0.55], [side > 0 ? tilt : -tilt, rot, 0], awn);
  ap.rotation.order = 'YXZ';
  if (r() < 0.6) for (const px of [dx - 0.85, dx + 0.75]) { M(lathe([[0.001, 0], [0.18, 0], [0.24, 0.45], [0.26, 0.48]], 20), MAT.matte('#b0603a'), [px, 0.15, zf + face * 0.35], [0, 0, 0], g);
    M(new THREE.IcosahedronGeometry(0.3, 1), MAT.matte('#4a7a34'), [px, 0.85, zf + face * 0.35], [0, 0, 0], g); }
  return g;
}

export function street(scene, o = {}) {
  const r = rndf((o.seed ?? 3) * 7919), pal = o.palette ?? PAL, L = o.len ?? 110, x0 = -L / 2, wet = !!o.wet;
  const g = new THREE.Group(); scene.add(g);
  const SW = { day: MAT.glass('#26344a', { env: 2.2 }), lit: MAT.glow('#ffcf7a', 2.2), panes: [], shops: [], signs: [], lamps: [], cars: [],
    sign(t) { const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color(0.12, 0.12, 0.12), roughness: 0.5 }); this.signs.push(m); return m; } };
  // road
  const road = asphalt([(L + 60) / 6, 7 / 6], wet, o.seed ?? 3); M(new THREE.PlaneGeometry(L + 60, 7), road, [0, 0, 0], [-Math.PI / 2, 0, 0], g);
  const paintM = MAT.matte('#efe9d8', 0.6);
  for (let x = x0; x < -x0; x += 4.5) M(new THREE.PlaneGeometry(2.4, 0.12), paintM, [x, 0.004, 0], [-Math.PI / 2, 0, 0], g);
  for (const z of [-3.15, 3.15]) M(new THREE.PlaneGeometry(L + 60, 0.1), paintM, [0, 0.004, z], [-Math.PI / 2, 0, 0], g);
  for (let i = 0; i < 9; i++) M(new THREE.PlaneGeometry(0.5, 6.0), paintM, [8 + i * 0.95, 0.005, 0], [-Math.PI / 2, 0, 0], g);
  const mh = canvasTex(256, 256, (c) => { c.fillStyle = '#2c2c30'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.strokeStyle = '#4a4a50'; c.lineWidth = 10; for (let k = 20; k < 120; k += 22) { c.beginPath(); c.arc(128, 128, k, 0, 7); c.stroke(); } c.fillStyle = '#5a5a60'; c.font = '900 34px SF'; c.textAlign = 'center'; c.fillText('WATER', 128, 140); });
  for (const x of [-14, 22, -36]) M(new THREE.CircleGeometry(0.4, 32), new THREE.MeshStandardMaterial({ map: mh, metalness: 0.6, roughness: 0.5, transparent: true }), [x, 0.006, 1.2], [-Math.PI / 2, 0, 0], g);
  // curbs, pavements
  const granite = surface('slabs', { color: '#b4aea4', rep: [(L + 60) / 1.0, 0.3], bump: 2, seed: 9 });
  for (const s of [1, -1]) {
    M(new THREE.BoxGeometry(L + 60, 0.16, 0.3), granite, [0, 0.08, s * 3.65], [0, 0, 0], g);
    M(new THREE.BoxGeometry(L + 60, 0.15, 3.1), surface('tiles', { color: s > 0 ? '#bcb4a6' : '#c4b8a4', rep: [(L + 60) / 0.9, 3.1 / 0.9], bump: 2.5, seed: 5 + s }), [0, 0.075, s * 5.25], [0, 0, 0], g);
    for (let x = x0 + 5; x < -x0; x += 12) M(new THREE.BoxGeometry(0.6, 0.01, 0.25), MAT.metal('#2a2a2e', 0.5), [x, 0.006, s * 3.38], [0, 0, 0], g);
  }
  scatter(g, [x0, -3.4, -x0, 3.4], { n: 300, r: [0.006, 0.014], mat: MAT.matte('#2e2e34'), seed: 7 });
  // facades
  const SHOPS = o.shops ?? ['BAKERY', 'CAFE', 'BANK', 'BOOKS', 'PHARMACY', 'HARDWARE', 'FLOWERS', 'BARBER'];
  for (const s of [1, -1]) { let x = x0, k = s > 0 ? 3 : 0;
    while (x < -x0) { const w = 5 + Math.floor(r() * 4), h = 7.5 + Math.floor(r() * 3) * 3; g.add(facade(x, w, h, s, pal[Math.floor(r() * pal.length)], r, SHOPS[k++ % SHOPS.length], SW)); x += w; } }
  // lamps, trees, furniture
  for (let x = x0 + 6; x < -x0; x += 13) for (const s of [1, -1]) streetLamp(g, x + (s > 0 ? 6.5 : 0), s * 3.95, -s, SW);
  const TREES = [], TP = []; for (let x = x0 + 12; x < -x0; x += 13) for (const s of [1, -1]) { const tx = x + (s > 0 ? 3 : -3.5); TREES.push(tree(g, tx, s * 4.4, r, o.season)); TP.push([tx, s * 4.4]); }
  // weeds where nobody walks: wall feet, tree pits, curb joints
  const near = (x, z) => Math.abs(Math.abs(z) - 6.55) < 0.12 || Math.abs(Math.abs(z) - 3.82) < 0.05 || TP.some(([a, b]) => Math.hypot(x - a, z - b) < 0.55 && Math.hypot(x - a, z - b) > 0.18);
  const GR = grass(g, [x0, -6.65, -x0, 6.65], { n: 26000, h: [0.06, 0.26], w: 0.014, base: '#3e5a22', tip: '#a8b45a', keep: near, seed: 12 }); GR.position.y = 0.15;
  // fallen leaves along the gutters and under the trees
  { const LG = new THREE.PlaneGeometry(0.07, 0.05), LM = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), n = 2600, im = new THREE.InstancedMesh(LG, LM, n), d = new THREE.Object3D(), cl = new THREE.Color();
    const LC = o.season === 'autumn' ? ['#c8641e', '#e0952a', '#a8401a', '#f2c040'] : ['#7a8a3a', '#a8802a', '#5a6a2a', '#c09040'];
    for (let i = 0; i < n; i++) { let x, z; if (i % 2) { const [a, b] = TP[i % TP.length], an = r() * 6.28, rr = r() * 2.2; x = a + Math.cos(an) * rr; z = b + Math.sin(an) * rr; } else { x = x0 + r() * L; z = (r() < 0.5 ? -1 : 1) * (3.0 + r() * 0.45); }
      d.position.set(x, (Math.abs(z) > 3.65 ? 0.152 : 0.006) + r() * 0.002, z); d.rotation.set(-Math.PI / 2 + (r() - 0.5) * 0.4, 0, r() * 6.28); d.scale.setScalar(0.7 + r() * 0.7); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      im.setColorAt(i, cl.set(LC[Math.floor(r() * LC.length)])); }
    im.receiveShadow = true; g.add(im); }
  // wooden poles with crossarms and sagging wires over the far pavement, wires into the houses
  { const wood = MAT.matte('#5a4636', 0.9), wireM = MAT.matte('#141416', 0.6), poles = [];
    for (let x = x0 + 3; x < -x0; x += 22) { const P = new THREE.Group(); P.position.set(x, 0.15, -6.25); g.add(P); M(new THREE.CylinderGeometry(0.09, 0.12, 8.5, 10), wood, [0, 4.25, 0], [0, 0, 0], P);
      M(new THREE.BoxGeometry(0.1, 0.1, 1.6), wood, [0, 7.9, 0], [0, 0, 0], P); for (const z of [-0.7, -0.25, 0.25, 0.7]) M(lathe([[0.001, 0], [0.04, 0.02], [0.03, 0.12], [0.001, 0.13]], 10), MAT.glass('#4a8a6a'), [0, 7.95, z], [0, 0, 0], P);
      M(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 12), MAT.metal('#6a6e72', 0.5), [0, 6.9, 0.2], [0, 0, 0], P); poles.push(x); }
    const sag = (a, b, dip) => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - dip * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t)); }
      M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.008, 4), wireM, [0, 0, 0], [0, 0, 0], g).castShadow = false; };
    for (let i = 0; i < poles.length - 1; i++) for (const z of [-0.7, -0.25, 0.25, 0.7]) sag([poles[i], 8.2, -6.25 + z], [poles[i + 1], 8.2, -6.25 + z], 0.5 + Math.abs(z) * 0.2);
    for (let i = 0; i < poles.length; i++) { sag([poles[i], 8.2, -5.55], [poles[i] + 4, 6.4, -6.6], 0.2); sag([poles[i], 8.2, -5.55], [poles[i] - 3, 6.2, 6.6], 0.9); } }
  // wet night: real mirror puddles in the dips of the road
  const PUD = puddles(g, 40, 6.4, [0, 0, 0], { cover: 0.5, seed: 17, rep: 1.0, res: 0.5 }); PUD.visible = wet;
  const iron = MAT.paint('#1c2a2a', { r: 0.45, cr: 0.3 });
  for (let x = x0 + 9; x < -x0; x += 19) { const b = new THREE.Group(); b.position.set(x, 0.15, -6.0); g.add(b);
    for (let i = 0; i < 4; i++) M(new RoundedBoxGeometry(1.7, 0.04, 0.09, 1, 0.015), MAT.matte('#a8703e', 0.6), [0, 0.46, -0.16 + i * 0.1], [0, 0, 0], b);
    for (let i = 0; i < 3; i++) M(new RoundedBoxGeometry(1.7, 0.09, 0.035, 1, 0.012), MAT.matte('#a8703e', 0.6), [0, 0.62 + i * 0.12, -0.22 - i * 0.02], [-0.15, 0, 0], b);
    for (const sx of [-0.75, 0.75]) { M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0.2], [0, 0.45, 0.15], [0, 0.45, -0.2], [0, 0.9, -0.28]].map(V)), 16, 0.03, 6), iron, [sx, 0, 0], [0, 0, 0], b);
      M(new THREE.CylinderGeometry(0.02, 0.025, 0.45, 6), iron, [sx, 0.22, -0.2], [0, 0, 0], b); }
    M(lathe([[0.001, 0], [0.22, 0], [0.24, 0.75], [0.26, 0.8], [0.001, 0.82]], 20), MAT.paint('#2a5a3a', { r: 0.4 }), [x + 2.2, 0.15, -6.0], [0, 0, 0], g); }
  { const pb = new THREE.Group(); pb.position.set(-6, 0.15, -5.9); g.add(pb); const red = MAT.paint('#c81e1e', { r: 0.3 });
    M(lathe([[0.001, 0], [0.3, 0], [0.3, 0.15], [0.26, 0.2], [0.26, 1.3], [0.3, 1.35], [0.28, 1.45], [0.18, 1.55], [0.001, 1.58]], 32), red, [0, 0, 0], [0, 0, 0], pb);
    M(new THREE.BoxGeometry(0.3, 0.04, 0.05), MAT.matte('#1a1a1a'), [0, 1.15, 0.26], [0, 0, 0], pb); M(new THREE.BoxGeometry(0.2, 0.15, 0.02), MAT.matte('#f4efe2'), [0, 0.85, 0.265], [0, 0, 0], pb); }
  { const hy = new THREE.Group(); hy.position.set(3, 0.15, -3.95); g.add(hy); const red = MAT.paint('#d8302a', { r: 0.35 });
    M(lathe([[0.001, 0], [0.16, 0], [0.16, 0.06], [0.12, 0.1], [0.12, 0.55], [0.15, 0.6], [0.15, 0.66], [0.1, 0.7], [0.06, 0.82], [0.03, 0.86], [0.001, 0.86]], 24), red, [0, 0, 0], [0, 0, 0], hy);
    for (const a of [0, Math.PI]) M(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 12), MAT.brass(), [Math.cos(a) * 0.15, 0.45, Math.sin(a) * 0.15], [0, 0, Math.PI / 2], hy); }
  { const bk = new THREE.Group(); bk.position.set(-1.2, 0.15, -6.3); bk.rotation.y = 0.2; g.add(bk); const fr = MAT.paint(o.bike ?? '#2a7ab8', { r: 0.3 }), tyre = MAT.rubber('#1a1a1a'), ch = MAT.chrome();
    const bar = (a, b, rr, m) => M(new THREE.TubeGeometry(new THREE.LineCurve3(V(a), V(b)), 2, rr, 6), m, [0, 0, 0], [0, 0, 0], bk);
    for (const x of [-0.52, 0.52]) { M(new THREE.TorusGeometry(0.33, 0.025, 8, 40), tyre, [x, 0.35, 0], [0, 0, 0], bk); M(new THREE.TorusGeometry(0.3, 0.008, 6, 40), ch, [x, 0.35, 0], [0, 0, 0], bk);
      for (let k = 0; k < 12; k++) M(new THREE.BoxGeometry(0.003, 0.6, 0.003), ch, [x, 0.35, 0], [0, 0, k / 12 * Math.PI], bk); }
    const fp = [[-0.52, 0.35, 0], [-0.05, 0.38, 0], [0.38, 0.78, 0], [-0.12, 0.8, 0], [-0.05, 0.38, 0]]; for (let i = 0; i < fp.length - 1; i++) bar(fp[i], fp[i + 1], 0.02, fr);
    bar([-0.52, 0.35, 0], [-0.12, 0.8, 0], 0.016, fr); bar([0.52, 0.35, 0], [0.4, 0.92, 0], 0.018, fr); bar([-0.12, 0.8, 0], [-0.14, 0.86, 0], 0.012, ch);
    M(new THREE.CapsuleGeometry(0.015, 0.42, 4, 8), ch, [0.4, 0.95, 0], [Math.PI / 2, 0, 0], bk); M(new RoundedBoxGeometry(0.22, 0.05, 0.1, 2, 0.02), MAT.matte('#3a2a1e'), [-0.14, 0.88, 0], [0, 0, 0], bk);
    M(lathe([[0.001, 0], [0.12, 0.02], [0.16, 0.14], [0.001, 0.14]], 16), MAT.matte('#8a6a3a', 0.8), [0.55, 0.98, 0], [0, 0, 0], bk); }
  { const sg = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#1e4a8a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f4f1ea'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#f4f1ea'; c.font = '900 64px SF'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.streetName ?? 'MAPLE ST', w / 2, h / 2 + 3); });
    M(new THREE.CylinderGeometry(0.04, 0.04, 3, 8), iron, [12.5, 1.65, -3.95], [0, 0, 0], g); M(new THREE.BoxGeometry(1.1, 0.28, 0.03), new THREE.MeshStandardMaterial({ map: sg, roughness: 0.4 }), [12.5, 3.0, -3.95], [0, 0, 0], g); }
  for (let x = 4.5; x < 16; x += 1.6) if (x < 7.6 || x > 16) M(lathe([[0.001, 0], [0.09, 0], [0.09, 0.75], [0.06, 0.85], [0.001, 0.88]], 16), iron, [x, 0.15, -3.95], [0, 0, 0], g);
  { const tl = new THREE.Group(); tl.position.set(7.3, 0.15, -3.95); g.add(tl); const tg = MAT.paint('#2a2a2e', { r: 0.4 });
    M(new THREE.CylinderGeometry(0.07, 0.09, 3.3, 12), tg, [0, 1.65, 0], [0, 0, 0], tl); M(new RoundedBoxGeometry(0.36, 1.0, 0.3, 3, 0.07), tg, [0, 3.5, 0], [0, 0, 0], tl);
    ['#ff3a2a', '#ffb02a', '#3aff6a'].forEach((c, i) => { M(new THREE.CircleGeometry(0.1, 24), MAT.glow(c, i === 2 ? 5 : 0.2), [0, 3.82 - i * 0.31, 0.16], [0, 0, 0], tl);
      M(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 20, 1, true, -Math.PI / 2, Math.PI), tg, [0, 3.86 - i * 0.31, 0.2], [Math.PI / 2, 0, 0], tl); }); }
  { const bs = new THREE.Group(); bs.position.set(-18, 0.15, -5.6); g.add(bs); const fr = MAT.paint('#2a3a5a', { r: 0.35 });
    M(new RoundedBoxGeometry(3.2, 0.1, 1.4, 2, 0.03), fr, [0, 2.55, 0], [0, 0, 0], bs); M(new THREE.PlaneGeometry(3.0, 2.3), MAT.glass('#a8c0d0', { op: 0.28, env: 2 }), [0, 1.3, -0.6], [0, 0, 0], bs);
    for (const sx of [-1.55, 1.55]) M(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), MAT.chrome(), [sx, 1.25, 0.55], [0, 0, 0], bs);
    const ad = canvasTex(256, 384, (c, w, h) => { const gd = c.createLinearGradient(0, 0, 0, h); gd.addColorStop(0, '#ffb03a'); gd.addColorStop(1, '#e8402a'); c.fillStyle = gd; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 56px SF'; c.textAlign = 'center'; c.fillText('SUMMER', w / 2, 120); c.fillText('SALE', w / 2, 190); c.beginPath(); c.arc(w / 2, 290, 50, 0, 7); c.fill(); });
    const adM = new THREE.MeshStandardMaterial({ map: ad, emissiveMap: ad, emissive: '#ffffff', emissiveIntensity: 0.2, roughness: 0.4 }); M(new THREE.PlaneGeometry(1.0, 1.5), adM, [1.0, 1.3, -0.58], [0, 0, 0], bs); SW.shops.push(adM);
    M(new THREE.BoxGeometry(2.0, 0.06, 0.35), MAT.matte('#a8703e'), [-0.4, 0.48, -0.35], [0, 0, 0], bs); }
  // parked cars: ready models (models/catalog.json) when they are downloaded, the code-built car otherwise.
  // Loading is async: await S.ready before F.run.
  const CARS = o.carColors ?? ['#8a1e22', '#2a5a3a', null, '#c8302a', '#e8e2d0', '#3a5a8a', '#6a4a8a', '#d89a2a'];
  const KINDS = o.carModels ?? ['car_fairheaven', 'car_negotiator', 'car_canyon_taxi', 'car_kiri'];
  const slots = []; for (let i = 0, x = x0 + 4; x < -x0 - 4; x += 8.5 + r() * 6, i++) { if (Math.abs(x - 11) < 6 || Math.abs(x) < 4) continue; slots.push([i, x, r() < 0.5 ? 1 : -1]); }
  const ready = Promise.all(slots.map(async ([i, x, sd]) => { let c;
      try { const id = KINDS[i % KINDS.length]; c = await model(id, { color: id === 'car_canyon_taxi' ? null : CARS[i % CARS.length] }); }
      catch (e) { c = car({ color: CARS[i % CARS.length] ?? '#e8c040', roof: '#f2ead8', seed: i + 1 }); }
      c.g.position.set(x, 0, sd * 2.5); if (sd < 0) c.g.rotation.y = Math.PI; g.add(c.g); SW.cars.push(c); if (NIGHT) c.lights(SW.cars.length % 3 === 0); }));
  // far ends: more town in haze, a spire; never a wall
  for (const sg of [-1, 1]) { const ex = sg * (L / 2 + 30);
    for (let k = 0; k < 6; k++) { const hh = 8 + r() * 14; M(new THREE.BoxGeometry(6 + r() * 4, hh, 6), MAT.matte(['#a8b0c0', '#b8b4c4', '#98a4b8'][k % 3], 1), [ex + sg * k * 7, hh / 2, (r() - 0.5) * 14], [0, 0, 0], g); }
    M(new THREE.ConeGeometry(1.6, 12, 8), MAT.matte('#8a94a8', 1), [ex + sg * 18, 24, -4], [0, 0, 0], g); M(new THREE.BoxGeometry(3.4, 18, 3.4), MAT.matte('#a0a8b8', 1), [ex + sg * 18, 9, -4], [0, 0, 0], g); }
  M(new THREE.PlaneGeometry(800, 800), MAT.matte('#6a7a5a', 1), [0, -0.05, 0], [-Math.PI / 2, 0, 0], g);
  const marks = { a: [-2, 0.15, -4.6], b: [0, 0.15, -4.6], c: [2, 0.15, -4.6], road: [0, 0, 0], zebra: [11.8, 0, 0], bench: [x0 + 9, 0.15, -5.6], camMaxZ: 6.3 };
  let NIGHT = null, WET = wet;
  const S = { g, marks, ground: 0.15, cars: SW.cars, ready,
    wet(b) { if (WET !== b) { WET = b; road.setWet(b); PUD.visible = b; } return S; }, haze: 0.07,
    night(b) { if (NIGHT === b) return S; NIGHT = b;
      SW.panes.forEach(([p, on]) => p.material = b && on ? SW.lit : SW.day); SW.shops.forEach(m => m.emissiveIntensity = b ? 1.3 : 0.15);
      SW.signs.forEach(m => m.emissive.setRGB(b ? 1.4 : 0.12, b ? 1.3 : 0.12, b ? 1.1 : 0.12));
      SW.lamps.forEach(({ pl, glassM }) => { pl.visible = b; pl.bulb.visible = b; glassM.emissiveIntensity = b ? 2.5 : 0; });
      SW.cars.forEach((c, i) => c.lights(b && i % 3 === 0)); return S; },
    update(t) { GR.tick(t); PUD.tick(t); TREES.forEach((tr, i) => tr.rotation.z = Math.sin(t * 0.8 + i) * 0.01); SW.lamps.forEach(({ pl }, i) => pl.intensity = 18 * (0.97 + 0.03 * Math.sin(t * 11 + i * 3))); } };
  return S.night(!!o.night);
}
