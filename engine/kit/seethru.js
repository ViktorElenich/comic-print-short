// seethru.js: the shell of a thing turns to glass in its own shape, and what goes on inside is seen while it works.
// A bright edge runs over the thing and leaves glass behind it; run it back and the thing is whole again.
//
//   const X = seethru(scene, atm.g, { from: 'front' });       // or 'top' | 'bottom' | 'back' | 'left' | 'right' | { at: [x, y, z], r: 0.8 }: a hole that grows
//   X.inside.add(rollers, notes, pilots);                      // the working insides, in the thing's own axes (metres, its origin); they ride with it
//   F.run(shots, { update(t) { X.open(k(t)); } })              // 0 = solid .. 1 = glass
//   X.size, X.box                                              // the box of the thing, to fit the insides in
// Options: tint, rim (the running edge), glass (how visible the shell stays, 1), lines (its edges drawn in light, true), lamp (light inside, 1),
//   only: /regex/ or (mesh) => true for the parts that open (a cabin of a plane), the rest stays solid.
import { THREE } from '../cine.js';

const VERT = `varying vec3 vSee; varying vec3 vN; varying vec3 vV; uniform mat4 uInv; void main(){ vec4 p = vec4(position, 1.0); vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  vSee = (uInv * modelMatrix * p).xyz; vec4 mv = modelViewMatrix * p; vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const CUT = `uniform vec4 uA; uniform vec4 uB; uniform float uK; varying vec3 vSee;
  float seeD(){ float d = uB.w > 0.5 ? length(vSee - uA.xyz) / uA.w : (dot(vSee, uA.xyz) - uB.x) / uB.y; return d - uK * 1.04 + 0.02 + 0.012 * sin(vSee.x * 23.0 + vSee.y * 31.0) * sin(vSee.z * 27.0 - vSee.y * 17.0); }`;

export function seethru(scene, target, o = {}) {
  target.updateWorldMatrix(true, true); const inv = target.matrixWorld.clone().invert(), box = new THREE.Box3(), b = new THREE.Box3(), meshes = [];
  const want = o.only instanceof RegExp ? (m) => o.only.test(m.name) || o.only.test(m.parent?.name ?? '') : o.only ?? (() => true);
  target.traverse(m => { if (m.isMesh && m.visible && !m.userData.noSee && want(m)) { m.geometry.computeBoundingBox(); b.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld).applyMatrix4(inv); box.union(b); meshes.push(m); } });
  if (!meshes.length) throw new Error('seethru: nothing to open (check `only`)');
  const size = box.getSize(new THREE.Vector3()), DIR = { front: [0, 0, -1], back: [0, 0, 1], top: [0, -1, 0], bottom: [0, 1, 0], left: [1, 0, 0], right: [-1, 0, 0] }, f = o.from ?? 'front', uA = new THREE.Vector4(), uB = new THREE.Vector4();
  if (typeof f === 'object') { uA.set(...f.at, f.r ?? size.length() / 2); uB.set(0, 1, 0, 1); } else { const d = DIR[f]; if (!d) throw new Error(`seethru: from "${f}" (${Object.keys(DIR).join(', ')} or { at, r })`); const v = [0, 1, 2].map(i => [box.min.getComponent(i) * d[i], box.max.getComponent(i) * d[i]]), lo = v.reduce((a, q) => a + Math.min(...q), 0), hi = v.reduce((a, q) => a + Math.max(...q), 0); uA.set(...d, 0); uB.set(lo, hi - lo, 0, 0); }
  const U = { uInv: { value: inv }, uA: { value: uA }, uB: { value: uB }, uK: { value: 0 }, uRim: { value: new THREE.Color(o.rim ?? '#8fe4ff').multiplyScalar(5) } };
  const cutMat = (m0) => { const m = m0.clone(), old = m0.onBeforeCompile; m.onBeforeCompile = (s, r) => { old?.call(m, s, r); Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSee; uniform mat4 uInv;').replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 sp = vec4(transformed, 1.0);\n #ifdef USE_INSTANCING\n sp = instanceMatrix * sp;\n #endif\n vSee = (uInv * modelMatrix * sp).xyz; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${CUT}\nuniform vec3 uRim;`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float sD = seeD(); if (uK > 0.0 && sD < 0.0) discard;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (uK > 0.0 && uK < 1.0) totalEmissiveRadiance += uRim * smoothstep(0.035, 0.0, sD);'); };
    m.customProgramCacheKey = () => 'see' + (old ? old.toString().length : 0); m.side = THREE.DoubleSide; m.shadowSide = m0.shadowSide ?? THREE.FrontSide; return m; };
  const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uTint: { value: new THREE.Color(o.tint ?? '#bfeaff') }, uG: { value: o.glass ?? 1 } }, vertexShader: VERT,
    fragmentShader: `${CUT} varying vec3 vN; varying vec3 vV; uniform vec3 uTint; uniform float uG; void main(){ if (seeD() > 0.0) discard; vec3 n = normalize(vN + vec3(1e-5)); float f = pow(clamp(1.0 - abs(dot(n, normalize(vV + vec3(1e-5)))), 0.0, 1.0), 2.4);   /* a negative base gives NaN, and the bloom spreads one NaN over a black square */ float s = pow(max(0.0, dot(n, normalize(vec3(-0.4, 0.75, 0.55)))), 26.0); gl_FragColor = vec4(uTint * (0.55 + 0.7 * f) + s * 0.6, clamp((0.045 + 0.5 * f + 0.4 * s) * uG, 0.0, 0.9)); }` });
  const lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: gm.uniforms, vertexShader: VERT, fragmentShader: `${CUT} uniform vec3 uTint; uniform float uG; void main(){ if (seeD() > 0.0) discard; gl_FragColor = vec4(uTint * 1.25, 0.55 * uG); }` });
  const parts = meshes.map(m => { const solid = m.material, cut = Array.isArray(solid) ? solid.map(cutMat) : cutMat(solid), g = new THREE.Group(); const q = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, gm, m.count) : new THREE.Mesh(m.geometry, gm); if (m.isInstancedMesh) q.instanceMatrix = m.instanceMatrix; q.renderOrder = 6; g.add(q);
    if (o.lines !== false && !m.isInstancedMesh && m.geometry.attributes.position.count < 90000) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, o.angle ?? 32), lm); l.renderOrder = 7; g.add(l); }
    g.traverse(x => { x.userData.noAO = true; x.userData.glassy = true; x.castShadow = x.receiveShadow = false; x.frustumCulled = m.frustumCulled; }); g.visible = false; m.add(g); return { m, solid, cut, g, cast: m.castShadow, ao: m.userData.noAO }; });
  const inside = new THREE.Group(); inside.visible = false; target.add(inside); const c = box.getCenter(new THREE.Vector3());
  const lamp = new THREE.PointLight(o.lampColor ?? '#fff0d8', 0, Math.max(...size.toArray()) * 2.2, 1.4); lamp.castShadow = false; lamp.position.set(c.x, box.max.y - size.y * 0.12, box.max.z - size.z * 0.1); target.add(lamp); const LK = (o.lamp ?? 1) * 2.2 * Math.max(0.4, size.length() / 3);
  const X = { inside, box, size, k: 0, parts, open(k) { k = Math.min(1, Math.max(0, k)); X.k = k; U.uK.value = k; const on = k > 0.001; target.updateWorldMatrix(true, false); U.uInv.value.copy(target.matrixWorld).invert(); inside.visible = on; lamp.intensity = LK * k;
      for (const p of parts) { p.m.material = on ? p.cut : p.solid; p.g.visible = on; p.m.castShadow = p.cast && k < 0.5; p.m.userData.noAO = on || p.ao; p.m.userData.glassy = on; for (const q of [p.cut].flat()) q.see = k; } gm.see = k; return X; } };   // .see: print.js notices the change
  return X.open(0);
}
