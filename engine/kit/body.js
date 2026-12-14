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

export function body(scene, o = {}) {
  const g = new THREE.Group(); scene.add(g); const S = o.scale ?? 1.5;
  // gallery: dark floor and back wall, a plinth, two spotlights from above
  M(new THREE.PlaneGeometry(30, 30), surface('planks', { color: '#4a3a30', rep: [8, 8], bump: 2 }), [0, 0, 0], [-Math.PI / 2, 0, 0], g);
  M(new THREE.PlaneGeometry(30, 8), surface('stucco', { color: o.wall ?? '#2a3a4a', rep: [8, 2], bump: 1 }), [0, 4, (o.z ?? -1.2) - 3], [0, 0, 0], g);
  const fig = new THREE.Group(); fig.position.set(o.x ?? 0, 0.5, o.z ?? -1.2); g.add(fig);
  M(new THREE.CylinderGeometry(0.9, 1.0, 0.5, 40), MAT.paint('#e8e4dc', { r: 0.5 }), [0, -0.25, 0], [0, 0, 0], fig);
  const plaque = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#c8a050'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a1a0a'; c.font = '900 64px SF, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.label ?? 'HUMAN BODY', w / 2, h / 2 + 4); });
  M(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshStandardMaterial({ map: plaque, metalness: 0.6, roughness: 0.35 }), [0, -0.25, 0.97], [-0.12, 0, 0], fig);
  for (const s of [-1, 1]) { const sp = new THREE.SpotLight('#fff0dc', o.spotK ?? 260, 14, 0.38, 0.55, 1.6); sp.position.set(s * 2.2, 6.5, (o.z ?? -1.2) + 2.5); sp.target.position.set(o.x ?? 0, 1.6, o.z ?? -1.2); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); g.add(sp, sp.target); }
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
  const organs = {}; for (const [k, ms] of Object.entries(O)) { ms.forEach(m => { m.visible = false; m.castShadow = false; }); organs[k] = { meshes: ms, glow(v) { ms.forEach(m => m.material.emissiveIntensity = v * 1.8); return organs[k]; } }; }
  const B = { g, fig, man, organs, skin, marks: { a: [-1.0, 0, 0.8], b: [1.0, 0, 0.8], c: [1.8, 0, 1.0] },
    xray(k) { const show = k > 0.02; Object.values(O).flat().forEach(m => m.visible = show); skin.forEach(m => { m.material.opacity = 1 - k * 0.82; m.material.depthWrite = k < 0.5; m.castShadow = k < 0.5; }); return B; },
    at(name) { const m = O[name][0]; m.updateWorldMatrix(true, false); return m.getWorldPosition(new THREE.Vector3()).toArray(); },
    update(t) { const b = 1 + 0.12 * Math.pow(Math.max(0, Math.sin(t * 7.5)), 6); heart.scale.setScalar(b); const br = 1 + 0.06 * Math.sin(t * 1.6); O.lungs.forEach(m => m.scale.set(br, 1.9 * (1 + (br - 1) * 0.5), 0.95 * br)); } };
  return B.xray(0);
}
