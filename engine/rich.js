// rich.js: film({ rich: true }). Real water and glass, light that things throw on each other, small detail, smoke that sees
// the lamps, and a switch for each of it (richstate.js, KNOBS). film.js calls it; a scene only uses F.rich:
//   F.run(shots, { knobs: (t) => ({ all: 0, ripple: ramp(t, 1.2), foam: ramp(t, 2) }) })     what is on at time t (default: all of it)
//   F.rich.area([x, y, z], [w, h, d], [nx, ny, nz])   the box where bounced light is measured (default 16 x 6 x 16 m round the first look)
//   F.rich.bakeAt.day = 1.5                            the second at which the light 'day' is measured (default: middle of its first shot)
//   F.rich.plain = 1.5                                 soft light of the plastic scene (texture: 0), so that night is not black there
//   F.rich.fill = 0.6                                  how much of the sky's soft light reaches everything (default 0.5): the base that makes texture readable
//   F.rich.open = 0.35                                 opens the shadows of the finished picture, 0..1 (default 0.25)
//   material.userData.tri = 1.2                        a scan laid on from three sides (stones, lumps without uv), 1.2 tiles a metre
//   material.userData.hook = (shader) => {}, hookKey   a kit adds its own lines after the switches (kit/rainy.js)
//   obj.userData.sun = true                            a light or a bright pane that belongs to the daylight (a window), not to the switch 'lamps'
//   obj.userData.noBake = true                         a moving thing that must not leave its colour behind
//   material.userData.wet = 0..1 / wear = 0..1         this surface is wet / rubbed at the edges;  wet(obj, k) for a whole thing
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { RICH, KNOBS, LAMPS, setKnobs, GLSL_K, GLSL_NOISE, GLSL_PROBE, GLSL_LAMPS } from './richstate.js';
export { RICH, KNOBS, setKnobs };
const { U, K, k: KU, layers: LY } = RICH;
/** 0 before t0, 1 after t0 + d, smooth between: the usual way to switch something on at a word */
export const ramp = (t, t0, d = 0.6) => { const x = Math.min(1, Math.max(0, (t - t0) / d)); return x * x * (3 - 2 * x); };
const quad = (frag, uniforms, o = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, ...o, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vUv;\n' + frag }));
export const wet = (obj, k = 1) => { obj.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) m.userData.wet = k; }); return obj; };

