// Railway kit for the cinematic world: steam locomotive (single driver, lined livery), tender with coal and a water
// scoop, mail carriages, track with sleepers + ballast, water trough, water tower, signal, lamp posts.
// All along +x. Units: metres. Every builder returns a Group; animate with the returned handles.
import { THREE, MAT, M, surface, scatter, canvasTex, noiseTex, RoundedBoxGeometry } from '../cine.js';

const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const cylX = (r, len, seg = 40) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateZ(Math.PI / 2); return g; };

/** gold lining band around a cylinder along x */
function band(parent, x, r, mat, w = 0.035) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, w / 2, 8, 48), mat); t.rotation.y = Math.PI / 2; t.position.x = x; parent.add(t); return t; }

/** spoked wheel in the x-y plane (axis z). returns {g, spin} */
export function wheel(r, { color = '#2a2a2a', spokes = 14, rimMat, tyre = '#c9ccd2', w = 0.12 } = {}) {
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
  const paint = MAT.paint(color, { r: 0.45 }), steel = MAT.metal(tyre, 0.35);
  M(new THREE.TorusGeometry(r - 0.035, 0.05, 10, 56), steel, [0, 0, 0], [0, 0, 0], spin);              // tyre
  M(new THREE.TorusGeometry(r - 0.1, 0.035, 8, 56), rimMat ?? paint, [0, 0, 0], [0, 0, 0], spin);       // rim
  for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2; const s = M(new THREE.BoxGeometry(0.035, r - 0.12, 0.04), paint, [Math.cos(a) * (r - 0.12) / 2, Math.sin(a) * (r - 0.12) / 2, 0], [0, 0, a - Math.PI / 2], spin); s.scale.z = 1 + w; }
  M(new THREE.CylinderGeometry(r * 0.16, r * 0.18, w + 0.06, 24), paint, [0, 0, 0], [Math.PI / 2, 0, 0], spin);  // hub
  M(new THREE.CylinderGeometry(0.05, 0.05, w + 0.12, 12), steel, [0, 0, 0], [Math.PI / 2, 0, 0], spin);
  const crank = M(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 12), steel, [r * 0.42, 0, 0.08], [Math.PI / 2, 0, 0], spin);
  return { g, spin, crank };
}

/**
 * Steam locomotive with tender. o: { body (main paint), lining (gold), frame (red/black), wheel colour, number, name }
 * returns { g, wheels:[spin...], rods, smoke:[x,y,z] local chimney top, cabPos, scoop, lamp, tick(dist) }
 */
