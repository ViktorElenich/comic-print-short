// "Comic print" manner: toon-shaded 3D world with ink hulls + halftone dots in shadows, flat 2D hero cards.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
export { THREE, RoundedBoxGeometry };
export const W = 1080, H = 1920;

export function setup(bg) {
  const stage = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H); renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  stage.appendChild(renderer.domElement);
  const ov = document.createElement('canvas'); ov.width = W; ov.height = H; stage.appendChild(ov);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 200);
  return { renderer, scene, cam, g2: ov.getContext('2d') };
}

// 3-band toon ramp
const mkRamp = (v) => { const d = new Uint8Array(v.flatMap(x => [x, x, x, 255])); const t = new THREE.DataTexture(d, v.length, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
let ramp = mkRamp([90, 200, 255]);
export function softRamp() { ramp = mkRamp([46, 78, 112, 150, 190, 225, 250]); } // more steps = rounder forms
export const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...o });

// inverted-hull ink outline
export function inked(mesh, w = 0.025) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: w }, c: { value: new THREE.Color(INK) } },
    vertexShader: 'uniform float w; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix*normal); mv.xyz += n * w * (1.0 + 0.05*(-mv.z)); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c,1.0); }' });
  const h = new THREE.Mesh(mesh.geometry, m); mesh.add(h); return mesh;
}
export function rbox(w, h, d, color, r = 0.06, ink = 0.025) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)), toon(color)); m.castShadow = m.receiveShadow = true; return inked(m, ink); }
export function mesh(geo, color, ink = 0.025, o = {}) { const m = new THREE.Mesh(geo, toon(color, o)); m.castShadow = m.receiveShadow = true; return ink ? inked(m, ink) : m; }