// ---------------- every ordinary material learns the switches ----------------
const DONE = new WeakSet(), CARD = new WeakMap();
const card = (o) => { let v = CARD.get(o); if (v === undefined) { v = false; for (let n = o; n; n = n.parent) if (n.userData.heroCard) v = true; CARD.set(o, v); } return v; };
export function enrich(m) {
  if (DONE.has(m) || !(m.isMeshStandardMaterial) || m.userData.plain) return m; DONE.add(m);
  const old = m.onBeforeCompile, key = m.customProgramCacheKey.call(m), uw = m.userData.rich = { rWet: { value: 0 }, rWear: { value: 0 }, rGrow: { value: 0 } };
  m.onBeforeCompile = function (s, r) { old.call(this, s, r); Object.assign(s.uniforms, U, KU, uw);
    s.vertexShader = 'varying vec3 vRW; varying vec3 vRO; uniform float kScatter;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 rw = vec4(transformed, 1.0); vec3 off = vec3(0.0); float sc = length(modelMatrix[0].xyz);
      #ifdef USE_INSTANCING
        rw = instanceMatrix * rw; off = instanceMatrix[3].xyz * 7.31; sc *= length(instanceMatrix[0].xyz);
      #endif
      vRW = (modelMatrix * rw).xyz; vRO = position * sc + off; }`);
    if (m.userData.tri) { const k = m.userData.tri.toFixed(4); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec3 tW = pow(abs(normalize(inverseTransformDirection(normalize(vNormal), viewMatrix))), vec3(5.0)); tW /= tW.x + tW.y + tW.z; vec3 tP = vRO * ${k}; diffuseColor *= mix(textureLod(map, vec2(0.5), 9.0), texture2D(map, tP.zy) * tW.x + texture2D(map, tP.xz) * tW.y + texture2D(map, tP.xy) * tW.z, ${(m.userData.soft ?? 1).toFixed(3)});`)
      .replace('#include <normal_fragment_maps>', `{ vec3 a = texture2D(normalMap, tP.zy).xyz * 2.0 - 1.0, b = texture2D(normalMap, tP.xz).xyz * 2.0 - 1.0, c = texture2D(normalMap, tP.xy).xyz * 2.0 - 1.0; vec3 d = vec3(0.0, a.y, a.x) * tW.x + vec3(b.x, 0.0, b.y) * tW.y + vec3(c.xy, 0.0) * tW.z; normal = normalize(normal + (viewMatrix * vec4(d * normalScale.x, 0.0)).xyz); }\n#include <normal_fragment_maps>`.replace('\n#include <normal_fragment_maps>', '\n//rnm\n')).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;'); s.fragmentShader = s.fragmentShader.replace('//rnm', '#include <normal_fragment_maps_>'); }
    s.fragmentShader = `varying vec3 vRW; varying vec3 vRO; uniform float rWet, rWear, rTime, rWL, rWB, rFill; ${GLSL_K}\n${GLSL_NOISE}\n${GLSL_PROBE}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 rAvg = diffuseColor.rgb;
        #ifdef USE_MAP
          { float n = log2(float(textureSize(map, 0).x)); rAvg = textureLod(map, vMapUv, max(0.0, n - 2.0)).rgb * diffuse;
          #ifdef USE_COLOR
            rAvg *= vColor.rgb;
          #endif
          }
        #endif
        { float g = dot(rAvg, vec3(0.2126, 0.7152, 0.0722)); rAvg = mix(vec3(g), rAvg, 0.42) * 0.8 + 0.09; }
        float rA = rn(vRO * 1.7), rB = rn(vRO * 6.3 + 9.1), rC = rn(vRO * 23.0 + 4.7);
        diffuseColor.rgb = mix(rAvg, diffuseColor.rgb * (0.86 + 0.2 * rA + 0.1 * rB), kTexture);`)
      .replace(m.userData.tri ? '#include <normal_fragment_maps_>' : '#include <normal_fragment_maps>', `${m.userData.tri ? '' : '#include <normal_fragment_maps>'}
        normal = normalize(mix(nonPerturbedNormal, normal, kTexture));
        roughnessFactor = mix(0.55, clamp(roughnessFactor * mix(0.62, 1.32, smoothstep(0.25, 0.75, rA * 0.55 + rB * 0.3 + rC * 0.15)), 0.04, 1.0), kGloss); metalnessFactor *= kGloss;
        if (rWear > 0.0) { float cv = length(fwidth(nonPerturbedNormal)) / max(length(fwidth(vViewPosition)), 1e-5); float w = rWear * kTexture * smoothstep(4.0, 30.0, cv) * smoothstep(0.25, 0.6, rB * 0.6 + rC * 0.4); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + 0.05, w); roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.6, w * kGloss); }
        // wet: everything somebody made wet, and a band above the water line
        float rW = kWet * max(rWet * smoothstep(0.1, 0.5, rWet * 0.75 + rA * 0.35), smoothstep(rWL + rWB, rWL + rWB * 0.4, vRW.y + (rB - 0.5) * rWB * 0.7) * smoothstep(rWL - 0.35, rWL - 0.05, vRW.y));
        if (rW > 0.003) { diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.58), diffuseColor.rgb * 0.5 + 0.42, 0.5), rW * (1.0 - metalnessFactor)); roughnessFactor = mix(roughnessFactor, 0.10 + 0.14 * rC, rW * 0.9); normal = normalize(mix(normal, nonPerturbedNormal, rW * 0.45));
          vec3 wn = inverseTransformDirection(nonPerturbedNormal, viewMatrix), an = abs(wn); vec2 q = (an.y > max(an.x, an.z) ? vRO.xz : an.x > an.z ? vRO.zy : vRO.xy) * 46.0; vec2 c = floor(q); vec2 e = fract(q) - 0.5; float r1 = rh(vec3(c, 3.0)), r2 = rh(vec3(c, 8.0)); e -= (vec2(r1, r2) - 0.5) * 0.5; float rad = 0.12 + 0.2 * r2, d = length(e);
          float far = 1.0 - smoothstep(0.25, 0.7, fwidth(q.x) + fwidth(q.y)); if (d < rad && r1 > 0.45) { float b = far * rW * rWet; vec3 t1 = normalize(cross(wn, vec3(0.31, 0.2, 0.93))), t2 = cross(wn, t1); normal = normalize(normal + (viewMatrix * vec4(t1 * e.x + t2 * e.y, 0.0)).xyz / rad * 0.8 * b); roughnessFactor = mix(roughnessFactor, 0.05, b); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= kLamps;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat *= kGloss; \n #endif')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( RE_IndirectDiffuse )
        { float in_ = rInside(vRW) * kBounce; if (in_ > 0.0) { vec3 wn = inverseTransformDirection(normal, viewMatrix); vec3 e = rProbe(vRW, wn, kLamps) * 1.3; irradiance = mix(irradiance, e + irradiance * rFill, in_);
          #if defined( USE_ENVMAP ) && defined( STANDARD )
            iblIrradiance *= 1.0 - in_ * (1.0 - rFill);
          #endif
        } }
        #endif`); m.userData.hook?.(s); };
  m.customProgramCacheKey = () => key + '|rich1' + (m.userData.tri ?? '') + (m.userData.hookKey ?? ''); m.needsUpdate = true; return m;
}

