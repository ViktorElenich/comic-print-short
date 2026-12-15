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
export const INK = '#16163a';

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

// ---------------- hero ----------------
// design space 600 x 1000, soles at y=975
function halfShade(g, build, x0, x1, y0, y1, side = 1) { // halftone crescent: inside the shape, outside a copy shifted toward the light
  const sh = (x1 - x0) * 0.2 * side;
  const p = new Path2D(); build(p);
  const q = new Path2D(); q.rect(x0 - 500, y0 - 500, x1 - x0 + 1000, y1 - y0 + 1000); const s2 = new Path2D(); build(s2); q.addPath(s2, new DOMMatrix().translate(-sh, -Math.abs(sh) * 0.3));
  g.save(); g.clip(p); g.clip(q, 'evenodd');
  g.fillStyle = 'rgba(22,22,58,0.16)'; g.fillRect(x0 - 50, y0 - 50, x1 - x0 + 100, y1 - y0 + 100);
  g.fillStyle = 'rgba(22,22,58,0.34)';
  for (let y = y0 - 20; y < y1 + 20; y += 12) for (let x = x0 - 20; x < x1 + 20; x += 12) { g.beginPath(); g.arc(x + (Math.floor(y / 12) % 2) * 6, y, 3.6, 0, 7); g.fill(); }
  g.restore();
}
function shape(g, fill, ol, build) { const p = new Path2D(); build(p); if (fill) { g.fillStyle = fill; g.fill(p); } g.lineWidth = ol; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(p); }
function limb(g, pts, col, w, ol = 12) { g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = INK; g.lineWidth = w + ol * 2; g.stroke(); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
function rr(g, x, y, w, h, r) { g.roundRect(x, y, w, h, r); }

// body builds: how the body (everything below the neck) is scaled around the soles; the head keeps its size
export const BUILD = { normal: [1, 1], kid: [0.8, 0.6], slim: [0.86, 1.02], wide: [1.24, 0.98], tall: [0.96, 1.1], old: [1.0, 0.93] };
/** design point on the body -> the same point after the build (and head points -> moved with the neck) */
export function onBuild(build, x, y) { const [sx, sy] = BUILD[build ?? 'normal'] ?? BUILD.normal; return y > 455 ? [300 + (x - 300) * sx, 975 - (975 - y) * sy] : [x, y + (975 - 505 * sy) - 470]; }
export function offBuild(build, x, y) { const [sx, sy] = BUILD[build ?? 'normal'] ?? BUILD.normal, ny = 975 - (975 - 455) * sy; return y > ny ? [300 + (x - 300) / sx, 975 - (975 - y) / sy] : [x, y - (975 - 505 * sy) + 470]; }

// an arm: one soft curve shoulder -> elbow -> hand. The ink line opens at the shoulder, so the sleeve grows out of the
// body instead of lying on it; the forearm keeps its ink where it crosses the chest. bare: skin below the sleeve.
function arm(g, [sh, el, hd], col, body, { w = 50, ol = 12, bare = null, cuff = null, plain = false } = {}) {
  const mid = [(sh[0] + hd[0]) / 2, (sh[1] + hd[1]) / 2], q = [el[0] + (el[0] - mid[0]) * 0.55, el[1] + (el[1] - mid[1]) * 0.55];
  const at = (k) => [0, 1].map(i => (1 - k) * (1 - k) * sh[i] + 2 * k * (1 - k) * q[i] + k * k * hd[i]);
  const line = (k0, k1) => { g.beginPath(); for (let i = 0; i <= 16; i++) { const p = at(k0 + (k1 - k0) * i / 16); i ? g.lineTo(...p) : g.moveTo(...p); } };
  const st = (k0, k1, c, lw, cap = 'round') => { g.lineCap = cap; g.lineJoin = 'round'; line(k0, k1); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); };
  st(0, 1, INK, w + ol * 2); st(0, 1, col, w);
  g.save(); const bp = new Path2D(); body(bp); g.clip(bp); g.beginPath(); g.arc(sh[0], sh[1], w / 2 + ol + 3, 0, 7); g.fillStyle = col; g.fill(); g.restore();   // open the line where the sleeve meets the body
  st(0.34, 1, INK, w + ol * 2); st(0, 1, col, w);
  if (bare) { st(0.5, 1, INK, w + ol * 2 - 8, 'butt'); st(0.46, 1, bare, w - 8, 'butt'); st(0.42, 0.455, INK, w + ol, 'butt'); }
  else if (!plain) { st(0.86, 0.885, INK, w + 4, 'butt'); if (cuff) st(0.89, 1, cuff, w, 'butt'); }
  const e = at(0.86); return Math.atan2(hd[1] - e[1], hd[0] - e[0]);   // direction the hand points
}
// hand at p, pointing along a. kind: ball (relaxed) | open | fist | point | thumb;  side: 1 right, -1 left (thumb side)
function hand(g, p, a, kind, skin, side, ol = 12) {
  g.save(); g.translate(...p); g.rotate(a); g.scale(1, side); g.lineCap = g.lineJoin = 'round';
  const fing = (list) => { for (const pass of [0, 1]) for (const [x0, y0, x1, y1, w] of list) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = pass ? skin : INK; g.lineWidth = pass ? w : w + ol * 2 - 4; g.stroke(); } };
  const palm = (rx, ry) => { g.beginPath(); g.ellipse(4, 0, rx, ry, 0, 0, 7); g.lineWidth = ol; g.strokeStyle = INK; g.stroke(); g.fillStyle = skin; g.fill(); };
  if (kind === 'open') { const F = [[12, -14, 44, -30, 15], [16, -5, 54, -10, 15], [16, 6, 52, 11, 15], [4, 18, 22, 44, 16]]; palm(27, 27); fing(F); g.beginPath(); g.ellipse(4, 0, 24, 24, 0, 0, 7); g.fillStyle = skin; g.fill(); }
  else if (kind === 'point') { fing([[10, -8, 62, -10, 16]]); palm(28, 28); g.beginPath(); g.moveTo(14, 4); g.lineTo(28, 6); g.moveTo(12, 14); g.lineTo(24, 17); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); fing([[14, -9, 60, -10, 16]]); }
  else if (kind === 'thumb') { g.rotate(-a * side); fing([[0, -8, 0, -52, 18]]); palm(30, 28); fing([[0, -14, 0, -50, 18]]); g.beginPath(); for (const y of [-2, 9]) { g.moveTo(4, y); g.lineTo(26, y); } g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); }
  else { palm(30, 28); fing([[-2, 18, 14, 30, 14]]); g.beginPath(); g.ellipse(4, 0, 25, 23, 0, 0, 7); g.fillStyle = skin; g.fill();   // relaxed hand with a thumb; fist adds knuckles
    if (kind === 'fist') { g.beginPath(); for (const y of [-10, 0, 10]) { g.moveTo(16, y); g.lineTo(27, y); } g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); } }
  g.restore();
}
// the part of a hairstyle or hat that sits behind the head
function drawHairBack(g, style, c, ol) {
  g.fillStyle = c.hair; g.strokeStyle = INK; g.lineWidth = ol; g.lineJoin = 'round';
  const P = (fn) => { g.beginPath(); fn(); g.closePath(); g.fill(); g.stroke(); };
  if (style === 'long') P(() => { g.moveTo(-172, -90); g.bezierCurveTo(-190, 60, -205, 190, -188, 300); g.quadraticCurveTo(-120, 330, -70, 290); g.lineTo(70, 290); g.quadraticCurveTo(120, 330, 188, 300); g.bezierCurveTo(205, 190, 190, 60, 172, -90); });
  else if (style === 'ponytail') P(() => { g.moveTo(110, -190); g.bezierCurveTo(230, -230, 275, -110, 248, 10); g.bezierCurveTo(240, 70, 250, 100, 225, 130); g.bezierCurveTo(190, 90, 180, 20, 178, -60); g.bezierCurveTo(176, -110, 150, -140, 110, -150); });
  else if (style === 'afro') P(() => { for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 218 + (i % 2) * 14; g.lineTo(Math.cos(a) * r, -78 + Math.sin(a) * r * 0.92); } });
  else if (style === 'hijab') { P(() => { g.moveTo(-182, -40); g.bezierCurveTo(-185, 120, -190, 210, -120, 260); g.lineTo(120, 260); g.bezierCurveTo(190, 210, 185, 120, 182, -40); }); }
  else if (style === 'pigtails') for (const s of [-1, 1]) P(() => { g.moveTo(s * 150, -90); g.bezierCurveTo(s * 270, -130, s * 280, 60, s * 215, 120); g.bezierCurveTo(s * 190, 60, s * 190, 0, s * 150, -50); });
}
const LIFT = { beanie: -36, hardhat: -32, fedora: -34, cowboy: -36, chef: -14 };   // hats sit above the brows
function drawHair(g, style, c, ol) { g.save(); g.translate(0, LIFT[style] ?? 0); hairFront(g, style, c, ol); g.restore(); }
function hairFront(g, style, c, ol) {
  g.fillStyle = c.hair; g.strokeStyle = INK; g.lineWidth = ol; g.lineJoin = 'round';
  const P = (fn) => { g.beginPath(); fn(); g.closePath(); g.fill(); g.stroke(); };
  if (style === 'spiky') P(() => { g.moveTo(-125, -120); g.quadraticCurveTo(-120, -205, -10, -200); g.lineTo(10, -255); g.lineTo(40, -198); g.lineTo(95, -232); g.lineTo(90, -190); g.quadraticCurveTo(140, -180, 128, -115); g.quadraticCurveTo(60, -150, -20, -140); g.quadraticCurveTo(-90, -135, -125, -120); });
  else if (style === 'bob' || style === 'bun') {
    if (style === 'bun') P(() => g.arc(0, -216, 50, 0, 7));
    P(() => { g.moveTo(-168, 40); g.lineTo(-166, -105); g.quadraticCurveTo(-160, -218, 0, -214); g.quadraticCurveTo(160, -218, 166, -105); g.lineTo(168, 40); g.quadraticCurveTo(140, 44, 132, -60); g.quadraticCurveTo(125, -128, 40, -130); g.quadraticCurveTo(0, -100, -30, -135); g.quadraticCurveTo(-125, -128, -132, -60); g.quadraticCurveTo(-140, 44, -168, 40); });
  } else if (style === 'curly') {
    const pts = [[-140, -70], [-150, -130], [-115, -185], [-60, -212], [0, -222], [60, -212], [115, -185], [150, -130], [140, -70]];
    g.beginPath(); for (const [x, y] of pts) { g.moveTo(x + 46, y); g.arc(x, y, 46, 0, 7); } g.stroke(); g.beginPath(); for (const [x, y] of pts) { g.moveTo(x + 46, y); g.arc(x, y, 46, 0, 7); } g.fill();
    g.beginPath(); g.moveTo(-150, -80); g.quadraticCurveTo(0, -160, 150, -80); g.lineTo(150, -150); g.lineTo(-150, -150); g.fill();
  } else if (style === 'cap') {
    P(() => { g.moveTo(-150, -95); g.quadraticCurveTo(-150, -230, 0, -232); g.quadraticCurveTo(150, -230, 150, -95); g.quadraticCurveTo(0, -125, -150, -95); });
    g.fillStyle = c.capBrim ?? c.hair; P(() => { g.moveTo(-40, -108); g.quadraticCurveTo(120, -140, 225, -92); g.quadraticCurveTo(140, -70, -30, -92); });
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -232, 12, 0, 7); g.fill(); g.stroke();
  } else if (style === 'captain' || style === 'driver') {
    const top = style === 'captain' ? '#f4f4f0' : c.hair;
    g.fillStyle = top; P(() => { g.moveTo(-175, -120); g.quadraticCurveTo(-190, -235, 0, -245); g.quadraticCurveTo(190, -235, 175, -120); g.quadraticCurveTo(0, -95, -175, -120); });
    g.fillStyle = style === 'captain' ? '#1d1d2a' : (c.capBand ?? c.hair); P(() => { g.moveTo(-150, -125); g.quadraticCurveTo(0, -100, 150, -125); g.lineTo(150, -95); g.quadraticCurveTo(0, -72, -150, -95); g.closePath(); });
    if (style === 'captain') { g.strokeStyle = '#e0b040'; g.lineWidth = 7; g.beginPath(); g.moveTo(-148, -108); g.quadraticCurveTo(0, -85, 148, -108); g.stroke(); g.fillStyle = '#e0b040'; g.beginPath(); g.arc(0, -150, 16, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); }
    g.fillStyle = '#16163a'; P(() => { g.moveTo(-120, -92); g.quadraticCurveTo(0, -60, 120, -92); g.quadraticCurveTo(0, -30, -120, -92); });
  } else if (style === 'long' || style === 'pigtails' || style === 'ponytail') {
    P(() => { g.moveTo(-166, 10); g.quadraticCurveTo(-185, -215, 0, -216); g.quadraticCurveTo(185, -215, 166, 10); g.quadraticCurveTo(150, -70, 118, -112); g.quadraticCurveTo(40, -104, -20, -165); g.quadraticCurveTo(-60, -110, -124, -104); g.quadraticCurveTo(-152, -60, -166, 10); });
    if (style !== 'long') { g.fillStyle = c.band ?? '#ff5a8a'; for (const s of style === 'ponytail' ? [1] : [-1, 1]) { g.beginPath(); g.ellipse(s * (style === 'ponytail' ? 132 : 158), style === 'ponytail' ? -165 : -78, 18, 26, s * 0.5, 0, 7); g.fill(); g.lineWidth = 8; g.stroke(); } }
  } else if (style === 'afro') {
    g.lineWidth = 1; P(() => { g.moveTo(-158, -40); g.quadraticCurveTo(-160, -190, 0, -200); g.quadraticCurveTo(160, -190, 158, -40); for (let i = 0; i <= 10; i++) g.lineTo(150 - i * 30, -112 - Math.sin(i / 10 * Math.PI) * 18 + (i % 2) * 12); });
  } else if (style === 'sidepart') {
    P(() => { g.moveTo(-158, -60); g.quadraticCurveTo(-168, -190, -70, -206); g.quadraticCurveTo(40, -262, 130, -198); g.quadraticCurveTo(172, -160, 158, -60); g.quadraticCurveTo(140, -118, 100, -130); g.quadraticCurveTo(0, -118, -82, -172); g.quadraticCurveTo(-130, -130, -158, -60); });
  } else if (style === 'mohawk') {
    P(() => { g.moveTo(-48, -150); g.lineTo(-66, -268); g.lineTo(-28, -236); g.lineTo(-8, -300); g.lineTo(22, -240); g.lineTo(62, -276); g.lineTo(48, -150); g.quadraticCurveTo(0, -132, -48, -150); });
  } else if (style === 'balding') {
    for (const s of [-1, 1]) P(() => { g.moveTo(s * 146, -128); g.quadraticCurveTo(s * 206, -120, s * 190, -52); g.quadraticCurveTo(s * 196, 0, s * 160, 22); g.quadraticCurveTo(s * 142, -50, s * 146, -128); });
    g.lineWidth = 7; g.beginPath(); g.moveTo(-20, -192); g.quadraticCurveTo(0, -228, 34, -206); g.moveTo(4, -192); g.quadraticCurveTo(30, -214, 58, -190); g.stroke();
  } else if (style === 'beanie') {
    P(() => { g.moveTo(-158, -112); g.quadraticCurveTo(-160, -262, 0, -262); g.quadraticCurveTo(160, -262, 158, -112); });
    g.fillStyle = c.band ?? c.hair; P(() => rr(g, -170, -146, 340, 56, 24)); g.lineWidth = 6; g.beginPath(); for (let x = -140; x <= 140; x += 28) { g.moveTo(x, -136); g.lineTo(x, -102); } g.stroke();
    g.fillStyle = c.pom ?? '#ffffff'; g.lineWidth = ol; P(() => g.arc(0, -274, 32, 0, 7));
  } else if (style === 'fedora' || style === 'cowboy') {
    const cow = style === 'cowboy';
    P(() => { g.moveTo(-118, -128); g.bezierCurveTo(-124, -240, -96, -292, -46, -284); g.quadraticCurveTo(0, -262, 46, -284); g.bezierCurveTo(96, -292, 124, -240, 118, -128); });
    g.fillStyle = c.band ?? '#1d1d2a'; P(() => { g.moveTo(-120, -164); g.quadraticCurveTo(0, -142, 120, -164); g.lineTo(119, -122); g.quadraticCurveTo(0, -100, -119, -122); });
    g.fillStyle = c.hair; P(() => cow ? (g.moveTo(-262, -176), g.quadraticCurveTo(-150, -108, 0, -108), g.quadraticCurveTo(150, -108, 262, -176), g.quadraticCurveTo(190, -78, 0, -76), g.quadraticCurveTo(-190, -78, -262, -176)) : g.ellipse(0, -112, 226, 27, 0, 0, 7));
  } else if (style === 'hardhat') {
    g.fillStyle = c.hat ?? '#ffc41f'; P(() => { g.moveTo(-164, -112); g.quadraticCurveTo(-160, -268, 0, -270); g.quadraticCurveTo(160, -268, 164, -112); });
    P(() => { g.moveTo(-28, -114); g.lineTo(-28, -276); g.quadraticCurveTo(0, -292, 28, -276); g.lineTo(28, -114); }); P(() => rr(g, -196, -128, 392, 34, 17));
  } else if (style === 'chef') {
    g.fillStyle = '#fbfbf6'; P(() => { g.moveTo(-130, -150); g.bezierCurveTo(-230, -220, -170, -330, -90, -300); g.bezierCurveTo(-60, -370, 60, -370, 90, -300); g.bezierCurveTo(170, -330, 230, -220, 130, -150); }); P(() => rr(g, -142, -176, 284, 66, 14));
    g.lineWidth = 6; g.beginPath(); for (const x of [-60, 0, 60]) { g.moveTo(x, -190); g.lineTo(x * 1.1, -250); } g.stroke();
  } else if (style === 'crown') {
    g.fillStyle = c.hair; P(() => { g.moveTo(-154, -60); g.quadraticCurveTo(-160, -200, 0, -204); g.quadraticCurveTo(160, -200, 154, -60); g.quadraticCurveTo(130, -118, 0, -122); g.quadraticCurveTo(-130, -118, -154, -60); });
    g.fillStyle = '#ffc93c'; P(() => { g.moveTo(-122, -168); g.lineTo(-146, -292); g.lineTo(-74, -226); g.lineTo(0, -312); g.lineTo(74, -226); g.lineTo(146, -292); g.lineTo(122, -168); g.quadraticCurveTo(0, -146, -122, -168); });
    for (const [x, y, q] of [[-70, -190, '#ec3b3b'], [0, -184, '#3a8aff'], [70, -190, '#ec3b3b']]) { g.fillStyle = q; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.stroke(); }
  } else if (style === 'hijab') {
    g.beginPath(); g.moveTo(-186, -20); g.bezierCurveTo(-200, -250, 200, -250, 186, -20); g.bezierCurveTo(188, 90, 110, 196, 0, 206); g.bezierCurveTo(-110, 196, -188, 90, -186, -20); g.closePath();
    g.moveTo(-136, -20); g.bezierCurveTo(-138, 80, -84, 148, 0, 150); g.bezierCurveTo(84, 148, 138, 80, 136, -20); g.bezierCurveTo(134, -148, -134, -148, -136, -20); g.closePath(); g.fill('evenodd'); g.stroke();
  } else if (style === 'bald') { g.lineWidth = 7; g.beginPath(); g.arc(-60, -150, 30, 3.6, 5.2); g.stroke(); }
}

