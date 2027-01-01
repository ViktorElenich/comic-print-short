// Cinematic world layer (v2 look, 14.12): physically lit 3D world (PBR paint/metal/glass, sky + clouds,
// image-based reflections, soft shadows), true motion blur by sub-frame accumulation, depth-of-field from the
// real depth buffer (cards keep their cut-out edges), HDR bloom, filmic tone map and a grade.
// The 2D heroes from comic.js stand in this world unchanged (see kit/hero.js).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RICH, GLSL_K, GLSL_LAMPS, GLSL_BACK } from './richstate.js';
export { THREE, RoundedBoxGeometry, mergeVertices };
export const W = 1080, H = 1920;

// render.mjs --draft opens the page with ?draft: no motion blur sub-frames, no AO, smaller shadow maps
export const DRAFT = typeof location !== 'undefined' && new URLSearchParams(location.search).has('draft');
export function cineSetup({ exposure = 1.0, fov = 38, far = 2000, tone = 'agx' } = {}) {
  const stage = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setSize(W, H); renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = tone === 'aces' ? THREE.ACESFilmicToneMapping : tone === 'neutral' ? THREE.NeutralToneMapping : THREE.AgXToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);
  const ov = document.createElement('canvas'); ov.width = W; ov.height = H; stage.appendChild(ov);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(fov, W / H, 0.05, far);
  return { renderer, scene, cam, g2: ov.getContext('2d') };
}

// ---------------- procedural textures ----------------
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s, per) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const m = (a) => ((a % per) + per) % per; const a = hash(m(xi), m(yi), s), b = hash(m(xi + 1), m(yi), s), c = hash(m(xi), m(yi + 1), s), d = hash(m(xi + 1), m(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
/** tileable fbm noise as a Float32Array size*size in 0..1 */
export function fbm(size = 256, cells = 8, oct = 5, seed = 1) {
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let a = 0, amp = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { a += amp * vnoise(x / size * cells * f, y / size * cells * f, seed + o, cells * f); n += amp; amp *= 0.5; f *= 2; } out[y * size + x] = a / n; }
  return out;
}
const texCache = new Map();
/** greyscale noise texture (roughness / bump variation). map(v)->0..255 */
export function noiseTex({ size = 256, cells = 8, oct = 5, seed = 1, lo = 0, hi = 1, rep = 1, map } = {}) {
  const key = [size, cells, oct, seed, lo, hi, rep].join(); if (!map && texCache.has(key)) return texCache.get(key);
  const n = fbm(size, cells, oct, seed); const d = new Uint8Array(size * size * 4);
  for (let i = 0; i < n.length; i++) { const v = map ? map(n[i], i % size, Math.floor(i / size)) : Math.round(255 * (lo + (hi - lo) * Math.min(1, Math.max(0, (n[i] - 0.25) * 2)))); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  if (!map) texCache.set(key, t); return t;
}
/** colour canvas texture */
export function canvasTex(w, h, draw, { rep = [1, 1], srgb = true } = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); return t; }

// ---------------- materials ----------------
const C = (c) => new THREE.Color(c);
export const MAT = {
  /** glossy lacquer (cars, engines, toys): base + clear coat, faint orange-peel */
  paint: (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: C(c), roughness: o.r ?? 0.42, metalness: o.m ?? 0.0, clearcoat: 1, clearcoatRoughness: o.cr ?? 0.06, envMapIntensity: o.env ?? 1.0, ...o.x }),
  metal: (c, r = 0.28, o = {}) => new THREE.MeshStandardMaterial({ color: C(c), metalness: 1, roughness: r, roughnessMap: noiseTex({ cells: 6, lo: 0.75, hi: 1.0, seed: 7 }), envMapIntensity: o.env ?? 1.2, ...o.x }),
  chrome: (o = {}) => new THREE.MeshStandardMaterial({ color: C(o.c ?? '#f2f4f8'), metalness: 1, roughness: o.r ?? 0.08, envMapIntensity: o.env ?? 1.4 }),
  brass: (o = {}) => new THREE.MeshStandardMaterial({ color: C('#e0a94a'), metalness: 1, roughness: o.r ?? 0.22, envMapIntensity: 1.3 }),
  /** matte surfaces with a little breakup (walls, wood, concrete, fabric) */
  matte: (c, r = 0.85, o = {}) => new THREE.MeshStandardMaterial({ color: C(c), roughness: r, roughnessMap: noiseTex({ cells: 10, lo: 0.8, hi: 1.0, seed: 3 }), envMapIntensity: o.env ?? 0.8, ...o.x }),
  plastic: (c, r = 0.35, o = {}) => new THREE.MeshPhysicalMaterial({ color: C(c), roughness: r, clearcoat: 0.3, clearcoatRoughness: 0.2, envMapIntensity: o.env ?? 1, ...o.x }),
  rubber: (c = '#1b1b1e') => new THREE.MeshStandardMaterial({ color: C(c), roughness: 0.75, metalness: 0 }),
  /** dark car / shop glass: reflections only, a hint of interior colour */
  glass: (c = '#1a2230', o = {}) => new THREE.MeshPhysicalMaterial({ color: C(c), roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: o.env ?? 1.6, transparent: !!o.op, opacity: o.op ?? 1, ...o.x }),
  /** light source surface: HDR emissive so bloom picks it up (k > 1) */
  glow: (c, k = 4, o = {}) => new THREE.MeshStandardMaterial({ color: C('#000000'), emissive: C(c), emissiveIntensity: k, roughness: 1, ...o.x }),
};
/** set cast/receive shadow on a whole subtree */
export function shadows(obj, cast = true, recv = true) { obj.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } }); return obj; }
export function M(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], parent) { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); return m; }