export function locomotive(o = {}) {
  const g = new THREE.Group();
  const body = MAT.paint(o.body ?? '#b3121c', { r: 0.32, cr: 0.05, x: { roughnessMap: noiseTex({ cells: 14, oct: 5, lo: 0.55, hi: 1.0, seed: o.seed ?? 3 }), clearcoatRoughness: 0.12 } }), black = MAT.paint('#1a1a1e', { r: 0.5, cr: 0.2 });
  const frame = MAT.paint(o.frame ?? '#6a1410', { r: 0.5, cr: 0.15 }), brass = MAT.brass({ r: 0.18 }), gold = MAT.metal('#e6b450', 0.25);
  const steel = MAT.metal('#c8ccd4', 0.25), copper = MAT.metal('#d07a4a', 0.25);
  const wcol = o.wheel ?? o.body ?? '#b3121c';
  // --- main frames + running board
  for (const z of [-0.55, 0.55]) M(new THREE.BoxGeometry(6.8, 0.42, 0.06), frame, [0.4, 0.95, z], [0, 0, 0], g);
  M(new RoundedBoxGeometry(7.0, 0.08, 2.1, 2, 0.02), black, [0.35, 1.22, 0], [0, 0, 0], g);
  for (const z of [-1.05, 1.05]) M(new THREE.BoxGeometry(7.0, 0.1, 0.03), gold, [0.35, 1.2, z], [0, 0, 0], g);
  // --- boiler + lining
  const BX0 = -1.4, BX1 = 2.5, BY = 2.05, BR = 0.66;
  M(cylX(BR, BX1 - BX0), body, [(BX0 + BX1) / 2, BY, 0], [0, 0, 0], g);
  for (const x of [BX0 + 0.05, -0.2, 1.1, BX1 - 0.05]) { band(g, x, BR + 0.005, gold, 0.05); band(g, x + 0.06, BR + 0.004, black, 0.025); }
  // smokebox + door + chimney
  M(cylX(BR + 0.03, 0.9), black, [BX1 + 0.45, BY, 0], [0, 0, 0], g);
  const door = M(new THREE.CylinderGeometry(0.55, 0.6, 0.08, 40), black, [BX1 + 0.92, BY, 0], [0, 0, Math.PI / 2], g);
  M(new THREE.TorusGeometry(0.58, 0.03, 8, 40), steel, [BX1 + 0.95, BY, 0], [0, Math.PI / 2, 0], g);
  for (const dy of [0.12, -0.12]) M(new THREE.BoxGeometry(0.04, 0.03, 0.5), steel, [BX1 + 0.97, BY + dy, 0], [0, 0, 0], g);
  M(new THREE.SphereGeometry(0.06, 12, 8), brass, [BX1 + 0.99, BY, 0], [0, 0, 0], g);
  M(lathe([[0.2, 0], [0.19, 0.75], [0.22, 0.85], [0.3, 0.95], [0.28, 1.02], [0.2, 1.02], [0.19, 0.9]]), black, [BX1 + 0.4, BY + 0.55, 0], [0, 0, 0], g);
  M(lathe([[0.22, 0], [0.31, 0.08], [0.3, 0.16], [0.21, 0.16]]), copper, [BX1 + 0.4, BY + 1.43, 0], [0, 0, 0], g);
  // dome + safety valve + whistle
  M(lathe([[0.36, 0], [0.34, 0.25], [0.28, 0.42], [0.16, 0.52], [0, 0.56]]), brass, [0.65, BY + 0.55, 0], [0, 0, 0], g);
  M(lathe([[0.22, 0], [0.17, 0.12], [0.12, 0.35], [0.15, 0.42], [0.06, 0.44], [0, 0.44]]), brass, [-0.85, BY + 0.6, 0], [0, 0, 0], g);
  M(lathe([[0.04, 0], [0.04, 0.12], [0.07, 0.14], [0.06, 0.32], [0, 0.34]], 16), brass, [-1.25, BY + 0.62, 0.18], [0, 0, 0], g);
  // handrails
  for (const z of [-0.74, 0.74]) { M(new THREE.CapsuleGeometry(0.015, 3.8, 4, 8), steel, [0.55, BY + 0.25, z], [0, 0, Math.PI / 2], g); }
  // --- big single driver + splasher, leading + trailing wheels
  const R1 = 1.0, R2 = 0.5;
  const wheels = [];
  const addW = (x, r, z, sp) => { const w = wheel(r, { color: wcol, spokes: sp }); w.g.position.set(x, r + 0.02, z); if (z < 0) w.g.rotation.y = Math.PI; g.add(w.g); wheels.push({ ...w, r }); return w; };
  const drv = [addW(0.2, R1, 0.78, 18), addW(0.2, R1, -0.78, 18)];
  for (const x of [2.6, 1.6]) for (const z of [0.78, -0.78]) addW(x, R2, z, 10);
  for (const z of [0.78, -0.78]) addW(-1.9, R2 + 0.05, z, 10);
  for (const z of [0.86, -0.86]) {
    const sp = M(new THREE.CylinderGeometry(R1 + 0.1, R1 + 0.1, 0.22, 48, 1, true, Math.PI / 2 - 1.25, 2.5), body, [0.2, R1 + 0.02, z], [Math.PI / 2, 0, 0], g);
    { const sh = new THREE.Shape(); sh.absarc(0, 0, R1 + 0.1, 0.32, Math.PI - 0.32, false); sh.absarc(0, 0, R1 - 0.02, Math.PI - 0.32, 0.32, true); const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false, curveSegments: 48 }); M(fg, body, [0.2, R1 + 0.02, z + Math.sign(z) * 0.1 - 0.01], [0, 0, 0], g); }
    const ring = M(new THREE.TorusGeometry(R1 + 0.1, 0.022, 8, 48, Math.PI - 0.64), gold, [0.2, R1 + 0.02, z + Math.sign(z) * 0.11], [0, 0, 0.32], g);
    // name plate on the splasher
    if (o.name) { const t = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#3a2a14'; x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, 10); x.fill(); x.strokeStyle = '#e6b450'; x.lineWidth = 5; x.stroke(); x.fillStyle = '#f2d27a'; x.font = '900 38px SF'; x.textAlign = 'center'; x.fillText(o.name, w / 2, 45); });
      const pl = M(new THREE.PlaneGeometry(0.7, 0.18), new THREE.MeshStandardMaterial({ map: t, metalness: 0.5, roughness: 0.35 }), [0.2, R1 + 0.6, z + Math.sign(z) * 0.105], [0, z < 0 ? Math.PI : 0, 0], g); pl.castShadow = false; }
  }
  // cylinders + coupling rod (animated)
  for (const z of [0.82, -0.82]) { M(cylX(0.24, 0.8), body, [2.35, 0.95, z], [0, 0, 0], g); band(g, 2.0, 0.245, gold, 0.03); }
  const rods = [0.92, -0.92].map(z => { const r = M(new THREE.BoxGeometry(2.0, 0.07, 0.04), steel, [1.2, 1.0, z], [0, 0, 0], g); return r; });
  // --- buffer beam, buffers, lamps
  M(new RoundedBoxGeometry(0.2, 0.42, 2.2, 2, 0.03), frame, [3.8, 0.95, 0], [0, 0, 0], g);
  for (const z of [-0.75, 0.75]) { M(new THREE.CylinderGeometry(0.1, 0.12, 0.42, 16), black, [4.05, 0.95, z], [0, 0, Math.PI / 2], g); M(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 24), steel, [4.28, 0.95, z], [0, 0, Math.PI / 2], g); }
  M(new THREE.ConeGeometry(0.7, 0.55, 4, 1, true), MAT.metal('#4a4a50', 0.5, { x: { side: THREE.DoubleSide } }), [4.0, 0.45, 0], [0, Math.PI / 4, Math.PI / 2], g); // cowcatcher-ish guard
  const lamps = [];
  for (const z of [-0.55, 0.55]) { const L = new THREE.Group(); L.position.set(3.85, 1.42, z); g.add(L); M(new RoundedBoxGeometry(0.2, 0.26, 0.2, 2, 0.03), black, [0, 0, 0], [0, 0, 0], L); M(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 20), MAT.glow('#ffe3a6', 6), [0.11, 0, 0], [0, 0, Math.PI / 2], L).castShadow = false; lamps.push(L); }
  // number plate on the smokebox door
  { const t = canvasTex(128, 64, (x, w, h) => { x.fillStyle = '#1a1a1e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e6b450'; x.lineWidth = 6; x.strokeRect(4, 4, w - 8, h - 8); x.fillStyle = '#f2d27a'; x.font = '900 40px SF'; x.textAlign = 'center'; x.fillText(o.number ?? '1', w / 2, 46); });
    M(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshStandardMaterial({ map: t, metalness: 0.5, roughness: 0.3 }), [BX1 + 0.97, BY + 0.32, 0], [0, Math.PI / 2, 0], g).castShadow = false; }
  // --- cab: side sheets with round spectacle windows, curved roof, open back
  const CX = -2.05; const cab = new THREE.Group(); cab.position.set(CX, 1.25, 0); g.add(cab);
  // side sheet: waist-high plate, a front pillar to the roof, a top rail; the big opening shows the crew from the waist up
  const side = new THREE.Shape(); side.moveTo(-0.6, 0); side.lineTo(0.62, 0); side.lineTo(0.62, 2.05); side.lineTo(-0.6, 2.05); side.lineTo(-0.6, 1.85); side.lineTo(0.28, 1.85); side.lineTo(0.28, 1.15); side.quadraticCurveTo(0.28, 1.0, 0.13, 1.0); side.lineTo(-0.6, 1.0); side.closePath();
  const sideG = new THREE.ExtrudeGeometry(side, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
  for (const z of [1.02, -1.07]) M(sideG, body, [0, 0, z], [0, 0, 0], cab);
  const front = new THREE.Shape(); front.moveTo(-1.08, 0); front.lineTo(1.08, 0); front.lineTo(1.08, 1.75); front.quadraticCurveTo(0, 2.15, -1.08, 1.75); front.closePath();
  for (const s of [-1, 1]) { const h = new THREE.Path(); h.absarc(s * 0.55, 1.45, 0.2, 0, Math.PI * 2, true); front.holes.push(h); }
  M(new THREE.ExtrudeGeometry(front, { depth: 0.06, bevelEnabled: false, curveSegments: 24 }), body, [0.6, 0, 0], [0, -Math.PI / 2, 0], cab);
  for (const s of [-1, 1]) { M(new THREE.TorusGeometry(0.2, 0.03, 8, 32), brass, [0.63, 1.45, s * 0.55], [0, Math.PI / 2, 0], cab); M(new THREE.CircleGeometry(0.2, 32), MAT.glass('#2a3242', { env: 1.5 }), [0.61, 1.45, s * 0.55], [0, Math.PI / 2, 0], cab); }
  const arcX = (r, len, half) => { const gg = new THREE.CylinderGeometry(r, r, len, 48, 1, false, Math.PI / 2 - half, half * 2); gg.rotateZ(Math.PI / 2); return gg; };
  M(arcX(2.4, 1.45, 0.48), MAT.paint('#1a1a1e', { r: 0.6, x: { side: THREE.DoubleSide } }), [0, 2.17 - 2.4, 0], [0, 0, 0], cab);
  // gold lining panels on the cab sides
  for (const z of [1.08, -1.13]) { const pts = [[-0.08, 0.15], [0.52, 0.15], [0.52, 1.9], [-0.08, 1.9], [-0.08, 0.15]].map(([x, y]) => new THREE.Vector3(x, y, z)); M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 40, 0.015, 6), gold, [0, 0, 0], [0, 0, 0], cab); }
  // firebox glow inside the cab + backhead with gauges
  M(new THREE.BoxGeometry(0.06, 1.2, 1.4), MAT.paint('#2a2a2e', { r: 0.6 }), [0.55, 0.8, 0], [0, 0, 0], cab);
  const fire = M(new THREE.PlaneGeometry(0.4, 0.3), MAT.glow('#ff7a2a', 6), [0.51, 0.55, 0], [0, -Math.PI / 2, 0], cab); fire.castShadow = false;
  for (const z of [-0.3, 0.3]) { M(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 24), brass, [0.5, 1.2, z], [0, 0, Math.PI / 2], cab); M(new THREE.CircleGeometry(0.075, 24), MAT.matte('#f4efe2', 0.4), [0.47, 1.2, z], [0, -Math.PI / 2, 0], cab); }
  const fireLight = new THREE.PointLight('#ff8a3a', 3, 3, 2); fireLight.position.set(0.2, 0.7, 0); cab.add(fireLight);
  // --- tender: tank with flared coal rails, coal heap, 6 wheels, water gauge, scoop underneath
  const T = new THREE.Group(); T.position.set(-4.4, 0, 0); g.add(T);
  const tank = M(new RoundedBoxGeometry(3.3, 1.45, 2.15, 3, 0.06), body, [0, 1.95, 0], [0, 0, 0], T);
  // x-ray view of the water tank: glass box with glowing edges and a water block whose height is the level
  const xg = new THREE.Group(); xg.visible = false; T.add(xg);
  M(new THREE.BoxGeometry(3.32, 1.47, 2.17), new THREE.MeshPhysicalMaterial({ color: '#bfefff', transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, emissive: '#3aa8ff', emissiveIntensity: 0.25, depthWrite: false }), [0, 1.95, 0], [0, 0, 0], xg).castShadow = false;
  { const em = MAT.glow('#9fe6ff', 3.2); const ex = [1.66, 0.735, 1.085];
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) { const ax = 3 - a - b; const len = ex[ax] * 2; const p = [0, 0, 0]; p[a] = s1 * ex[a]; p[b] = s2 * ex[b];
      const geo = new THREE.CylinderGeometry(0.02, 0.02, len, 6); if (ax === 0) geo.rotateZ(Math.PI / 2); if (ax === 2) geo.rotateX(Math.PI / 2); M(geo, em, [p[0], 1.95 + p[1], p[2]], [0, 0, 0], xg).castShadow = false; } }
  const wat = M(new THREE.BoxGeometry(3.22, 1, 2.07), new THREE.MeshStandardMaterial({ color: '#0a3a6a', emissive: '#2aa0ff', emissiveIntensity: 1.1, transparent: true, opacity: 0.82, roughness: 0.1, depthWrite: false }), [0, 1.3, 0], [0, 0, 0], xg); wat.castShadow = false;
  const xray = { g: xg, on(b) { xg.visible = b; tank.visible = !b; }, set(k) { k = Math.max(0.001, Math.min(1, k)); wat.scale.y = k * 1.37; wat.position.y = 1.25 + k * 1.37 / 2; } }; xray.set(0.5);
  M(new RoundedBoxGeometry(3.3, 0.36, 2.2, 2, 0.03), frame, [0, 1.06, 0], [0, 0, 0], T);
  for (const z of [1.1, -1.1]) { const pts = [[-1.5, 1.4], [1.5, 1.4], [1.5, 2.5], [-1.5, 2.5], [-1.5, 1.4]].map(([x, y]) => new THREE.Vector3(x, y, z)); M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 40, 0.018, 6), gold, [0, 0, 0], [0, 0, 0], T); }
  for (const z of [1.08, -1.08]) M(new THREE.BoxGeometry(3.3, 0.3, 0.05), body, [0, 2.82, z * 1.05], [z > 0 ? -0.35 : 0.35, 0, 0], T);
  const coal = scatter(T, [-1.5, -0.95, 1.2, 0.95], { n: 260, r: [0.08, 0.16], y: 2.6, mat: new THREE.MeshStandardMaterial({ color: '#1a1a20', roughness: 0.45, metalness: 0.3, flatShading: true }), seed: o.seed ?? 3 });
  coal.position.y = 0.05;
  for (const x of [-1.1, 0, 1.1]) for (const z of [0.78, -0.78]) { const w = wheel(0.5, { color: wcol, spokes: 10 }); w.g.position.set(x, 0.52, z); if (z < 0) w.g.rotation.y = Math.PI; T.add(w.g); wheels.push({ ...w, r: 0.5 }); }
  const scoop = new THREE.Group(); scoop.position.set(0.55, 0.62, 0); T.add(scoop);
  M(new RoundedBoxGeometry(0.62, 0.07, 0.62, 2, 0.02), MAT.paint('#e8b020', { r: 0.4 }), [0, -0.3, 0], [0, 0, 0.5], scoop); M(new THREE.BoxGeometry(0.08, 0.5, 0.6), MAT.paint('#e8b020', { r: 0.4 }), [0.22, -0.1, 0], [0, 0, 0.2], scoop);
  M(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12), MAT.paint('#e8b020', { r: 0.4 }), [0.2, 0, 0], [0, 0, 0.3], scoop);
  // water gauge glass on the tender side: level 0..1 animated through gauge.set(k)
  const gaugeG = new THREE.Group(); gaugeG.position.set(1.45, 2.0, 1.09); T.add(gaugeG);
  M(new THREE.CapsuleGeometry(0.06, 0.9, 6, 12), MAT.glass('#cfe6ff', { op: 0.35, env: 1.4 }), [0, 0, 0.02], [0, 0, 0], gaugeG).castShadow = false;
  const water = M(new THREE.CylinderGeometry(0.045, 0.045, 1, 12), MAT.glow('#6ac8ff', 0.5), [0, 0, 0.02], [0, 0, 0], gaugeG); water.castShadow = false;
  for (const y of [-0.5, 0.5]) M(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16), brass, [0, y, 0.02], [0, 0, 0], gaugeG);
  const gauge = { g: gaugeG, set(k) { k = Math.max(0.01, Math.min(1, k)); water.scale.y = k * 0.9; water.position.y = -0.45 + k * 0.45; } }; gauge.set(0.8);
  // rivet rows: tender tank edges, cab sheets, smokebox, buffer beam (instanced)
  { const pts = [];
    for (const z of [1.085, -1.085]) for (const y of [1.3, 2.6]) for (let x = -1.55; x <= 1.55; x += 0.16) pts.push([-4.4 + x, y + 0.0, z]);
    for (const z of [1.08, -1.08]) for (let y = 1.4; y < 3.2; y += 0.16) pts.push([CX + 0.6, y, z]);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) for (const dx of [0.02, 0.86]) pts.push([BX1 + dx, BY + Math.sin(a) * (BR + 0.04), Math.cos(a) * (BR + 0.04)]);
    for (let z = -1.0; z <= 1.0; z += 0.14) for (const y of [0.8, 1.1]) pts.push([3.91, y, z]);
    const rv = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), MAT.metal('#3a3a40', 0.4), pts.length); const ob = new THREE.Object3D();
    pts.forEach((p, i) => { ob.position.set(...p); ob.updateMatrix(); rv.setMatrixAt(i, ob.matrix); }); g.add(rv); }
  // couplings
  M(new THREE.BoxGeometry(0.5, 0.12, 0.12), steel, [-2.8, 1.05, 0], [0, 0, 0], g);
  const smoke = [BX1 + 0.4, BY + 1.6, 0];
  let cranks = drv.map(d => d.crank);
  return {
    g, wheels, smoke, cab, cabPos: [CX, 1.3, 0], tender: T, scoop, gauge, lamps, fire, fireLight, xray,
    /** roll the wheels and work the rods for distance d along x (metres) */
    tick(d) { for (const w of wheels) w.spin.rotation.z = -d / w.r; const a = -d / R1;
      rods.forEach((r, i) => { r.position.set(1.2 + Math.cos(a) * R1 * 0.42, 1.0 + Math.sin(a) * R1 * 0.42 - 0.0, r.position.z); }); },
  };
}