// ---------------- light from things ----------------
const FACES = [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, 1], [0, 0, 1, 0, 1, 0], [0, 0, -1, 0, 1, 0]];
const TILE = 8;
class Bounce {
  constructor(renderer, scene) { this.r = renderer; this.scene = scene; this.sets = {}; this.box = null;
    this.back = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n gl_Position = projectionMatrix * modelViewMatrix * p; }', fragmentShader: 'void main(){ gl_FragColor = gl_FrontFacing ? vec4(0.0, 1.0, 0.0, 1.0) : vec4(1.0, 0.0, 0.0, 1.0); }' }); }
  /** measures one light: the grid for soft light, two small panoramas for mirrors (sun + sky, lamps) */
  bake(name, { box, sky, sun, lampsOn }) {
    const { r, scene } = this, [nx, ny, nz] = box.n, N = nx * ny * nz, col = Math.min(48, N * 6), rows = Math.ceil(N * 6 / col), aw = col * TILE, ah = rows * TILE;
    const rt = new THREE.WebGLRenderTarget(aw, ah, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), cam = new THREE.PerspectiveCamera(90, 1, 0.03, 2000); cam.layers.set(LY.solid); cam.layers.enable(9);
    const P = (i) => new THREE.Vector3(box.min.x + (i % nx + 0.5) / nx * box.size.x, box.min.y + (Math.floor(i / nx) % ny + 0.5) / ny * box.size.y, box.min.z + (Math.floor(i / nx / ny) + 0.5) / nz * box.size.z);
    const auto = r.autoClear, sa = r.shadowMap.autoUpdate, ei = scene.environmentIntensity, k0 = K.bounce.value, l0 = K.lamps.value, fog = scene.fog, days = [], keep = [sky.u.k.value, sun.intensity, sun.hemi.intensity], dp = sky.dome.position.clone(); K.bounce.value = 0; scene.fog = null; scene.traverse(q => { if (q.userData.sun && q.visible) days.push(q); });
    const pass = (mode) => { const lamps = mode === 1; K.lamps.value = lamps ? 1 : 0; lampsOn(lamps ? 1 : 0); days.forEach(q => q.visible = !lamps); sky.u.k.value = lamps ? 0 : keep[0]; sun.intensity = lamps ? 0 : keep[1]; sun.hemi.intensity = lamps ? 0 : keep[2]; scene.environmentIntensity = lamps ? 0 : ei; sky.dome.visible = mode !== 2; scene.overrideMaterial = mode === 2 ? this.back : null; r.shadowMap.needsUpdate = true; };
    const shoot = () => { rt.scissorTest = false; rt.viewport.set(0, 0, aw, ah); rt.scissor.set(0, 0, aw, ah); r.setRenderTarget(rt); r.setClearColor(0, 1); r.autoClear = true; r.clear(); r.autoClear = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
      for (let i = 0; i < N * 6; i++) { const F = FACES[i % 6]; if (i % 6 === 0) { cam.position.copy(P(i / 6)); sky.dome.position.copy(cam.position); } cam.up.set(F[3], F[4], F[5]); cam.lookAt(cam.position.x + F[0], cam.position.y + F[1], cam.position.z + F[2]); cam.updateMatrixWorld(); const x = i % col * TILE, y = Math.floor(i / col) * TILE; rt.viewport.set(x, y, TILE, TILE); rt.scissor.set(x, y, TILE, TILE); rt.scissorTest = true; r.setRenderTarget(rt); r.render(scene, cam); }
      const px = new Float32Array(aw * ah * 4); r.readRenderTargetPixels(rt, 0, 0, aw, ah, px); return px; };
    // sums over the six faces of a probe: E(n) = a0 + a . n
    const dirs = FACES.map(F => { const f = new THREE.Vector3(F[0], F[1], F[2]), up = new THREE.Vector3(F[3], F[4], F[5]), rg = f.clone().cross(up), o = []; for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) { const a = (x + 0.5) / TILE * 2 - 1, b = (y + 0.5) / TILE * 2 - 1, l = 1 + a * a + b * b; o.push([f.clone().addScaledVector(rg, a).addScaledVector(up, b).divideScalar(Math.sqrt(l)), 4 / (TILE * TILE) / Math.pow(l, 1.5)]); } return o; });
    const project = (px, out, at) => { for (let i = 0; i < N; i++) for (let f = 0; f < 6; f++) { const j = i * 6 + f, X = j % col * TILE, Y = Math.floor(j / col) * TILE; for (let q = 0; q < TILE * TILE; q++) { const o = ((Y + (q / TILE | 0)) * aw + X + q % TILE) * 4, [d, w] = dirs[f][q]; for (let c = 0; c < 3; c++) { const v = Math.min(60, px[o + c]) * w, e = (i * 6 + at + c) * 4; out[e] += v * 0.25; out[e + 1] += v * d.x * 0.5; out[e + 2] += v * d.y * 0.5; out[e + 3] += v * d.z * 0.5; } } } };
    const sh = new Float32Array(N * 6 * 4); pass(2); const bk = shoot(), ok = []; for (let i = 0; i < N; i++) { let b = 0, n = 0; for (let f = 0; f < 6; f++) { const j = i * 6 + f, X = j % col * TILE, Y = Math.floor(j / col) * TILE; for (let q = 0; q < TILE * TILE; q++) { const o = ((Y + (q / TILE | 0)) * aw + X + q % TILE) * 4; if (bk[o] > 0.5) b++; if (bk[o] + bk[o + 1] > 0.5) n++; } } ok.push(b < 0.35 * 384 && !(n > 380 && b > 60)); }
    pass(0); project(shoot(), sh, 0); pass(1); project(shoot(), sh, 3);
    // a probe that sits inside a thing sees nothing: it takes the mean of its neighbours
    for (let round = 0; round < 4 && ok.some(v => !v); round++) { const add = []; for (let i = 0; i < N; i++) { if (ok[i]) continue; const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / nx / ny), nb = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(d => [x + d[0], y + d[1], z + d[2]]).filter(q => q[0] >= 0 && q[1] >= 0 && q[2] >= 0 && q[0] < nx && q[1] < ny && q[2] < nz).map(q => q[0] + nx * (q[1] + ny * q[2])).filter(q => ok[q]); if (!nb.length) continue; for (let e = 0; e < 24; e++) sh[i * 24 + e] = nb.reduce((s, q) => s + sh[q * 24 + e], 0) / nb.length; add.push(i); } add.forEach(i => ok[i] = true); }
    const data = new Uint16Array(N * 6 * 4); for (let i = 0; i < N; i++) { const x = i % nx, rest = Math.floor(i / nx); for (let b = 0; b < 6; b++) for (let e = 0; e < 4; e++) data[(rest * nx * 6 + b * nx + x) * 4 + e] = THREE.DataUtils.toHalfFloat(Math.min(60000, sh[(i * 6 + b) * 4 + e])); }
    const vol = new THREE.Data3DTexture(data, nx * 6, ny, nz); vol.type = THREE.HalfFloatType; vol.format = THREE.RGBAFormat; vol.minFilter = vol.magFilter = THREE.LinearFilter; vol.needsUpdate = true;
    // panoramas for metal, glass and water
    r.autoClear = true; r.shadowMap.autoUpdate = false; const env = [], pm = new THREE.PMREMGenerator(r);
    for (const m of [0, 1]) { pass(m); const cr = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(0.05, 2000, cr); cc.position.copy(box.eye); cc.children.forEach(c => { c.layers.set(LY.solid); c.layers.enable(9); }); sky.dome.position.copy(box.eye); cc.update(r, scene); env.push(pm.fromCubemap(cr.texture)); cr.dispose(); }
    pm.dispose(); rt.dispose(); pass(0); scene.overrideMaterial = null; K.bounce.value = k0; K.lamps.value = l0; scene.fog = fog; [sky.u.k.value, sun.intensity, sun.hemi.intensity] = keep; scene.environmentIntensity = ei; sky.dome.position.copy(dp); r.autoClear = auto; r.shadowMap.autoUpdate = sa; r.setRenderTarget(null);
    this.sets[name] = { vol, box, env, sky: sky.env, sh }; }
  /** the reflections of this frame: the plain sky, or the measured surroundings with the lamps as bright as they are now */
  mix(name, sunK) { const s = this.sets[name]; if (!s) return null; if (!this.out) { const g = s.env[0].texture.image, o = s.env[0]; this.out = new THREE.WebGLRenderTarget(o.width, o.height, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }); this.out.texture.mapping = THREE.CubeUVReflectionMapping; this.out.texture.name = 'PMREM.rich';
      this.q = quad('uniform sampler2D a, b, c; uniform float k, s, l; void main(){ gl_FragColor = vec4(mix(texture2D(c, vUv).rgb * s, texture2D(a, vUv).rgb * s + texture2D(b, vUv).rgb * l, k), 1.0); }', { a: { value: null }, b: { value: null }, c: { value: null }, k: { value: 1 }, s: { value: 1 }, l: { value: 1 } }); }
    const key = [name, sunK, K.bounce.value, K.lamps.value].join(); if (key === this.key) return this.out.texture; this.key = key; const u = this.q.material.uniforms, r = this.r, was = r.getRenderTarget(); u.a.value = s.env[0].texture; u.b.value = s.env[1].texture; u.c.value = s.sky; u.k.value = K.bounce.value; u.s.value = sunK; u.l.value = K.lamps.value; r.setRenderTarget(this.out); this.q.render(r); r.setRenderTarget(was); return this.out.texture; }
  /** light at one point, for things that are not lit by the renderer (hero cards) */
  at(name, p, sunK) { const s = this.sets[name]; if (!s) return null; const [nx, ny, nz] = s.box.n, g = ['x', 'y', 'z'].map((a, i) => Math.min(s.box.n[i] - 1, Math.max(0, (p[a] - s.box.min[a]) / s.box.size[a] * s.box.n[i] - 0.5))), i0 = g.map(Math.floor), o = [0, 0, 0];
    for (let c = 0; c < 8; c++) { const q = i0.map((v, a) => Math.min(s.box.n[a] - 1, v + (c >> a & 1))), w = g.reduce((m, v, a) => m * ((c >> a & 1) ? v - i0[a] : 1 - v + i0[a]), 1), i = q[0] + nx * (q[1] + ny * q[2]); for (let e = 0; e < 3; e++) o[e] += w * (s.sh[(i * 6 + e) * 4] * sunK + s.sh[(i * 6 + 3 + e) * 4] * K.lamps.value); } return o; }
}