// ---------------- sky ----------------
const SKY_VS = 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w; }';
const SKY_FS = `
uniform vec3 top, mid, hor, ground, sunDir, sunCol, cloudLit, cloudShade; uniform float sunSize, sunGlow, cover, cloudScale, time, stars, k;
varying vec3 vDir;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.0, w=0.5; for(int i=0;i<6;i++){ a+=w*n2(p); p=p*2.03+vec2(17.1,9.3); w*=0.5; } return a; }
void main(){
  vec3 d = normalize(vDir); float y = d.y;
  vec3 c = y > 0.0 ? mix(mix(hor, mid, smoothstep(0.0, 0.18, y)), top, smoothstep(0.12, 0.75, y)) : mix(hor, ground, smoothstep(0.0, 0.08, -y));
  float sd = max(dot(d, normalize(sunDir)), 0.0);
  c += sunCol * (pow(sd, 6.0) * 0.35 + pow(sd, 64.0) * 0.6) * sunGlow;
  // clouds on a flat layer
  if (y > 0.0) {
    vec2 uv = d.xz / (y + 0.08) * cloudScale + vec2(time * 0.01, 0.0);
    float n = fbm(uv); float n2v = fbm(uv * 2.7 + 3.1);
    float cl = smoothstep(1.0 - cover, 1.0 - cover + 0.28, n * 0.75 + n2v * 0.35);
    cl *= smoothstep(0.0, 0.12, y);
    float lit = clamp(0.55 + 0.9 * (fbm(uv + normalize(sunDir).xz * 0.35) - n) * -1.0 + 0.4 * pow(sd, 3.0), 0.0, 1.4);
    vec3 cc = mix(cloudShade, cloudLit, lit);
    c = mix(c, cc, cl * 0.92);
    if (stars > 0.0) { vec2 sp = d.xz / (y + 0.3) * 160.0; float s = step(0.996, h2(floor(sp))) * (1.0 - cl) * smoothstep(0.1, 0.4, y); c += vec3(s * stars); }
  }
  c += sunCol * smoothstep(1.0 - sunSize, 1.0 - sunSize * 0.6, sd) * 6.0;
  gl_FragColor = vec4(c * k, 1.0);
}`;
/**
 * Sky dome + matching image-based lighting (scene.environment).
 * o: { top, mid, hor, ground, sunDir:[x,y,z], sunCol, sunSize, sunGlow, cover, cloudScale, cloudLit, cloudShade, stars, envK }
 */
export function sky(renderer, scene, o = {}) {
  const u = {
    top: { value: C(o.top ?? '#3f73c4') }, mid: { value: C(o.mid ?? '#7fa8dc') }, hor: { value: C(o.hor ?? '#f2c79a') }, ground: { value: C(o.ground ?? '#5a4a48') },
    sunDir: { value: new THREE.Vector3(...(o.sunDir ?? [0.3, 0.2, -1])).normalize() }, sunCol: { value: C(o.sunCol ?? '#ffb070') },
    sunSize: { value: o.sunSize ?? 0.0009 }, sunGlow: { value: o.sunGlow ?? 1 }, cover: { value: o.cover ?? 0.45 }, cloudScale: { value: o.cloudScale ?? 1.2 },
    cloudLit: { value: C(o.cloudLit ?? '#ffd8b0') }, cloudShade: { value: C(o.cloudShade ?? '#8a7fa0') }, time: { value: 0 }, stars: { value: o.stars ?? 0 }, k: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat); dome.scale.setScalar(1500); dome.renderOrder = -10; dome.frustumCulled = false;
  scene.add(dome);
  // IBL from the same sky (clouds + sun glow) so paint and chrome reflect what the camera sees
  const pm = new THREE.PMREMGenerator(renderer); const s2 = new THREE.Scene(); const d2 = new THREE.Mesh(dome.geometry, mat.clone()); d2.scale.setScalar(100);
  d2.material.uniforms.k.value = o.envK ?? 1; d2.material.uniforms.sunSize.value = 0.02; s2.add(d2);
  const env = pm.fromScene(s2, 0.02, 0.1, 1000).texture; scene.environment = env; pm.dispose();
  return { dome, u, env, follow: (cam) => dome.position.copy(cam.position) };
}

// ---------------- light ----------------
/** sun + sky fill. Returns the DirectionalLight; call .fit(center, size) to frame its shadow box per shot. */
export function sunLight(scene, { dir = [0.3, 0.25, -1], color = '#ffc48a', k = 3.2, fill = '#8fa6d8', fillK = 0.6, groundCol = '#6a5040', size = 12, map = 4096, soft = 3 } = {}) {
  const hemi = new THREE.HemisphereLight(fill, groundCol, fillK); scene.add(hemi);
  const d = new THREE.DirectionalLight(color, k); const v = new THREE.Vector3(...dir).normalize();
  d.castShadow = true; d.shadow.mapSize.set(map, map); d.shadow.bias = -0.0002; d.shadow.normalBias = 0.02; d.shadow.radius = soft;
  scene.add(d, d.target);
  d.fit = (c = [0, 0, 0], s = size) => { d.target.position.set(...c); d.position.set(c[0] + v.x * 60, c[1] + v.y * 60, c[2] + v.z * 60); const sc = d.shadow.camera; sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix(); };
  d.fit(); d.hemi = hemi; return d;
}
/** warm practical light (lamp, sign, window) with an optional visible glowing bulb */
export function lamp(scene, pos, { color = '#ffb35c', k = 6, dist = 8, bulb = 0.05, glowK = 8, shadow = false } = {}) {
  const l = new THREE.PointLight(color, k, dist, 2); l.position.set(...pos); l.castShadow = shadow; if (shadow) { l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.002; } scene.add(l);
  if (bulb) { const b = new THREE.Mesh(new THREE.SphereGeometry(bulb, 16, 12), MAT.glow(color, glowK)); b.position.set(...pos); scene.add(b); l.bulb = b; }
  return l;
}