/** passenger / mail carriage. o: { color, lit, label } */
export function carriage(o = {}) {
  const g = new THREE.Group(); const body = MAT.paint(o.color ?? '#5a1a2a', { r: 0.4, cr: 0.08 }), black = MAT.paint('#1a1a1e', { r: 0.6 }), gold = MAT.metal('#e6b450', 0.3);
  M(new RoundedBoxGeometry(7.2, 2.0, 2.3, 3, 0.08), body, [0, 2.15, 0], [0, 0, 0], g);
  { const gg = new THREE.CylinderGeometry(1.6, 1.6, 7.4, 48, 1, false, Math.PI / 2 - 0.8, 1.6); gg.rotateZ(Math.PI / 2); M(gg, MAT.paint(o.roof ?? '#3a3a40', { r: 0.6, x: { side: THREE.DoubleSide } }), [0, 3.15 - 1.6 + 0.2, 0], [0, 0, 0], g); }
  for (const z of [1.16, -1.16]) {
    for (let i = 0; i < 6; i++) { const x = -2.8 + i * 1.12; M(new RoundedBoxGeometry(0.7, 0.62, 0.04, 2, 0.06), o.lit ? MAT.glow('#ffd58a', 2.2) : MAT.glass('#2a3040'), [x, 2.4, z], [0, 0, 0], g).castShadow = false; M(new THREE.BoxGeometry(0.78, 0.04, 0.03), gold, [x, 2.05, z], [0, 0, 0], g); }
    M(new THREE.BoxGeometry(7.1, 0.03, 0.03), gold, [0, 1.6, z * 1.003], [0, 0, 0], g);
  }
  if (o.label) { const t = canvasTex(512, 64, (x, w, h) => { x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, w, h); x.fillStyle = '#f2d27a'; x.font = '900 46px SF'; x.textAlign = 'center'; x.fillText(o.label, w / 2, 48); });
    for (const z of [1.17, -1.17]) M(new THREE.PlaneGeometry(2.6, 0.32), new THREE.MeshStandardMaterial({ map: t, transparent: true, metalness: 0.6, roughness: 0.3 }), [0, 1.82, z], [0, z < 0 ? Math.PI : 0, 0], g).castShadow = false; }
  M(new THREE.BoxGeometry(7.0, 0.3, 1.8), black, [0, 0.95, 0], [0, 0, 0], g);
  const wheels = []; for (const x of [-2.6, -1.6, 1.6, 2.6]) for (const z of [0.75, -0.75]) { const w = wheel(0.45, { color: '#2a2a2e', spokes: 10 }); w.g.position.set(x, 0.47, z); if (z < 0) w.g.rotation.y = Math.PI; g.add(w.g); wheels.push({ ...w, r: 0.45 }); }
  return { g, wheels, tick(d) { for (const w of wheels) w.spin.rotation.z = -d / w.r; } };
}

