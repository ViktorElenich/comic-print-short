// Space: a moon surface with craters and boulders where the heroes stand, Earth hanging in the black sky (oceans,
// land, clouds, thin blue rim), a rocket on its pad that can lift off, a satellite drifting past, a ringed planet far
// away. Light preset 'space' (film.js): black sky with stars, one hard sun.
//   const Sp = space(scene, {});
//   Sp.rocket.launch(k)   0 on the pad .. 1 gone up (flame and smoke ring grow);  Sp.rocket.g  cutaway target (tanks)
//   Sp.earth (mesh)       Sp.update(t) turns Earth and clouds, moves the satellite
import { THREE, MAT, M, canvasTex, scatter, RoundedBoxGeometry } from '../cine.js';
import { put } from './model.js';

const rndf = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

export function space(scene, o = {}) {
  const g = new THREE.Group(); scene.add(g); const r = rndf((o.seed ?? 9) * 4241);
  // ground: displaced grid with craters, kept flat around the marks (|x| < 3, |z| < 3)
  const CR = []; for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 160, z = -r() * 160 + 20; if (Math.abs(x) < 6 && Math.abs(z) < 6) continue; CR.push([x, z, 1.5 + r() * (i < 6 ? 9 : 4)]); }
  CR.push([5.5, -6, 3.2], [-7, -10, 4.5]);
  const hgt = (x, z) => { let h = 0; for (const [cx, cz, cr] of CR) { const d = Math.hypot(x - cx, z - cz) / cr; if (d < 1.35) h += d < 1 ? -0.35 * cr * 0.25 * (1 - d * d) : 0.35 * cr * 0.25 * Math.max(0, 1 - Math.abs(d - 1.12) / 0.23) * 0.6; }
    h += Math.sin(x * 0.13) * Math.cos(z * 0.11) * 0.4 + Math.sin(x * 0.5 + z * 0.3) * 0.06; return h * Math.min(1, Math.max(0, (Math.hypot(x, z) - 3) / 5)); };
  const geo = new THREE.PlaneGeometry(240, 240, 320, 320); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hgt(p.getX(i), p.getZ(i))); geo.computeVertexNormals();
  const dust = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#8e8a86'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 100 + r() * 80 | 0; c.fillStyle = `rgba(${v},${v},${v - 4},0.35)`; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } }, { rep: [60, 60] });
  const ground = M(geo, new THREE.MeshStandardMaterial({ map: dust, roughness: 0.97, color: o.ground ?? '#d8d4cc' }), [0, 0, 0], [0, 0, 0], g); ground.userData.noAO = false;
  scatter(g, [-60, -90, 60, 12], { n: 700, r: [0.05, 0.6], mat: new THREE.MeshStandardMaterial({ color: '#8a8682', roughness: 0.95, flatShading: true }), keep: (x, z) => Math.hypot(x, z) > 4, seed: 4 });
  // boots: footprints from the marks toward the rocket
  const fp = MAT.matte('#6a6662', 1); for (let i = 0; i < 14; i++) M(new THREE.PlaneGeometry(0.12, 0.28), fp, [-0.4 + (i % 2) * 0.25 + i * 0.25, 0.01, -0.5 - i * 0.45], [-Math.PI / 2, 0, 0.5], g).receiveShadow = true;
  // Earth: painted texture (oceans, land blobs), separate cloud shell, additive rim
  const earthTex = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#1a4a9a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = r() * w, y = h * (0.2 + r() * 0.6), rr = 30 + r() * 90; c.fillStyle = r() < 0.5 ? '#3a8a4a' : '#9a8a4a'; c.beginPath(); for (let a = 0; a < 6.3; a += 0.3) c.lineTo(x + Math.cos(a) * rr * (0.6 + r() * 0.6), y + Math.sin(a) * rr * 0.6 * (0.6 + r() * 0.6)); c.fill(); }
    c.fillStyle = '#f2f6fa'; c.fillRect(0, 0, w, h * 0.07); c.fillRect(0, h * 0.93, w, h * 0.07); });
  const cloudTex = canvasTex(1024, 512, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.35})`; c.beginPath(); c.ellipse(r() * w, h * (0.1 + r() * 0.8), 20 + r() * 70, 6 + r() * 14, 0, 0, 7); c.fill(); } });
  const ER = o.earthR ?? 34, EP = o.earthPos ?? [-60, 70, -260];
  const earth = M(new THREE.SphereGeometry(ER, 64, 32), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.6, emissive: '#0a1a3a', emissiveIntensity: 0.15 }), EP, [0.4, 0, 0.2], g); earth.castShadow = false; earth.receiveShadow = false;
  const clouds = M(new THREE.SphereGeometry(ER * 1.015, 64, 32), new THREE.MeshStandardMaterial({ map: cloudTex, transparent: true, depthWrite: false, roughness: 1 }), EP, [0.4, 0, 0.2], g); clouds.castShadow = false;
  const rim = M(new THREE.SphereGeometry(ER * 1.08, 48, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(vec3(0.35,0.6,1.0)*f*2.2, f); }' }), EP, [0, 0, 0], g); rim.castShadow = false;
  // ringed planet far off
  const pl = M(new THREE.SphereGeometry(14, 48, 24), new THREE.MeshStandardMaterial({ map: canvasTex(256, 128, (c, w, h) => { for (let y = 0; y < h; y += 6) { c.fillStyle = ['#e8c890', '#c89a6a', '#f0dcb0', '#b08060'][(y / 6 | 0) % 4]; c.fillRect(0, y, w, 6); } }), roughness: 0.8 }), [150, 110, -320], [0.3, 0, 0.3], g); pl.castShadow = false;
  const ring = M(new THREE.RingGeometry(19, 30, 64), new THREE.MeshStandardMaterial({ color: '#d8c0a0', side: THREE.DoubleSide, transparent: true, opacity: 0.7, roughness: 0.8 }), [150, 110, -320], [1.2, 0.2, 0.3], g); ring.castShadow = false;
  // rocket on a pad
  const RK = new THREE.Group(); RK.position.set(o.rocketX ?? 5.5, 0, o.rocketZ ?? -7.5); g.add(RK);
  const padY = hgt(RK.position.x, RK.position.z); RK.position.y = padY;
  M(new THREE.CylinderGeometry(3, 3.3, 0.4, 32), MAT.matte('#6a6a70', 0.7), [0, 0.2, 0], [0, 0, 0], RK);
  const ship = new THREE.Group(); RK.add(ship); ship.position.y = 0.4; const white = MAT.paint('#f2f2f0', { r: 0.4 }), red = MAT.paint(o.rocketCol ?? '#d8302a', { r: 0.35 });
  M(lathe([[0.001, 0], [0.9, 0.0], [1.0, 0.6], [1.0, 6.0], [0.95, 6.6], [0.6, 8.0], [0.2, 8.9], [0.001, 9.1]]), white, [0, 1.2, 0], [0, 0, 0], ship);
  M(lathe([[0.962, 0], [0.612, 1.4], [0.212, 2.3], [0.001, 2.51]]), red, [0, 1.2 + 6.6, 0], [0, 0, 0], ship);   // red nose over the top of the body
  for (const y of [2.4, 5.2]) M(new THREE.CylinderGeometry(1.012, 1.012, 0.25, 40, 1, true), red, [0, y, 0], [0, 0, 0], ship);
  M(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), MAT.chrome(), [0, 6.2, 0.98], [Math.PI / 2, 0, 0], ship); M(new THREE.CircleGeometry(0.22, 24), MAT.glass('#3a6aa8', { env: 2 }), [0, 6.2, 1.02], [0, 0, 0], ship);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(1.3, -0.4); fin.lineTo(1.3, 0.4); fin.lineTo(0, 2.6); fin.lineTo(0, 0);
    const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: false }); fg.translate(0, 0, -0.05); const f = M(fg, red, [Math.cos(a) * 0.95, 1.2, Math.sin(a) * 0.95], [0, -a, 0], ship); }
  M(lathe([[0.35, 0], [0.55, -0.9], [0.62, -1.05]]), MAT.metal('#555', 0.35, { x: { side: THREE.DoubleSide } }), [0, 1.25, 0], [0, 0, 0], ship);
  const flame = M(new THREE.ConeGeometry(0.55, 3.2, 20, 1, true), MAT.glow('#ffb04a', 6, { x: { transparent: true, opacity: 0.9, side: THREE.DoubleSide } }), [0, -1.4, 0], [Math.PI, 0, 0], ship); flame.castShadow = false; flame.visible = false;
  const core = M(new THREE.ConeGeometry(0.3, 2, 16, 1, true), MAT.glow('#fff4d0', 10, { x: { transparent: true, opacity: 0.95 } }), [0, -0.8, 0], [Math.PI, 0, 0], ship); core.castShadow = false; core.visible = false;
  const fl = new THREE.PointLight('#ffb04a', 0, 30, 1.5); fl.position.set(0, -0.5, 0); ship.add(fl);
  const smoke = M(new THREE.TorusGeometry(1, 0.6, 12, 32), MAT.matte('#d8d4cc', 1, { x: { transparent: true, opacity: 0.8 } }), [0, 0.6, 0], [Math.PI / 2, 0, 0], RK); smoke.visible = false; smoke.castShadow = false;
  const rocket = { g: ship, pad: RK, launch(k, t = 0) { const on = k > 0; flame.visible = core.visible = smoke.visible = on; fl.intensity = on ? 40 : 0;
      ship.position.y = 0.4 + Math.pow(Math.max(0, k - 0.15) / 0.85, 2.2) * 60; const f = 1 + Math.sin(t * 40) * 0.08; flame.scale.set(f, 1 + k * 0.8 + Math.sin(t * 33) * 0.1, f);
      smoke.scale.setScalar(1 + k * 5); smoke.material.opacity = 0.8 * (1 - k); return rocket; } };
  // satellite
  const sat = new THREE.Group(); g.add(sat); M(new RoundedBoxGeometry(1.2, 1.2, 1.6, 2, 0.06), MAT.brass({ r: 0.35 }), [0, 0, 0], [0, 0, 0], sat);
  const pan = new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#1a2a5a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6a8ac8'; c.lineWidth = 2; for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }), metalness: 0.6, roughness: 0.3 });
  for (const s of [-1, 1]) M(new THREE.BoxGeometry(4, 0.04, 1.1), pan, [s * 2.7, 0, 0], [0, 0, 0], sat);
  M(lathe([[0.001, 0], [0.7, 0.25]]), MAT.chrome({ r: 0.2, x: { side: THREE.DoubleSide } }), [0, 0.6, 0], [0, 0, 0], sat);
  // ready models: scanned moon rocks around the marks, a lunar module, an instrument box by the footprints
  const rocks = [[-4.5, -3, 1.4], [3.2, 1.6, 0.6], [-2.6, -6.5, 2.2], [7.5, -2.5, 1.0], [-7.5, 1.5, 0.9], [1.4, -4.2, 0.5], [-1.2, 2.6, 0.35], [10, -12, 3], [-12, -9, 2.6], [4.5, 3.5, 0.4]];
  const ready = Promise.all([
    ...rocks.map(([x, z, s], i) => put(g, `moon_rock_0${i % 7 + 1}`, [x, hgt(x, z) - s * 0.15, z], { length: s, rot: i * 1.7 })),
    put(g, 'lunar_module', [-6.5, hgt(-6.5, -7.5), -7.5], { height: 6.5, rot: 0.5 }),
    put(g, 'vintage_spacecraft_instrument', [1.6, 0, -1.6], { length: 0.6, rot: -0.4 }),
  ]);
  return { g, ready, earth, rocket, sat, ground, height: hgt, marks: { a: [-0.8, 0, 0.2], b: [0, 0, 0.2], c: [0.8, 0, 0.2] },
    update(t) { earth.rotation.y = 0.4 + t * 0.03; clouds.rotation.y = 0.4 + t * 0.04; sat.position.set(-30 + t * 1.6, 26, -60); sat.rotation.set(t * 0.1, t * 0.2, 0.3); } };
}
