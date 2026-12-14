// Deep interior set: back wall with a REAL window hole, layered city outside (parallax + fog),
// light shaft + pane pattern on the floor + dust, wainscot/rails for relief, pendant lamp, two light presets.
// Depth is what makes the comic-print look 3D: always keep something near, mid and far.
import { THREE, toon, rbox, mesh, canvasTex, lights, INK } from '../comic.js';

export const PRESETS = {
  night: { bg: '#1b2350', fog: ['#1b2350', 7, 26], sky: ['#0a0d33', '#2c2470', '#5a3a8a'], stars: true, moon: [1.9, 1.75, 1.2],
    sun: '#9fb0ff', sunI: 1.1, amb: '#6f7fd8', ambI: 0.55, shaft: [0.55, 0.65, 1.0], shaftA: 0.16, pane: '#7f95ff', paneA: 0.45, dust: '#cfd8ff',
    city: [['#1c1f5a', '#25296e', '#181a4c'], ['#2a2a6e', '#332f7c']], lit: '#ffd35a', lamp: ['#ffb866', 9] },
  day: { bg: '#8fc6ff', fog: ['#bfe0ff', 8, 32], sky: ['#3e7fd2', '#7fb2ec', '#cfe6ff'], stars: false, moon: [2.4, 2.2, 1.6],
    sun: '#fff1d6', sunI: 2.3, amb: '#cfe3ff', ambI: 1.05, shaft: [1.0, 0.85, 0.55], shaftA: 0.12, pane: '#ffe2a0', paneA: 0.5, dust: '#fff4d0',
    city: [['#f2a65a', '#e8d6b0', '#9fc4d8', '#e57a6a'], ['#b8c9de', '#c9d6e6']], lit: '#5a6f8a', lamp: null },
};