export const HERO = { skin: '#ffcf9e', hoodie: '#ec3b3b', pants: '#2d3a8c', shoe: '#ffffff', hair: '#2b1d1a' };
export function drawHero(g, o = {}) {
  const c = { ...HERO, ...o.colors };
  const ol = 12, armL = o.armL ?? [[-20, 0], [-60, 150]], armR = o.armR ?? [[20, 0], [60, 150]];
  const tilt = o.tilt ?? 0, [bsx, bsy] = BUILD[o.build ?? 'normal'] ?? BUILD.normal, neckY = 975 - 505 * bsy;
  const toHead = () => { g.translate(300 + (o.build === 'old' ? 10 : 0), o.headOnly ? 300 : 280 + neckY - 470); g.rotate(tilt); if (o.build === 'kid') g.scale(0.94, 0.94); };
  g.save(); toHead(); drawHairBack(g, o.hair ?? 'spiky', c, ol); g.restore();   // long hair hangs behind the body
  if (!o.headOnly) {
    g.save(); g.translate(300, 975); g.scale(bsx, bsy); g.translate(-300, -975);
    const outfit = o.outfit ?? 'hoodie', wk = o.step;   // step: walk phase in radians (life({ walk })), undefined = standing
    // legs: straight when standing, a bent knee and a lifted foot when walking
    const foot = (s) => { const hip = [300 + s * 45, 700]; if (wk === undefined) return [hip, null, [300 + s * 55, 930], 0]; const p = wk + (s > 0 ? Math.PI : 0), sw = Math.sin(p) * (o.stepDir ?? 1), up = Math.max(0, Math.cos(p));
      const x = 300 + s * 20 + sw * 100, y = 930 - up * 46; return [hip, [(hip[0] + x) / 2 + up * 34 * (o.stepDir ?? 1), (hip[1] + y) / 2 - up * 8], [x, y], -sw * 0.28 - up * 0.12]; };
    const skirt = outfit === 'dress', shorts = o.shorts;
    for (const s of wk !== undefined && Math.cos(wk) > 0 ? [1, -1] : [-1, 1]) { const [hip, kn, ft, ra] = foot(s), pts = kn ? [hip, kn, ft] : [hip, ft]; limb(g, pts, shorts ? c.skin : c.pants, 46);
      if (shorts) limb(g, [hip, kn ?? [hip[0] + s * 3, 790]], c.pants, 56);
      if (o.pattern === 'pinstripe' && !kn) { g.strokeStyle = c.stripe ?? '#e8eef8'; g.lineWidth = 5; g.lineCap = 'butt'; for (const d of [-12, 0, 12]) { g.beginPath(); g.moveTo(hip[0] + d, 705); g.lineTo(ft[0] + d, 905); g.stroke(); } }
      g.save(); g.translate(ft[0] + s * 15 * (kn ? 0.3 : 1) + (kn ? 12 : 0), ft[1]); g.rotate(ra); shape(g, c.shoe, ol, (g) => rr(g, -52, -15, 104, 52, 24)); if (c.sole) { g.fillStyle = c.sole; g.fillRect(-44, 22, 88, 9); } g.restore(); }
    const torso = (g) => { g.moveTo(190, 470); g.quadraticCurveTo(300, 420, 410, 470); g.lineTo(430, 720); g.quadraticCurveTo(300, 745, 170, 720); g.closePath(); };
    const dress = (g) => { g.moveTo(195, 470); g.quadraticCurveTo(300, 425, 405, 470); g.lineTo(455, 800); g.quadraticCurveTo(300, 830, 145, 800); g.closePath(); };
    const coat = (g) => { g.moveTo(188, 470); g.quadraticCurveTo(300, 420, 412, 470); g.lineTo(446, 820); g.quadraticCurveTo(300, 842, 154, 820); g.closePath(); };
    const B = skirt ? dress : outfit === 'labcoat' ? coat : torso, top = outfit === 'labcoat' ? (c.coat ?? '#fbfbf8') : outfit === 'spacesuit' ? (c.suit ?? '#f4f5f8') : c.hoodie;
    shape(g, top, ol, B);
    if (o.pattern) { const pp = new Path2D(); B(pp); g.save(); g.clip(pp); g.strokeStyle = g.fillStyle = c.stripe ?? '#e8eef8';
      if (o.pattern === 'pinstripe') { g.lineWidth = 5; for (let x = 150; x < 460; x += 22) { g.beginPath(); g.moveTo(x, 420); g.lineTo(x + (x - 300) * 0.08, 840); g.stroke(); } }
      else if (o.pattern === 'stripes') for (let y = 470; y < 840; y += 52) g.fillRect(120, y, 360, 24);
      else if (o.pattern === 'dots') for (let y = 450; y < 840; y += 40) for (let x = 130; x < 480; x += 44) { g.beginPath(); g.arc(x + ((y / 40) % 2 | 0) * 22, y, 9, 0, 7); g.fill(); }
      else if (o.pattern === 'plaid') { g.globalAlpha = 0.45; for (let y = 460; y < 840; y += 56) g.fillRect(120, y, 360, 18); for (let x = 150; x < 470; x += 56) g.fillRect(x, 420, 18, 420); }
      g.restore(); const q = new Path2D(); B(q); g.lineWidth = ol; g.strokeStyle = INK; g.stroke(q); }
    // what is worn over the body
    const L = (lw, fn) => { g.beginPath(); fn(); g.lineWidth = lw; g.strokeStyle = INK; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
    if (outfit === 'suit' || outfit === 'labcoat') { const yb = outfit === 'suit' ? 600 : 700;
      shape(g, c.shirt ?? '#ffffff', 7, (g) => { g.moveTo(246, 452); g.lineTo(300, yb); g.lineTo(354, 452); g.quadraticCurveTo(300, 436, 246, 452); g.closePath(); });
      for (const s of [-1, 1]) shape(g, top, 8, (g) => { g.moveTo(300 + s * 56, 450); g.lineTo(300 + s * 104, 520); g.lineTo(300 + s * 74, 540); g.lineTo(300, yb + 8); g.closePath(); });
      L(7, () => { g.moveTo(300, yb + 8); g.lineTo(300, outfit === 'suit' ? 728 : 828); }); g.fillStyle = INK; for (const y of outfit === 'suit' ? [640, 685] : [735, 785]) { g.beginPath(); g.arc(316, y, 6, 0, 7); g.fill(); }
      L(7, () => { g.moveTo(350, outfit === 'suit' ? 585 : 600); g.lineTo(396, outfit === 'suit' ? 581 : 596); });
      if (outfit === 'labcoat') { g.fillStyle = '#3a8aff'; g.fillRect(360, 574, 9, 30); g.fillStyle = '#ec3b3b'; g.fillRect(376, 572, 9, 30); L(7, () => { g.moveTo(200, 735); g.lineTo(256, 738); g.moveTo(346, 738); g.lineTo(402, 735); }); } }
    else if (outfit === 'apron') { shape(g, c.apron ?? '#f6f2e6', 9, (g) => { g.moveTo(236, 520); g.lineTo(364, 520); g.lineTo(372, 600); g.lineTo(412, 612); g.lineTo(424, 790); g.quadraticCurveTo(300, 812, 176, 790); g.lineTo(188, 612); g.lineTo(228, 600); g.closePath(); }); L(9, () => { g.moveTo(240, 520); g.lineTo(262, 450); g.moveTo(360, 520); g.lineTo(338, 450); }); L(7, () => rr(g, 246, 650, 108, 70, 16)); }
    else if (outfit === 'overalls') { shape(g, c.pants, 9, (g) => { g.moveTo(232, 560); g.lineTo(368, 560); g.lineTo(378, 640); g.lineTo(428, 650); g.lineTo(432, 722); g.quadraticCurveTo(300, 747, 168, 722); g.lineTo(172, 650); g.lineTo(222, 640); g.closePath(); });
      for (const s of [-1, 1]) { limb(g, [[300 + s * 58, 572], [300 + s * 70, 462]], c.pants, 16, 7); g.fillStyle = '#ffc93c'; g.beginPath(); g.arc(300 + s * 56, 574, 10, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); } L(7, () => rr(g, 258, 594, 84, 56, 12)); }
    else if (outfit === 'spacesuit') { shape(g, c.hoodie, 8, (g) => rr(g, 238, 548, 124, 92, 14)); for (const [x, q] of [[266, '#ec3b3b'], [300, '#ffc93c'], [334, '#3a8aff']]) { g.beginPath(); g.arc(x, 576, 11, 0, 7); g.fillStyle = q; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); } L(6, () => { g.moveTo(256, 612); g.lineTo(344, 612); }); shape(g, '#c9ced8', 8, (g) => rr(g, 218, 448, 164, 34, 17)); L(8, () => { g.moveTo(184, 690); g.quadraticCurveTo(300, 714, 416, 690); }); }
    else if (outfit === 'jersey') { g.fillStyle = c.stripe ?? '#ffffff'; g.font = '900 120px SF'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = INK; g.lineJoin = 'round'; g.strokeText(String(o.number ?? 7), 300, 610); g.fillText(String(o.number ?? 7), 300, 610); }
    halfShade(g, B, 145, 455, 420, 840, 1);
    g.strokeStyle = INK; g.lineWidth = 7; g.lineCap = 'round';
    if (outfit === 'hoodie') { g.beginPath(); g.moveTo(275, 470); g.lineTo(270, 545); g.moveTo(325, 470); g.lineTo(330, 545); g.stroke(); g.beginPath(); g.moveTo(220, 640); g.lineTo(380, 640); g.stroke(); }
    else if (outfit === 'shirt') { shape(g, c.collar ?? '#ffffff', 7, (g) => { g.moveTo(255, 462); g.lineTo(300, 520); g.lineTo(345, 462); g.lineTo(300, 478); g.closePath(); }); g.fillStyle = INK; for (const y of [560, 610, 660]) { g.beginPath(); g.arc(300, y, 7, 0, 7); g.fill(); } }
    else if (outfit === 'dress') { g.beginPath(); g.moveTo(205, 600); g.quadraticCurveTo(300, 625, 395, 600); g.stroke(); }
    else if (['tshirt', 'tank', 'jersey', 'overalls', 'apron'].includes(outfit)) { g.beginPath(); g.moveTo(250, 456); g.quadraticCurveTo(300, 506, 350, 456); g.stroke(); }
    if (c.tie) shape(g, c.tie, 7, (g) => { g.moveTo(290, 485); g.lineTo(310, 485); g.lineTo(322, 600); g.lineTo(300, 630); g.lineTo(278, 600); g.closePath(); });
    if (c.scarf) shape(g, c.scarf, 8, (g) => { g.moveTo(240, 468); g.quadraticCurveTo(300, 500, 360, 468); g.lineTo(318, 560); g.lineTo(300, 600); g.lineTo(285, 555); g.closePath(); });
    if (o.belly) L(8, () => { g.arc(300, 655, 92, 0.35, Math.PI - 0.35); });
    const shL = [214, 492], shR = [386, 492];
    const A = (sh0, a, sh) => [sh, [sh0[0] + a[0][0], sh0[1] + a[0][1] + 75], [sh0[0] + a[1][0], sh0[1] + a[1][1]]];   // hands stay where poses put them
    const la = A([200, 490], armL, shL), ra = A([400, 490], armR, shR), bare = ['tshirt', 'jersey'].includes(outfit) ? c.skin : null, sl = outfit === 'overalls' || outfit === 'apron' ? c.hoodie : top;
    const opt = { bare, plain: outfit === 'tank', cuff: c.cuff ?? (outfit === 'suit' ? '#ffffff' : outfit === 'spacesuit' ? c.hoodie : null) }, hc = outfit === 'spacesuit' ? '#e8eaf0' : c.glove ?? c.skin;
    const aL = arm(g, la, outfit === 'tank' ? c.skin : sl, B, opt); hand(g, la[2], aL, o.handL ?? 'ball', hc, 1);
    const aR = arm(g, ra, outfit === 'tank' ? c.skin : sl, B, opt); hand(g, ra[2], aR, o.handR ?? 'ball', hc, -1);
    if (o.handsDraw) o.handsDraw(g, la[2], ra[2]);
    g.restore();
  }
  // head: tall rounded tile
  g.save(); toHead();
  const head = (g) => { rr(g, -150, -190, 300, 330, 110); };
  // neck
  if (!o.headOnly) shape(g, c.skin, ol, (g) => rr(g, -38, 120, 76, 70, 20));
  shape(g, c.skin, ol, head); halfShade(g, head, -150, 150, -190, 140, 1);
  // ears
  for (const s of [-1, 1]) { shape(g, c.skin, ol, (g) => g.ellipse(s * 152, -10, 26, 40, 0, 0, 7)); }
  shape(g, c.skin, ol, head); halfShade(g, head, -150, 150, -190, 140, 1);
  if (c.earring) for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 160, 42, 13, 0, 7); g.fillStyle = c.earring; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); }
  // hair (o.hair: spiky | bob | bun | curly | cap | bald | long | ponytail | pigtails | afro | sidepart | mohawk | balding | beanie | fedora | cowboy | hardhat | chef | crown | hijab | captain | driver)
  drawHair(g, o.hair ?? 'spiky', c, ol);
  // face features slide sideways when the head turns (o.turn -1..1)
  g.save(); g.translate((o.turn ?? 0) * 40, (o.nod ?? 0) * 18);
  // eyes: big round, touching
  const ey = -30, er = o.eyeR ?? 62, sq = o.eyeSquash ?? 1, look = o.look ?? [0, 0];
  if (o.eyeShape === 'happy') { g.lineWidth = 13; g.lineCap = 'round'; g.strokeStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 62, ey + 12, er * 0.62, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } }
  else for (const s of [-1, 1]) {
    g.beginPath(); g.ellipse(s * 62, ey, er * 0.92, er * sq, 0, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 10; g.strokeStyle = INK; g.stroke();
    if (sq > 0.2) { const pr = o.pupil ?? 20; g.beginPath(); g.arc(s * 62 + look[0] * (er - pr - 8), ey + look[1] * (er * sq - pr - 6), pr, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(s * 62 + look[0] * (er - pr - 8) - 6, ey + look[1] * (er * sq - pr - 6) - 7, pr * 0.3, 0, 7); g.fillStyle = '#fff'; g.fill(); }
    if (o.lids) { g.save(); g.beginPath(); g.ellipse(s * 62, ey, er * 0.92, er * sq, 0, 0, 7); g.clip(); g.fillStyle = c.skin; g.fillRect(s * 62 - er, ey - er - 2, er * 2, er * o.lids); g.restore(); g.beginPath(); g.ellipse(s * 62, ey, er * 0.92, er * sq, 0, 0, 7); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.moveTo(s * 62 - er * 0.9, ey - er + er * o.lids); g.lineTo(s * 62 + er * 0.9, ey - er + er * o.lids); g.lineWidth = 9; g.stroke(); }
  }
  if (o.lashes && o.eyeShape !== 'happy') { g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = INK; for (const s of [-1, 1]) for (const [a, l] of [[-0.62, 24], [-0.32, 26], [-0.02, 22]]) { const ca = Math.cos(a) * s, sa = Math.sin(a); g.beginPath(); g.moveTo(s * 62 + ca * er * 0.92, ey + sa * er * sq); g.lineTo(s * 62 + ca * (er * 0.92 + l), ey + sa * (er * sq + l) - 5); g.stroke(); } }
  if (o.blush) { g.fillStyle = 'rgba(240,80,90,0.38)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 108, 58, 26, 17, 0, 0, 7); g.fill(); } }
  if (o.age === 'old' || o.build === 'old') { g.lineWidth = 6; g.strokeStyle = 'rgba(22,22,58,0.75)'; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 62, ey + 12, er + 10, s > 0 ? 0.5 : Math.PI - 1.15, s > 0 ? 1.15 : Math.PI - 0.5); g.stroke(); } }
  // brows
  const b = o.brows ?? [0, 0]; g.lineWidth = 16; g.lineCap = 'round'; g.strokeStyle = c.brow ?? INK;
  for (const s of [-1, 1]) { const bi = s < 0 ? b[0] : b[1]; g.beginPath(); g.moveTo(s * 20, ey - er * sq - 22 + bi * s * 0 - (o.browUp ?? 0)); g.lineTo(s * 105, ey - er * sq - 30 - bi * 26 - (o.browUp ?? 0)); g.stroke(); }
  if (o.glasses) { g.lineWidth = 9; g.strokeStyle = o.glasses === true ? INK : o.glasses; for (const sx of [-1, 1]) { g.beginPath(); g.roundRect(sx * 62 - er - 6, ey - er * sq - 8, (er + 6) * 2, er * sq * 2 + 16, 26); g.stroke(); } g.beginPath(); g.moveTo(-er * 0.15, ey - 10); g.lineTo(er * 0.15, ey - 10); g.stroke(); }
  if (c.mustache) shape(g, c.mustache, 8, (g) => { g.moveTo(0, 50); g.bezierCurveTo(-30, 30, -95, 40, -105, 72); g.bezierCurveTo(-110, 92, -90, 98, -82, 84); g.bezierCurveTo(-60, 70, -25, 80, 0, 66); g.bezierCurveTo(25, 80, 60, 70, 82, 84); g.bezierCurveTo(90, 98, 110, 92, 105, 72); g.bezierCurveTo(95, 40, 30, 30, 0, 50); });
  if (c.beard) shape(g, c.beard, 9, (g) => { g.moveTo(-150, -6); g.bezierCurveTo(-160, 120, -100, 196, 0, 200); g.bezierCurveTo(100, 196, 160, 120, 150, -6); g.quadraticCurveTo(128, 46, 78, 46); g.quadraticCurveTo(30, 34, 0, 50); g.quadraticCurveTo(-30, 34, -78, 46); g.quadraticCurveTo(-128, 46, -150, -6); g.closePath(); });
  // mouth
  const m = o.mouth ?? 'smile'; g.lineWidth = 10;
  if (m === 'shock') { shape(g, '#5a1426', 10, (g) => g.ellipse(0, 88, 40, 46, 0, 0, 7)); g.save(); g.beginPath(); g.ellipse(0, 88, 40, 46, 0, 0, 7); g.clip(); g.fillStyle = '#f07080'; g.beginPath(); g.ellipse(0, 128, 30, 22, 0, 0, 7); g.fill(); g.restore(); }
  else if (m === 'grin') { shape(g, '#5a1426', 10, (g) => { g.moveTo(-70, 68); g.quadraticCurveTo(0, 150, 70, 68); g.quadraticCurveTo(0, 85, -70, 68); }); g.save(); g.beginPath(); g.moveTo(-70, 68); g.quadraticCurveTo(0, 150, 70, 68); g.quadraticCurveTo(0, 85, -70, 68); g.clip(); g.fillStyle = '#fff'; g.fillRect(-70, 60, 140, 24); g.restore(); }
  else if (m === 'wobble') { g.beginPath(); g.moveTo(-50, 90); for (let i = 0; i <= 8; i++) g.lineTo(-50 + i * 12.5, 90 + (i % 2 ? -9 : 9)); g.stroke(); }
  else if (m === 'talk') {   // o.open 0..1 jaw, o.wide -1 (round: o, u) .. 1 (spread: ee, s); closed lips between words
    const op = Math.max(0, Math.min(1, o.open ?? 0.5)), wd = o.wide ?? 0, w = 44 + wd * 18 - (wd < 0 ? op * 4 : 0), h = 5 + op * 46, cy = 82 + h * 0.5;
    if (op < 0.07) { g.beginPath(); g.moveTo(-w * 0.8, 86); g.quadraticCurveTo(0, 96, w * 0.8, 86); g.stroke(); }
    else { const path = (g) => { g.moveTo(-w, cy - h * 0.25); g.bezierCurveTo(-w * 0.6, cy - h * (0.75 - wd * 0.1), w * 0.6, cy - h * (0.75 - wd * 0.1), w, cy - h * 0.25); g.bezierCurveTo(w * 0.9, cy + h * 0.85, -w * 0.9, cy + h * 0.85, -w, cy - h * 0.25); };
      shape(g, '#5a1426', 10, path); g.save(); const mp = new Path2D(); path(mp); g.clip(mp); if (h > 14 && wd > -0.6) { g.fillStyle = '#fff'; g.fillRect(-w, cy - h, w * 2, h * 0.52 + 2); } if (op > 0.4) { g.fillStyle = '#f07080'; g.beginPath(); g.ellipse(0, cy + h * 0.62, w * 0.6, h * 0.34, 0, 0, 7); g.fill(); } g.restore(); g.stroke(mp); } }
  else if (m === 'laugh') { shape(g, '#5a1426', 10, (g) => { g.moveTo(-78, 66); g.quadraticCurveTo(0, 175 + (o.open ?? 0.5) * 25, 78, 66); g.quadraticCurveTo(0, 82, -78, 66); }); g.save(); g.beginPath(); g.moveTo(-78, 66); g.quadraticCurveTo(0, 175, 78, 66); g.clip(); g.fillStyle = '#f07080'; g.beginPath(); g.ellipse(0, 150, 42, 26, 0, 0, 7); g.fill(); g.restore(); }
  else if (m === 'flat') { g.beginPath(); g.moveTo(-35, 92); g.lineTo(35, 92); g.stroke(); }
  else { g.beginPath(); g.moveTo(-45, 80); g.quadraticCurveTo(0, 115, 45, 80); g.stroke(); }
  // sweat drops
  if (o.sweat) for (const [x, y, s] of o.sweat) { shape(g, '#8fd8ff', 8, (g) => { g.moveTo(x, y - 30 * s); g.quadraticCurveTo(x + 22 * s, y + 5 * s, x, y + 16 * s); g.quadraticCurveTo(x - 22 * s, y + 5 * s, x, y - 30 * s); }); }
  g.restore();
  if (o.headphones) { g.lineWidth = 22; g.strokeStyle = INK; g.beginPath(); g.arc(0, -60, 176, Math.PI * 1.02, Math.PI * 1.98); g.stroke(); g.lineWidth = 10; g.strokeStyle = o.headphones === true ? '#ec3b3b' : o.headphones; g.stroke(); for (const s of [-1, 1]) shape(g, o.headphones === true ? '#ec3b3b' : o.headphones, ol, (g) => rr(g, s * 172 - 28, -70, 56, 110, 24)); }
  if (o.helmet) { g.lineWidth = 34; g.strokeStyle = INK; g.beginPath(); g.ellipse(0, -30, 226, 226, 0, 0, 7); g.stroke(); g.lineWidth = 16; g.strokeStyle = '#f4f5f8'; g.stroke(); g.fillStyle = 'rgba(170,215,255,0.16)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 18; g.lineCap = 'round'; g.beginPath(); g.arc(0, -30, 182, Math.PI * 1.12, Math.PI * 1.36); g.stroke(); g.beginPath(); g.arc(0, -30, 182, Math.PI * 1.42, Math.PI * 1.46); g.stroke(); }
  if (o.headDraw) o.headDraw(g);
  g.restore();
}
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
