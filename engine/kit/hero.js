// A character = a redrawn 2D card standing in the 3D world, lit by the scene's lights (never a flat sticker).
// design: { hair, outfit, glasses, colors:{skin,hoodie,pants,shoe,hair,collar,tie,capBrim} }  (see comic.js drawHero)
// pose per frame: { mouth, look, eyeR, pupil, brows, browUp, lids, sweat, armL, armR, handsDraw, headDraw, tilt }
import { THREE, liveHeroCard } from '../comic.js';
import { blob } from './props.js';

let HERO_N = 1;   // creation order gives each hero a fixed phase, so partial re-renders match full ones
export function makeHero(scene, design, pos = [0, 0, 0], height = 2.35, glow = 0.62) {
  const hero = liveHeroCard(height);
  const tx = hero.mesh.material.map;
  hero.mesh.material = new THREE.MeshLambertMaterial({ map: tx, emissiveMap: tx, emissive: new THREE.Color(glow, glow * 0.97, glow), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  const group = new THREE.Group(); group.add(hero.mesh); group.position.set(...pos); scene.add(group);
  const shadow = blob(scene, [pos[0], 0, pos[2] + 0.02]);
  /** design-space point (600x1000 canvas, soles y=975) -> world point just in front of the card */
  // follows the card's turn (face) and squash, so props held in hands stay in the hands
  const d2w = (dx, dy) => { group.updateMatrixWorld(); const v = new THREE.Vector3(((dx + 200) / 1000 - 0.5) * height, height - dy / 1000 * height - height * 0.025, 0.08).applyMatrix4(group.matrixWorld); return [v.x, v.y, v.z]; };
  /** world point -> design point on the card (for aiming a hand at something in the world) */
  const w2d = (p) => { group.updateMatrixWorld(); const v = group.worldToLocal(new THREE.Vector3(...p)); return [(v.x / height + 0.5) * 1000 - 200, (height - height * 0.025 - v.y) / height * 1000]; };
  const draw = (pose) => hero.draw({ ...design, ...pose, colors: { ...(design.colors || {}), ...(pose.colors || {}) } });
  /** turn the card part-way toward the camera (keeps it from going edge-on) */
  const face = (cam, k = 0.6) => { group.rotation.y = Math.atan2(cam.position.x - group.position.x, cam.position.z - group.position.z) * k; };
  /** squash & stretch on impacts: s>0 squash */
  const squash = (s) => group.scale.set(1 + s, 1 - s, 1);
  return { group, mesh: hero.mesh, draw, d2w, w2d, face, squash, shadow, height, seed: (HERO_N++ * 2.718) % 10 };
}
/** linear blend of two arm poses {L:[[x,y],[x,y]], R:[...]} */
export const armMix = (a, b, k) => ({ L: a.L.map((p, i) => p.map((v, j) => v + (b.L[i][j] - v) * k)), R: a.R.map((p, i) => p.map((v, j) => v + (b.R[i][j] - v) * k)) });
/** arm reaching a design-space hand point H from shoulder (400,490) right / (200,490) left, elbow bent outward */
export function reach(H, side = 'R', bend = [45, 35]) { const sh = side === 'R' ? [400, 490] : [200, 490]; const bx = side === 'R' ? bend[0] : -bend[0];
  const el = [sh[0] + (H[0] - sh[0]) * 0.5 + bx, sh[1] + (H[1] - sh[1]) * 0.5 + bend[1]]; return [[el[0] - sh[0], el[1] - sh[1] - 75], [H[0] - sh[0], H[1] - sh[1]]]; }
export const ARMS = {
  rest: { L: [[-30, 10], [-70, 150]], R: [[30, 10], [70, 150]] },
  hold: { L: [[40, 10], [120, 60]], R: [[-40, 10], [-110, 60]] },        // both hands at the chest
  up: { L: [[-60, -30], [-10, -10]], R: [[90, -60], [150, -40]] },          // right hand raised to the side
  point: { L: [[-60, -30], [-10, -10]], R: [[110, -90], [230, -170]] },     // right arm points up-right
  shrug: { L: [[-90, -20], [-150, -90]], R: [[90, -20], [150, -90]] },
  cheer: { L: [[-60, -120], [-90, -300]], R: [[60, -120], [90, -300]] },
  droop: { L: [[-30, 10], [-70, 150]], R: [[60, 10], [120, 110]] },
  chin: { L: [[-30, 10], [-70, 150]], R: [[-40, -20], [-110, -160]] },     // hand to chin (thinking)
  cross: { L: [[40, 80], [170, 70]], R: [[-40, 90], [-160, 60]] },          // arms folded over the chest
};

/**
 * Life layer: turns a still pose into acting. Call every frame instead of passing the pose straight to draw:
 *   hero.draw(life(hero, t, { mouth, look, armL, armR, ... , talk:[t0,t1], laugh:[t0,t1], energy, turnTo }))
 * Adds breathing, a body sway and lean, head tilt and turns, eye darts, blinks, talking mouth flaps with small hand
 * gestures, and a laughing bounce with squeezed eyes. Seek-safe (pure function of t).
 */
const hsh = (x) => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); };
const wob = (t, f, ph) => Math.sin(t * f + ph) * 0.6 + Math.sin(t * f * 2.3 + ph * 1.7) * 0.4;
export function life(hero, t, p = {}) {
  const ph = hero.seed, e = p.energy ?? 1;
  const inR = (r) => r && t >= r[0] && t < r[1];
  const talking = inR(p.talk), laughing = inR(p.laugh);
  const q = { ...p };
  // body: breathing, sway, lean
  let sq = Math.sin(t * 2.2 + ph) * 0.012, rz = wob(t, 0.9, ph) * 0.03 * e + (p.lean ?? 0);
  if (laughing) { const k = t - p.laugh[0]; sq += Math.abs(Math.sin(k * 15)) * 0.05 - 0.02; rz += Math.sin(k * 7.5) * 0.05 - 0.04; }
  if (talking) sq += Math.abs(Math.sin((t - p.talk[0]) * 9)) * 0.015;
  hero.group.scale.set(1 + sq * 0.5, 1 - sq, 1); hero.group.rotation.z = rz;
  // head
  q.tilt = (p.tilt ?? 0) + wob(t, 1.3, ph + 2) * 0.07 * e + (talking ? Math.sin((t - p.talk[0]) * 5.5) * 0.06 : 0) + (laughing ? -0.12 + Math.sin((t - p.laugh[0]) * 15) * 0.06 : 0);
  q.turn = (p.turn ?? 0) + wob(t, 0.55, ph + 4) * 0.25 * e;
  q.nod = talking ? Math.abs(Math.sin((t - p.talk[0]) * 6.5)) * 0.6 : (laughing ? Math.abs(Math.sin((t - p.laugh[0]) * 15)) : 0);
  // eyes: darts every ~1.2 s, blinks
  const k = Math.floor(t / 1.2 + ph), dart = [(hsh(k) - 0.5) * 0.5, (hsh(k + 9) - 0.5) * 0.3];
  const lk = p.look ?? [0, 0]; q.look = [lk[0] + dart[0] * e, lk[1] + dart[1] * e];
  const bk = (t + ph) % 3.1; q.lids = Math.max(p.lids ?? 0, bk < 0.12 ? 0.95 : 0);
  q.brows = p.brows ?? [0, 0]; q.browUp = (p.browUp ?? 0) + (talking ? Math.abs(Math.sin((t - p.talk[0]) * 4.3)) * 14 : 0);
  if (talking) { q.mouth = 'talk'; q.open = Math.abs(Math.sin((t - p.talk[0]) * 13 + Math.sin(t * 5) * 2)); }
  if (laughing) { q.mouth = 'laugh'; q.eyeShape = 'happy'; q.open = Math.abs(Math.sin((t - p.laugh[0]) * 15)); q.lids = 0; }
  // hands: small gestures while talking, a drift otherwise
  const g = talking ? 1 : 0.25 * e, ga = (t * 2.6 + ph);
  const mv = (arm, s) => arm && arm.map((pt, i) => [pt[0] + Math.sin(ga + i + s) * 14 * g * (i + 1) / 2, pt[1] + Math.cos(ga * 1.3 + i + s) * 16 * g * (i + 1) / 2]);
  q.armL = mv(p.armL ?? ARMS.rest.L, 0); q.armR = mv(p.armR ?? ARMS.rest.R, 2);
  delete q.talk; delete q.laugh; delete q.energy; delete q.lean;
  return q;
}