/** straight track along x from x0 to x1 at z. gauge 1.435. trough: water trough between the rails over [t0,t1] */
export function track(scene, x0, x1, z = 0, o = {}) {
  const g = new THREE.Group(); g.position.z = z; scene.add(g);
  const steel = MAT.metal('#8a8e96', 0.3, { x: { metalness: 0.9 } }), rustTop = MAT.metal('#d8dce4', 0.15);
  const L = x1 - x0, cx = (x0 + x1) / 2;
  for (const s of [-0.72, 0.72]) { M(new THREE.BoxGeometry(L, 0.14, 0.07), MAT.metal('#5a4a40', 0.6), [cx, 0.27, s], [0, 0, 0], g); M(new THREE.BoxGeometry(L, 0.03, 0.08), rustTop, [cx, 0.35, s], [0, 0, 0], g); }
  // sleepers (instanced, plank texture) every 0.65 m
  const n = Math.floor(L / 0.65); const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.14, 2.6), surface('planks', { color: o.sleeper ?? '#6a4a32', rep: [0.3, 1], bump: 4, seed: 12 }), n); const ob = new THREE.Object3D();
  for (let i = 0; i < n; i++) { ob.position.set(x0 + i * 0.65, 0.14, 0); ob.rotation.y = (Math.sin(i * 12.9898) * 0.5) * 0.04; ob.updateMatrix(); sl.setMatrixAt(i, ob.matrix); }
  sl.castShadow = sl.receiveShadow = true; g.add(sl);
  // ballast bed + stones
  { const gg = new THREE.CylinderGeometry(2.2, 2.2, L, 24, 1, false, Math.PI / 2 - 0.62, 1.24); gg.rotateZ(Math.PI / 2); M(gg, surface('stucco', { color: o.ballast ?? '#8c847a', rep: [L / 2, 1], bump: 6, seed: 3 }), [cx, 0.12 - 2.2, 0], [0, 0, 0], g); }
  scatter(g, [x0, -1.5, x1, 1.5], { n: Math.min(30000, Math.floor(L * 60)), r: [0.025, 0.06], y: 0.12, mat: new THREE.MeshStandardMaterial({ color: o.ballast ?? '#8c847a', roughness: 0.9, flatShading: true }), seed: 21 });
  let trough = null;
  if (o.trough) { const [t0, t1] = o.trough; trough = new THREE.Group(); g.add(trough);
    M(new THREE.BoxGeometry(t1 - t0, 0.14, 0.62), MAT.metal('#4a4e56', 0.5), [(t0 + t1) / 2, 0.24, 0], [0, 0, 0], trough);
    const wm = new THREE.MeshPhysicalMaterial({ color: '#3a6a88', roughness: 0.05, transmission: 0, clearcoat: 1, envMapIntensity: 1.6 }); M(new THREE.PlaneGeometry(t1 - t0, 0.52), wm, [(t0 + t1) / 2, 0.3, 0], [-Math.PI / 2, 0, 0], trough).castShadow = false; }
  return { g, trough };
}

