// Cutaway: the explaining device of look v2. Any object turns into a glass box with glowing edges, and what is
// inside is shown: a liquid level, a stack of items, or drifting particles. A counter on screen goes with it
// (comic.js counter()). Works on anything: a tank, a fridge, a lung, a wallet, a battery.
//
//   const X = cutaway(scene, fridge.g, { liquid: '#2aa0ff' });   // whole object becomes glass
//   cutaway(scene, car, { liquid, box: [[x0,y0,z0],[x1,y1,z1]], ghost: true })   // one part inside, the body turns faint   // or { items: { n: 40, color: '#ffc93c', shape: 'coin' } }, { gas: '#ffd0a0' }
//   X.on(true); X.level(k)   // 0..1 liquid height;  X.count(n) items shown;  X.gas(k) particle density
//   X.top()                  // world point on the top-left corner, to hang a counter on (scr(cam, X.top()))
import { THREE, MAT, M } from '../cine.js';

let SEED = 1;
const rnd0 = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

export function cutaway(scene, target, o = {}) {
  target.updateMatrixWorld(true);
  const box = o.box ? new THREE.Box3(new THREE.Vector3(...o.box[0]), new THREE.Vector3(...o.box[1])) : new THREE.Box3().setFromObject(target);
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const pad = o.pad ?? 0.02; size.addScalar(pad * 2);
  // a Group target carries the glass with it (a box on a belt, a boat on waves); a single Mesh keeps it in the scene
  const carry = !target.isMesh; const g = new THREE.Group(); g.visible = false;
  if (carry) { target.add(g); g.position.copy(target.worldToLocal(c.clone())); const ws = target.getWorldScale(new THREE.Vector3()); size.divide(ws); } else { g.position.copy(c); scene.add(g); }
  const tint = o.tint ?? '#bfefff', edge = o.edge ?? '#9fe6ff';
  const glass = M(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshPhysicalMaterial({ color: tint, transparent: true, opacity: 0.14, roughness: 0.05, clearcoat: 1,
    emissive: '#3aa8ff', emissiveIntensity: 0.22, depthWrite: false }), [0, 0, 0], [0, 0, 0], g);
  glass.castShadow = false; glass.userData.noAO = true;
  { const em = MAT.glow(edge, o.edgeK ?? 3.2), ex = [size.x / 2, size.y / 2, size.z / 2], r = o.edgeR ?? Math.max(0.008, Math.min(size.x, size.y, size.z) * 0.008);
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
      const ax = 3 - a - b, p = [0, 0, 0]; p[a] = s1 * ex[a]; p[b] = s2 * ex[b];
      const geo = new THREE.CylinderGeometry(r, r, ex[ax] * 2 + r * 2, 6); if (ax === 0) geo.rotateZ(Math.PI / 2); if (ax === 2) geo.rotateX(Math.PI / 2);
      const m = M(geo, em, p, [0, 0, 0], g); m.castShadow = false; m.userData.noAO = true; } }
  const inner = [size.x - pad * 4, size.y - pad * 4, size.z - pad * 4];
  // ghost: the object stays as a faint shell around the glass (for a part inside it: a tank in a car, a lung in a chest)
  const ghost = [];
  const mine = new Set(); g.traverse(m => mine.add(m));
  if (o.ghost) target.traverse(m => { if (m.isMesh && !mine.has(m)) { const gm = m.material.clone(); gm.transparent = true; gm.opacity = o.ghost === true ? 0.3 : o.ghost; gm.depthWrite = false;
    ghost.push([m, m.material, gm]); } });
  const X = { g, box, size, on(b) { g.visible = b; if (o.ghost) { ghost.forEach(([m, orig, gm]) => { m.material = b ? gm : orig; m.castShadow = !b; }); }
      else if (o.hide !== false) { if (carry) target.children.forEach(ch => { if (ch !== g) ch.visible = !b; }); else target.visible = !b; } return X; },
    top() { g.updateWorldMatrix(true, false); return g.localToWorld(new THREE.Vector3(-size.x / 2, size.y / 2, size.z / 2)).toArray(); } };
  // liquid: a block whose height is the level, with a brighter surface sheet
  if (o.liquid) {
    const wat = M(new THREE.BoxGeometry(inner[0], 1, inner[2]), new THREE.MeshStandardMaterial({ color: '#0a3a6a', emissive: o.liquid, emissiveIntensity: 1.1, transparent: true, opacity: 0.82, roughness: 0.1, depthWrite: false }), [0, 0, 0], [0, 0, 0], g);
    const sheet = M(new THREE.PlaneGeometry(inner[0], inner[2]), MAT.glow(o.liquid, 2.2, { x: { transparent: true, opacity: 0.6 } }), [0, 0, 0], [-Math.PI / 2, 0, 0], g);
    for (const m of [wat, sheet]) { m.castShadow = false; m.userData.noAO = true; }
    X.level = (k) => { k = Math.max(0.001, Math.min(1, k)); wat.scale.y = k * inner[1]; wat.position.y = -inner[1] / 2 + k * inner[1] / 2; sheet.position.y = -inner[1] / 2 + k * inner[1] + 0.002; return X; };
    X.level(o.level ?? 0.5);
  }
  // items: a neat stack (coins, cubes, pills, cells) filling bottom-up; count(n) shows the first n
  if (o.items) {
    const it = o.items, s = it.size ?? Math.min(inner[0], inner[2]) / 6, shape = it.shape ?? 'cube';
    const geo = shape === 'coin' ? new THREE.CylinderGeometry(s * 0.5, s * 0.5, s * 0.18, 24) : shape === 'ball' ? new THREE.SphereGeometry(s * 0.48, 16, 12) : new THREE.BoxGeometry(s * 0.92, s * 0.92, s * 0.92);
    const mat = it.mat ?? (shape === 'coin' ? MAT.brass() : MAT.plastic(it.color ?? '#ffc93c'));
    const cols = Math.max(1, Math.floor(inner[0] / s)), rows = Math.max(1, Math.floor(inner[2] / s)), layerH = shape === 'coin' ? s * 0.2 : s;
    const n = it.n ?? cols * rows * Math.max(1, Math.floor(inner[1] / layerH));
    const im = new THREE.InstancedMesh(geo, mat, n); const ob = new THREE.Object3D(); const r = rnd0((SEED++) * 7919);
    for (let i = 0; i < n; i++) { const L = Math.floor(i / (cols * rows)), j = i % (cols * rows);
      ob.position.set(-inner[0] / 2 + s * (j % cols + 0.5) + (r() - 0.5) * s * 0.08, -inner[1] / 2 + layerH * (L + 0.5), -inner[2] / 2 + s * (Math.floor(j / cols) + 0.5) + (r() - 0.5) * s * 0.08);
      ob.rotation.set(0, r() * 0.6, 0); ob.updateMatrix(); im.setMatrixAt(i, ob.matrix); }
    im.castShadow = true; g.add(im);
    X.max = n; X.count = (k) => { im.count = Math.max(0, Math.min(n, Math.round(k))); return X; }; X.count(it.show ?? n);
  }
  // gas / heat / smell: glowing motes drifting inside the box; gas(k) sets how many are lit
  if (o.gas) {
    const N = o.gasN ?? 400, p = new Float32Array(N * 3), r = rnd0((SEED++) * 104729);
    for (let i = 0; i < N; i++) { p[i * 3] = (r() - 0.5) * inner[0]; p[i * 3 + 1] = (r() - 0.5) * inner[1]; p[i * 3 + 2] = (r() - 0.5) * inner[2]; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: new THREE.Color(o.gas).multiplyScalar(4), size: o.gasSize ?? Math.max(0.02, Math.min(...inner) * 0.12), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(pts); const base = p.slice();
    X.gas = (k, t = 0) => { geo.setDrawRange(0, Math.round(N * Math.max(0, Math.min(1, k))));
      for (let i = 0; i < N; i++) { p[i * 3] = base[i * 3] + Math.sin(t * 0.9 + i) * inner[0] * 0.04; p[i * 3 + 1] = (((base[i * 3 + 1] / inner[1] + 0.5 + t * 0.06 * (0.5 + (i % 7) / 7)) % 1) - 0.5) * inner[1]; }
      geo.attributes.position.needsUpdate = true; return X; };
    X.gas(o.gasK ?? 0.6);
  }
  return X;
}