// ---------------- ground cover ----------------
/** instanced grass/weeds with wind. area: [x0,z0,x1,z1]; keep(x,z) -> bool to leave roads clear */
export function grass(scene, area, { n = 6000, h = [0.12, 0.38], w = 0.018, base = '#4d5a2a', tip = '#c9b46a', keep = () => true, seed = 3, wind = 1 } = {}) {
  const g = new THREE.BufferGeometry(); const seg = 4; const pos = [], col = [], idx = [];
  for (let i = 0; i <= seg; i++) { const k = i / seg, ww = w * (1 - k * 0.9); pos.push(-ww, k, 0, ww, k, 0); col.push(k, k, k, k, k, k); if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('kk', new THREE.Float32BufferAttribute(col.filter((_, i) => i % 3 === 0), 1)); g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide });
  const uT = { value: 0 };
  mat.onBeforeCompile = (s) => { s.uniforms.uT = uT; s.uniforms.cB = { value: C(base) }; s.uniforms.cT = { value: C(tip) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kk; uniform float uT; varying float vK; varying float vR;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vK = kk; vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0); vR = fract(sin(dot(ip.xz, vec2(12.9898,78.233)))*43758.5453);\n float sw = sin(uT*1.7 + ip.x*0.9 + ip.z*0.6) * 0.5 + sin(uT*3.1 + ip.x*2.1)*0.25; transformed.x += sw * ${(0.12 * wind).toFixed(3)} * kk * kk; transformed.z += sw * ${(0.05 * wind).toFixed(3)} * kk * kk;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 cB, cT; varying float vK; varying float vR;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( mix(cB, cT, smoothstep(0.0, 1.0, vK)) * (0.75 + 0.5*vR), opacity );'); };
  const im = new THREE.InstancedMesh(g, mat, n); const o = new THREE.Object3D(); let r = seed * 9973; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  let c = 0; for (let i = 0; i < n * 3 && c < n; i++) { const x = area[0] + rnd() * (area[2] - area[0]), z = area[1] + rnd() * (area[3] - area[1]); if (!keep(x, z)) continue;
    o.position.set(x, 0, z); o.rotation.set((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.5); const hh = h[0] + rnd() * (h[1] - h[0]); o.scale.set(1 + rnd(), hh, 1); o.updateMatrix(); im.setMatrixAt(c++, o.matrix); }
  im.count = c; im.castShadow = false; im.receiveShadow = true; scene.add(im); im.tick = (t) => uT.value = t; return im;
}
/** instanced pebbles / gravel / coal etc. */
export function scatter(scene, area, { n = 400, r = [0.01, 0.04], mat, keep = () => true, seed = 5, y = 0, detail = 0 } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, detail); const im = new THREE.InstancedMesh(geo, mat ?? MAT.matte('#8a8279', 0.9), n); const o = new THREE.Object3D();
  let s = seed * 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; let c = 0;
  for (let i = 0; i < n * 3 && c < n; i++) { const x = area[0] + rnd() * (area[2] - area[0]), z = area[1] + rnd() * (area[3] - area[1]); if (!keep(x, z)) continue; const rr = r[0] + rnd() * (r[1] - r[0]);
    o.position.set(x, y + rr * 0.3, z); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); o.scale.set(rr * (0.8 + rnd() * 0.6), rr * (0.5 + rnd() * 0.4), rr * (0.8 + rnd() * 0.6)); o.updateMatrix(); im.setMatrixAt(c++, o.matrix); }
  im.count = c; im.castShadow = true; im.receiveShadow = true; scene.add(im); return im;
}