/** brick water tower with a tank and a swinging arm */
export function waterTower(o = {}) {
  const g = new THREE.Group();
  M(new THREE.BoxGeometry(3.2, 5, 3.2), surface('brick', { color: o.brick ?? '#9a4a34', rep: [2, 3], bump: 4, seed: 4 }), [0, 2.5, 0], [0, 0, 0], g);
  for (const y of [1.8, 3.6]) for (const s of [-1, 1]) M(new THREE.BoxGeometry(0.06, 0.9, 0.7), MAT.matte('#e8dcc4'), [s * 1.61, y, 0], [0, 0, 0], g);
  M(new THREE.BoxGeometry(3.8, 2.0, 3.8), surface('rivets', { color: '#2e3a34', rep: [3, 2], bump: 4, r: 0.5, m: 0.4 }), [0, 6.1, 0], [0, 0, 0], g);
  M(new THREE.BoxGeometry(4.0, 0.15, 4.0), MAT.paint('#1a1a1e'), [0, 7.15, 0], [0, 0, 0], g);
  const arm = new THREE.Group(); arm.position.set(1.9, 5.6, 0); g.add(arm);
  M(new THREE.CylinderGeometry(0.16, 0.16, 2.6, 16), MAT.paint('#1a1a1e', { r: 0.5 }), [1.2, 0, 0], [0, 0, Math.PI / 2], arm);
  M(new THREE.CylinderGeometry(0.2, 0.12, 0.9, 16), MAT.rubber('#222'), [2.4, -0.45, 0], [0, 0, 0], arm);
  return { g, arm };
}