// halftone dots in the darker tones + paper tint
const Halftone = {
  uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(W, H) }, cell: { value: 11.0 }, th: { value: 0.62 }, dk: { value: 0.55 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; uniform float cell; uniform float th; uniform float dk; varying vec2 vUv;
  void main(){ vec4 c = texture2D(tDiffuse, vUv); float L = dot(c.rgb, vec3(0.299,0.587,0.114));
    vec2 p = vUv*res; float a = 0.785; mat2 R = mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 q = R*p/cell; vec2 f = fract(q)-0.5;
    float k = smoothstep(th, 0.08, L); float r = 0.48*sqrt(k); float d = length(f);
    float dotm = 1.0 - smoothstep(r-0.06, r+0.06, d);
    vec3 col = mix(c.rgb, c.rgb*dk, dotm*step(0.02,k));
    gl_FragColor = vec4(col, 1.0); }`
};
export function composer(renderer, scene, cam, focusDist, aperture = 0.0009, maxblur = 0.006, o = {}) {
  const c = new EffectComposer(renderer); c.addPass(new RenderPass(scene, cam));
  if (focusDist) c.addPass(new BokehPass(scene, cam, { focus: focusDist, aperture, maxblur }));
  if (o.bloom) c.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), o.bloom[0], o.bloom[1], o.bloom[2]));
  const ht = new ShaderPass(Halftone); if (o.ht) { ht.uniforms.th.value = o.ht[0]; ht.uniforms.dk.value = o.ht[1]; ht.uniforms.cell.value = o.ht[2] ?? 11; } c.addPass(ht); c.addPass(new OutputPass()); return c;
}

export function lights(scene, { sun = '#fff2dc', sunI = 2.4, sunPos = [-4, 8, 6], amb = '#9aa8ff', ambI = 1.1, target = [0, 0, 0], size = 8 } = {}) {
  scene.add(new THREE.HemisphereLight(amb, '#3a2a40', ambI));
  const d = new THREE.DirectionalLight(sun, sunI); d.position.set(...sunPos); d.target.position.set(...target); d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048); const s = d.shadow.camera; s.left = -size; s.right = size; s.top = size; s.bottom = -size; d.shadow.bias = -0.0006; scene.add(d, d.target); return d;
}

export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ---------------- hero: drawn in hero2d.js ----------------
import { drawHero, HERO, BUILD, onBuild, offBuild, INK } from './hero2d.js';
export { drawHero, HERO, BUILD, onBuild, offBuild, INK };
export function heroCard(o, h = 2.1, canvasH = 1000, top = 0) {
  const k = 1.3, DW = 1000; const cw = DW * k, ch = canvasH * k;
  const t = canvasTex(cw, ch, (g) => { g.scale(k, k); g.translate((DW - 600) / 2, -top); drawHero(g, o); });
  const geo = new THREE.PlaneGeometry(h * DW / 1000, h * canvasH / 1000); geo.translate(0, h * canvasH / 1000 / 2 - h * 0.025, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
  m.castShadow = true; m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.5 });
  return m;
}

// ---------------- comic text ----------------
// every caption and bubble drawn in a frame is noted here, so render.mjs --check can compare numbers on screen with the voice
/** every text box drawn in a frame, in canvas pixels, for render.mjs --check (faces, safe zone, size, reading time) */
export const noteBox = (kind, text, size, x0, y0, x1, y1) => { (globalThis.__boxes ||= []).push({ kind, text, size, x0, y0, x1, y1 }); };
const noteIn = (g, kind, lines, size, x0, y0, x1, y1) => { const m = g.getTransform(), p = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]); const xs = p.map(q => q[0]), ys = p.map(q => q[1]); noteBox(kind, lines.join(' '), size * Math.hypot(m.a, m.b), Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)); };
const shown = (lines) => { (globalThis.__shown ||= []).push(lines.join(' ')); };
export function captionBox(g, lines, x, y, rot = -0.03, size = 66, bg = '#ffe14d') {
  shown(lines);
  g.save(); g.translate(x, y); g.rotate(rot); g.font = `900 ${size}px SF`; g.textBaseline = 'top'; g.textAlign = 'left';
  const w = Math.max(...lines.map(l => g.measureText(l).width)) + 56, h = lines.length * size * 1.12 + 40; noteIn(g, 'caption', lines, size, 0, 0, w, h);
  g.fillStyle = INK; g.fillRect(10, 12, w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.lineWidth = 8; g.strokeStyle = INK; g.strokeRect(0, 0, w, h);
  g.fillStyle = INK; lines.forEach((l, i) => g.fillText(l, 28, 22 + i * size * 1.12)); g.restore();
}
export function bubble(g, lines, x, y, tail, size = 60, think = false) {
  shown(lines);
  g.save(); g.font = `900 ${size}px SF`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.max(...lines.map(l => g.measureText(l).width)) + 90, h = lines.length * size * 1.15 + 70; noteIn(g, 'bubble', lines, size, x - w / 2, y - h / 2, x + w / 2, y + h / 2);
  g.lineWidth = 9; g.strokeStyle = INK; g.fillStyle = '#fff';
  if (think) { for (const [tx, ty, r] of tail) { g.beginPath(); g.arc(tx, ty, r, 0, 7); g.fill(); g.stroke(); } }
  g.beginPath(); g.ellipse(x, y, w / 2, h / 2, 0, 0, 7); g.fill(); g.stroke();
  if (!think) { const v = tail[1] < y ? -1 : 1;   // the tail grows out of the side that faces the speaker
    g.beginPath(); g.moveTo(x - 30, y + v * (h / 2 - 12)); g.lineTo(tail[0], tail[1]); g.lineTo(x + 25, y + v * (h / 2 - 8)); g.fill(); g.stroke(); g.beginPath(); g.ellipse(x, y, w / 2 - 5, h / 2 - 5, 0, 0, 7); g.fillStyle = '#fff'; g.fill(); }
  g.fillStyle = INK; lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * 1.15)); g.restore();
}

// redrawable hero card for animation: returns { mesh, draw(o) }
export function liveHeroCard(h = 2.1, canvasH = 1000, top = 0) {
  const k = 1.3, DW = 1000; const cw = DW * k, ch = canvasH * k;
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const g = cv.getContext('2d');
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(h * DW / 1000, h * canvasH / 1000); geo.translate(0, h * canvasH / 1000 / 2 - h * 0.025, 0);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
  mesh.castShadow = true; mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.5 });
  const draw = (o) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.setTransform(k, 0, 0, k, (DW - 600) / 2 * k, -top * k); drawHero(g, o); t.needsUpdate = true; };
  return { mesh, draw };
}

/**
 * Counter in a caption box that runs from `from` to `to` between t0 and t1 and never overshoots (render.mjs --check
 * compares it with the voice). Tie t1 to the spoken number: at(T, 'two thousand', 'end').
 *   counter(g2, t, { t0, t1, from: 0, to: 2000, unit: 'GALLONS', x: 140, y: 330, step: 10 })
 */
export function counter(g, t, { t0, t1, from = 0, to, unit = '', x = 140, y = 330, step = 1, rot = -0.02, size = 72, bg = '#ffe14d', fmt } = {}) {
  if (t < t0) return null;
  const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const v = Math.round((from + (to - from) * e) / step) * step;
  const s = fmt ? fmt(v) : v.toLocaleString('en-US') + (unit ? ' ' + unit : '');
  captionBox(g, [s], x, y, rot, size, bg); return v;
}
