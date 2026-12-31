// Ready 3D models from models/catalog.json, over a thousand. Find one: python3 scripts/get_models.py --find horse.
// The renderer downloads a model the first time a scene asks for it, so a scene only needs the id.
// Props:  const f = await model('fridge_zil')  ->  standing on y = 0 at its real height (MODELS below), own axes.
//   o.height / o.length (m), o.scale, o.turn (extra yaw), o.center (centre on y = 0 instead of standing on it).
//   o.part: /regex/ keeps only the matching pieces of a kit model (one pipe, one barrel).
//   load several at once:  const [a, b] = await Promise.all([model('x'), model('y')]);
//   const m = await model('car_canyon_taxi', { color, dirt })   ->  { g, size, meshes, lights(on), wheels }
// The model is scaled to its real length (catalog length_m), its longest side laid along +x, its wheels on y = 0,
// centred on the origin, every mesh casting and receiving shadows. Put m.g where you need it.
//   o.flip: turn 180° (if the nose ends up on -x);  o.color: repaint the body (the biggest painted material);
//   o.dirt 0..1: dulls and darkens paint toward the ground
//   Models with their own movement (catalog "moves": true; a running tiger, a flying owl):  m.clips = their names,
//   m.play(t, { clip: 0 | 'Run', speed: 1 }) in every frame of the shot sets the pose for the time t (loops)
import { THREE, canvasTex } from '../cine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';   // a plain clone() leaves rigged animals without their bones

const CACHE = new Map(), loader = new GLTFLoader();
// older Sketchfab files describe materials as specular/glossiness, which three.js no longer reads: without this they
// load grey. Diffuse colour and texture become the base colour, glossiness becomes roughness.
loader.register((parser) => ({ name: 'KHR_materials_pbrSpecularGlossiness', extendMaterialParams(i, p) {
  const e = parser.json.materials[i].extensions?.KHR_materials_pbrSpecularGlossiness; if (!e) return Promise.resolve(); const jobs = [];
  const d = e.diffuseFactor; p.color = new THREE.Color().setRGB(d?.[0] ?? 1, d?.[1] ?? 1, d?.[2] ?? 1, THREE.LinearSRGBColorSpace); if (d && d[3] !== undefined) p.opacity = d[3];
  p.metalness = 0; p.roughness = Math.max(0.15, 1 - (e.glossinessFactor ?? 1) * (e.specularGlossinessTexture ? 0.55 : 1));
  const sp = e.specularFactor ?? [1, 1, 1]; if (!e.specularGlossinessTexture && Math.max(...sp) > 0.5) p.metalness = 0.8;
  if (e.diffuseTexture) jobs.push(parser.assignTexture(p, 'map', e.diffuseTexture, THREE.SRGBColorSpace)); return Promise.all(jobs); } }));

// sizes and turns of the models that are not in the core set come from the catalog itself
let CAT; const catalog = () => CAT ??= fetch('/catalog.json').then(r => r.json()).then(c => new Map(c.models.map(m => [m.id, m]))).catch(() => new Map());
const fromCat = (m) => !m || m.core ? null : { ...m, drop: m.drop && new RegExp(m.drop) };