// ---------------- the engine part ----------------
export function rich(renderer, scene, cam, opt = {}) {
  RICH.on = true; const [W, H] = [1080, 1920], B = new Bounce(renderer, scene); let box = null, needs = {};
  const studio = new THREE.HemisphereLight('#e2e8f2', '#77747a', 0); scene.add(studio);   // see F.rich.plain
  const half = { type: THREE.HalfFloatType, depthBuffer: false }, grabC = new THREE.WebGLRenderTarget(W, H, half), grabD = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const copy = quad('uniform sampler2D m; void main(){ gl_FragColor = texture2D(m, vUv); }', { m: { value: null } }), dist = quad('uniform highp sampler2D m; uniform float n, f; void main(){ float z = texture2D(m, vUv).x * 2.0 - 1.0; gl_FragColor = vec4(2.0 * n * f / (f + n - z * (f - n))); }', { m: { value: null }, n: { value: 0.05 }, f: { value: 2000 } });
  U.tScene.value = grabC.texture; U.tDist.value = grabD.texture;
  const grab = (rt, depth) => { copy.material.uniforms.m.value = rt.texture; renderer.setRenderTarget(grabC); copy.render(renderer); if (depth) { const u = dist.material.uniforms; u.m.value = rt.depthTexture; u.n.value = cam.near; u.f.value = cam.far; renderer.setRenderTarget(grabD); dist.render(renderer); } renderer.setRenderTarget(rt); };
  const lampK = new Map();
  /** lamps take the switch; what the scene set by itself is remembered */
  const lampsOn = (k) => scene.traverse(l => { if (l.userData.sun || (!l.isPointLight && !l.isSpotLight && !l.isRectAreaLight)) return; if (l.intensity !== lampK.get(l)?.out) lampK.set(l, { base: l.intensity }); const e = lampK.get(l); l.intensity = e.out = e.base * k; });
  const sort = () => { needs = { water: false, glass: false, air: false }; scene.traverse(o => { if (o.isLight) { o.layers.enableAll(); return; } if (!o.material) return; const ms = [].concat(o.material); ms.forEach(m => { if (!card(o) && !m.heroLight) enrich(m); const u = m.userData.rich; if (u) { u.rWet.value = m.userData.wet ?? 0; u.rWear.value = m.userData.wear ?? 0; } });
      if (o.userData.stage) o.layers.set(LY[o.userData.stage]); else if (!card(o) && (o.isPoints || o.isSprite || ms.every(m => m.transparent && m.depthWrite === false && !m.heroLight))) o.layers.set(LY.air); });
    scene.traverseVisible(o => { for (const s of ['water', 'glass']) if (o.layers.mask === 1 << LY[s]) needs[s] = true; if (o.layers.mask === 1 << LY.air) needs.air = true; }); };
  const lampList = () => { const q = []; scene.traverseVisible(l => { if ((l.isPointLight || l.isSpotLight) && l.intensity > 0) { const p = l.getWorldPosition(new THREE.Vector3()); q.push([p.distanceTo(cam.position) / Math.sqrt(l.intensity), p, l]); } }); q.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < LAMPS; i++) { const e = q[i]; if (!e) { U.rLC.value[i].set(0, 0, 0); U.rLP.value[i].set(0, 0, 0, 0); continue; } const l = e[2], d = l.distance || 60; U.rLP.value[i].set(e[1].x, e[1].y, e[1].z, 1 / (d * d * d * d)); U.rLC.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * (l.isSpotLight ? 0.5 : 1)); } };
  const R = { K, U, bounce: B, bakeAt: {}, knobs: null, plain: 1.5, open: 0.25, get fill() { return U.rFill.value; }, set fill(v) { U.rFill.value = v; }, mirrors: RICH.mirrors, bakes: RICH.bakes, ticks: [], lampsOn, enrich,
    area(c, s = [16, 6, 16], n = [6, 3, 6], eye) { box = { min: new THREE.Vector3(c[0] - s[0] / 2, c[1] - s[1] / 2, c[2] - s[2] / 2), size: new THREE.Vector3(...s), n, eye: new THREE.Vector3(...(eye ?? c)) }; return R; },
    get box() { return box; },
    /** called by film.js: switches of the moment, before the shot is set */
    before(t) { setKnobs(R.knobs ? R.knobs(t) : {}); U.rTime.value = t; for (const f of R.ticks) f(t); },
    /** called by film.js when everything stands: lamps, light volumes, reflections */
    after(t, name, p, flash) { lampsOn(K.lamps.value); { const q = p.sun.hemi.color; studio.intensity = (1 - K.texture.value) * R.plain * Math.max(0, 1 - p.sun.hemi.intensity * (q.r + q.g + q.b) / 3 / 0.5); } sort(); lampList(); const s = B.sets[name], f = 1 + flash * 2.5; U.rSun.value = f;
      if (s) { U.rVol.value = s.vol; U.rVMin.value.copy(s.box.min); U.rVSize.value.copy(s.box.size); U.rVN.value.set(...s.box.n); U.rVOn.value = 1; scene.environment = B.mix(name, f); } else U.rVOn.value = 0;
      const c = p.sun.color, h = p.sun.hemi, i = p.sun.intensity; U.rKey.value.set(c.r, c.g, c.b).multiplyScalar(i * 0.32); U.rKeyDir.value.set(...p.cfg.dir).normalize(); U.rAmb.value.set((h.color.r + h.groundColor.r) / 2, (h.color.g + h.groundColor.g) / 2, (h.color.b + h.groundColor.b) / 2).multiplyScalar(h.intensity * 0.42 + flash * 0.5); },
    /** one picture into rt: solid things, then water that sees them, then glass that sees both, then smoke and rain */
    draw(rt) { const r = renderer; r.shadowMap.autoUpdate = false; const sa = r.shadowMap.autoUpdate, auto = r.autoClear, bg = scene.background, m0 = cam.layers.mask; cam.layers.set(LY.solid); r.setRenderTarget(rt); r.render(scene, cam); scene.background = null; r.shadowMap.autoUpdate = false; r.autoClear = false;
      if (needs.water) { grab(rt, true); cam.layers.set(LY.water); r.render(scene, cam); }
      if (needs.glass) { grab(rt, !needs.water || true); cam.layers.set(LY.glass); r.render(scene, cam); }
      if (needs.air) { cam.layers.set(LY.air); r.render(scene, cam); }
      cam.layers.mask = m0; r.shadowMap.autoUpdate = sa; r.autoClear = auto; scene.background = bg; },
    /** once a frame, at its middle: flat mirrors for the water */
    mirror() { renderer.shadowMap.needsUpdate = true; renderer.shadowMap.autoUpdate = false; for (const m of R.mirrors) m(renderer, scene, cam); },
    state: () => Object.values(K).map(u => u.value) };
  return R;
}
