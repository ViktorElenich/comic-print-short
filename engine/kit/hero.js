// A character = a redrawn 2D card standing in the 3D world, lit by the scene's lights (never a flat sticker).
// design (who the hero is):
//   build    normal | kid | slim | wide | tall | old        (kid: makeHero height about 1.7)
//   hair     spiky bob bun curly cap bald long ponytail pigtails afro sidepart mohawk balding beanie fedora cowboy
//            hardhat chef crown hijab captain driver        (hats take their colour from colors.hair, colors.band)
//   outfit   hoodie shirt dress tshirt tank jersey(number) suit labcoat apron overalls spacesuit;  shorts: true
//   pattern  pinstripe | stripes | dots | plaid (colors.stripe);  belly: true
//   glasses, lashes, blush, headphones, helmet (space), age: 'old'
//   colors   { skin hair hoodie pants shoe sole collar tie scarf mustache beard brow earring band coat shirt cuff glove apron }
// pose per frame: { mouth, look, eyeR, pupil, brows, browUp, lids, sweat, armL, armR, handL, handR, handsDraw, headDraw, tilt }
//   hands: ball | open | fist | point | thumb
import { THREE, liveHeroCard, onBuild, offBuild, BUILD } from '../comic.js';
import { io } from '../anim.js';
import { blob } from './props.js';