export async function model(id, o = {}) {
  if (!CACHE.has(id)) CACHE.set(id, loader.loadAsync(`/models/${id}/scene.gltf`));
  const gl = await CACHE.get(id), src = cloneRig(gl.scene);
  const meta = (o.meta ?? MODELS[id]) || fromCat((await catalog()).get(id)) || {};
  if (o.part) { const kill = []; src.traverse(n => { if (n.isMesh && !o.part.test(n.name) && !o.part.test(n.parent?.name ?? '')) kill.push(n); }); kill.forEach(n => n.parent?.remove(n)); }
  if (meta.drop) { const kill = []; src.traverse(n => { if (n !== src && meta.drop.test(n.name)) kill.push(n); }); kill.forEach(n => n.parent?.remove(n)); }
  if (meta.opaque) src.traverse(m => { if (m.isMesh) for (const x of [m.material].flat()) { x.transparent = false; x.depthWrite = true; x.alphaTest = 0.5; } });
  const inner = new THREE.Group(); inner.add(src);
  // a rigged model is measured in its first pose of movement, not in the T-pose it was built in
  const clips = gl.animations ?? [], mixer = clips.length ? new THREE.AnimationMixer(src) : null; let action = null;
  const play = (t, { clip = meta.clip ?? 0, speed = 1 } = {}) => { if (!mixer) return; const c = typeof clip === 'number' ? clips[clip] : clips.find(q => q.name === clip) ?? clips.find(q => q.name.toLowerCase().includes(String(clip).toLowerCase())) ?? clips[0]; if (!c) return;
    if (action?.getClip() !== c) { mixer.stopAllAction(); action = mixer.clipAction(c); action.play(); } mixer.setTime(Math.max(0, t * speed)); };
  play(0); src.updateMatrixWorld(true); src.traverse(m => { if (m.isSkinnedMesh) { m.frustumCulled = false; m.computeBoundingBox(); } });
  // vehicles: lay the longest horizontal side along x. Props keep their own axes (o.turn / meta.turn: extra yaw).
  const exact = !MODELS[id] && !o.meta && meta.core === undefined && !!meta.link;   // measured by every vertex: a part that lies tilted in its file gives a box that is too big
  let box = new THREE.Box3().setFromObject(src, exact), sz = box.getSize(new THREE.Vector3());
  const along = o.along ?? meta.along ?? !!(meta.length_m && !meta.height_m);
  if (along && sz.z > sz.x) inner.rotation.y = Math.PI / 2;
  if (o.flip ?? meta.flip) inner.rotation.y += Math.PI;
  inner.rotation.y += o.turn ?? meta.turn ?? 0;
  const g = new THREE.Group(); g.add(inner); g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(inner, exact); sz = box.getSize(new THREE.Vector3());
  // size: o.height / meta.height_m (m, tall things), else o.length / meta.length_m (longest side), else as modelled
  const H = o.height ?? meta.height_m, L = o.length ?? meta.length_m;
  const k = (H ? H / sz.y : L ? L / Math.max(sz.x, sz.z) : 1) * (o.scale ?? 1); inner.scale.setScalar(k); g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(inner, exact); const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, (o.center ?? meta.center) ? -c.y : -box.min.y, -c.z);
  const meshes = [], mats = new Map();
  inner.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; meshes.push(m);
    m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : m.material.clone();
    for (const x of [m.material].flat()) { x.envMapIntensity = 1.2; const n = (x.name || '').toLowerCase(); mats.set(x, (mats.get(x) ?? 0) + (m.geometry.attributes.position.count)); } });
  if (o.color) { let best = null, bc = 0; for (const [x, cnt] of mats) { const n = (x.name || '').toLowerCase(); if (/glass|window|tire|tyre|rubber|chrome|light|interior/.test(n)) continue; if (cnt > bc) { bc = cnt; best = x; } }
    if (best) { best.color = new THREE.Color(o.color); if (best.map) best.map = null; best.needsUpdate = true; } }
  if (o.dirt) for (const x of mats.keys()) if (x.roughness !== undefined) x.roughness = Math.min(1, x.roughness + o.dirt * 0.3);
  if (o.shadow === false) meshes.forEach(m => m.castShadow = false);
  const wheels = []; inner.traverse(m => { if (/wheel|tire|tyre/i.test(m.name) && m.children.length === 0) wheels.push(m); });
  return { g, size: [sz.x * k, sz.y * k, sz.z * k], meshes, wheels, clips: clips.map(c => c.name), anims: clips, play, materials: [...mats.keys()],
    lights(on) { if (!g.userData.lamps && meta.lamps) g.userData.lamps = lampsOn(g, meta.lamps, Math.max(sz.x, sz.z) * k); if (g.userData.lamps) g.userData.lamps.visible = !!on; } };
}

