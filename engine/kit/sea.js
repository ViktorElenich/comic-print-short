// Sea: open water with moving waves (shader, seek-safe), a wooden pier on piles where the heroes stand, a fishing
// boat that rides the swell, a buoy, gulls, a far island with a lighthouse. Works with day / golden / night.
//   const Sea = sea(scene, { calm: 1 });      calm 0.5 flat, 1 normal, 2 rough
//   Sea.height(x, z, t)   water level at a point (same formula as the shader) to float anything
//   Sea.storm(k)          swell times k per shot (1 = as built, 2.5 = storm)
//   Sea.wall(x, a, w)     one giant wave: crest at x, a metres high, w metres wide, steep side ahead (+x); a = 0 turns it off
//   Sea.boat (group)      Sea.update(t) rocks it; Sea.marks.a/b/c on the pier deck, Sea.marks.boat its deck
import { THREE, MAT, M, surface, canvasTex, RoundedBoxGeometry } from '../cine.js';
import { lighthouse } from './rail.js';
import { put, swap } from './model.js';
import { RICH } from '../richstate.js';
import { water as richWater } from './water.js';
import { richPier } from './pier.js';
import { lighten } from './detail.js';

const WAVES = [[[1, 0.3], 0.35, 0.22, 0.9], [[0.6, 1], 0.6, 0.14, 1.3], [[-0.7, 0.8], 1.1, 0.07, 2.0], [[0.2, -1], 1.9, 0.035, 2.8], [[-1, -0.3], 3.1, 0.018, 3.9]];