let HERO_N = 1;   // creation order gives each hero a fixed phase, so partial re-renders match full ones
export function makeHero(scene, design, pos = [0, 0, 0], height = 2.35, glow = 0.62) {
  const hero = liveHeroCard(height, 1120, -120), build = design.build;   // room above the head for hats
  const tx = hero.mesh.material.map;
  hero.mesh.material = new THREE.MeshLambertMaterial({ map: tx, emissiveMap: tx, emissive: new THREE.Color(glow, glow * 0.97, glow), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
  const group = new THREE.Group(); group.add(hero.mesh); group.position.set(...pos); scene.add(group);
  const shadow = blob(scene, [pos[0], 0, pos[2] + 0.02]);
  /** design-space point (600x1000 canvas, soles y=975) -> world point just in front of the card */
  // follows the card's turn (face) and squash, so props held in hands stay in the hands
  const d2w = (x, y) => { const [dx, dy] = onBuild(build, x, y); group.updateMatrixWorld(); const v = new THREE.Vector3(((dx + 200) / 1000 - 0.5) * height, height - dy / 1000 * height - height * 0.025, 0.08).applyMatrix4(group.matrixWorld); return [v.x, v.y, v.z]; };
  /** world point -> design point on the card (for aiming a hand at something in the world) */
  const w2d = (p) => { group.updateMatrixWorld(); const v = group.worldToLocal(new THREE.Vector3(...p)); return offBuild(build, (v.x / height + 0.5) * 1000 - 200, (height - height * 0.025 - v.y) / height * 1000); };
  const stride = height * 0.2 * (BUILD[build ?? 'normal'] ?? BUILD.normal)[0] * 1.15;   // ground covered by one step (walkTo)
  const draw = (pose) => hero.draw({ ...design, ...pose, colors: { ...(design.colors || {}), ...(pose.colors || {}) } });
  /** turn the card part-way toward the camera (keeps it from going edge-on) */
  const face = (cam, k = 0.6) => { group.rotation.y = Math.atan2(cam.position.x - group.position.x, cam.position.z - group.position.z) * k; };
  /** squash & stretch on impacts: s>0 squash */
  const squash = (s) => group.scale.set(1 + s, 1 - s, 1);
  return { stride, home: [...pos], group, mesh: hero.mesh, draw, d2w, w2d, face, squash, shadow, height, seed: (HERO_N++ * 2.718) % 10 };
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

// hand shape that goes with an arm pose (used when the pose does not name one)
const HANDS = new Map([[ARMS.point.R, 'point'], [ARMS.shrug.L, 'open'], [ARMS.shrug.R, 'open'], [ARMS.cheer.L, 'fist'], [ARMS.cheer.R, 'fist'], [ARMS.up.R, 'open'], [ARMS.chin.R, 'fist']]);

/**
 * Poses over time, so a hero moves from one to the next instead of jumping: keys = [[t0, pose], [t1, pose], ...].
 * Arms, look, brows, tilt, lean blend over `dur` with a small wind-up before and an overshoot after; mouth, hands and
 * talk/laugh ranges switch. Use inside life():   life(hero, t, act(t, [[0, { armR: ARMS.rest.R }], [0.8, { armR: ARMS.point.R, talk: [0.8, 2] }]]))
 */
export function act(t, keys, dur = 0.34) {
  let i = 0; while (i + 1 < keys.length && t >= keys[i + 1][0] - 0.08) i++;
  const cur = keys[i][1]; if (!i) return cur; const prev = act(keys[i][0] - 0.09, keys.slice(0, i), dur), u = (t - keys[i][0] + 0.08) / dur; if (u >= 1.6) return cur;
  const k = u < 0.22 ? -0.07 * Math.sin(u / 0.22 * Math.PI) : u < 1 ? (() => { const v = (u - 0.22) / 0.78, c = 1.5; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); })() : 1;   // wind-up, then ease out past the pose
  const mix = (a, b) => Array.isArray(a) ? a.map((v, j) => mix(v, b[j])) : a + (b - a) * k, out = { ...cur };
  const D = { armL: ARMS.rest.L, armR: ARMS.rest.R, look: [0, 0], brows: [0, 0], browUp: 0, tilt: 0, lean: 0, turn: 0, lids: 0 };
  for (const [n, d] of Object.entries(D)) if (cur[n] !== undefined || prev[n] !== undefined) out[n] = mix(prev[n] ?? d, cur[n] ?? d);
  if (u < 0.5) { out.handL = prev.handL ?? HANDS.get(prev.armL); out.handR = prev.handR ?? HANDS.get(prev.armR); } else { out.handL ??= HANDS.get(cur.armL); out.handR ??= HANDS.get(cur.armR); }
  return out;
}

/** walk from p0 to p1 over k 0..1: places the hero and returns { walk } for life(). Stride matches the ground covered. */
export function walkTo(hero, k, p0, p1, { stride = hero.stride ?? 0.6, ease = (x) => x } = {}) {
  const e = ease(Math.min(1, Math.max(0, k))), d = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
  hero.group.position.set(...p0.map((v, i) => v + (p1[i] - v) * e)); if (hero.shadow) hero.shadow.position.set(hero.group.position.x, hero.shadow.position.y, hero.group.position.z + 0.02);
  return e <= 0 || e >= 1 ? {} : { walk: e * d / stride * Math.PI, walkDir: Math.sign(p1[0] - p0[0]) || 1 };
}

// the voice: film.js keeps { T, t } here. timing.json has mouth = { fps, open: [...], wide: [...] } from audio/voice.py
const voiceMouth = () => { const f = globalThis.__film, m = f?.T?.mouth; if (!m) return null; const x = f.t * m.fps, i = Math.floor(x), k = x - i, at = (a) => (a[i] ?? 0) * (1 - k) + (a[i + 1] ?? 0) * k; return { open: at(m.open), wide: at(m.wide) }; };

/**
 * Life layer: turns a still pose into acting. Call every frame instead of passing the pose straight to draw:
 *   hero.draw(life(hero, t, { mouth, look, armL, armR, ... , talk:[t0,t1], laugh:[t0,t1], energy, turnTo }))
 * With a voice in the film the talking mouth follows it (jaw = loudness, lip shape = tone; shut in the pauses);
 * lips: false turns that off for a hero who mumbles while the narrator says something else. walk: from walkTo().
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
  if (p.walk !== undefined) { const st = Math.abs(Math.sin(p.walk)); sq += 0.012 - st * 0.02; rz += Math.sin(p.walk) * 0.025 - (p.walkDir ?? 1) * 0.05; q.step = p.walk; q.stepDir = p.walkDir ?? 1; q.turn = (p.turn ?? 0) + (p.walkDir ?? 1) * 0.5; hero.mesh.position.y = (1 - st) * 0.05; } else hero.mesh.position.y = 0;
  // head
  q.tilt = (p.tilt ?? 0) + wob(t, 1.3, ph + 2) * 0.07 * e + (talking ? Math.sin((t - p.talk[0]) * 5.5) * 0.06 : 0) + (laughing ? -0.12 + Math.sin((t - p.laugh[0]) * 15) * 0.06 : 0);
  q.turn = (q.turn ?? 0) + wob(t, 0.55, ph + 4) * 0.25 * e;
  q.nod = talking ? Math.abs(Math.sin((t - p.talk[0]) * 6.5)) * 0.6 : (laughing ? Math.abs(Math.sin((t - p.laugh[0]) * 15)) : 0);
  // eyes: darts every ~1.2 s, blinks
  const k = Math.floor(t / 1.2 + ph), dart = [(hsh(k) - 0.5) * 0.5, (hsh(k + 9) - 0.5) * 0.3];
  const lk = p.look ?? [0, 0]; q.look = [lk[0] + dart[0] * e, lk[1] + dart[1] * e];
  const bk = (t + ph) % 3.1; q.lids = Math.max(p.lids ?? 0, bk < 0.12 ? 0.95 : 0);
  q.brows = p.brows ?? [0, 0]; q.browUp = (p.browUp ?? 0) + (talking ? Math.abs(Math.sin((t - p.talk[0]) * 4.3)) * 14 : 0);
  const vm = p.lips === false ? null : voiceMouth();
  if (talking) { q.mouth = 'talk'; if (vm) { q.open = vm.open; q.wide = vm.wide; q.browUp += vm.open > 0.75 ? (vm.open - 0.75) * 24 : 0; } else { q.open = Math.abs(Math.sin((t - p.talk[0]) * 13 + Math.sin(t * 5) * 2)); q.wide = Math.sin((t - p.talk[0]) * 5.3) * 0.8; } }
  if (laughing) { q.mouth = 'laugh'; q.eyeShape = 'happy'; q.open = Math.abs(Math.sin((t - p.laugh[0]) * 15)); q.lids = 0; }
  // hands: small gestures while talking, a drift otherwise
  const g = talking ? 1 : 0.25 * e, ga = (t * 2.6 + ph);
  const mv = (arm, s) => arm && arm.map((pt, i) => [pt[0] + Math.sin(ga + i + s) * 14 * g * (i + 1) / 2, pt[1] + Math.cos(ga * 1.3 + i + s) * 16 * g * (i + 1) / 2]);
  const swing = p.walk !== undefined ? Math.sin(p.walk) * 46 : 0, sw = (arm, d) => swing && arm.map((pt, i) => [pt[0] + d * swing * (i ? 1 : 0.4), pt[1] - Math.abs(swing) * 0.25 * i]);   // arms swing against the legs
  const aL = p.armL ?? ARMS.rest.L, aR = p.armR ?? ARMS.rest.R;
  q.armL = mv((!p.armL && sw(aL, 1)) || aL, 0); q.armR = mv((!p.armR && sw(aR, -1)) || aR, 2);
  q.handL = p.handL ?? HANDS.get(p.armL) ?? (talking && Math.sin(t * 1.7 + ph) > 0.35 ? 'open' : 'ball'); q.handR = p.handR ?? HANDS.get(p.armR) ?? (talking && Math.sin(t * 1.7 + ph + 2) > 0.35 ? 'open' : 'ball');
  delete q.talk; delete q.laugh; delete q.energy; delete q.lean; delete q.walk; delete q.walkDir; delete q.lips;
  return q;
}