/** semaphore signal post with a red/green lamp */
export function signal(o = {}) {
  const g = new THREE.Group(); M(new THREE.CylinderGeometry(0.07, 0.1, 5, 10), MAT.matte('#e8e4dc', 0.6), [0, 2.5, 0], [0, 0, 0], g);
  const arm = new THREE.Group(); arm.position.set(0, 4.5, 0.1); g.add(arm);
  M(new RoundedBoxGeometry(1.1, 0.2, 0.04, 2, 0.02), MAT.paint('#c41e24'), [0.55, 0, 0], [0, 0, 0], arm); M(new THREE.BoxGeometry(0.12, 0.2, 0.05), MAT.matte('#f4f0e6'), [0.85, 0, 0.005], [0, 0, 0], arm);
  M(new THREE.SphereGeometry(0.08, 12, 8), MAT.glow(o.lamp ?? '#ff4030', 5), [0, 4.2, 0.1], [0, 0, 0], g).castShadow = false;
  return { g, arm };
}

/** coastal steamer: black hull, red boot-top, white deckhouses with lit windows, two buff funnels, masts. along +x, ~34 m */
export function steamer(o = {}) {
  const g = new THREE.Group();
  const top = new THREE.Shape(); top.moveTo(-17, -3); top.lineTo(11, -3); top.quadraticCurveTo(16, -2.2, 18, 0); top.quadraticCurveTo(16, 2.2, 11, 3); top.lineTo(-17, 3); top.quadraticCurveTo(-18.5, 0, -17, -3);
  const hull = new THREE.ExtrudeGeometry(top, { depth: 4, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2, curveSegments: 20 }); hull.rotateX(-Math.PI / 2);
  M(hull, MAT.paint(o.hull ?? '#1c1c22', { r: 0.5 }), [0, -1.5, 0], [0, 0, 0], g);
  const boot = new THREE.ExtrudeGeometry(top, { depth: 1.2, bevelEnabled: false, curveSegments: 20 }); boot.rotateX(-Math.PI / 2); boot.scale(1.008, 1, 1.03);
  M(boot, MAT.paint('#9a1e1a', { r: 0.6 }), [0, -1.7, 0], [0, 0, 0], g);
  M(new THREE.BoxGeometry(35, 0.12, 6.2), MAT.metal('#e6b450', 0.4), [0.5, 2.5, 0], [0, 0, 0], g);
  const win = canvasTex(512, 64, (x, w, h) => { x.fillStyle = '#f4efe4'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { x.fillStyle = Math.random() < 0.8 ? '#ffd27a' : '#3a3a44'; x.fillRect(12 + i * 31, 20, 18, 22); } });
  const winE = canvasTex(512, 64, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { x.fillStyle = '#ffb04a'; x.fillRect(12 + i * 31, 20, 18, 22); } });
  const dh = new THREE.MeshStandardMaterial({ color: '#ffffff', map: win, emissive: '#ffffff', emissiveMap: winE, emissiveIntensity: o.lit ?? 2.2, roughness: 0.6 });
  M(new THREE.BoxGeometry(18, 2.2, 4.6), [MAT.matte('#f4efe4'), MAT.matte('#f4efe4'), MAT.matte('#f4efe4'), MAT.matte('#f4efe4'), dh, dh].length ? dh : dh, [-2, 3.6, 0], [0, 0, 0], g);
  M(new THREE.BoxGeometry(9, 1.8, 3.6), dh, [-1, 5.6, 0], [0, 0, 0], g);
  M(new THREE.BoxGeometry(3, 1.4, 3.2), MAT.matte('#f4efe4'), [6, 5.4, 0], [0, 0, 0], g);
  const funnels = [];
  for (const x of [-4, 1.5]) { M(new THREE.CylinderGeometry(0.9, 1.0, 5.5, 32), MAT.paint('#d8a24a', { r: 0.5 }), [x, 8.6, 0], [0, 0, -0.08], g); M(new THREE.CylinderGeometry(0.93, 0.93, 1.1, 32), MAT.paint('#16161a', { r: 0.5 }), [x - 0.18, 11.1, 0], [0, 0, -0.08], g); funnels.push([x - 0.25, 11.8, 0]); }
  for (const x of [-12, 12]) M(new THREE.CylinderGeometry(0.12, 0.16, 14, 10), MAT.matte('#6a4a30'), [x, 9, 0], [0, 0, x < 0 ? 0.06 : -0.06], g);
  const rope = MAT.matte('#2a2a2a'); for (const [a, b] of [[[-12.4, 16, 0], [-17, 2.5, 0]], [[11.6, 16, 0], [17.5, 2.6, 0]], [[-12.4, 16, 0], [11.6, 16, 0]]]) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); const L = A.distanceTo(B); const r = M(new THREE.CylinderGeometry(0.025, 0.025, L, 4), rope, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], [0, 0, 0], g); r.lookAt(g.localToWorld(B.clone())); r.rotateX(Math.PI / 2); r.castShadow = false; }
  for (let i = 0; i < 10; i++) M(new THREE.SphereGeometry(0.16, 8, 6), MAT.glow('#ffcf7a', 5), [-14 + i * 3, 1.4, 3.05], [0, 0, 0], g).castShadow = false;
  return { g, funnels };
}