// ---------------- particles ----------------
/** drifting motes / dust / sparks / rain streaks. Points in a box around a centre, HDR so bloom softens them. */
export function motes(scene, { n = 400, box = [8, 4, 8], center = [0, 1.5, 0], color = '#ffd9a0', size = 6, k = 2.5, drift = [0.05, 0.02, 0], seed = 11 } = {}) {
  const p = new Float32Array(n * 3), ph = new Float32Array(n); let s = seed * 104729; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { p[i * 3] = (rnd() - 0.5) * box[0]; p[i * 3 + 1] = (rnd() - 0.5) * box[1]; p[i * 3 + 2] = (rnd() - 0.5) * box[2]; ph[i] = rnd(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const u = { t: { value: 0 }, col: { value: C(color).multiplyScalar(k) }, size: { value: size }, box: { value: new THREE.Vector3(...box) }, drift: { value: new THREE.Vector3(...drift) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float t, size; uniform vec3 box, drift; attribute float ph; varying float vA;
      void main(){ vec3 q = position + drift * t * 10.0 + vec3(sin(t*0.7+ph*30.0), sin(t*0.5+ph*17.0), cos(t*0.6+ph*11.0))*0.08; q = mod(q + box*0.5, box) - box*0.5;
        vec4 mv = modelViewMatrix * vec4(q,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size * (0.4 + ph) * (6.0 / -mv.z); vA = 0.35 + 0.65*abs(sin(t*1.3 + ph*40.0)); }`,
    fragmentShader: 'uniform vec3 col; varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d); gl_FragColor = vec4(col*a*vA, a*vA); }' });
  const pts = new THREE.Points(g, mat); pts.position.set(...center); pts.frustumCulled = false; scene.add(pts); pts.tick = (t) => u.t.value = t; return pts;
}

// ---------------- post ----------------
// Beauty pass with motion blur: renders N sub-frames spread over the shutter and averages them (HDR, MSAA x4).
class AccumPass extends Pass {
  constructor(scene, cam, setTime, samples = 6, shutter = 0.5, gain = 1 / samples) {
    super(); this.gain = gain;   /* the light presets are tuned for this gain (1/6 in film.js): the sum of sub-frames is scaled to it */ this.scene = scene; this.cam = cam; this.setTime = setTime; this.samples = samples; this.shutter = shutter; this.t = 0; this.needsSwap = false;
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    this.rt.depthTexture = new THREE.DepthTexture(W, H); this.rt.depthTexture.type = THREE.FloatType;
    this.acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType });
    // one broken pixel (not a number) is enough for the bloom to paint half the frame black: it is dropped here
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { map: { value: null }, w: { value: 1 } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }', fragmentShader: 'uniform sampler2D map; uniform float w; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0, 0.0, 0.0, 1.0); gl_FragColor = c * w; }' }));
    this.cp = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { map: { value: null } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = texture2D(map, vUv); }' }));
  }
  render(renderer, writeBuffer, readBuffer) {
    const N = Math.max(1, this.samples), fps = window.FPS || 30;
    // order: edges first, centre last so the depth buffer (DOF) and everything after match the frame's centre time
    const offs = []; for (let i = 0; i < N; i++) offs.push(N === 1 ? 0 : (i / (N - 1) - 0.5) * this.shutter / fps); offs.sort((a, b) => Math.abs(b) - Math.abs(a));
    const auto = renderer.autoClear; renderer.setRenderTarget(this.acc); renderer.setClearColor(0x000000, 0); renderer.clear();
    if (this.rich) { this.setTime(this.t); this.rich.mirror(); renderer.autoClear = auto; }
    for (const o of offs) {
      this.setTime(this.t + o);
      if (this.rich) this.rich.draw(this.rt); else { renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, this.cam); }
      this.q.material.uniforms.map.value = this.rt.texture; this.q.material.uniforms.w.value = this.gain / N; renderer.setRenderTarget(this.acc); renderer.autoClear = false; this.q.render(renderer); renderer.autoClear = auto;   // add up, do not clear
    }
    this.cp.material.uniforms.map.value = this.acc.texture; renderer.setRenderTarget(this.renderToScreen ? null : readBuffer); this.cp.render(renderer);
    this.renderMask(renderer);
  }
  // white where a 2D card (userData.noAO) is the nearest surface, black elsewhere: post passes that would smear the
  // world onto the cards (AO) are undone there
  renderMask(renderer) {
    if (!this.mask) { this.mask = new THREE.WebGLRenderTarget(W, H, { samples: 4 }); this.black = new THREE.MeshBasicMaterial({ color: 0x000000 }); }
    const swap = []; let any = false;
    this.scene.traverse(o => { if (!o.isMesh && !o.isPoints && !o.isLine) return;
      if (!o.visible || o.isPoints || o.isLine || (o.material && o.material.transparent && !o.userData.noAO) || o.isReflector) { if (o.visible) { swap.push([o, null]); o.visible = false; } return; }
      if (o.userData.noAO) { any = true; if (!o.userData.maskMat) o.userData.maskMat = new THREE.ShaderMaterial({ uniforms: { map: { value: o.material.map } }, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(1.0); }' });
        swap.push([o, o.material]); o.material = o.userData.maskMat; }
      else if (o.material !== this.black && !o.material.isShaderMaterial) { swap.push([o, o.material]); o.material = this.black; }
      else if (o.material.isShaderMaterial && o.material.side === THREE.BackSide) { swap.push([o, null]); o.visible = false; } });
    const bg = this.scene.background, fog = this.scene.fog; this.scene.background = null; this.scene.fog = null;
    renderer.setRenderTarget(this.mask); renderer.setClearColor(0x000000, 1); renderer.clear(); if (any) renderer.render(this.scene, this.cam);
    this.scene.background = bg; this.scene.fog = fog;
    for (const [o, m] of swap) { if (m) o.material = m; else o.visible = true; }
  }
}
// Depth-of-field from the beauty depth buffer: gather blur, circle of confusion in px.
const DOF = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, near: { value: 0.05 }, far: { value: 2000 }, focus: { value: 5 }, coc: { value: 0 }, maxR: { value: 22 }, res: { value: new THREE.Vector2(W, H) }, fgK: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform float near, far, focus, coc, maxR, fgK; uniform vec2 res; varying vec2 vUv;
  float lin(vec2 uv){ float z = texture2D(tDepth, uv).x*2.0-1.0; return 2.0*near*far/(far+near - z*(far-near)); }
  float cocAt(vec2 uv){ float d = lin(uv); float c = coc * (1.0 - focus/d); if (c < 0.0) c *= fgK; return clamp(abs(c), 0.0, maxR); }
  void main(){
    float c0 = cocAt(vUv); float d0 = lin(vUv); vec4 col = texture2D(tDiffuse, vUv); if (coc <= 0.0 || maxR < 0.5) { gl_FragColor = col; return; }
    vec3 acc = col.rgb; float wsum = 1.0; float ga = 2.39996323;
    for (int i = 1; i < 64; i++) { float fi = float(i); float r = sqrt(fi/64.0) * maxR; vec2 o = vec2(cos(fi*ga), sin(fi*ga)) * r / res; vec2 uv = vUv + o;
      float cs = cocAt(uv); float cc = lin(uv) > d0 ? min(cs, c0) : cs; // farther samples may not bleed onto a sharper nearer pixel
      float w = smoothstep(r - 1.5, r + 0.5, cc);
      acc += texture2D(tDiffuse, uv).rgb * w; wsum += w; }
    gl_FragColor = vec4(acc / wsum, 1.0); }`,
};
// Grade in display space: contrast curve, saturation, split tone, vignette, optional print dots in deep shadow.
const GRADE = {
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.08 }, con: { value: 1.06 }, shadowTint: { value: C('#2a3a6a') }, hiTint: { value: C('#fff0dc') }, split: { value: 0.12 }, vig: { value: 0.28 }, dots: { value: 0.0 }, sharp: { value: 0.7 }, res: { value: new THREE.Vector2(W, H) }, lift: { value: 0.015 }, open: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, con, split, vig, dots, lift, sharp, open; uniform vec3 shadowTint, hiTint; uniform vec2 res; varying vec2 vUv;
  void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 px = 1.0/res;
    vec3 bl = (texture2D(tDiffuse, vUv+vec2(px.x,0.0)).rgb + texture2D(tDiffuse, vUv-vec2(px.x,0.0)).rgb + texture2D(tDiffuse, vUv+vec2(0.0,px.y)).rgb + texture2D(tDiffuse, vUv-vec2(0.0,px.y)).rgb) * 0.25;
    c = max(c + (c - bl) * sharp * 2.0, 0.0);
    float L = dot(c, vec3(0.2126,0.7152,0.0722));
    if (open > 0.0) { float L1 = mix(L, pow(max(L, 1e-4), 0.62), open); c = mix(c * min(L1 / max(L, 1e-4), 3.0), c + (L1 - L), 0.5); L = L1; }
    c = mix(vec3(L), c, sat); c = (c - 0.5) * con + 0.5;
    c = mix(c, c * mix(shadowTint*2.0, vec3(1.0), smoothstep(0.0, 0.55, L)), split);
    c = mix(c, c * hiTint, split * smoothstep(0.5, 1.0, L));
    c = c + lift * (1.0 - c);
    vec2 q = vUv - 0.5; q.x *= res.x/res.y; c *= 1.0 - vig * smoothstep(0.35, 0.95, length(q) * 1.25);
    if (dots > 0.0) { vec2 p = vUv*res; float a = 0.785; mat2 R = mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 f = fract(R*p/9.0)-0.5; float k = smoothstep(0.32, 0.04, L); float r = 0.5*sqrt(k); float dm = 1.0 - smoothstep(r-0.08, r+0.08, length(f)); c = mix(c, c*0.62, dm*dots*step(0.02,k)); }
    gl_FragColor = vec4(clamp(c,0.0,1.0), 1.0); }`,
};
/**
 * Full cinematic pipeline. setTime(t) must place EVERYTHING (objects, camera, sky, particles) for time t in seconds.
 * o: { blur:[samples, shutter], bloom:[strength, radius, threshold], grade:{...GRADE uniforms} }
 * returns { render(t), dof:{focus, coc, maxR, fgK}, grade, bloom }
 */
export function cinePost(renderer, scene, cam, setTime, o = {}) {
  if (DRAFT) { o = { ...o, gain: o.gain ?? 1 / (o.blur?.[0] ?? 6), blur: [1, 0], ao: false }; scene.traverse(x => { if (x.isLight && x.shadow) x.shadow.mapSize.set(1024, 1024); }); }
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }));
  const acc = new AccumPass(scene, cam, setTime, o.blur?.[0] ?? 6, o.blur?.[1] ?? 0.5, o.gain); acc.rich = o.rich ?? null; comp.addPass(acc);
  // ambient occlusion: contact darkness where things meet (cards, particles and userData.noAO objects are left out)
  let ao = null; if (o.ao !== false) { ao = new GTAOPass(scene, cam, W, H); ao.blendIntensity = o.ao?.k ?? 0.85; ao.updateGtaoMaterial({ radius: o.ao?.r ?? 0.6, distanceExponent: 1.5, thickness: 1, scale: 1 });
    ao.overrideVisibility = function () { const c = this._visibilityCache; scene.traverse(ob => { c.set(ob, ob.visible); if (ob.isPoints || ob.isLine || ob.userData.noAO || (ob.material && ob.material.transparent)) ob.visible = false; }); };
    comp.addPass(ao);
    const keep = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tBeauty: { value: null }, tMask: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: (o.rich ? `uniform highp sampler2D tA, tB; uniform float near, far; ` : '') + 'uniform sampler2D tDiffuse, tBeauty, tMask; varying vec2 vUv; void main(){ float m = texture2D(tMask, vUv).r; ' + (o.rich ? `{ float z = texture2D(tB, vUv).x * 2.0 - 1.0, d = 2.0 * near * far / (far + near - z * (far - near)), a = texture2D(tA, vUv).r; if (a > d * 1.004 + 0.004) m = 1.0; } ` : '') + 'gl_FragColor = mix(texture2D(tDiffuse, vUv), texture2D(tBeauty, vUv), m); }' });
    if (o.rich) Object.assign(keep.material.uniforms, { tA: o.rich.U.tDist, tB: { value: acc.rt.depthTexture }, near: { value: cam.near }, far: { value: cam.far } }); keep.uniforms.tBeauty.value = acc.acc.texture; comp.addPass(keep); comp._keep = keep; }
  const dof = new ShaderPass(DOF); dof.uniforms.tDepth.value = acc.rt.depthTexture; comp.addPass(dof);
  const b = o.bloom ?? [0.55, 0.6, 1.0]; const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), b[0], b[1], b[2]); comp.addPass(bloom);
  comp.addPass(new OutputPass());
  const grade = new ShaderPass(GRADE); for (const [k, v] of Object.entries(o.grade ?? {})) grade.uniforms[k].value = typeof v === 'string' ? C(v) : v; comp.addPass(grade);
  const D = dof.uniforms;
  return {
    comp, acc, grade: grade.uniforms, bloom,
    dof: { set(focus, coc = 0, maxR = 22, fgK = 1) { D.focus.value = focus; D.coc.value = coc; D.maxR.value = coc > 0 ? maxR : 0; D.fgK.value = fgK; D.near.value = cam.near; D.far.value = cam.far; } },
    render(t) { acc.t = t; if (comp._keep && acc.mask) comp._keep.uniforms.tMask.value = acc.mask.texture; comp.render(); if (comp._keep && !comp._keep.uniforms.tMask.value && acc.mask) { comp._keep.uniforms.tMask.value = acc.mask.texture; comp.render(); } },
  };
}

// ---------------- puddles: real mirror reflections (car, signs, sky) in a noise mask ----------------
import { Reflector } from 'three/addons/objects/Reflector.js';
const PUDDLE = {
  name: 'Puddle',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, mask: { value: null }, rep: { value: 1 }, cover: { value: 0.5 }, k: { value: 0.85 }, tint: { value: new THREE.Color('#9aa4b8') }, t: { value: 0 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vM; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position,1.0); vM = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform sampler2D tDiffuse, mask; uniform float rep, cover, k, t; uniform vec3 tint; varying vec4 vUv; varying vec2 vM; varying vec3 vW;
  void main(){ float m = texture2D(mask, vM*rep).r; float a = smoothstep(1.0-cover, 1.0-cover+0.06, m);
    if (a < 0.01) discard;
    vec2 rip = vec2(sin(vW.x*7.0 + t*2.0 + vW.z*3.0), cos(vW.z*8.0 - t*1.7)) * 0.0015;
    vec4 uv = vUv; uv.xy += rip * uv.w;
    vec3 r = texture2DProj(tDiffuse, uv).rgb;
    vec3 V = normalize(cameraPosition - vW); float fr = 0.35 + 0.65*pow(1.0 - max(V.y, 0.0), 3.0);
    gl_FragColor = vec4(r * tint * k * fr, a * (0.55 + 0.45*fr)); }`,
};
/** puddle patch on the ground (y = top of the surface it lies on) */
export function puddles(scene, w, d, pos, { cover = 0.45, seed = 31, rep = 1, res = 0.5, k = 0.9 } = {}) {
  const geo = new THREE.PlaneGeometry(w, d);
  const r = new Reflector(geo, { shader: PUDDLE, textureWidth: Math.round(W * res), textureHeight: Math.round(H * res), multisample: 0, clipBias: 0.003 });
  r.material.uniforms.mask.value = noiseTex({ size: 256, cells: Math.max(2, Math.round(w / 3)), oct: 5, seed }); r.material.uniforms.rep.value = rep;
  r.material.uniforms.cover.value = cover; r.material.uniforms.k.value = k; r.material.transparent = true; r.material.depthWrite = false;
  r.rotation.x = -Math.PI / 2; r.position.set(pos[0], pos[1] + 0.003, pos[2]); r.renderOrder = 1; scene.add(r);
  r.tick = (t) => r.material.uniforms.t.value = t; return r;
}

// ---------------- surface kit: colour + relief (normal map) + roughness, drawn in canvas ----------------
// Every big surface needs one: a flat colour reads as "soap". height() paints greys (white = high).
export function normalFromHeight(hc, k = 2.5) {
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data, out = new Uint8ClampedArray(w * h * 4);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x + 1, y) - H(x - 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k; const l = Math.hypot(dx, dy, 1); const i = (y * w + x) * 4;
    out[i] = (-dx / l * 0.5 + 0.5) * 255; out[i + 1] = (dy / l * 0.5 + 0.5) * 255; out[i + 2] = (1 / l * 0.5 + 0.5) * 255; out[i + 3] = 255; }
  const t = new THREE.DataTexture(out, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const rnd0 = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const SURF = {
  brick: (g, h, w, H, c, r) => { const bw = w / 6, bh = H / 14; for (let row = 0; row < 14; row++) for (let i = -1; i < 7; i++) { const x = i * bw + (row % 2) * bw / 2, y = row * bh; const v = 0.82 + r() * 0.3;
      g.fillStyle = `rgb(${c[0] * v | 0},${c[1] * v | 0},${c[2] * v | 0})`; g.fillRect(x + 3, y + 3, bw - 6, bh - 6); h.fillStyle = `rgb(${200 + r() * 40 | 0},0,0)`; h.fillRect(x + 3, y + 3, bw - 6, bh - 6); }
    return { bg: '#b5aa98', hbg: '#303030' }; },
  planks: (g, h, w, H, c, r) => { const n = 6, pw = H / n; for (let i = 0; i < n; i++) { const v = 0.8 + r() * 0.35; g.fillStyle = `rgb(${c[0] * v | 0},${c[1] * v | 0},${c[2] * v | 0})`; g.fillRect(0, i * pw + 2, w, pw - 4);
      g.strokeStyle = 'rgba(40,20,10,0.25)'; g.lineWidth = 1.5; for (let k = 0; k < 9; k++) { g.beginPath(); const y = i * pw + 6 + r() * (pw - 12); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 60 + k) * 3); g.stroke(); }
      h.fillStyle = '#c8c8c8'; h.fillRect(0, i * pw + 3, w, pw - 6); const sx = r() * w; g.fillStyle = 'rgba(30,15,8,0.6)'; g.fillRect(sx, i * pw, 3, pw); h.fillStyle = '#202020'; h.fillRect(sx - 1, i * pw, 4, pw); }
    return { bg: '#2a1a10', hbg: '#202020' }; },
  tiles: (g, h, w, H, c, r) => { const n = 4, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 0.9 + r() * 0.15; g.fillStyle = `rgb(${c[0] * v | 0},${c[1] * v | 0},${c[2] * v | 0})`; g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
      h.fillStyle = '#d0d0d0'; h.fillRect(i * s + 4, j * s + 4, s - 8, s - 8); } return { bg: '#6d6860', hbg: '#2a2a2a' }; },
  slabs: (g, h, w, H, c, r) => { const n = 2, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 0.88 + r() * 0.16; g.fillStyle = `rgb(${c[0] * v | 0},${c[1] * v | 0},${c[2] * v | 0})`; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); h.fillStyle = '#c0c0c0'; h.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); }
    for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(30,25,20,0.18)'; g.beginPath(); g.ellipse(r() * w, r() * H, 20 + r() * 60, 10 + r() * 30, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(40,35,30,0.5)'; g.lineWidth = 1.2; for (let k = 0; k < 4; k++) { let x = r() * w, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
    return { bg: '#5a554e', hbg: '#2a2a2a' }; },
  stucco: (g, h, w, H, c, r) => { g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; g.fillRect(0, 0, w, H); h.fillStyle = '#808080'; h.fillRect(0, 0, w, H);
    for (let k = 0; k < 7000; k++) { const x = r() * w, y = r() * H, s = 1 + r() * 3, v = r(); h.fillStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},${v > .5 ? 255 : 0},0.25)`; h.fillRect(x, y, s, s); g.fillStyle = `rgba(${v > .5 ? 255 : 60},${v > .5 ? 250 : 50},${v > .5 ? 240 : 40},0.05)`; g.fillRect(x, y, s * 3, s * 3); }
    const gr = g.createLinearGradient(0, H * 0.75, 0, H); gr.addColorStop(0, 'rgba(70,50,35,0)'); gr.addColorStop(1, 'rgba(70,50,35,0.22)'); g.fillStyle = gr; g.fillRect(0, 0, w, H); return {}; },
  rivets: (g, h, w, H, c, r) => { g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; g.fillRect(0, 0, w, H); h.fillStyle = '#808080'; h.fillRect(0, 0, w, H);
    h.fillStyle = '#404040'; h.fillRect(0, 0, w, 3); h.fillRect(0, 0, 3, H); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, H);
    for (let x = 16; x < w; x += 32) for (const y of [14, H - 14]) { const gr = h.createRadialGradient(x, y, 0, x, y, 6); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#808080'); h.fillStyle = gr; h.beginPath(); h.arc(x, y, 6, 0, 7); h.fill(); g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(x - 1, y - 1, 4, 0, 7); g.fill(); }
    return {}; },
  corrugated: (g, h, w, H, c, r) => { g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; g.fillRect(0, 0, w, H); for (let x = 0; x < w; x++) { const v = 128 + 120 * Math.sin(x / w * Math.PI * 16); h.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; h.fillRect(x, 0, 1, H); }
    for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(120,60,30,0.15)'; g.fillRect(r() * w, r() * H * 0.3 + H * 0.7, 6 + r() * 20, H * 0.3); } return {}; },
};
/**
 * PBR surface with relief: kind = brick | planks | tiles | slabs | stucco | rivets | corrugated.
 * o: { color, rep:[u,v], bump (normal strength), r (roughness), m (metalness), clearcoat, seed }
 */
export function surface(kind, o = {}) {
  const S = 512, Q = RICH.on ? 2 : 1, c = new THREE.Color(o.color ?? '#a0a0a0'); const rgb = [c.r * 255, c.g * 255, c.b * 255].map(v => Math.min(255, v));
  const cc = document.createElement('canvas'), hc = document.createElement('canvas'); cc.width = hc.width = S * Q; cc.height = hc.height = S * Q;
  const g = cc.getContext('2d'), h = hc.getContext('2d'); const r = rnd0((o.seed ?? 7) * 7919 + 1); if (Q > 1) { g.scale(Q, Q); h.scale(Q, Q); }
  const pre = { brick: 1, planks: 1, tiles: 1, slabs: 1 }[kind]; if (pre) { g.fillStyle = '#777'; g.fillRect(0, 0, S, S); h.fillStyle = '#303030'; h.fillRect(0, 0, S, S); }
  const bg = SURF[kind](g, h, S, S, rgb, r); if (bg.bg && pre) { /* grout under */ }
  // grime + albedo noise everywhere
  for (let k = 0; k < 2500; k++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},0.035)`; g.fillRect(r() * S, r() * S, 2 + r() * 6, 2 + r() * 6); }
  const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const nrm = normalFromHeight(hc, (o.bump ?? 3) * (Q > 1 ? 1.4 : 1)); const rep = o.rep ?? [1, 1]; map.repeat.set(...rep); nrm.repeat.set(...rep);
  const P = o.clearcoat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  return new P({ map, normalMap: nrm, normalScale: new THREE.Vector2(1, 1), roughness: o.r ?? 0.85, metalness: o.m ?? 0, ...(o.clearcoat ? { clearcoat: o.clearcoat, clearcoatRoughness: 0.1 } : {}), envMapIntensity: o.env ?? 0.9 });
}

