// Factory hall: concrete floor with painted safety lines, steel I-beam columns, corrugated walls, skylight shafts,
// a conveyor belt with boxes riding on it, a robot arm, an overhead crane with a hook, pallets, crates, drums,
// warning beacons, sparks. Light preset 'indoor'. Camera works from +z, heroes on the walkway (marks).
//   const Fc = factory(scene, { box: '#c8904a' });
//   Fc.update(t)              belt runs, rollers spin, beacons turn, sparks fly
//   Fc.arm.pose(a, b, c)      base turn, shoulder, elbow (radians);  Fc.arm.tip() world point of the gripper
//   Fc.belt.items[i]          boxes on the belt (meshes), Fc.belt.speed m/s, Fc.belt.at(t, i) x position
//   Fc.crane.hook             group to hang something on; Fc.crane.move(x, drop)
import { THREE, MAT, M, surface, canvasTex, scatter, lamp, motes, RoundedBoxGeometry } from '../cine.js';
import { put, swap } from './model.js';

const rndf = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function ibeam(g, x, z, h, mat) {
  M(new THREE.BoxGeometry(0.36, h, 0.04), mat, [x, h / 2, z], [0, 0, 0], g);
  for (const s of [-1, 1]) M(new THREE.BoxGeometry(0.36, h, 0.03), mat, [x, h / 2, z + s * 0.17], [0, 0, 0], g).scale.set(1, 1, 1);
  M(new THREE.BoxGeometry(0.03, h, 0.34), mat, [x, h / 2, z], [0, 0, 0], g);
  M(new THREE.BoxGeometry(0.5, 0.04, 0.5), MAT.matte('#4a4a4a'), [x, 0.02, z], [0, 0, 0], g);
}

/** joined pipe pieces from p0, `len` metres long, along +x (up = 0) or +y (up = 1); k: pipe thickness */
async function pipeRun(g, p0, len, up, k) {
  const run = new THREE.Group(); run.position.set(...p0); if (!up) run.rotation.z = -Math.PI / 2; g.add(run); let y = 0, i = 0;
  const seq = ['pipe02', 'pipe08', 'pipe02', 'pipe06', 'pipe02', 'pipe01'];   // long, valve, long, tee, long, short
  while (y < len - 0.05) { const m = await put(run, 'modular_industrial_pipes_01', [0, y, 0], { part: new RegExp(seq[i++ % seq.length] + '$'), scale: k * 1.9 }); if (!m) return null; y += m.size[1]; if (i > 60) break; }
  return run;
}