// Car lamps. The models keep lamps and windows in one material, so lamps are found by place instead: meta.lamps =
// { f: [y, z, w, h], r: [y, z, w, h] } in metres (f: headlights at +x, r: tail lights at -x; mirrored to -z). A ray
// from outside finds the body there; a lit lens sits on it with a halo, headlights throw a beam, tails a red pool.
const GLOW = (() => { let t; return () => t ??= canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); for (let i = 0; i <= 12; i++) { const q = i / 12; gr.addColorStop(q, `rgba(255,255,255,${(Math.pow(1 - q, 3.2) * 0.9).toFixed(3)})`); } c.fillStyle = gr; c.fillRect(0, 0, w, h); }); })();
const LENS = (() => { let t; return () => t ??= canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.filter = 'blur(5px)'; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(14, 14, w - 28, h - 28, 34); c.fill(); }); })();
function lampsOn(g, L, len) {
  const G = new THREE.Group(), ray = new THREE.Raycaster(), keep = [g.parent, g.position.clone(), g.quaternion.clone(), g.scale.clone()];
  g.parent?.remove(g); g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.set(1, 1, 1); g.updateMatrixWorld(true);   // measure in the car's own axes
  for (const [key, dir, col, k] of [['f', 1, '#fff0c8', 5], ['r', -1, '#ff2a14', 3.2]]) { if (!L[key]) continue; const [y, z, w, h] = L[key];
    for (const s of [1, -1]) { let x = null; for (const [a, b] of [[0, 0], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) {   // the most forward point under the lens, so a chrome bezel never hides it
        ray.set(new THREE.Vector3(dir * len, y + a * h, s * z + b * w), new THREE.Vector3(-dir, 0, 0)); const hit = ray.intersectObject(g, true)[0]; if (hit && Math.abs(hit.point.x) > len * 0.3) x = x === null ? hit.point.x : dir * Math.max(dir * x, dir * hit.point.x); }
      x ??= dir * len * 0.48;
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: LENS(), color: new THREE.Color(col).multiplyScalar(k), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
      lens.position.set(x + dir * 0.03, y, s * z); lens.rotation.y = dir * Math.PI / 2; lens.userData.noAO = true;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW(), color: new THREE.Color(col).multiplyScalar(key === 'f' ? 0.5 : 0.45), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(key === 'f' ? 1.5 : 1.0); halo.position.set(x + dir * 0.12, y, s * z); halo.userData.noAO = true;
      G.add(lens, halo); } }
  const beam = new THREE.SpotLight('#fff0d0', L.beam ?? 60, 16, 0.5, 0.7, 1.4); beam.position.set(len / 2 + 0.1, L.f?.[0] ?? 0.7, 0); beam.target.position.set(len / 2 + 7, -0.4, 0);
  const red = new THREE.PointLight('#ff2a14', 2.2, 4, 1.6); red.position.set(-len / 2 - 0.35, 0.6, 0); G.add(beam, beam.target, red);
  g.position.copy(keep[1]); g.quaternion.copy(keep[2]); g.scale.copy(keep[3]); if (keep[0]) keep[0].add(g); g.add(G); return G;
}

// per-model fixes found by looking at them (filled in after download)
export const MODELS = {
  car_fairheaven: { lamps: { f: [.77, .69, .32, .14], r: [.68, .83, .22, .26] }, length_m: 5.3 }, car_negotiator: { lamps: { f: [.76, .65, .34, .14], r: [.7, .59, .6, .15] }, length_m: 5.2 }, car_canyon_taxi: { lamps: { f: [1.06, .72, .2, .2], r: [.88, .84, .12, .2] }, length_m: 5.0 }, car_kiri: { lamps: { f: [.7, .67, .28, .13], r: [.82, .6, .34, .09] }, length_m: 4.4 },
  car_pv654: { lamps: { f: [1.12, .38, .26, .26], r: [.57, .76, .1, .1] }, length_m: 4.6, drop: /^Text/ }, car_belair56: { lamps: { f: [.95, .79, .2, .2], r: [.93, .86, .1, .22] }, length_m: 5.0 },
  car_studebaker: { lamps: { f: [.87, .7, .22, .22], r: [.75, .76, .1, .22] }, length_m: 5.0, drop: /Floor|Bulb|pasted__Light|pTorus/ }, car_cadillac53: { lamps: { f: [.83, .78, .2, .2], r: [.8, .84, .09, .16] }, length_m: 5.8, opaque: true },
  car_cutlass71: { lamps: { f: [.72, .78, .32, .14], r: [.63, .77, .28, .12] }, length_m: 5.3, flip: true, drop: /^ground|^Circle\.002/ }, car_e30: { lamps: { f: [.67, .56, .42, .15], r: [.66, .6, .42, .15] }, length_m: 4.3, flip: true },
};

/** load a model and put it into parent at pos (rot: yaw). Never throws: a missing model logs and gives null,
 *  so a world still builds with its code-made objects when models are not downloaded. */
export function put(parent, id, pos = [0, 0, 0], o = {}) {
  return model(id, o).then(m => { m.g.position.set(...pos); if (o.rot) m.g.rotation.y = o.rot; parent.add(m.g); return m; })
    .catch(e => { console.warn('model', id, String(e).slice(0, 80)); return null; });
}
/** replace what a group shows by a model (the group keeps its place, animation and API); code-made parts stay as
 *  the fallback when the model is missing. keep: children to leave visible. */
export async function swap(group, id, o = {}) {
  const before = [...group.children], m = await put(group, id, o.pos ?? [0, 0, 0], o);
  if (m) before.forEach(c => { if (!c.isLight && !(o.keep ?? []).includes(c)) c.visible = false; });
  return m;
}
