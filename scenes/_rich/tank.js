// two small checks: an aquarium (glass + a piece of water) and a house whose windows light the yard (glowWindow)
import { film, LIGHTS } from '/engine/film.js';
import { THREE, MAT, M, surface, RoundedBoxGeometry } from '/engine/cine.js';
import { aquarium } from '/engine/kit/glass.js';
import { water } from '/engine/kit/water.js';
import { glowWindow, stones, boulder } from '/engine/kit/detail.js';
export async function go() { Object.assign(LIGHTS.night.sun, { k: 2.6, fillK: 5 }); LIGHTS.night.exposure = 5;
  const F = await film({ fov: 34, light: ['night'], heroLight: true, detail: true, rich: true }), { scene } = F; window.F = F; const wood = surface('planks', { color: '#7a4c2c', rep: [2, 2], bump: 1 }), wall = surface('stucco', { color: '#c9b79a', rep: [2, 2], bump: 1.2 });
  M(new RoundedBoxGeometry(3, 0.1, 1.4, 2, 0.02), wood, [0, 0.7, 0.4], [0, 0, 0], scene); M(new THREE.PlaneGeometry(9, 7), wall, [0, 2.5, -1.2], [0, 0, 0], scene); M(new THREE.PlaneGeometry(9, 6), wood, [0, 0, 1.6], [-Math.PI / 2, 0, 0], scene);
  const w = M(new THREE.PlaneGeometry(0.9, 0.8), MAT.glow('#ffb45a', 3), [-0.55, 2.35, -1.15], [0, 0, 0], scene); glowWindow(w); for (const [a, b, x, y] of [[1.02, 0.06, 0, 0.43], [1.02, 0.06, 0, -0.43], [0.06, 0.9, -0.48, 0], [0.06, 0.9, 0.48, 0], [0.03, 0.8, 0, 0], [0.9, 0.03, 0, 0]]) M(new THREE.BoxGeometry(a, b, 0.07), wood, [-0.55 + x, 2.35 + y, -1.12], [0, 0, 0], scene);
  const A = aquarium(scene, [1.1, 0.62, 0.55], { at: [0, 1.07, 0.45] }), W = water(scene, { calm: 0.5, level: 1.27, scale: 0.12, span: 3, piece: true, deep: '#0d5a5c', absorb: [0.9, 0.3, 0.25] }); W.fill?.({ ...A.inner });
  M(new THREE.BoxGeometry(1.05, 0.05, 0.5), surface('stucco', { color: '#d8b98a', rep: [2, 1], bump: 1.5 }), [0, 0.805, 0.45], [0, 0, 0], scene); const fish = []; for (let i = 0; i < 3; i++) { const g = new THREE.Group(); scene.add(g); const m = MAT.matte(['#ff7a2a', '#ffd23c', '#ff5a5a'][i], 0.3); M(new THREE.SphereGeometry(0.05, 24, 16).scale(1.5, 0.85, 0.5), m, [0, 0, 0], [0, 0, 0], g); M(new THREE.ConeGeometry(0.04, 0.06, 4).scale(1, 1, 0.3), m, [-0.09, 0, 0], [0, 0, -Math.PI / 2], g); g.traverse(o => { o.userData.noFoam = true; }); fish.push(g); }
  const l = new THREE.PointLight('#ffe2b0', 9, 7, 2); l.position.set(0.1, 2.0, 0.6); l.castShadow = true; l.shadow.bias = -0.003; l.shadow.normalBias = 0.02; scene.add(l); M(new THREE.ConeGeometry(0.16, 0.14, 32, 1, true), MAT.metal('#3a4a48', 0.4), [0.1, 2.12, 0.6], [0, 0, 0], scene).material.side = THREE.DoubleSide;
  F.rich.area([0, 1.5, 0.6], [5, 3, 3.4], [5, 3, 4], [0, 1.4, 1.4]);
  F.run([{ cue: 'tank', light: 'night', len: 4, shot: () => { F.look([0.5, 1.75, 4.6], [0, 1.45, 0]); return { focus: 4.1, coc: 1.5 }; } }], { update: (t) => { W.update(t); fish.forEach((g, i) => { const a = t * 0.5 + i * 2.1; g.position.set(Math.sin(a) * 0.35, 1.0 + i * 0.07, 0.45 + Math.cos(a) * 0.12); g.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; }); } }); }
