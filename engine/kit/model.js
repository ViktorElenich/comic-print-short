// Ready 3D models from models/catalog.json (download them first: python3 scripts/get_models.py).
// Props:  const f = await model('fridge_zil')  ->  standing on y = 0 at its real height (MODELS below), own axes.
//   o.height / o.length (m), o.scale, o.turn (extra yaw), o.center (centre on y = 0 instead of standing on it).
//   load several at once:  const [a, b] = await Promise.all([model('x'), model('y')]);
//   const m = await model('car_canyon_taxi', { color, dirt })   ->  { g, size, meshes, lights(on), wheels }
// The model is scaled to its real length (catalog length_m), its longest side laid along +x, its wheels on y = 0,
// centred on the origin, every mesh casting and receiving shadows. Put m.g where you need it.
//   o.flip: turn 180° (if the nose ends up on -x);  o.color: repaint the body (the biggest painted material);
//   o.dirt 0..1: dulls and darkens paint toward the ground
import { THREE } from '../cine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CACHE = new Map(), loader = new GLTFLoader();

export async function model(id, o = {}) {
  if (!CACHE.has(id)) CACHE.set(id, loader.loadAsync(`/models/${id}/scene.gltf`));
  const gl = await CACHE.get(id), src = gl.scene.clone(true);
  const meta = (o.meta ?? MODELS[id]) || {};
  if (meta.drop) { const kill = []; src.traverse(n => { if (n !== src && meta.drop.test(n.name)) kill.push(n); }); kill.forEach(n => n.parent?.remove(n)); }
  if (meta.opaque) src.traverse(m => { if (m.isMesh) for (const x of [m.material].flat()) { x.transparent = false; x.depthWrite = true; x.alphaTest = 0.5; } });
  const inner = new THREE.Group(); inner.add(src);
  // vehicles: lay the longest horizontal side along x. Props keep their own axes (o.turn / meta.turn: extra yaw).
  let box = new THREE.Box3().setFromObject(src), sz = box.getSize(new THREE.Vector3());
  const along = o.along ?? meta.along ?? !!(meta.length_m && !meta.height_m);
  if (along && sz.z > sz.x) inner.rotation.y = Math.PI / 2;
  if (o.flip ?? meta.flip) inner.rotation.y += Math.PI;
  inner.rotation.y += o.turn ?? meta.turn ?? 0;
  const g = new THREE.Group(); g.add(inner); g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(inner); sz = box.getSize(new THREE.Vector3());
  // size: o.height / meta.height_m (m, tall things), else o.length / meta.length_m (longest side), else as modelled
  const H = o.height ?? meta.height_m, L = o.length ?? meta.length_m;
  const k = (H ? H / sz.y : L ? L / Math.max(sz.x, sz.z) : 1) * (o.scale ?? 1); inner.scale.setScalar(k); g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(inner); const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, (o.center ?? meta.center) ? -c.y : -box.min.y, -c.z);
  const meshes = [], mats = new Map();
  inner.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; meshes.push(m);
    m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : m.material.clone();
    for (const x of [m.material].flat()) { x.envMapIntensity = 1.2; const n = (x.name || '').toLowerCase(); mats.set(x, (mats.get(x) ?? 0) + (m.geometry.attributes.position.count)); } });
  if (o.color) { let best = null, bc = 0; for (const [x, cnt] of mats) { const n = (x.name || '').toLowerCase(); if (/glass|window|tire|tyre|rubber|chrome|light|interior/.test(n)) continue; if (cnt > bc) { bc = cnt; best = x; } }
    if (best) { best.color = new THREE.Color(o.color); if (best.map) best.map = null; best.needsUpdate = true; } }
  if (o.dirt) for (const x of mats.keys()) if (x.roughness !== undefined) x.roughness = Math.min(1, x.roughness + o.dirt * 0.3);
  if (o.shadow === false) meshes.forEach(m => m.castShadow = false);
  const lightMats = [...mats.keys()].filter(x => /light|lamp|head|tail|emiss/.test((x.name || '').toLowerCase()));
  const wheels = []; inner.traverse(m => { if (/wheel|tire|tyre/i.test(m.name) && m.children.length === 0) wheels.push(m); });
  return { g, size: [sz.x * k, sz.y * k, sz.z * k], meshes, wheels, materials: [...mats.keys()],
    lights(on) { lightMats.forEach(x => { x.emissive = x.emissive ?? new THREE.Color(); if (!x.userData.e0) x.userData.e0 = x.emissive.clone(); x.emissive.copy(on ? new THREE.Color(/tail|rear|brake/i.test(x.name) ? '#ff2a1a' : '#fff2c8') : x.userData.e0); x.emissiveIntensity = on ? 3 : 1; }); } };
}

// per-model fixes found by looking at them (filled in after download)
export const MODELS = {
  car_fairheaven: { length_m: 5.3 }, car_negotiator: { length_m: 5.2 }, car_canyon_taxi: { length_m: 5.0 }, car_kiri: { length_m: 4.4 },
  car_pv654: { length_m: 4.6, drop: /^Text/ }, car_belair56: { length_m: 5.0 },
  car_studebaker: { length_m: 5.0, drop: /Floor|Bulb|pasted__Light|pTorus/ }, car_cadillac53: { length_m: 5.8, opaque: true },
  car_cutlass71: { length_m: 5.3, drop: /^ground|^Circle\.002/ }, car_e30: { length_m: 4.3, flip: true },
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