export function sea(scene, o = {}) {
  const calm = o.calm ?? 1, g = new THREE.Group(); scene.add(g);
  const W = WAVES.map(([d, k, a, w]) => { const l = Math.hypot(...d); return [d[0] / l, d[1] / l, k, a * calm, w]; });
  const WT = RICH.on ? richWater(scene, { calm: calm * 0.8, ...o.water3 }) : null;   // film({ rich: true }): kit/water.js
  const uT = { value: 0 }, uK = { value: 1 }, uB = { value: new THREE.Vector3(0, 0, 10) };
  const hump = (x) => { const d = x - uB.value.x, w = uB.value.z * (d > 0 ? 0.45 : 1); return uB.value.y * Math.exp(-d * d / (w * w)); };
  const height = WT ? WT.height : (x, z, t) => hump(x) + uK.value * W.reduce((s, [dx, dz, k, a, w]) => s + a * Math.sin((dx * x + dz * z) * k + t * w), 0);
  // water: dense grid near the pier, shader displaces and lights it
  const geo = new THREE.PlaneGeometry(600, 600, 300, 300); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhysicalMaterial({ color: o.water ?? '#1a5a7a', roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = uT; s.uniforms.uK = uK; s.uniforms.uB = uB; s.uniforms.uW = { value: W.map(([dx, dz, k, a, w]) => new THREE.Vector4(dx * k, dz * k, a, w)) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uK; uniform vec3 uB; uniform vec4 uW[5]; varying float vH, vF; varying vec2 vP;')
      .replace('#include <beginnormal_vertex>', `vec2 pw = (modelMatrix * vec4(position, 1.0)).xz; float hx = 0.0, hz = 0.0, hh = 0.0;
        for (int i = 0; i < 5; i++) { float ph = dot(uW[i].xy, pw) + uT * uW[i].w; hh += uW[i].z * sin(ph); hx += uW[i].z * uW[i].x * cos(ph); hz += uW[i].z * uW[i].y * cos(ph); }
        hx *= uK; hz *= uK; hh *= uK; float bd = pw.x - uB.x, bw = uB.z * (bd > 0.0 ? 0.45 : 1.0), bh = uB.y * exp(-bd * bd / (bw * bw)); hx += bh * -2.0 * bd / (bw * bw); vF = max(smoothstep(0.62, 0.97, bh / max(uB.y, 0.01)) * step(0.5, uB.y), smoothstep(0.42, 0.75, hh) * smoothstep(1.3, 2.2, uK)); hh += bh; vP = pw;
        vec3 objectNormal = normalize(vec3(-hx, 1.0, -hz)); vH = hh;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += hh;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH, vF; varying vec2 vP; float fn(vec2 p){ return sin(p.x * 2.1 + sin(p.y * 1.7) * 1.6) * sin(p.y * 2.7 + sin(p.x * 1.3) * 1.9); }')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( mix(diffuse * 0.75, diffuse * 1.35 + vec3(0.05, 0.12, 0.12), smoothstep(-0.3, 0.45, vH)), opacity ); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.96, 1.0), smoothstep(0.25, 0.6, vF + 0.35 * fn(vP * 1.4) * vF + 0.2 * fn(vP * 4.0) * vF));');
  };
  const water = new THREE.Mesh(geo, mat); water.receiveShadow = true; water.userData.noAO = true; if (!WT) g.add(water);
  // pier from the shore (+z) out to sea: deck on piles, rails, posts with rope, lamp
  const DY = 1.3, old = new THREE.Group(); g.add(old); const deck = surface('planks', { color: '#b8977a', rep: [0.5, 1], bump: 2 }), dark = surface('planks', { color: '#8a6e58', rep: [0.6, 1], bump: 3 });
  M(new THREE.BoxGeometry(2.6, 0.12, 16), surface('planks', { color: '#c4a482', rep: [1, 7], bump: 3 }), [0, DY, 4], [0, 0, 0], old);
  for (let z = -3.6; z <= 12; z += 2) for (const x of [-1.2, 1.2]) M(new THREE.CylinderGeometry(0.13, 0.15, 4, 10), dark, [x, DY - 1.95, z], [0, 0, 0], old);
  for (const x of [-1.25, 1.25]) { M(new THREE.BoxGeometry(0.06, 0.06, 16), deck, [x, DY + 0.95, 4], [0, 0, 0], old);
    for (let z = -3.8; z <= 12; z += 1.6) M(new THREE.BoxGeometry(0.08, 0.95, 0.08), deck, [x, DY + 0.48, z], [0, 0, 0], old); }
  M(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 12), dark, [0.9, DY + 0.25, -3.6], [0, 0, 0], old);   // bollard
  M(new THREE.TorusGeometry(0.2, 0.04, 8, 20), MAT.matte('#d8c49a'), [0.9, DY + 0.3, -3.6], [Math.PI / 2, 0, 0], old);
  const lifering = M(new THREE.TorusGeometry(0.28, 0.08, 10, 24), MAT.paint('#e8402a'), [-1.3, DY + 0.65, 1.0], [0, Math.PI / 2, 0], g);
  for (let i = 0; i < 4; i++) M(new THREE.TorusGeometry(0.28, 0.082, 10, 4, 0.35), MAT.paint('#f4f1ea'), [-1.3, DY + 0.65, 1.0], [i * Math.PI / 2, Math.PI / 2, 0], g);
  if (WT) old.visible = false;
  // boat moored at the pier end
  const boat = new THREE.Group(); boat.userData.noFoam = true; boat.position.set(o.boatX ?? 5.6, 0, -2.5); g.add(boat); const hullC = MAT.paint(o.hull ?? '#2a6ab8', { r: 0.4 });
  const hs = new THREE.Shape(); hs.moveTo(-2.4, 0.9); hs.lineTo(2.0, 0.9); hs.quadraticCurveTo(3.0, 0.9, 3.2, 1.2); hs.lineTo(2.6, -0.1); hs.quadraticCurveTo(0, -0.5, -2.4, -0.2); hs.lineTo(-2.4, 0.9);
  const hull = new THREE.ExtrudeGeometry(hs, { depth: 1.8, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.2, bevelSegments: 3 }); hull.translate(0, -0.2, -0.9);
  M(hull, hullC, [0, 0, 0], [0, 0, 0], boat); M(new THREE.BoxGeometry(4.8, 0.08, 1.9), MAT.paint('#f4f1ea'), [0.1, 0.62, 0], [0, 0, 0], boat);
  M(new THREE.BoxGeometry(4.6, 0.06, 1.7), surface('planks', { color: '#c8a070', rep: [3, 1], bump: 2 }), [0.05, 0.6, 0], [0, 0, 0], boat);
  M(new RoundedBoxGeometry(1.5, 1.2, 1.3, 2, 0.06), MAT.paint('#f4f1ea', { r: 0.5 }), [-0.9, 1.2, 0], [0, 0, 0], boat);
  M(new THREE.BoxGeometry(1.65, 0.1, 1.45), MAT.paint('#d8302a'), [-0.9, 1.84, 0], [0, 0, 0], boat);
  for (const z of [0.66, -0.66]) M(new THREE.PlaneGeometry(1.0, 0.4), MAT.glass('#26344a'), [-0.9, 1.35, z], [0, z > 0 ? 0 : Math.PI, 0], boat);
  M(new THREE.CylinderGeometry(0.05, 0.06, 3.2, 8), MAT.matte('#e8e2d4'), [0.6, 2.2, 0], [0, 0, 0], boat);
  M(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), MAT.matte('#e8e2d4'), [1.4, 2.6, 0], [0, 0, -0.9], boat);
  const flagT = canvasTex(64, 40, (c, w, h) => { c.fillStyle = '#ffc93c'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8302a'; c.fillRect(0, h / 3, w, h / 3); });
  const flag = M(new THREE.PlaneGeometry(0.5, 0.3, 6, 1), new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.8 }), [0.85, 3.6, 0], [0, 0, 0], boat);
  // buoy
  const buoy = new THREE.Group(); buoy.userData.noFoam = true; buoy.position.set(-6, 0, -9); g.add(buoy);
  M(new THREE.CylinderGeometry(0.5, 0.7, 0.9, 16), MAT.paint('#d8302a'), [0, 0.2, 0], [0, 0, 0], buoy); M(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 8), MAT.matte('#333'), [0, 1.3, 0], [0, 0, 0], buoy);
  const bl = M(new THREE.SphereGeometry(0.13, 12, 8), MAT.glow('#ffd06a', 3), [0, 2.05, 0], [0, 0, 0], buoy);
  // far island with lighthouse, a hazy mainland strip
  const lh = lighthouse(); lh.g ? (lh.g.position.set(-60, 0, -140), g.add(lh.g)) : (lh.position.set(-60, 0, -140), g.add(lh));
  M(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.matte('#6a7a5a', 1), [90, -2, -260], [0, 0, 0], g).scale.set(140, 18, 30);
  // gulls: little flapping Vs circling
  const GULL = []; const gm = MAT.matte('#f4f4f0', 0.8);
  for (let i = 0; i < 6; i++) { const gl = new THREE.Group(); g.add(gl); const wl = M(new THREE.BoxGeometry(0.5, 0.02, 0.14).translate(-0.25, 0, 0), gm, [0, 0, 0], [0, 0, 0], gl), wr = M(new THREE.BoxGeometry(0.5, 0.02, 0.14).translate(0.25, 0, 0), gm, [0, 0, 0], [0, 0, 0], gl); M(new THREE.SphereGeometry(0.07, 8, 6), gm, [0, 0, 0], [0, 0, 0], gl).scale.set(1, 1, 2.2); GULL.push([gl, wl, wr, i]); }
  // ready models: the fishing boat in the rocking group, a rowing boat, things on the pier, ships far out
  const D = DY + 0.06, ready = Promise.all([
    swap(boat, 'boat_fishing', { length: 6.2, pos: [0, -0.75, 0], keep: [flag] }).then(m => m && (flag.visible = false)),
    put(g, 'boat_wooden', [-3.2, 0.05, 2.5], { length: 4.2, rot: 0.25 }).then(m => m && (S.rowboat = m.g, m.g.userData.noFoam = true)),
    put(g, 'wooden_barrels_01', [0.75, D, 2.6], { height: 0.85, part: /barrel01$/ }), put(g, 'wooden_barrels_01', [0.8, D, 3.4], { height: 0.8, part: /barrel02$/, rot: 1 }), put(g, 'wooden_crate_02', [-0.85, D, 4.2], { length: 0.6, rot: 0.3 }),
    put(g, 'wooden_crate_02', [-0.8, D + 0.5, 4.25], { length: 0.5, rot: -0.2 }), put(g, 'wooden_bucket_01', [0.6, D, -2.7], { height: 0.3 }),
    ...(WT ? [richPier(g, { DY }).then(m => S.pier = m)] : [put(g, 'wooden_lantern_01', [1.25, D + 0.98, -0.2], { height: 0.35 })]),
    put(g, 'dutch_ship_medium', [40, -0.3, -70], { length: 26, rot: 0.6 }).then(m => m && (S.ship = m.g)),
    // the coast: rocks where the pier meets the shore, a cliff line far behind the boat, a small rocky islet
    put(g, 'coast_rocks_03', [-9, -1.2, 16], { scale: 0.6, rot: 0.5 }), put(g, 'coast_rocks_01', [16, -1.4, 18], { scale: 0.5, rot: 2.2 }),
    ...(WT ? [] : [put(g, 'sand_rocks_small_01', [-4.5, -0.25, 9], { rot: 1 })]), put(g, 'coastal_cliff_01', [60, -3, -150], { scale: 1.6, rot: -0.3 }).then(m => m && (S.cliff = m.g)),
    put(g, 'coast_rocks_02', [-60, -1.5, -132], { scale: 0.8 }),
    put(g, 'lighthouse', [-60, 0, -140], { height: 30 }).then(m => m && (lh.g ?? lh).traverse(c => { if (c !== m.g && c.isMesh) c.visible = false; })),
  ]).then(r => { if (WT) g.traverse(q => { if (q.parent === g && q.position.length() > 45) lighten(q, 110); }); return r; });
  const S = { rich: WT, storm(k) { if (WT) WT.storm(k); uK.value = k; water.userData.noAO = k < 1.4; }, wall(x, a = 0, w = 10) { if (WT) WT.wall(x, a, w); uB.value.set(x, a, w); }, g, water, boat, ready, buoy, height, flag, deckY: DY + 0.06,
    marks: { a: [-0.6, DY + 0.06, -1.5], b: [0, DY + 0.06, -1.5], c: [0.6, DY + 0.06, -1.5], end: [0, DY + 0.06, -3.4], boat: [o.boatX ?? 5.6, 0.64, -2.5] },
    update(t) { uT.value = t; if (WT) WT.update(t, globalThis.__film?.cam); lh.beam && lh.beam(t);
      const bx = boat.position.x, bz = boat.position.z, h0 = height(bx, bz, t), hf = height(bx + 2, bz, t), hs2 = height(bx, bz + 0.9, t);
      boat.position.y = h0 + 0.05; boat.rotation.z = Math.atan2(hf - h0, 2) * 0.8; boat.rotation.x = -Math.atan2(hs2 - h0, 0.9) * 0.8;
      if (WT) { const Q = S.sail ?? {}; WT.ship(0, { p: [bx, bz], yaw: -boat.rotation.y, L: 6, W: 2.1, v: Q.v ?? 0 }); }
      if (S.rowboat) { const rb = S.rowboat; if (WT) WT.ship(1, { p: [rb.position.x, rb.position.z], yaw: (S.rowYaw ?? 0) - rb.rotation.y, L: 3.2, W: 1.15, dry: 0.8 }); rb.position.y = height(rb.position.x, rb.position.z, t) - (WT ? 0.3 : 0.12); rb.rotation.z = Math.sin(t * 1.3) * 0.05; rb.rotation.x = Math.sin(t * 0.9) * 0.04; }
      if (S.ship) S.ship.position.y = height(40, -70, t) * 0.6 - 0.3;
      buoy.position.y = height(-6, -9, t) - 0.1; buoy.rotation.z = Math.sin(t * 1.1) * 0.12; bl.material.emissiveIntensity = (Math.sin(t * 3) > 0.6) ? 5 : 0.4;
      const fp = flag.geometry.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i); fp.setZ(i, Math.sin(t * 9 + x * 9) * 0.05 * (x + 0.25)); } fp.needsUpdate = true;
      GULL.forEach(([gl, wl, wr, i]) => { const a = t * 0.25 + i * 1.05, R = 9 + i * 2; gl.position.set(Math.cos(a) * R - 4, 7 + i * 0.8 + Math.sin(t + i) * 0.4, -14 + Math.sin(a) * R * 0.6); gl.rotation.y = -a;
        const f = Math.sin(t * 7 + i) * 0.45; wl.rotation.z = f; wr.rotation.z = -f; }); } };
  return S;
}