/** lighthouse on a rock: white tower with red bands, lit lantern, a rotating beam (call beam(t)) */
export function lighthouse(o = {}) {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 2), new THREE.MeshStandardMaterial({ color: '#6a625a', roughness: 0.95, flatShading: true })); rock.scale.set(1.6, 0.45, 1.2); rock.position.y = -1; g.add(rock); rock.castShadow = rock.receiveShadow = true;
  const prof = [[2.6, 0], [2.3, 4], [2.0, 9], [1.8, 13], [1.85, 13.1], [1.85, 13.4], [0, 13.4]];
  const tex = canvasTex(64, 256, (x, w, h) => { x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, w, h); x.fillStyle = '#b81e22'; for (const y of [0.18, 0.48]) x.fillRect(0, h * y, w, h * 0.13); });
  const tm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  M(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40), tm, [0, 2, 0], [0, 0, 0], g);
  M(new THREE.CylinderGeometry(1.2, 1.2, 1.6, 20), MAT.glow('#fff0c0', 7), [0, 16.2, 0], [0, 0, 0], g).castShadow = false;
  M(new THREE.ConeGeometry(1.6, 1.4, 20), MAT.paint('#1d1d22'), [0, 17.7, 0], [0, 0, 0], g);
  M(new THREE.CylinderGeometry(2.2, 2.2, 0.2, 24), MAT.paint('#1d1d22'), [0, 15.4, 0], [0, 0, 0], g);
  const beam = new THREE.Group(); beam.position.y = 16.2; g.add(beam);
  const bm = new THREE.MeshBasicMaterial({ color: '#fff3c8', transparent: true, opacity: o.beam ?? 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (const s of [1, -1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(9, 220, 24, 1, true), bm); c.rotation.z = s * Math.PI / 2; c.position.x = s * 110; c.castShadow = false; beam.add(c); }
  return { g, beam(t) { beam.rotation.y = t * 0.9; } };
}

/** station platform along x: slab top, white edge line, lamp posts, mail sacks */
export function platform(len, o = {}) {
  const g = new THREE.Group();
  M(new THREE.BoxGeometry(len, 0.95, 3.4), surface('slabs', { color: o.color ?? '#c8bfb0', rep: [len / 2.4, 1.4], bump: 4, seed: 8 }), [0, 0.47, 0], [0, 0, 0], g);
  M(new THREE.BoxGeometry(len, 0.97, 0.3), surface('brick', { color: '#9a4a34', rep: [len / 3, 0.4], bump: 4, seed: 6 }), [0, 0.47, 1.6], [0, 0, 0], g);
  M(new THREE.BoxGeometry(len, 0.02, 0.18), MAT.matte('#f2ecd8'), [0, 0.96, 1.35], [0, 0, 0], g);
  const lamps = [];
  for (let x = -len / 2 + 4; x < len / 2; x += 9) { M(new THREE.CylinderGeometry(0.06, 0.09, 3.4, 10), MAT.paint('#1f3a2a', { r: 0.5 }), [x, 2.6, -0.6], [0, 0, 0], g);
    M(new THREE.BoxGeometry(0.34, 0.42, 0.34), MAT.glow('#ffd89a', 5), [x, 4.45, -0.6], [0, 0, 0], g).castShadow = false; M(new THREE.ConeGeometry(0.32, 0.25, 4), MAT.paint('#1f3a2a'), [x, 4.78, -0.6], [0, Math.PI / 4, 0], g); lamps.push([x, 4.45, -0.6]); }
  const sack = MAT.matte('#c9b48a', 0.95);
  for (let i = 0; i < 7; i++) { const s = M(new THREE.CapsuleGeometry(0.28, 0.4, 4, 10), sack, [-3 + (i % 4) * 0.55, 1.3 + (i > 3 ? 0.45 : 0), -0.2 + (i % 2) * 0.3], [0.3 * Math.sin(i * 3), i, 0.4 * Math.cos(i * 5)], g); }
  return { g, lamps };
}
