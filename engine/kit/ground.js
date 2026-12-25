// ground.js: the ground cut open from the side, so the viewer sees above and below at once: roots, pipes, a tunnel, a pond, a cellar.
//
//   const G = groundCut(scene, { w: 30, deep: 4, back: 3, z: -3.3, holes: [tunnel(-8, 9, -2.2, 0.8)] });
//   G.g.add(cable);              // put things into the holes; the cut face is at z, holes go `back` metres deep, y = 0 is the surface
// Options: layers [[thickness, colour], ...] from the top, stones, roots (true: hanging from the turf), grass, seed, x (centre), y (surface height)
import { THREE, canvasTex, normalFromHeight, M } from '../cine.js';
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** a round-ended tunnel from x0 to x1 with its axis at y, h high */
export const tunnel = (x0, x1, y, h, n = 10) => { const r = h / 2, p = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; p.push([x1 - r + Math.cos(a) * r, y + Math.sin(a) * r]); } for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + Math.PI * i / n; p.push([x0 + r + Math.cos(a) * r, y + Math.sin(a) * r]); } return p; };
const inside = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
export function groundCut(scene, o = {}) {
  const w = o.w ?? 30, H = o.deep ?? 4, D = o.back ?? 3, holes = o.holes ?? [], r = rnd((o.seed ?? 5) * 7919), g = new THREE.Group(); g.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0); scene.add(g);
  const L = o.layers ?? [[0.16, '#8f8a86'], [0.28, '#8a7458'], [0.9, '#6a4a30'], [1.3, '#7d5a3a'], [9, '#5c4636']], PX = Math.min(4096, w * 150), PY = Math.round(PX * H / w), s = PX / w, hc = document.createElement('canvas'); hc.width = PX; hc.height = PY; const hh = hc.getContext('2d'); hh.fillStyle = '#808080'; hh.fillRect(0, 0, PX, PY);
  const map = canvasTex(PX, PY, (c) => { let y = 0; const wav = (x, k) => Math.sin(x / s * 0.9 + k * 2.1) * 0.05 * s + Math.sin(x / s * 2.7 + k) * 0.025 * s; L.forEach(([t, col], i) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, PY); for (let x = 0; x <= PX; x += 8) c.lineTo(x, i ? y + wav(x, i) : 0); c.lineTo(PX, PY); c.fill(); y += t * s; });
      for (let i = 0; i < PX * PY / 260; i++) { const v = r() < 0.55 ? 0 : 255, q = 1 + r() * 3.2, x = r() * PX, yy = r() * PY; c.fillStyle = `rgba(${v},${v * 0.92},${v * 0.8},${0.04 + r() * 0.1})`; c.fillRect(x, yy, q * 1.6, q); hh.fillStyle = `rgba(${v},${v},${v},0.3)`; hh.fillRect(x, yy, q * 1.6, q); }
      for (let i = 0; i < w * H * 7; i++) { const x = r() * PX, yy = (0.1 + r() * 0.9) * PY, a = (0.02 + r() * 0.05) * s; c.fillStyle = ['#a08c72', '#7c6a56', '#b8a488', '#4c3a2c'][Math.floor(r() * 4)]; c.beginPath(); c.ellipse(x, yy, a * 1.4, a, r() * 3, 0, 7); c.fill(); hh.fillStyle = r() < 0.5 ? '#d0d0d0' : '#505050'; hh.beginPath(); hh.ellipse(x, yy, a * 1.4, a, 0, 0, 7); hh.fill(); } });
  const nrm = normalFromHeight(hc, 2.2); for (const t of [map, nrm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / w, 1 / H); t.offset.set(0.5, 0); }
  const sh = new THREE.Shape([[-w / 2, -H], [w / 2, -H], [w / 2, 0], [-w / 2, 0]].map(p => new THREE.Vector2(...p))); for (const P of holes) sh.holes.push(new THREE.Path(P.map(p => new THREE.Vector2(...p))));
  const mat = new THREE.MeshStandardMaterial({ map, normalMap: nrm, roughness: 0.95, envMapIntensity: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: '#4a3626', roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.7 });
  const block = M(new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }), [mat, dark], [0, 0, -D], [0, 0, 0], g); const back = M(new THREE.PlaneGeometry(w, H), dark, [0, -H / 2, -D + 0.01], [0, 0, 0], g); back.castShadow = false;
  // real stones stand out of the face, so the side light finds something to hold on to
  const n = Math.round((o.stones ?? 1) * w * H * 2.4), im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), n), d = new THREE.Object3D(), col = new THREE.Color(); let k = 0;
  for (let i = 0; i < n; i++) { const x = (r() - 0.5) * w, y = -0.35 - r() * (H - 0.4), a = 0.02 + r() ** 3 * 0.1, q = [r(), r(), r(), r()]; if (holes.some(P => inside(x, y, P) || inside(x + a, y, P) || inside(x - a, y, P) || inside(x, y + a, P) || inside(x, y - a, P))) continue; d.position.set(x, y, 0); d.rotation.set(q[0] * 6, q[1] * 6, q[2] * 6); d.scale.set(a * 1.4, a, a * 0.8); d.updateMatrix(); im.setMatrixAt(k, d.matrix); im.setColorAt(k++, col.set(['#9a8a76', '#7d6d5c', '#b3a28a'][Math.floor(q[3] * 3)])); }
  im.count = k; im.castShadow = im.receiveShadow = true; g.add(im);
  if (o.roots) { const rm = new THREE.MeshStandardMaterial({ color: '#8a6a48', roughness: 1 }); for (let i = 0; i < w * 3; i++) { const x = (r() - 0.5) * w, l = 0.15 + r() * 0.5, p = [0, 1, 2, 3].map(j => new THREE.Vector3(x + (r() - 0.5) * 0.12 * j, -0.05 - l * j / 3, 0.012)); M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 8, 0.006 + r() * 0.006, 5), rm, [0, 0, 0], [0, 0, 0], g); } }
  return { g, block, holes, mat };
}