/**
 * Billboard smoke / steam puffs, deterministic in time (seek-safe). emitter(tb) -> { p:[x,y,z], v:[x,y,z] } gives the
 * chimney position and exhaust velocity at birth time tb. update(t) places every live puff. Lit from above.
 * o: { rate puffs/s, life s, size [birth, end] m, lit, shade, op, rise m/s, wind [x,z] m/s, drag, seed }
 */
export function smoke(scene, o = {}) {
  const rate = o.rate ?? 14, life = o.life ?? 4.5, n = Math.ceil(rate * life) + 2;
  const geo = new THREE.InstancedBufferGeometry(); geo.copy(new THREE.PlaneGeometry(1, 1)); geo.instanceCount = n;
  const off = new Float32Array(n * 3), sz = new Float32Array(n), al = new Float32Array(n), rt = new Float32Array(n);
  geo.setAttribute('offset', new THREE.InstancedBufferAttribute(off, 3)); geo.setAttribute('size', new THREE.InstancedBufferAttribute(sz, 1));
  geo.setAttribute('alpha', new THREE.InstancedBufferAttribute(al, 1)); geo.setAttribute('rot', new THREE.InstancedBufferAttribute(rt, 1));
  const tex = noiseTex({ size: 128, cells: 4, oct: 4, seed: o.seed ?? 5 }); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsLib.fog, tex: { value: tex }, lit: { value: C(o.lit ?? '#fff6ea') }, shade: { value: C(o.shade ?? '#8e93a6') }, op: { value: o.op ?? 0.85 }, ...(RICH.on ? { ...RICH.U, ...RICH.k } : {}) },
    vertexShader: `attribute vec3 offset; attribute float size, alpha, rot; varying vec2 vUv; varying float vA; varying float vR; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vA = alpha; vR = rot;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float c = cos(rot), s = sin(rot); vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * size;
        vec3 w = offset + right * q.x + up * q.y; vW = w; vec4 mvPosition = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `${RICH.on ? `${GLSL_K} ${GLSL_LAMPS} varying vec3 vW;` : ''} uniform sampler2D tex; uniform vec3 lit, shade; uniform float op; varying vec2 vUv; varying float vA; varying float vR;
      #include <fog_pars_fragment>
      void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0;
        float n = texture2D(tex, vUv * 0.7 + vec2(vR * 0.37, vR * 0.21)).r;
        float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.9) * vA * op; if (a < 0.004) discard;
        float k = clamp(0.55 + p.y * 1.4 + (n - 0.5) * 0.6, 0.0, 1.0);
        ${RICH.on ? `vec3 body = mix(shade, lit, 0.35 + 0.65 * k); vec3 e = rAir(vW, normalize(vW - cameraPosition)); gl_FragColor = vec4(body * e * (0.55 + 0.75 * k), a * kSmoke);` : 'gl_FragColor = vec4(mix(shade, lit, k), a);'}
        #include <fog_fragment>
      }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = false; mesh.renderOrder = 5; scene.add(mesh);
  const h = (k, i) => { const x = Math.sin(k * 127.1 + i * 311.7 + (o.seed ?? 5) * 74.7) * 43758.5453; return x - Math.floor(x); };
  const S = o.size ?? [0.7, 3.2], rise = o.rise ?? 1.0, wind = o.wind ?? [-0.8, 0.3], drag = o.drag ?? 1.6;
  const api = { mesh, emitter: null, on: true, rate,
    update(t) { let j = 0; if (api.on && api.emitter) { const k1 = Math.floor(t * rate), k0 = Math.ceil((t - life) * rate);
      for (let k = k1; k >= k0 && j < n; k--) { const tb = k / rate, age = t - tb; if (age < 0) continue; const e = api.emitter(tb); if (!e) continue;
        const f = (1 - Math.exp(-age * drag)) / drag, u = age / life;
        off[j * 3] = e.p[0] + e.v[0] * f + wind[0] * age + (h(k, 1) - 0.5) * 0.6 * age; off[j * 3 + 1] = e.p[1] + e.v[1] * f + rise * age;
        off[j * 3 + 2] = e.p[2] + e.v[2] * f + wind[1] * age + (h(k, 2) - 0.5) * 0.6 * age;
        sz[j] = (S[0] + (S[1] - S[0]) * Math.sqrt(u)) * (0.8 + h(k, 3) * 0.5) * (e.s ?? 1); al[j] = Math.min(1, age * 6) * Math.pow(Math.max(0, 1 - u), 1.6) * (e.a ?? 1); rt[j] = h(k, 4) * 6.28 + age * (h(k, 5) - 0.5); j++; } }
      for (; j < n; j++) al[j] = sz[j] = rt[j] = off[j * 3] = off[j * 3 + 1] = off[j * 3 + 2] = 0;
      for (const a of ['offset', 'size', 'alpha', 'rot']) geo.attributes[a].needsUpdate = true; } };
  return api;
}