export function factory(scene, o = {}) {
  const W = o.W ?? 30, D = o.D ?? 18, H = o.H ?? 9, z0 = -D / 2, g = new THREE.Group(); scene.add(g); const r = rndf((o.seed ?? 5) * 6151);
  // floor: concrete slabs, yellow walkway lines, hatched no-go zone
  M(new THREE.PlaneGeometry(W, D + 10), surface('slabs', { color: o.floor ?? '#c4c8ca', rep: [W / 3, (D + 10) / 3], bump: 2, seed: 4 }), [0, 0, 5], [-Math.PI / 2, 0, 0], g);
  const yel = MAT.matte('#f2c21a', 0.6);
  for (const z of [1.4, -1.4]) M(new THREE.PlaneGeometry(W - 2, 0.12), yel, [0, 0.006, z], [-Math.PI / 2, 0, 0], g);
  const hatch = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#f2c21a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1a1a1a'; c.lineWidth = 36; for (let i = -w; i < w * 2; i += 72) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); } }, { rep: [4, 1] });
  M(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshStandardMaterial({ map: hatch, roughness: 0.7 }), [6.5, 0.007, -2.6], [-Math.PI / 2, 0, 0], g);
  // walls: corrugated sheet on a brick plinth, high window band
  const corr = surface('corrugated', { color: o.wall ?? '#7a9ab0', rep: [W / 4, 1], bump: 4 });
  M(new THREE.BoxGeometry(W, H - 1.5, 0.2), corr, [0, 1.5 + (H - 1.5) / 2, z0], [0, 0, 0], g);
  M(new THREE.BoxGeometry(W, 1.5, 0.3), surface('brick', { color: '#a85a3a', rep: [W / 3, 0.6], bump: 4 }), [0, 0.75, z0 + 0.05], [0, 0, 0], g);
  for (const s of [-1, 1]) M(new THREE.BoxGeometry(0.2, H, D), corr, [s * W / 2, H / 2, 0], [0, 0, 0], g);
  for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3) M(new THREE.PlaneGeometry(2.4, 1.2), MAT.glow('#dff0ff', 1.4), [x, H - 1.4, z0 + 0.11], [0, 0, 0], g);
  // roof trusses + skylights (no shadow: the sun comes in), light shafts
  const steel = MAT.paint(o.steel ?? '#2d5a8a', { r: 0.5 });
  for (let x = -W / 2 + 3; x < W / 2; x += 6) { ibeam(g, x, z0 + 0.4, H, steel); if (Math.abs(x) > 1) ibeam(g, x, 4.5, H, steel);   // front row frames the walkway, none at x = 0
    const tr = M(new THREE.BoxGeometry(0.25, 0.4, D), steel, [x, H - 0.2, 0], [0, 0, 0], g); tr.castShadow = false; }
  const roof = M(new THREE.PlaneGeometry(W, D), MAT.matte('#5a6470', 0.9), [0, H, 0], [Math.PI / 2, 0, 0], g); roof.castShadow = false;
  const shaftM = new THREE.MeshBasicMaterial({ color: '#fff2d8', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  for (let x = -W / 2 + 6; x < W / 2; x += 6) { const sh = M(new THREE.CylinderGeometry(1.0, 1.6, H, 4, 1, true), shaftM, [x - 1, H / 2, -2], [0.15, Math.PI / 4, 0.12], g); sh.castShadow = sh.receiveShadow = false; sh.userData.noAO = true; }
  // high-bay lamps: the hall is lit from inside, warm pools on the floor
  for (let x = -W / 2 + 4.5; x < W / 2; x += 6) for (const z of [-4.5, 1.5]) {
    M(new THREE.CylinderGeometry(0.01, 0.01, 1.2, 4), MAT.matte('#222'), [x, H - 0.8, z], [0, 0, 0], g);
    M(new THREE.CylinderGeometry(0.25, 0.45, 0.35, 16, 1, true), MAT.paint('#3a3a3e', { x: { side: THREE.DoubleSide } }), [x, H - 1.5, z], [0, 0, 0], g);
    lamp(g, [x, H - 1.65, z], { color: '#ffeacc', k: o.lampK ?? 190, dist: 18, bulb: 0.12, glowK: 8 }); }
  // conveyor along x behind the walkway
  const BZ = -3.2, BX0 = -11, BX1 = 11, BH = 0.85, belt = new THREE.Group(); g.add(belt);
  const frame = MAT.paint('#3a3a3e', { r: 0.5 });
  for (const s of [-1, 1]) M(new THREE.BoxGeometry(BX1 - BX0, 0.16, 0.06), frame, [0, BH, BZ + s * 0.45], [0, 0, 0], belt);
  const beltTex = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#1e1e20'; c.fillRect(0, 0, w, h); c.fillStyle = '#2c2c30'; for (let i = 0; i < w; i += 16) c.fillRect(i, 0, 6, h); }, { rep: [(BX1 - BX0) / 0.6, 1] });
  M(new THREE.BoxGeometry(BX1 - BX0, 0.04, 0.84), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.8 }), [0, BH + 0.02, BZ], [0, 0, 0], belt);
  for (let x = BX0 + 0.5; x < BX1; x += 2) for (const s of [-1, 1]) M(new THREE.BoxGeometry(0.08, BH, 0.08), frame, [x, BH / 2, BZ + s * 0.4], [0, 0, 0], belt);
  const ROLL = []; for (const x of [BX0, BX1]) { const ro = M(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 16), MAT.chrome({ r: 0.3 }), [x, BH, BZ], [Math.PI / 2, 0, 0], belt); ROLL.push(ro); }
  const bmat = MAT.matte(o.box ?? '#c8904a', 0.8), tape = MAT.matte('#d8c09a', 0.6), items = [], N = 9, SP = (BX1 - BX0) / N, speed = o.speed ?? 0.8;
  for (let i = 0; i < N; i++) { const b = new THREE.Group(); M(new RoundedBoxGeometry(0.55, 0.4, 0.5, 2, 0.02), bmat, [0, 0.2, 0], [0, 0, 0], b); M(new THREE.BoxGeometry(0.1, 0.402, 0.502), tape, [0, 0.2, 0], [0, 0, 0], b);
    b.position.set(0, BH + 0.04, BZ); b.rotation.y = (r() - 0.5) * 0.15; belt.add(b); items.push(b); }
  const at = (t, i) => BX0 + 0.4 + ((i * SP + t * speed) % (BX1 - BX0 - 0.8));
  // robot arm at the belt end
  const arm = new THREE.Group(); arm.position.set(BX1 - 2.5, 0, BZ - 1.4); g.add(arm); const orange = MAT.paint(o.robot ?? '#f07a1a', { r: 0.35 }), dark = MAT.matte('#2a2a2e', 0.5);
  M(new THREE.CylinderGeometry(0.45, 0.55, 0.3, 24), dark, [0, 0.15, 0], [0, 0, 0], arm);
  const j0 = new THREE.Group(); j0.position.y = 0.3; arm.add(j0); M(new THREE.CylinderGeometry(0.35, 0.4, 0.5, 24), orange, [0, 0.25, 0], [0, 0, 0], j0);
  const j1 = new THREE.Group(); j1.position.y = 0.6; j0.add(j1); M(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 20), dark, [0, 0, 0], [Math.PI / 2, 0, 0], j1);
  M(new RoundedBoxGeometry(0.3, 1.6, 0.3, 2, 0.06), orange, [0, 0.8, 0], [0, 0, 0], j1);
  const j2 = new THREE.Group(); j2.position.y = 1.6; j1.add(j2); M(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 20), dark, [0, 0, 0], [Math.PI / 2, 0, 0], j2);
  M(new RoundedBoxGeometry(0.22, 1.3, 0.22, 2, 0.05), orange, [0, 0.65, 0], [0, 0, 0], j2);
  const grip = new THREE.Group(); grip.position.y = 1.3; j2.add(grip); M(new THREE.CylinderGeometry(0.12, 0.1, 0.15, 16), dark, [0, 0.05, 0], [0, 0, 0], grip);
  for (const s of [-1, 1]) M(new THREE.BoxGeometry(0.04, 0.22, 0.1), MAT.chrome({ r: 0.3 }), [s * 0.08, 0.2, 0], [0, 0, 0], grip);
  const ARM = { g: arm, model: null, pose(a, b, c) { j0.rotation.y = a; j1.rotation.z = b; j2.rotation.z = c; if (ARM.model) ARM.model.g.rotation.y = a - 0.4; return ARM; }, tip() { const v = new THREE.Vector3(0, 0.3, 0); grip.updateWorldMatrix(true, false); return grip.localToWorld(v).toArray(); } };
  ARM.pose(0.4, -0.6, -1.3);
  // overhead crane: rails along x on the columns, bridge, trolley, hook
  for (const z of [z0 + 0.6, 4.5]) M(new THREE.BoxGeometry(W - 1, 0.3, 0.3), MAT.paint('#f2c21a'), [0, H - 1.3, z], [0, 0, 0], g);
  const bridge = new THREE.Group(); g.add(bridge); M(new THREE.BoxGeometry(0.5, 0.6, D - 3.7), MAT.paint('#f2c21a', { r: 0.45 }), [0, H - 0.9, (z0 + 0.6 + 4.5) / 2], [0, 0, 0], bridge);
  const hook = new THREE.Group(); bridge.add(hook); const cab = M(new THREE.BoxGeometry(0.8, 0.5, 0.8), MAT.paint('#3a3a3e'), [0, H - 1.4, -2], [0, 0, 0], bridge);
  const cable = M(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), MAT.matte('#222'), [0, 0, -2], [0, 0, 0], bridge); cable.castShadow = false;
  M(new THREE.TorusGeometry(0.15, 0.04, 8, 20, Math.PI * 1.5), MAT.chrome({ r: 0.3 }), [0, -0.15, 0], [0, 0, 0.8], hook); M(new THREE.BoxGeometry(0.3, 0.25, 0.2), MAT.paint('#f2c21a'), [0, 0.12, 0], [0, 0, 0], hook);
  const CRANE = { g: bridge, hook, move(x, drop) { bridge.position.x = x; const top = H - 1.65, y = top - drop; hook.position.set(0, y, -2); cable.scale.y = Math.max(0.01, drop); cable.position.y = top - drop / 2; return CRANE; } };
  CRANE.move(-4, 4);
  // pallets with crates, drums, a forklift-ish cart, beacons
  const wood = MAT.matte('#b08a5a', 0.85);
  for (const [x, z, n] of [[-12, -6.5, 3], [-9, -6.8, 2], [10, -6.6, 2], [-13, 2.2, 1]]) { M(new THREE.BoxGeometry(1.2, 0.14, 1.0), wood, [x, 0.07, z], [0, 0, 0], g);
    for (let i = 0; i < n; i++) M(new RoundedBoxGeometry(0.55, 0.45, 0.45, 2, 0.02), bmat, [x + (i % 2 - 0.5) * 0.58, 0.37 + Math.floor(i / 2) * 0.46, z], [0, (r() - 0.5) * 0.1, 0], g); }
  for (const [x, z, c] of [[-6, -7.4, '#2a6ab8'], [-5.4, -7.6, '#2a6ab8'], [-5.7, -7.0, '#d8302a'], [13, 3.2, '#3a8a5a']]) { M(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 20), MAT.paint(c, { r: 0.4 }), [x, 0.44, z], [0, 0, 0], g);
    for (const y of [0.25, 0.6]) M(new THREE.TorusGeometry(0.295, 0.012, 6, 24), MAT.metal('#888', 0.4), [x, y, z], [Math.PI / 2, 0, 0], g); }
  const BEAC = []; for (const x of [-10, 10]) { M(new THREE.CylinderGeometry(0.08, 0.08, 0.15, 12), MAT.matte('#222'), [x, 2.5, z0 + 0.2], [0, 0, 0], g);
    const bm = M(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.glow('#ff7a1a', 4), [x, 2.58, z0 + 0.2], [0, 0, 0], g); const bl = new THREE.SpotLight('#ff8a2a', 6, 8, 0.4, 0.5); bl.position.set(x, 2.6, z0 + 0.25); g.add(bl, bl.target); BEAC.push([bm, bl]); }
  // sign on the wall
  const sg = canvasTex(1024, 200, (c, w, h) => { c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#1e2a3a'; c.font = '900 120px SF, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.sign ?? 'LINE 3', w / 2, h / 2 + 6); });
  M(new THREE.PlaneGeometry(4, 0.8), new THREE.MeshStandardMaterial({ map: sg, roughness: 0.6 }), [-3, 4.2, z0 + 0.12], [0, 0, 0], g);
  // sparks at the robot gripper
  const sparks = motes(g, { n: 80, box: [0.5, 0.6, 0.5], center: [BX1 - 1.6, 1.2, BZ], color: '#ffb04a', size: 7, k: 4, drift: [0.4, -0.8, 0.1], seed: 3 });
  // loading gate in the back wall: roller shutter half up, daylight and a truck bay behind, hazard posts
  const GX = o.gateX ?? 9.0, gate = new THREE.Group(); gate.position.set(GX, 0, z0); g.add(gate);
  const dayT = canvasTex(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#cfe6ff'); gr.addColorStop(0.6, '#fff6e4'); gr.addColorStop(1, '#e8dcc4'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  M(new THREE.PlaneGeometry(4, 3.4), new THREE.MeshBasicMaterial({ map: dayT, color: new THREE.Color(1.5, 1.5, 1.5) }), [0, 1.7, 0.22], [0, 0, 0], gate).castShadow = false;
  M(new THREE.BoxGeometry(4.2, 0.9, 0.12), surface('corrugated', { color: '#c8ccd0', rep: [0.4, 2], bump: 4 }), [0, 3.2, 0.3], [0, 0, 0], gate);
  for (const s of [-1, 1]) { M(new THREE.BoxGeometry(0.25, 3.8, 0.3), yel, [s * 2.12, 1.9, 0.28], [0, 0, 0], gate); M(new THREE.CylinderGeometry(0.09, 0.09, 1.0, 14), yel, [s * 2.5, 0.5, 1.2], [0, 0, 0], gate); }
  M(new THREE.BoxGeometry(4.5, 0.3, 0.3), yel, [0, 3.75, 0.28], [0, 0, 0], gate);
  const gl = new THREE.SpotLight('#fff0d8', 120, 16, 0.6, 0.8, 1.3); gl.position.set(0, 3.4, 0.6); gl.target.position.set(0.6, 0, 6); gate.add(gl, gl.target);
  // cables and a duct overhead, a second line of hanging lamps is in the models
  for (let i = 0; i < 5; i++) { const x0 = -W / 2 + 2 + i * 5.6, pts = []; for (let j = 0; j <= 10; j++) pts.push(new THREE.Vector3(x0 + j * 0.56, H - 0.5 - Math.sin(j / 10 * Math.PI) * (0.5 + (i % 2) * 0.3), -0.4 - (i % 3))); M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.025, 6), MAT.matte('#1a1a1e'), [0, 0, 0], [0, 0, 0], g).castShadow = false; }
  M(new THREE.CylinderGeometry(0.42, 0.42, W - 2, 20), MAT.metal('#b8bec4', 0.45), [0, H - 2.0, z0 + 2.0], [0, 0, Math.PI / 2], g);
  for (let x = -W / 2 + 2; x < W / 2; x += 1.8) M(new THREE.TorusGeometry(0.43, 0.02, 6, 24), MAT.metal('#8a9096', 0.5), [x, H - 2.0, z0 + 2.0], [0, Math.PI / 2, 0], g);
  const FORK = { g: new THREE.Group(), drive: (t) => -2.6 + t * (o.forkSpeed ?? 1.1), z: -5.9 }; FORK.g.position.set(-5.5, 0, FORK.z); g.add(FORK.g);
  // ready models: boxes on the belt, shop-floor clutter along the walls (await Fc.ready before F.run)
  const P = (id, x, z, o = {}) => put(g, id, [x, o.y ?? 0, z], o);
  const ready = Promise.all([
    ...items.map(b => swap(b, 'cardboard_box_01', { length: 0.55, rot: Math.PI / 2 })),
    P('steel_frame_shelves_02', -12.5, z0 + 0.6, { height: 2.4 }), P('steel_frame_shelves_02', -10.3, z0 + 0.6, { height: 2.4 }),
    P('tool_cart', -7.5, z0 + 1.2, { height: 0.95, rot: 0.3 }), P('metal_tool_chest', 4.2, z0 + 0.6, { height: 1.1 }),
    P('portable_welding_cart', 7.2, -6.4, { height: 1.2, rot: -0.5 }), P('propane_tank', 8.0, -7.6, { height: 1.0 }), P('propane_tank', 8.45, -7.7, { height: 1.0, rot: 1 }),
    P('old_drill_press', 1.8, -7.6, { height: 1.7, rot: 0.2 }), P('portable_generator', -2.4, -7.6, { length: 0.9, rot: 0.4 }),
    P('hand_truck', -4.4, -0.9, { height: 1.25, rot: 0.6 }), P('Barrel_01', -13.6, -2.0, { height: 0.9 }), P('barrel_03', -13.0, -1.3, { height: 0.9, rot: 1 }),
    P('plastic_crate_03', 12.4, -1.8, { length: 0.6 }), P('plastic_crate_03', 12.4, -1.8, { length: 0.6, y: 0.33, rot: 0.2 }),
    P('wooden_crate_01', -11.6, 2.6, { length: 1.0, rot: 0.3 }), P('korean_fire_extinguisher_01', -1.2, z0 + 0.35, { height: 0.6 }),
    P('WetFloorSign_01', 2.6, 2.3, { height: 0.65, rot: -0.6 }),
    ...[-9, -3, 3, 9].map(x => put(g, 'hanging_industrial_lamp', [x, H - 2.8, -1.0], { height: 0.6, shadow: false })),
    // pipe runs along the wall: pieces of the pipe kit joined flange to flange, with valves, and drops to the floor
    pipeRun(g, [-W / 2 + 1, 5.4, z0 + 0.75], W - 2, 0, 0.9), pipeRun(g, [-W / 2 + 2, 3.5, z0 + 0.7], W - 6, 0, 0.62),
    ...[-8.2, -1.6, 5.6, 11.5].map((x, i) => pipeRun(g, [x, 0, z0 + 0.75], 5.4, 1, i % 2 ? 0.62 : 0.9)),
    // static robot arms working down the line (the code-made arm at the end is the one that moves)
    swap(arm, 'robot_arm', { height: 3.0 }).then(m => { if (m) { ARM.model = m; ARM.pose(j0.rotation.y, j1.rotation.z, j2.rotation.z); } }),
    P('robot_arm', -6.5, -4.7, { height: 2.6, rot: 0.3 }), P('robot_arm', 1.5, -4.7, { height: 2.6, rot: -0.2 }),
    // stock: pallets stacked with boxes along the back wall and in the corners
    ...[[-12.6, -7.2], [-11.2, -7.2], [-13.2, 3.6], [11.6, 3.4], [13.0, 3.0], [-4.8, -7.4], [-3.4, -7.4]].flatMap(([x, z], i) => [P('wooden_crate_01', x, z, { length: 1.2, rot: Math.PI / 2 }),
      ...[0, 1, 2, 3].slice(0, 2 + (i % 3)).map(j => P('cardboard_box_01', x + (j % 2 - 0.5) * 0.55, z, { length: 0.55, y: 0.36 + Math.floor(j / 2) * 0.36, rot: (j * 0.13) % 0.3 }))]),
    P('Barrel_01', 9.6, 2.6, { height: 0.9 }), P('Barrel_01', 10.2, 2.9, { height: 0.9, rot: 2 }), P('barrel_03', 9.9, 3.5, { height: 0.9 }),
    P('propane_tank', -9.0, 3.2, { height: 1.0 }), P('tool_cart', 5.2, 2.6, { height: 0.95, rot: -0.8 }),
    // forklift that drives the far aisle with a loaded pallet (Fc.fork.at(t) or fork.drive = null to park it)
    put(FORK.g, 'forklift', [0, 0, 0], { height: 2.15 }), put(FORK.g, 'wooden_crate_01', [1.75, 0.32, 0], { length: 1.1 }),
    ...[-0.28, 0.28].map(z => put(FORK.g, 'cardboard_box_01', [1.75, 0.95, z], { length: 0.55, rot: Math.PI / 2 })),
    // near the lens: stock on the camera side, blurred in most shots, so a wide shot has a front, a middle and a back
    ...[[-4.6, 4.9], [4.9, 5.2], [-10.5, 4.8], [9.4, 5.4]].flatMap(([x, z], i) => [P('plastic_crate_03', x, z, { length: 0.8 }), P('plastic_crate_03', x + 0.04, z, { length: 0.8, y: 0.44, rot: 0.1 }), P(i % 2 ? 'barrel_03' : 'Barrel_01', x + 0.9, z + 0.2, { height: 0.95, rot: i })]),
    P('hand_truck', 3.6, 4.4, { height: 1.3, rot: 2.4 }), P('steel_frame_shelves_02', 11.0, z0 + 0.6, { height: 2.4 }), P('steel_frame_shelves_02', 13.2, z0 + 0.6, { height: 2.4 }),
    ...[-12.9, -11.9, -10.7, -9.8, 10.5, 11.5, 12.8, 13.6].map((x, i) => P('cardboard_box_01', x, z0 + 0.6, { length: 0.5, y: i % 2 ? 1.2 : 0.62, rot: Math.PI / 2 })),
  ]);
  return { g, W, D, H, ready, arm: ARM, crane: CRANE, fork: FORK, gate, belt: { g: belt, items, speed, at, x0: BX0, x1: BX1, z: BZ, y: BH + 0.04 }, sparks,
    marks: { a: [-0.8, 0, 0.2], b: [0, 0, 0.2], c: [0.8, 0, 0.2], belt: [0, 0, -2.4] },
    update(t) { items.forEach((b, i) => b.position.x = at(t, i)); ROLL.forEach(ro => ro.rotation.y = t * speed / 0.12); beltTex.offset.x = -t * speed / 0.6;
      BEAC.forEach(([bm, bl], i) => { const a = t * 5 + i * 2; bl.target.position.set(bl.position.x + Math.cos(a) * 3, 0, bl.position.z + 1 + Math.sin(a) * 3); });
      if (FORK.drive) { const span = 17, x = FORK.drive(t); FORK.g.position.x = ((x + 8.5) % span + span) % span - 8.5; }
      if (sparks.tick) sparks.tick(t); } };
}
