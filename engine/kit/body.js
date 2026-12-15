// Body in cutaway: a big anatomy model (2.6 m, so organs read on a phone) on a plinth in a dark gallery with
// spotlights. The skin turns to glass and the organs show: brain, lungs, heart, liver, stomach, intestines,
// kidneys, bladder, spine, ribs. Any organ can glow; the heart beats; the lungs breathe. Light preset 'indoor'
// (or 'night' for a dark museum).
//   const B = body(scene, { x: 0, z: -1.2 });
//   B.xray(k)              0 solid skin .. 1 glass skin (organs fully visible)
//   B.organs.heart.glow(k) any of: brain lungs heart liver stomach gut kidneys bladder spine ribs
//   B.at('heart')          world point of an organ, for an arrow, a bubble or a camera target
//   B.update(t)            heartbeat and breathing
import { THREE, MAT, M, surface, canvasTex, lamp } from '../cine.js';
import { model, put } from './model.js';

export function body(scene, o = {}) {
  const g = new THREE.Group(); scene.add(g); const S = o.scale ?? 1.5;
  // gallery: dark floor and back wall, a plinth, two spotlights from above
  M(new THREE.PlaneGeometry(30, 30), surface('planks', { color: '#8a6248', rep: [8, 8], bump: 2 }), [0, 0, 0], [-Math.PI / 2, 0, 0], g);
  M(new THREE.PlaneGeometry(30, 8), MAT.matte(o.wall ?? '#2f6076', 0.9), [0, 4, (o.z ?? -1.2) - 3], [0, 0, 0], g);
  const fig = new THREE.Group(); fig.position.set(o.x ?? 0, 0.5, o.z ?? -1.2); g.add(fig);
  M(new THREE.CylinderGeometry(0.9, 1.0, 0.5, 40), MAT.paint('#e8e4dc', { r: 0.5 }), [0, -0.25, 0], [0, 0, 0], fig);
  const plaque = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#c8a050'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a1a0a'; c.font = '900 64px SF, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.label ?? 'HUMAN BODY', w / 2, h / 2 + 4); });
  M(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshStandardMaterial({ map: plaque, metalness: 0.6, roughness: 0.35 }), [0, -0.25, 0.97], [-0.12, 0, 0], fig);
  for (const s of [-1, 1]) { const sp = new THREE.SpotLight('#fff0dc', o.spotK ?? 130, 14, 0.38, 0.55, 1.6); sp.position.set(s * 2.2, 6.5, (o.z ?? -1.2) + 2.5); sp.target.position.set(o.x ?? 0, 1.6, o.z ?? -1.2); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); g.add(sp, sp.target); }
  // the gallery around it: wainscot and cornice, washed wall, framed prints, glass cases with organs, ropes
  const Z = (o.z ?? -1.2) - 3, wood = MAT.paint('#e8e0d0', { r: 0.6 });
  M(new THREE.BoxGeometry(30, 1.0, 0.08), wood, [0, 0.5, Z + 0.04], [0, 0, 0], g); M(new THREE.BoxGeometry(30, 0.08, 0.14), wood, [0, 1.04, Z + 0.07], [0, 0, 0], g); M(new THREE.BoxGeometry(30, 0.3, 0.2), wood, [0, 5.2, Z + 0.1], [0, 0, 0], g);
  for (let x = -12; x <= 12; x += 1.5) M(new THREE.BoxGeometry(0.05, 0.8, 0.03), MAT.matte('#c8bca8'), [x, 0.5, Z + 0.09], [0, 0, 0], g);
  const print = (draw) => canvasTex(400, 560, (c, w, h) => { c.fillStyle = '#f4ead2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5a3a2a'; c.fillStyle = '#c8503a'; c.lineWidth = 8; c.lineCap = 'round'; draw(c, w, h); c.fillStyle = '#5a3a2a'; for (let i = 0; i < 3; i++) c.fillRect(110 + i * 14, 480 + i * 18, 180 - i * 28, 6); });
  const PR = [print((c) => { c.beginPath(); c.moveTo(200, 400); c.bezierCurveTo(20, 270, 90, 110, 200, 190); c.bezierCurveTo(310, 110, 380, 270, 200, 400); c.fill(); c.stroke(); }), print((c) => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(200 + s * 20, 160); c.bezierCurveTo(200 + s * 150, 130, 200 + s * 170, 400, 200 + s * 120, 410); c.bezierCurveTo(200 + s * 60, 420, 200 + s * 30, 340, 200 + s * 20, 160); c.fill(); c.stroke(); } c.beginPath(); c.moveTo(200, 90); c.lineTo(200, 220); c.stroke(); }),
    print((c) => { c.beginPath(); c.ellipse(200, 250, 130, 160, 0, 0, 7); c.fillStyle = '#e8a0a8'; c.fill(); c.stroke(); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(130 + (i % 3) * 70, 200 + Math.floor(i / 3) * 90, 34, 0.3 * i, 4 + 0.3 * i); c.stroke(); } })];
  for (const [i, x] of [-3.4, 3.4, -6.0].entries()) { M(new THREE.BoxGeometry(1.25, 1.7, 0.06), MAT.brass({ r: 0.4 }), [x, 2.7, Z + 0.05], [0, 0, 0], g); M(new THREE.PlaneGeometry(1.1, 1.55), new THREE.MeshStandardMaterial({ map: PR[i], roughness: 0.8 }), [x, 2.7, Z + 0.09], [0, 0, 0], g); }
  for (const x of [-5.2, -1.7, 1.7, 5.2]) { const wl = new THREE.SpotLight('#ffe2b8', 70, 9, 0.75, 0.9, 1.4); wl.position.set(x, 5.0, Z + 1.3); wl.target.position.set(x, 1.6, Z); g.add(wl, wl.target); M(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 14), MAT.matte('#1a1a1e'), [x, 5.0, Z + 1.2], [0.5, 0, 0], g); }
  const CASES = [[-2.3, -2.4], [2.3, -2.4], [-4.4, -0.8], [4.4, -0.8]]; for (const [x, z] of CASES) { M(new THREE.BoxGeometry(0.75, 1.0, 0.75), wood, [x, 0.5, z], [0, 0, 0], g); const gl = M(new THREE.BoxGeometry(0.7, 0.75, 0.7), MAT.glass('#dff4fa', { op: 0.1, env: 1.2 }), [x, 1.38, z], [0, 0, 0], g); gl.castShadow = false; gl.userData.noAO = true;
    const cl = new THREE.PointLight('#fff0d8', 1.6, 2.2, 1.4); cl.position.set(x, 1.7, z + 0.15); g.add(cl); }
  for (const s of [-1, 1]) { const P = [[s * 1.25, 0.15], [s * 1.25, -2.2]]; P.forEach(([x, z]) => { M(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 12), MAT.brass(), [x, 0.48, z], [0, 0, 0], g); M(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 20), MAT.brass(), [x, 0.02, z], [0, 0, 0], g); M(new THREE.SphereGeometry(0.05, 14, 10), MAT.brass(), [x, 0.98, z], [0, 0, 0], g); });
    const c = []; for (let i = 0; i <= 12; i++) c.push(new THREE.Vector3(P[0][0], 0.85 - Math.sin(i / 12 * Math.PI) * 0.22, P[0][1] + (P[1][1] - P[0][1]) * i / 12)); M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 24, 0.028, 8), MAT.matte('#a81e2e', 0.9), [0, 0, 0], [0, 0, 0], g); }
  // the model, in human units (1.75 m) scaled by S
  const man = new THREE.Group(); man.scale.setScalar(S); fig.add(man);
  const skinM = new THREE.MeshPhysicalMaterial({ color: o.skin ?? '#e8c8a8', roughness: 0.55, clearcoat: 0.3, transparent: true, opacity: 1, depthWrite: true });
  const cap = (r, a, b) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), L = v.length(); const m = M(new THREE.CapsuleGeometry(r, L, 8, 20), skinM, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, 0, 0], man);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return m; };
  const skin = [];
  const torso = M(new THREE.CapsuleGeometry(0.16, 0.42, 10, 28), skinM, [0, 1.18, 0], [0, 0, 0], man); torso.scale.set(1.18, 1, 0.7); skin.push(torso);
  const pelvis = M(new THREE.SphereGeometry(0.17, 28, 16), skinM, [0, 0.93, 0], [0, 0, 0], man); pelvis.scale.set(1.05, 0.7, 0.72); skin.push(pelvis);
  skin.push(M(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 16), skinM, [0, 1.52, 0], [0, 0, 0], man));
  const head = M(new THREE.SphereGeometry(0.11, 32, 20), skinM, [0, 1.64, 0.0], [0, 0, 0], man); head.scale.set(0.9, 1.08, 1); skin.push(head);
  for (const s of [-1, 1]) { skin.push(cap(0.045, [s * 0.21, 1.43, 0], [s * 0.27, 1.12, 0.02]), cap(0.04, [s * 0.27, 1.12, 0.02], [s * 0.3, 0.86, 0.08]), cap(0.07, [s * 0.09, 0.88, 0], [s * 0.1, 0.48, 0.01]), cap(0.055, [s * 0.1, 0.48, 0.01], [s * 0.1, 0.07, -0.01]));
    skin.push(M(new THREE.SphereGeometry(0.06, 16, 10), skinM, [s * 0.19, 1.43, 0], [0, 0, 0], man)); const ft = M(new THREE.BoxGeometry(0.08, 0.05, 0.2), skinM, [s * 0.1, 0.025, 0.04], [0, 0, 0], man); skin.push(ft); }
  skin.forEach(m => { m.userData.skin = true; });
  // organs
  const OM = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, clearcoat: 0.6, emissive: c, emissiveIntensity: 0 });
  const blob = (r, p, sc, c, rot = [0, 0, 0]) => { const m = M(new THREE.SphereGeometry(r, 28, 18), OM(c), p, rot, man); m.scale.set(...sc); return m; };
  const O = {};
  O.brain = [blob(0.085, [0, 1.665, 0.0], [1, 0.82, 1.1], '#f0a0b4')];
  const gyri = O.brain[0]; { const pp = gyri.geometry.attributes.position; for (let i = 0; i < pp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pp, i); const n = 1 + 0.06 * Math.sin(v.x * 140) * Math.sin(v.y * 120 + v.z * 90); v.multiplyScalar(n); pp.setXYZ(i, v.x, v.y, v.z); } gyri.geometry.computeVertexNormals(); }
  O.lungs = [-1, 1].map(s => blob(0.07, [s * 0.075, 1.29, 0.0], [1, 1.9, 0.95], '#f49a9a'));
  const heart = new THREE.Group(); heart.position.set(0.025, 1.25, 0.045); man.add(heart); const hm = OM('#d8202a');
  M(new THREE.SphereGeometry(0.03, 16, 12), hm, [-0.016, 0.012, 0], [0, 0, 0], heart); M(new THREE.SphereGeometry(0.03, 16, 12), hm, [0.016, 0.012, 0], [0, 0, 0], heart);
  M(new THREE.ConeGeometry(0.042, 0.07, 16), hm, [0, -0.03, 0], [Math.PI, 0, 0.3], heart); M(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 10), OM('#c83a5a'), [0, 0.05, -0.005], [0, 0, 0.3], heart);
  O.heart = heart.children;
  O.liver = [blob(0.1, [-0.055, 1.12, 0.03], [1.15, 0.45, 0.6], '#8a2a2a', [0, 0, 0.25])];
  O.stomach = [blob(0.06, [0.065, 1.1, 0.045], [1, 0.75, 0.65], '#f0a090', [0, 0, -0.5])];
  { const pts = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 9, rr = 0.025 + 0.055 * (i / 120); pts.push(new THREE.Vector3(Math.cos(a) * rr, 0.99 + Math.sin(a * 0.5) * 0.02 - i * 0.0006, 0.04 + Math.sin(a) * rr * 0.4)); }
    O.gut = [M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.014, 8), OM('#f0b4a0'), [0, 0, 0], [0, 0, 0], man)]; }
  O.kidneys = [-1, 1].map(s => blob(0.03, [s * 0.075, 1.06, -0.05], [0.7, 1.2, 0.6], '#a03a3a'));
  O.bladder = [blob(0.035, [0, 0.9, 0.05], [1, 0.8, 0.8], '#f0d070')];
  O.spine = []; for (let i = 0; i < 18; i++) O.spine.push(M(new THREE.BoxGeometry(0.035, 0.022, 0.03), OM('#f2ece0'), [0, 0.9 + i * 0.034, -0.085], [0, 0, 0], man));
  O.ribs = []; for (let i = 0; i < 6; i++) { const r = M(new THREE.TorusGeometry(0.13 - Math.abs(i - 2) * 0.006, 0.006, 6, 32, Math.PI * 1.7), OM('#f2ece0'), [0, 1.4 - i * 0.045, -0.01], [Math.PI / 2 + 0.25, 0, Math.PI * 0.65], man); r.scale.set(1.12, 0.7, 1); O.ribs.push(r); }
  const organs = {};
  const index = () => { for (const [k, ms] of Object.entries(O)) { ms.forEach(m => { m.castShadow = false; }); organs[k] = { meshes: ms, glow(v) { ms.forEach(m => m.material.emissiveIntensity = v * (k === 'heart' ? 3.2 : 1.2)); return organs[k]; } }; } };
  Object.values(O).flat().forEach(m => m.visible = false); index();
  // ready models (await B.ready): an ecorche as the skin, a real skeleton, sculpted lungs, stomach, gut and heart.
  // fit(): centre a model part, scale its biggest side to `size` (man units), put it at `pos` inside the man.
  const fit = (obj, pos, size) => { const w = new THREE.Group(), box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3());
    obj.position.sub(c); w.add(obj); w.scale.setScalar(size / Math.max(d.x, d.y, d.z)); w.position.set(...pos); man.add(w); return w; };
  const meshesOf = (o) => { const a = []; o.traverse(m => m.isMesh && a.push(m)); return a; };
  const GC = { heart: '#ff2a1a', lungs: '#ff7a8a', brain: '#ff8ab4', liver: '#c8402a', kidneys: '#d84a3a', stomach: '#ff9a7a', gut: '#ffaa8a', spine: '#fff2d0' };
  const glowable = (ms, k, paint) => ms.forEach(m => { const x = m.material = m.material.clone(); if (paint && !x.map) x.color = new THREE.Color(paint);
    x.emissive = new THREE.Color(GC[k] ?? '#ffffff'); x.emissiveIntensity = 0; m.castShadow = false; });
  let xk = 0, lungG = null, lungS = 1;
  const ready = Promise.all([
    ...[['heart_real', 0.42, 0], ['brain', 0.5, -1.2], ['kidney', 0.5, 0], ['organs', 0.5, 0]].map(([id, size, rot], i) => put(g, id, [CASES[i][0], 1.06, CASES[i][1]], { length: size, rot })),
    model('anatomy_muscles', { height: 1.75 }).then(m => { man.add(m.g); m.g.rotation.y = o.turnBody ?? 0; skin.forEach(x => x.visible = false);
      skin.length = 0; meshesOf(m.g).forEach(x => { x.material = x.material.clone(); x.material.transparent = true; x.userData.skin = true; skin.push(x); }); }).catch(() => {}),
    model('anatomy_skeleton', { height: 1.72 }).then(m => { man.add(m.g); [...O.spine, ...O.ribs].forEach(x => x.visible = false); const ms = meshesOf(m.g); glowable(ms, 'spine'); O.spine = ms; O.ribs = []; }).catch(() => {}),
    model('organs', {}).then(m => { const pick = (re) => meshesOf(m.g).filter(x => re.test(x.name) || re.test(x.parent?.name ?? '') || re.test(x.material?.name ?? ''));
      for (const [k, re, pos, size] of [['lungs', /lung/i, [0, 1.3, 0.0], 0.3], ['stomach', /stomach/i, [0.07, 1.1, 0.05], 0.13], ['gut', /intestin/i, [0, 0.98, 0.05], 0.24]]) {
        const ms = pick(re); if (!ms.length) continue; const grp = new THREE.Group(); ms.forEach(x => { x.updateWorldMatrix(true, false); const c = x.clone(); c.applyMatrix4(x.matrixWorld); grp.add(c); });
        const wr = fit(grp, pos, size); if (k === 'lungs') { lungG = wr; lungS = wr.scale.x; } O[k].forEach(x => x.visible = false); const nm = meshesOf(grp); glowable(nm, k); O[k] = nm; } }).catch(() => {}),
    model('heart_real', {}).catch(() => model('heart', {})).then(m => { const h = fit(m.g, [0, 0, 0], 0.12); heart.children.forEach(x => x.visible = false); man.remove(h); heart.add(h);
      heart.position.z = 0.064; const ms = meshesOf(h); glowable(ms, 'heart'); O.heart = ms; }).catch(() => {}),
    // one model per organ: id, organ key, centre (man units), biggest side, yaw
    ...[['liver', 'liver', [-0.06, 1.13, 0.035], 0.2, 0], ['brain', 'brain', [0, 1.668, -0.016], 0.15, 0], ['kidney', 'kidneys', [0, 1.05, -0.05], 0.19, 0]].map(([id, k, pos, size, yaw]) =>
      model(id, {}).then(m => { m.g.rotation.y = yaw; const w = fit(m.g, pos, size); O[k].forEach(x => x.visible = false); const ms = meshesOf(w); glowable(ms, k, k === 'liver' ? '#7a2a22' : null); O[k] = ms; }).catch(() => {})),
  ]).then(() => { index(); B.xray(xk); });
  const B = { g, fig, man, organs, skin, ready, marks: { a: [-1.0, 0, 0.8], b: [1.0, 0, 0.8], c: [1.8, 0, 1.0] },
    xray(k) { xk = k; const show = k > 0.02; Object.values(O).flat().forEach(m => m.visible = show); skin.forEach(m => { m.material.opacity = 1 - k * 0.82; m.material.depthWrite = k < 0.5; m.castShadow = k < 0.5; }); return B; },
    at(name) { scene.updateMatrixWorld(true); const b = new THREE.Box3(); O[name].forEach(m => b.expandByObject(m)); return b.getCenter(new THREE.Vector3()).toArray(); },
    update(t) { const b = 1 + 0.12 * Math.pow(Math.max(0, Math.sin(t * 7.5)), 6); heart.scale.setScalar(b); const br = 1 + 0.06 * Math.sin(t * 1.6); if (lungG) lungG.scale.setScalar(lungS * br); else O.lungs.forEach(m => m.scale.set(br, 1.9 * (1 + (br - 1) * 0.5), 0.95 * br)); },
    /** after update(): the film's own heartbeat / breath, 1 = at rest */
    heart(k) { heart.scale.setScalar(k); }, breathe(k) { if (lungG) lungG.scale.setScalar(lungS * k); } };
  return B.xray(0);
}