/**
 * Rain: thin streaks in a box that follows the camera, deterministic in time. update(t, cam).
 * o: { n, box [w,h,d] m, speed m/s, wind [x,z] m/s, len m, op, color }
 */
export function rain(scene, o = {}) {
  const n = o.n ?? 6000, B = o.box ?? [30, 18, 30], sp = o.speed ?? 14, wind = o.wind ?? [-3, 1], len = o.len ?? 0.55;
  const geo = new THREE.InstancedBufferGeometry(); geo.copy(new THREE.PlaneGeometry(1, 1)); geo.instanceCount = n;
  const seed = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const h = (k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; seed[i * 3] = h(1); seed[i * 3 + 1] = h(2); seed[i * 3 + 2] = h(3); }
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 3));
  const vel = new THREE.Vector3(wind[0], -sp, wind[1]);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, center: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...B) }, vel: { value: vel }, len: { value: len }, col: { value: C(o.color ?? '#c8d6ea') }, op: { value: o.op ?? 0.35 }, wide: { value: o.wide ?? 1 }, ...(RICH.on ? { ...RICH.U, ...RICH.k, roof: { value: [0, 1, 2].map(i => new THREE.Vector4(...(o.roofs?.[i] ?? [1, 0, 1, 0]))) }, roofY: { value: new THREE.Vector3(...[0, 1, 2].map(i => o.roofs?.[i]?.[4] ?? 0)) } } : {}) },   // roofs: [[x0, x1, z0, z1, y], ...] no rain under them (rich films)
    vertexShader: `${RICH.on ? 'uniform vec4 roof[3]; uniform vec3 roofY;' : ''} attribute vec3 seed; uniform float t, len, wide; uniform vec3 center, box, vel; varying float vF; varying vec2 vUv; varying vec3 vW;
      void main(){ vUv = uv; vec3 p = seed * box + vel * t; p = mod(p - (center - box * 0.5), box) + (center - box * 0.5);
        vW = p; vec3 dir = normalize(vel); vec4 a = viewMatrix * vec4(p, 1.0), b = viewMatrix * vec4(p - dir * len, 1.0);
        vec2 sa = a.xy / -a.z, sb = b.xy / -b.z; vec2 d = normalize(sa - sb + 1e-5); vec2 nrm = vec2(-d.y, d.x);
        vec4 m = mix(a, b, position.y + 0.5); float w = 0.012 * -m.z * wide; m.xy += nrm * position.x * w * 1.0;
        vF = smoothstep(0.5, 2.0, -a.z) * (1.0 - smoothstep(box.z * 0.35, box.z * 0.5, -a.z)); ${RICH.on ? 'for (int i = 0; i < 3; i++) if (p.y < roofY[i] && p.x > roof[i].x && p.x < roof[i].y && p.z > roof[i].z && p.z < roof[i].w) vF = 0.0;' : ''} gl_Position = projectionMatrix * m; }`,
    fragmentShader: `${RICH.on ? `${GLSL_K} ${GLSL_LAMPS} ${GLSL_BACK} varying vec3 vW;` : ''} uniform vec3 col; uniform float op; varying float vF; varying vec2 vUv; void main(){ float e = 1.0 - abs(vUv.x - 0.5) * 2.0; gl_FragColor = vec4(col * op * vF * e * (0.4 + vUv.y) ${RICH.on ? '* rBack(vW, normalize(vW - cameraPosition)) * kRain' : ''}, 1.0); }` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = false; mesh.renderOrder = 6; scene.add(mesh);
  return { mesh, update(t, cam) { mat.uniforms.t.value = t; const f = new THREE.Vector3(); cam.getWorldDirection(f); mat.uniforms.center.value.copy(cam.position).addScaledVector(f, B[2] * 0.35); } };
}