/** opts: { light, wall:[a,b], wain, trim, floor:[a,b,line], win:{x0,x1,y0,y1}, z, lampPos, cityOff } */
export function buildRoom(scene, opts = {}) {
  const L = PRESETS[opts.light ?? 'night'];
  const [wa, wb] = opts.wall ?? ['#2fb3a5', '#28a194']; const trim = opts.trim ?? '#f4efe2';
  const [fa, fb, fl] = opts.floor ?? ['#cf7d43', '#c06f39', '#8a4a22'];
  const Z = opts.z ?? -2.2; const win = opts.win ?? { x0: 0.45, x1: 2.25, y0: 1.16, y1: 3.24 };
  const wx = (win.x0 + win.x1) / 2, wy = (win.y0 + win.y1) / 2, ww = win.x1 - win.x0, wh = win.y1 - win.y0;
  scene.background = new THREE.Color(L.bg); scene.fog = new THREE.Fog(...L.fog);
  // floor boards
  const floorT = canvasTex(1024, 1024, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? fb : fa; x.fillRect(0, i * 128, w, 128); } x.strokeStyle = fl; x.lineWidth = 6; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); for (let j = 0; j < 3; j++) { const xx = ((i * 337 + j * 411) % w); x.beginPath(); x.moveTo(xx, i * 128); x.lineTo(xx, i * 128 + 128); x.stroke(); } } });
  floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(3, 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), toon('#ffffff', { map: floorT })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // back wall built around the window hole
  const wallTex = (w, x0) => { const t = canvasTex(256, 256, (x, W2, H2) => { x.fillStyle = wa; x.fillRect(0, 0, W2, H2); x.fillStyle = wb; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 32, H2); }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(w / 0.9, 1); t.offset.x = x0 / 0.9; return t; };
  for (const [x0, x1, y0, y1] of [[-7, win.x0, 0, 6], [win.x1, 7, 0, 6], [win.x0, win.x1, 0, win.y0], [win.x0, win.x1, win.y1, 6]]) { const w = x1 - x0, h = y1 - y0; const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), toon('#ffffff', { map: wallTex(w, x0) })); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, Z - 0.06); m.receiveShadow = m.castShadow = true; scene.add(m); }
  const add = (o, x, y, z) => { o.position.set(x, y, z); scene.add(o); return o; };
  add(rbox(14, 0.95, 0.07, opts.wain ?? '#1f7f78', 0.02, 0.012), 0, 0.5, Z + 0.03);
  add(rbox(14, 0.07, 0.1, trim, 0.02, 0.012), 0, 1.0, Z + 0.05);
  add(rbox(14, 0.16, 0.08, trim, 0.02, 0.012), 0, 0.08, Z + 0.06);
  // window frame, deep reveal, two sashes (open them with sashL/R.rotation.y)
  for (const [w, h, d, x, y, z] of [[ww + 0.2, 0.12, 0.1, wx, win.y1, Z + 0.06], [ww + 0.2, 0.12, 0.1, wx, win.y0, Z + 0.06], [0.12, wh + 0.2, 0.1, win.x0, wy, Z + 0.06], [0.12, wh + 0.2, 0.1, win.x1, wy, Z + 0.06], [0.05, wh, 0.3, win.x0 + 0.03, wy, Z - 0.1], [0.05, wh, 0.3, win.x1 - 0.03, wy, Z - 0.1], [ww - 0.05, 0.05, 0.3, wx, win.y1 - 0.04, Z - 0.1]]) add(rbox(w, h, d, trim, 0.015, 0.012), x, y, z);
  const sashL = add(new THREE.Group(), win.x0 + 0.1, wy, Z + 0.08), sashR = add(new THREE.Group(), win.x1 - 0.1, wy, Z + 0.08);
  const sw = ww / 2 - 0.1;
  for (const [grp, s] of [[sashL, 1], [sashR, -1]]) for (const [w, h, x, y] of [[sw, 0.06, sw / 2, wh / 2 - 0.03], [sw, 0.06, sw / 2, -wh / 2 + 0.03], [0.06, wh, 0.03, 0], [0.06, wh, sw - 0.03, 0], [sw, 0.05, sw / 2, 0.1]]) { const f = rbox(w, h, 0.05, trim, 0.015, 0.01); f.position.set(s * x, y, 0); grp.add(f); }
  add(rbox(ww + 0.3, 0.08, 0.35, trim, 0.02, 0.012), wx, win.y0 - 0.04, Z + 0.18);
  // outside: sky, sun/moon, two skyline layers at real distances
  const skyT = canvasTex(512, 1024, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, L.sky[0]); gr.addColorStop(0.7, L.sky[1]); gr.addColorStop(1, L.sky[2]); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    if (L.stars) { x.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { x.globalAlpha = 0.3 + (i * 37 % 7) / 10; x.fillRect((i * 173) % w, (i * 97) % (h * 0.6), 2, 2); } x.globalAlpha = 1; }
    else { x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 6; for (const [cx, cy, s] of [[120, 260, 1], [390, 160, 0.8], [300, 420, 0.7]]) { x.beginPath(); for (const [dx, dy, r] of [[-40, 10, 34], [0, -10, 46], [44, 8, 32], [0, 16, 36]]) { x.moveTo(cx + (dx + r) * s, cy + dy * s); x.arc(cx + dx * s, cy + dy * s, r * s, 0, 7); } x.stroke(); x.fill(); } } });
  add(new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ map: skyT, fog: false })), wx + 0.6 + (opts.cityOff ?? 0), 6, -24);
  const orb = add(new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(...L.moon), fog: false, toneMapped: false })), wx + 2.8, 8.5, -22);
  const skyline = (seed, cols, hmin, hvar, lit) => canvasTex(1024, 512, (x, w, h) => { let bx = -10, i = 0; while (bx < w) { const bw = 60 + ((i * seed) % 70), bh = hmin + ((i * 97 * seed) % hvar); x.fillStyle = cols[i % cols.length]; x.fillRect(bx, h - bh, bw, bh); x.fillStyle = INK; x.fillRect(bx, h - bh, bw, 5); x.fillStyle = L.lit; for (let r = 0; r < bh / 26 - 1; r++) for (let c = 0; c < bw / 18 - 1; c++) if (((i + r * 3 + c * 7) * seed) % 10 < lit) x.fillRect(bx + 8 + c * 18, h - bh + 14 + r * 26, 8, 12); bx += bw + 4; i++; } });
  for (const [z, w, h, y, t] of [[-6.5, 14, 7, 1.0, skyline(13, L.city[0], 150, 300, opts.light === 'day' ? 6 : 4)], [-14, 30, 15, 0.5, skyline(7, L.city[1], 200, 260, 3)]]) { t.colorSpace = THREE.SRGBColorSpace; add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.1 })), wx + (opts.cityOff ?? 0), y + h / 2 - 1, z); }
  // light shaft through the window, pane pattern on the floor, dust in the beam
  const top = [[win.x0 + 0.05, win.y1 - 0.04], [win.x1 - 0.05, win.y1 - 0.04], [win.x1 - 0.05, win.y0 + 0.04], [win.x0 + 0.05, win.y0 + 0.04]];
  const land = ([x, y]) => [x - 0.32 * y, 0.012, Z + 0.05 + 1.2 * y];
  { const P = [], C = [], T = top.map(([x, y]) => [x, y, Z + 0.05]), Bt = top.map(land); const [r, g, b] = L.shaft;
    const quad = (a, b2, c, d, ca, cb) => { for (const [p, al] of [[a, ca], [b2, ca], [c, cb], [a, ca], [c, cb], [d, cb]]) { P.push(...p); C.push(r * al, g * al, b * al); } };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(T[i], T[j], Bt[j], Bt[i], L.shaftA, 0.0); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));
    const paneT = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = L.pane; const m = 10; for (const [px, py, pw, ph] of [[m, m, w / 2 - m * 1.5, h * 0.55 - m * 1.5], [w / 2 + m / 2, m, w / 2 - m * 1.5, h * 0.55 - m * 1.5], [m, h * 0.55 + m / 2, w / 2 - m * 1.5, h * 0.45 - m * 1.5], [w / 2 + m / 2, h * 0.55 + m / 2, w / 2 - m * 1.5, h * 0.45 - m * 1.5]]) x.fillRect(px, py, pw, ph); });
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([...Bt[0], ...Bt[1], ...Bt[2], ...Bt[0], ...Bt[2], ...Bt[3]], 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0], 2));
    scene.add(new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: paneT, transparent: true, opacity: L.paneA, blending: THREE.AdditiveBlending, depthWrite: false }))); }
  const DUST = 160, dustP = new Float32Array(DUST * 3), seeds = []; for (let i = 0; i < DUST; i++) seeds.push([(i * 0.618) % 1, (i * 0.377) % 1, (i * 0.791) % 1, i * 2.4]);
  const dustG = new THREE.BufferGeometry(); dustG.setAttribute('position', new THREE.BufferAttribute(dustP, 3));
  const dotT = canvasTex(32, 32, (x) => { const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); });
  scene.add(new THREE.Points(dustG, new THREE.PointsMaterial({ map: dotT, size: 0.035, color: L.dust, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })));
  // lights: sky/sun through the window + optional warm pendant
  const sun = lights(scene, { sun: L.sun, sunI: L.sunI, sunPos: [wx + 2.1, 5.5, Z - 3.8], target: [wx - 1.6, 0, Z + 3.2], amb: L.amb, ambI: L.ambI, size: 5 });
  let lamp = null, pend = null; const lp = opts.lampPos ?? [wx - 0.25, 3.75, Z + 1.5];
  if (opts.pendant !== false) {
    pend = add(new THREE.Group(), ...lp);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.2, 6), new THREE.MeshBasicMaterial({ color: INK })); cord.position.y = 0.6; pend.add(cord);
    pend.add(mesh(new THREE.ConeGeometry(0.26, 0.24, 28, 1, true), opts.shade ?? '#ffc93c', 0.015, { side: THREE.DoubleSide }));
    if (L.lamp) { const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.3), toneMapped: false })); bulb.position.y = -0.1; pend.add(bulb);
      lamp = new THREE.PointLight(L.lamp[0], L.lamp[1], 9, 1.6); lamp.position.set(lp[0], lp[1] - 0.25, lp[2]); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.002; scene.add(lamp); }
  }
  const update = (t) => {
    for (let i = 0; i < DUST; i++) { const [u, v, w, ph] = seeds[i]; const y = 0.2 + ((v * 3 + t * 0.05) % 3.0); dustP.set([win.x0 + 0.05 + u * (ww - 0.1) - 0.32 * y + Math.sin(t * 0.7 + ph) * 0.05, y, Z + 0.1 + w * 1.2 * (win.y1 - y) * 0.9 + 0.1], i * 3); }
    dustG.attributes.position.needsUpdate = true;
    if (pend) { pend.rotation.z = Math.sin(t * 1.1) * 0.03; if (lamp) lamp.position.x = lp[0] + Math.sin(t * 1.1) * 0.1; }
  };
  return { sashL, sashR, sun, lamp, pend, orb, update, win, Z, preset: L };
}
