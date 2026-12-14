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

function drawHair(g, style, c, ol) {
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
  } else if (style === 'bald') { g.lineWidth = 7; g.beginPath(); g.arc(-60, -150, 30, 3.6, 5.2); g.stroke(); }
}

export const HERO = { skin: '#ffcf9e', hoodie: '#ec3b3b', pants: '#2d3a8c', shoe: '#ffffff', hair: '#2b1d1a' };
export function drawHero(g, o = {}) {
  const c = { ...HERO, ...o.colors };
  const ol = 12, armL = o.armL ?? [[-20, 0], [-60, 150]], armR = o.armR ?? [[20, 0], [60, 150]];
  const tilt = o.tilt ?? 0;
  if (!o.headOnly) {
    // legs
    limb(g, [[255, 700], [245, 930]], c.pants, 46); limb(g, [[345, 700], [355, 930]], c.pants, 46);
    if (o.pattern === 'pinstripe') { g.strokeStyle = c.stripe ?? '#e8eef8'; g.lineWidth = 5; g.lineCap = 'butt'; for (const [x0, x1] of [[255, 245], [345, 355]]) for (const d of [-12, 0, 12]) { g.beginPath(); g.moveTo(x0 + d, 705); g.lineTo(x1 + d, 905); g.stroke(); } }
    for (const x of [230, 370]) shape(g, c.shoe, ol, (g) => rr(g, x - 52, 915, 104, 52, 24));
    // arms behind? draw body then arms in front
    const body = (g) => { g.moveTo(190, 470); g.quadraticCurveTo(300, 420, 410, 470); g.lineTo(430, 720); g.quadraticCurveTo(300, 745, 170, 720); g.closePath(); };
    const outfit = o.outfit ?? 'hoodie';
    const dress = (g) => { g.moveTo(195, 470); g.quadraticCurveTo(300, 425, 405, 470); g.lineTo(455, 800); g.quadraticCurveTo(300, 830, 145, 800); g.closePath(); };
    const B = outfit === 'dress' ? dress : body;
    shape(g, c.hoodie, ol, B);
    if (o.pattern === 'pinstripe') { const pp = new Path2D(); B(pp); g.save(); g.clip(pp); g.strokeStyle = c.stripe ?? '#e8eef8'; g.lineWidth = 5; for (let x = 150; x < 460; x += 22) { g.beginPath(); g.moveTo(x, 420); g.lineTo(x + (x - 300) * 0.08, 840); g.stroke(); } g.restore(); const q = new Path2D(); B(q); g.lineWidth = ol; g.strokeStyle = INK; g.stroke(q); }
    halfShade(g, B, 145, 455, 420, 830, 1);
    g.strokeStyle = INK; g.lineWidth = 7; g.lineCap = 'round';
    if (outfit === 'hoodie') { g.beginPath(); g.moveTo(275, 470); g.lineTo(270, 545); g.moveTo(325, 470); g.lineTo(330, 545); g.stroke(); g.beginPath(); g.moveTo(220, 640); g.lineTo(380, 640); g.stroke(); }
    else if (outfit === 'shirt') { shape(g, c.collar ?? '#ffffff', 7, (g) => { g.moveTo(255, 462); g.lineTo(300, 520); g.lineTo(345, 462); g.lineTo(300, 478); g.closePath(); }); g.fillStyle = INK; for (const y of [560, 610, 660]) { g.beginPath(); g.arc(300, y, 7, 0, 7); g.fill(); } }
    else if (outfit === 'dress') { g.beginPath(); g.moveTo(205, 600); g.quadraticCurveTo(300, 625, 395, 600); g.stroke(); }
    if (c.tie) shape(g, c.tie, 7, (g) => { g.moveTo(290, 485); g.lineTo(310, 485); g.lineTo(322, 620); g.lineTo(300, 650); g.lineTo(278, 620); g.closePath(); });
    if (c.scarf) shape(g, c.scarf, 8, (g) => { g.moveTo(240, 468); g.quadraticCurveTo(300, 500, 360, 468); g.lineTo(318, 560); g.lineTo(300, 600); g.lineTo(285, 555); g.closePath(); });
    const shL = [200, 490], shR = [400, 490];
    const A = (sh, a) => [sh, [sh[0] + a[0][0], sh[1] + a[0][1] + 75], [sh[0] + a[1][0], sh[1] + a[1][1]]];
    const la = A(shL, armL), ra = A(shR, armR);
    limb(g, la, c.hoodie, 50); limb(g, ra, c.hoodie, 50);
    for (const p of [la[2], ra[2]]) { g.beginPath(); g.arc(p[0], p[1], 30, 0, 7); g.fillStyle = c.skin; g.fill(); g.lineWidth = ol; g.strokeStyle = INK; g.stroke(); }
    if (o.handsDraw) o.handsDraw(g, la[2], ra[2]);
  }
  // head: tall rounded tile
  g.save(); g.translate(300, o.headOnly ? 300 : 280); g.rotate(tilt);
  const head = (g) => { rr(g, -150, -190, 300, 330, 110); };
  // neck
  if (!o.headOnly) shape(g, c.skin, ol, (g) => rr(g, -38, 120, 76, 70, 20));
  shape(g, c.skin, ol, head); halfShade(g, head, -150, 150, -190, 140, 1);
  // ears
  for (const s of [-1, 1]) { shape(g, c.skin, ol, (g) => g.ellipse(s * 152, -10, 26, 40, 0, 0, 7)); }
  shape(g, c.skin, ol, head); halfShade(g, head, -150, 150, -190, 140, 1);
  // hair (o.hair: spiky | bob | bun | curly | cap | bald)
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
  // brows
  const b = o.brows ?? [0, 0]; g.lineWidth = 16; g.lineCap = 'round'; g.strokeStyle = INK;
  for (const s of [-1, 1]) { const bi = s < 0 ? b[0] : b[1]; g.beginPath(); g.moveTo(s * 20, ey - er * sq - 22 + bi * s * 0 - (o.browUp ?? 0)); g.lineTo(s * 105, ey - er * sq - 30 - bi * 26 - (o.browUp ?? 0)); g.stroke(); }
  if (o.glasses) { g.lineWidth = 9; g.strokeStyle = o.glasses === true ? INK : o.glasses; for (const sx of [-1, 1]) { g.beginPath(); g.roundRect(sx * 62 - er - 6, ey - er * sq - 8, (er + 6) * 2, er * sq * 2 + 16, 26); g.stroke(); } g.beginPath(); g.moveTo(-er * 0.15, ey - 10); g.lineTo(er * 0.15, ey - 10); g.stroke(); }
  if (c.mustache) shape(g, c.mustache, 8, (g) => { g.moveTo(0, 50); g.bezierCurveTo(-30, 30, -95, 40, -105, 72); g.bezierCurveTo(-110, 92, -90, 98, -82, 84); g.bezierCurveTo(-60, 70, -25, 80, 0, 66); g.bezierCurveTo(25, 80, 60, 70, 82, 84); g.bezierCurveTo(90, 98, 110, 92, 105, 72); g.bezierCurveTo(95, 40, 30, 30, 0, 50); });
  // mouth
  const m = o.mouth ?? 'smile'; g.lineWidth = 10;
  if (m === 'shock') { shape(g, '#5a1426', 10, (g) => g.ellipse(0, 88, 40, 46, 0, 0, 7)); g.save(); g.beginPath(); g.ellipse(0, 88, 40, 46, 0, 0, 7); g.clip(); g.fillStyle = '#f07080'; g.beginPath(); g.ellipse(0, 128, 30, 22, 0, 0, 7); g.fill(); g.restore(); }
  else if (m === 'grin') { shape(g, '#5a1426', 10, (g) => { g.moveTo(-70, 68); g.quadraticCurveTo(0, 150, 70, 68); g.quadraticCurveTo(0, 85, -70, 68); }); g.save(); g.beginPath(); g.moveTo(-70, 68); g.quadraticCurveTo(0, 150, 70, 68); g.quadraticCurveTo(0, 85, -70, 68); g.clip(); g.fillStyle = '#fff'; g.fillRect(-70, 60, 140, 24); g.restore(); }
  else if (m === 'wobble') { g.beginPath(); g.moveTo(-50, 90); for (let i = 0; i <= 8; i++) g.lineTo(-50 + i * 12.5, 90 + (i % 2 ? -9 : 9)); g.stroke(); }
  else if (m === 'talk') { const op = Math.max(0.08, o.open ?? 0.5); shape(g, '#5a1426', 10, (g) => g.ellipse(0, 90, 38 + op * 10, 8 + op * 34, 0, 0, 7)); }
  else if (m === 'laugh') { shape(g, '#5a1426', 10, (g) => { g.moveTo(-78, 66); g.quadraticCurveTo(0, 175 + (o.open ?? 0.5) * 25, 78, 66); g.quadraticCurveTo(0, 82, -78, 66); }); g.save(); g.beginPath(); g.moveTo(-78, 66); g.quadraticCurveTo(0, 175, 78, 66); g.clip(); g.fillStyle = '#f07080'; g.beginPath(); g.ellipse(0, 150, 42, 26, 0, 0, 7); g.fill(); g.restore(); }
  else if (m === 'flat') { g.beginPath(); g.moveTo(-35, 92); g.lineTo(35, 92); g.stroke(); }
  else { g.beginPath(); g.moveTo(-45, 80); g.quadraticCurveTo(0, 115, 45, 80); g.stroke(); }
  // sweat drops
  if (o.sweat) for (const [x, y, s] of o.sweat) { shape(g, '#8fd8ff', 8, (g) => { g.moveTo(x, y - 30 * s); g.quadraticCurveTo(x + 22 * s, y + 5 * s, x, y + 16 * s); g.quadraticCurveTo(x - 22 * s, y + 5 * s, x, y - 30 * s); }); }
  g.restore();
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
const shown = (lines) => { (globalThis.__shown ||= []).push(lines.join(' ')); };
export function captionBox(g, lines, x, y, rot = -0.03, size = 66, bg = '#ffe14d') {
  shown(lines);
  g.save(); g.translate(x, y); g.rotate(rot); g.font = `900 ${size}px SF`; g.textBaseline = 'top'; g.textAlign = 'left';
  const w = Math.max(...lines.map(l => g.measureText(l).width)) + 56, h = lines.length * size * 1.12 + 40;
  g.fillStyle = INK; g.fillRect(10, 12, w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.lineWidth = 8; g.strokeStyle = INK; g.strokeRect(0, 0, w, h);
  g.fillStyle = INK; lines.forEach((l, i) => g.fillText(l, 28, 22 + i * size * 1.12)); g.restore();
}
export function bubble(g, lines, x, y, tail, size = 60, think = false) {
  shown(lines);
  g.save(); g.font = `900 ${size}px SF`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.max(...lines.map(l => g.measureText(l).width)) + 90, h = lines.length * size * 1.15 + 70;
  g.lineWidth = 9; g.strokeStyle = INK; g.fillStyle = '#fff';
  if (think) { for (const [tx, ty, r] of tail) { g.beginPath(); g.arc(tx, ty, r, 0, 7); g.fill(); g.stroke(); } }
  g.beginPath(); g.ellipse(x, y, w / 2, h / 2, 0, 0, 7); g.fill(); g.stroke();
  if (!think) { g.beginPath(); g.moveTo(x - 30, y + h / 2 - 12); g.lineTo(tail[0], tail[1]); g.lineTo(x + 25, y + h / 2 - 8); g.fill(); g.stroke(); g.beginPath(); g.ellipse(x, y, w / 2 - 5, h / 2 - 5, 0, 0.3, 2.8); g.fillStyle = '#fff'; g.fill(); }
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
