// A character = a redrawn 2D card standing in the 3D world, lit by the scene's lights (never a flat sticker).
// Ready ones are in kit/cast.js; the drawing itself is engine/hero2d.js. design (who the hero is):
//   build    normal | kid | slim | wide | tall | old | giant (headScale / handScale in the pose: small head, huge hands)        (kid: makeHero height about 1.7)
//   hair     spiky messy quiff bob bun curly bald long ponytail pigtails braids afro sidepart mohawk balding
//            hats: cap flatcap beanie fedora cowboy bowler tophat straw tricorn wig hardhat chef crown hijab captain
//            driver police army aviator      (hats take their colour from colors.hair, colors.band; hair below: colors.under)
//   outfit   hoodie shirt dress tshirt tank jersey(number) suit vest uniform frock trench jacket puffer sweater robe
//            hivis scrubs labcoat apron overalls spacesuit;  shorts: true;  shoes: sneaker | boot | dress | heel
//   pattern  pinstripe | stripes | dots | plaid | flowers | knit (colors.stripe);  belly, strap, medal, watch: 'L'
//   glasses (true | 'round'), lashes, blush, freckles, stubble, headphones, helmet (space), age: 'old'
//   colors   { skin hair under hoodie pants tights shoe sole accent lace collar tie scarf mustache beard brow earring band
//            coat shirt vest cuff glove apron belt trim button }
// pose per frame (through life()):
//   face     mouth: smile smirk grin laugh talk flat frown pout skew grit o shock wobble tongue chew
//            eyeShape: happy | closed | squeeze | dizzy | money, or [left, right] for a wink;  lids 0..2 (1 = half shut, 2 = shut)
//            lidLow, look [x, y], eyeR, pupil, brows [L, R] (1 angry .. -1 worried), browL / browR / browUp, sweat, tears, vein, dirt
//   arms     armL, armR (ARMS), handL / handR: ball open flat fist point two thumb pinch grip cup claw
//            handAngL / handAngR: where the fingers point (radians, -PI/2 = up);  handTo: { R: [x, y, z] } hand on a world point
//            armBehind: 'L' | 'R' | 'LR' (behind the back), overL / overR: force an arm over / under the head
//   body     body: { x, y, rot } hips shift (y > 0 bends the knees) and lean over planted feet;  feet: { L: [dx, dy, turn], R }
//            lean, tilt (head), turn (-1..1), nod, hop (jump height), lookTo: [x, y, z] (eyes and head follow a world point)
import { THREE } from '../comic.js';
import { drawHero, drawFrontHand, onBuild, offBuild, BUILD } from '../hero2d.js';
import { io } from '../anim.js';
import { lightState, litCard } from './herolight.js';
import { blob } from './props.js';
export { CAST } from './cast.js';

const cardMat = (map, glow) => new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: new THREE.Color(glow, glow * 0.97, glow), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
const texOf = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
let HERO_N = 1;   // creation order gives each hero a fixed phase, so partial re-renders match full ones
export function makeHero(scene, design, pos = [0, 0, 0], height = 2.35, glow = 0.62) {
  const build = design.build, DW = 1300, CH = 1160, TOP = -160;   // room above the head for hats, and at the sides for an arm held straight out
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); let k = 1.3; const size = () => { cv.width = Math.round(DW * k); cv.height = Math.round(CH * k); }; size();
  const tx = texOf(cv), geo = new THREE.PlaneGeometry(height * DW / 1000, height * CH / 1000); geo.translate(0, height * CH / 1000 / 2 - height * 0.025, 0);
  const mesh = new THREE.Mesh(geo, cardMat(tx, glow)); mesh.castShadow = true; mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tx, alphaTest: 0.5 });
  const group = new THREE.Group(); group.add(mesh); group.position.set(...pos); scene.add(group);
  const shadow = blob(scene, [pos[0], 0, pos[2] + 0.02]);
  const hero = { group, mesh, shadow, height, design, home: [...pos], body: null, hands: {}, bounds: [300 - DW / 2, TOP, 300 + DW / 2, TOP + CH], seed: (HERO_N++ * 2.718) % 10 };
  const CARDS = [[mesh.material, height * DW / 1000, height * CH / 1000]], mk = (t, w, h) => { const m = cardMat(t, glow); CARDS.push([m, w, h]); if (hero.lit) litCard(m, hero.lit, w, h); return m; }; let lightSide = 1; group.userData.heroCard = true;
  /** from now on the hero takes the light of the scene (film({ heroLight: true }) does it for everybody, kit/herolight.js) */
  hero.light = () => { if (!hero.lit) { hero.lit = lightState(); for (const c of CARDS) litCard(c[0], hero.lit, c[1], c[2]); } };
  hero.setSide = (s) => { if (s === lightSide) return false; lightSide = s; if (last && group.visible) paint(last); return true; };
  const local = (x, y, b, z = 0, limb = false) => { const [dx, dy] = onBuild(build, x, y, b, limb); return new THREE.Vector3(((dx + 200) / 1000 - 0.5) * height, height - dy / 1000 * height - height * 0.025 + mesh.position.y, z); };
  /** design-space point (600x1000 canvas, soles y=975) -> world point just in front of the card; follows the pose last drawn */
  hero.d2w = (x, y, z = 0.08, limb = false) => { group.updateWorldMatrix(true, true); const v = local(x, y, hero.body, z, limb).applyMatrix4(group.matrixWorld); return [v.x, v.y, v.z]; };
  /** world point -> design point on the card (for aiming a hand at something in the world) */
  hero.w2d = (p, limb = false) => { group.updateWorldMatrix(true, true); const v = group.worldToLocal(new THREE.Vector3(...p)); return offBuild(build, (v.x / height + 0.5) * 1000 - 200, (height - height * 0.025 - v.y + mesh.position.y) / height * 1000, hero.body, limb); };
  hero.scaleY = (BUILD[build ?? 'normal'] ?? BUILD.normal)[1];
  /** where a hand is in the world after draw(); out: that many design units further along the fingers */
  hero.handAt = (side = 'R', z = 0.08, out = 0) => { const h = hero.hands[side]; return h ? hero.d2w(h.p[0] + Math.cos(h.a) * out, h.p[1] + Math.sin(h.a) * out, z, true) : [...pos]; };
  hero.stride = height * 0.2 * (BUILD[build ?? 'normal'] ?? BUILD.normal)[0] * 1.15;   // ground covered by one step (walkTo)
  // props held in the hands: the prop sits in front of the card, the fingers are drawn once more on a small card in front of the prop
  const FRONT = {}, HELD = {}; hero.held = HELD; hero.fronts = FRONT; const front = (i) => { if (FRONT[i]) return FRONT[i]; const c = document.createElement('canvas'); c.width = c.height = 640; const t = texOf(c), s = height * 0.32, m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mk(t, s, s)); m.userData.noAO = true; group.add(m); return FRONT[i] = { c, g: c.getContext('2d'), t, m }; };
  /**
   * Put a 3D object into a hand, for this frame and on until drop(): hero.hold('R', potato, { hand: 'cup', r: 0.12 }).
   *   r: half of the prop's depth (m);  hand: cup (it lies on the palm) | grip | fist | pinch;  at: [along the fingers, across] shift in metres;  rot: extra [x, y, z] turn;
   *   turn: the prop turns with the hand (default true).  Call before draw().
   */
  hero.hold = (side, obj, o = {}) => { if (HELD[side]?.load) hero.drop(side); if (HELD[side]?.obj !== obj) { group.add(obj); HELD[side] = { obj }; } Object.assign(HELD[side], { turn: true, r: 0.06, at: o.hand === 'cup' ? [(o.r ?? 0.06) * 0.75 + height * 0.012, 0] : o.hand === 'pinch' ? null : [height * 0.006 + (o.r ?? 0) * (o.hand === 'grip' ? 0.7 : 0.2), 0], rot: [0, 0, 0], ...o }); obj.visible = true; };
  hero.drop = (side) => { const h = HELD[side]; if (h) { h.obj.visible = false; delete HELD[side]; if (h.load) { LOAD = null; delete HELD[side === 'L' ? 'R' : 'L']; } } };
  /** one thing in both hands (kit/grip.js: carry, both). The thing is put at a design point, the arms follow to the two places where it is held, so the hands cannot miss it */
  let LOAD = null; hero.load = (obj, o) => { for (const i of ['L', 'R']) { if (HELD[i] && HELD[i].obj !== obj) hero.drop(i); } if (LOAD?.obj !== obj) group.add(obj); obj.visible = true; LOAD = { obj, ...o }; for (const i of ['L', 'R']) HELD[i] = { obj, load: true, turn: false, at: [0, 0], ...o[i], r: o.r, rot: o.rot }; };
  const loadArms = (o) => { hero.body = o.body ?? null; const c = local(LOAD.at[0], LOAD.at[1], LOAD.abs ? null : hero.body, 0, true), N = LOAD.near ?? 1; LOAD.c = c;   /* abs: the thing stands in the world, it does not lean with the body; near < 1: the hands are still on their way to it */ for (const i of ['L', 'R']) { const [x, y] = LOAD[i].off, p = offBuild(build, ((c.x + x) / height + 0.5) * 1000 - 200, (height - height * 0.025 - (c.y + y) + mesh.position.y) / height * 1000, hero.body, true), s = i === 'L' ? 200 : 400, D = Math.hypot(p[0] - s, p[1] - 490); (hero.aims ??= {})[i] = { p: null, k: 0, short: N < 1 ? 0 : Math.max(0, D - ARM), load: true }; const A = reach(p, i, [60, 30]), Z = o['arm' + i] ?? ARMS.rest[i]; o['arm' + i] = N < 1 ? Z.map((e, n) => e.map((v, j) => v + (A[n][j] - v) * N)) : A; HELD[i].free = N < 0.98; } };
  /** a held thing with a direction: the hand turns so that the thing runs across the palm; the wrist gives way only as far as a wrist does */
  const wrist = (o, h, i) => { const A = o['arm' + i] ?? ARMS.rest[i], fa = Math.atan2(A[1][1] - A[0][1] - 75, A[1][0] - A[0][0]), W = (x) => Math.atan2(Math.sin(x), Math.cos(x)), t = i === 'R' ? Math.atan2(Math.cos(h.dir), Math.sin(h.dir)) : Math.atan2(-Math.cos(h.dir), -Math.sin(h.dir)), d1 = W(t - fa), d2 = W(t + Math.PI - fa);
    const back = h.head ? h.head === 'pinky' : Math.abs(d1) > 1.75 && Math.abs(d2) < Math.abs(d1) - 0.7, d = back ? d2 : d1, lim = 1.2; h.bent = Math.max(0, Math.abs(d) - lim); o['handAng' + i] = fa + Math.max(-lim, Math.min(lim, d)) - (o.body?.rot ?? 0); o['thumb' + i] = i === 'L' ? 1 : -1; };
  let last = null;
  const paint = (o) => { if (hero.detail) o.detail = true; if (hero.lit) { last = { ...o }; o.lightSide = lightSide; } else last = o; hero.pose = o; if (LOAD) loadArms(o); hero.body = o.body ?? null;
    for (const i of ['L', 'R']) if (HELD[i]) { const n = 'hand' + i; if (HELD[i].dir !== undefined) wrist(o, HELD[i], i); else if (HELD[i].load) o['thumb' + i] = Math.cos(HELD[i].ang) > 0 ? -1 : 1; if (HELD[i].hand) o[n] = HELD[i].hand; if (HELD[i].ang !== undefined) o['handAng' + i] = HELD[i].ang; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, (DW - 600) / 2 * k, -TOP * k); hero.hands = drawHero(g, o); tx.needsUpdate = true;
    for (const i of ['L', 'R']) { const h = HELD[i], H = hero.hands[i]; if (FRONT[i]) FRONT[i].m.visible = !!(h && H); if (!h || !H) continue;
      const f = front(i), a = -H.a, p = local(H.p[0], H.p[1], hero.body, 0, true), along = [Math.cos(a), Math.sin(a)], side = [-along[1], along[0]], tip = h.at ? null : [Math.cos(H.a) * 54 - Math.sin(H.a) * 42 * H.side, Math.sin(H.a) * 54 + Math.cos(H.a) * 42 * H.side], pt = tip ? local(H.p[0] + tip[0], H.p[1] + tip[1], hero.body, 0, true) : p.clone().add(new THREE.Vector3(along[0] * h.at[0] + side[0] * h.at[1], along[1] * h.at[0] + side[1] * h.at[1], 0));   // pinch: between the tips of the thumb and the first finger
      if (h.load) h.obj.position.set(LOAD.c.x, LOAD.c.y, h.r + 0.012); else h.obj.position.set(pt.x, pt.y, h.r + 0.012); h.obj.rotation.set(h.rot[0], h.rot[1], h.rot[2] + (h.turn ? a : 0));
      f.g.setTransform(1, 0, 0, 1, 0, 0); f.g.clearRect(0, 0, 640, 640); f.g.scale(2, 2); h.thumbOnly = h.thumb ?? (h.hand === 'grip' && h.r >= 0.05); drawFrontHand(f.g, H, h.thumbOnly);   // something as wide as a glass: the fingers go behind it, only the thumb lies in front
      f.t.needsUpdate = true; f.m.visible = true; f.m.position.set(p.x, p.y, h.r * 2 + 0.03); f.m.scale.setScalar(1); f.base = p.clone(); f.m.material.emissive.copy(mesh.material.emissive); }
    // an arm that lies on a table in front of the hero is drawn once more on a card over the table
    for (const i of ['L', 'R']) { const z = o['over' + i + 'z'], v = OVER[i]; if (v) v.m.visible = z !== undefined; if (z === undefined || !hero.hands[i]) continue; const f = v ?? (() => { const c = document.createElement('canvas'); c.width = DW * 1.3; c.height = CH * 1.3; const t = texOf(c), m = new THREE.Mesh(geo, mk(t, height * DW / 1000, height * CH / 1000)); m.userData.noAO = true; group.add(m); return OVER[i] = { c, g: c.getContext('2d'), t, m }; })();
      f.g.setTransform(1, 0, 0, 1, 0, 0); f.g.clearRect(0, 0, f.c.width, f.c.height); f.g.setTransform(1.3, 0, 0, 1.3, (DW - 600) / 2 * 1.3, -TOP * 1.3); hero.hands[i].again(f.g); f.t.needsUpdate = true; f.m.visible = true; f.z = z; f.m.position.set(0, mesh.position.y, z); f.m.scale.setScalar(1); f.m.material.emissive.copy(mesh.material.emissive); } };
  const OVER = {}; hero.overs = OVER;
  hero.draw = (pose) => paint({ ...design, ...pose, colors: { ...(design.colors || {}), ...(pose.colors || {}) } });
  /** sharper canvas in close-ups, smaller one far away (film.js calls it after every shot function) */
  hero.fit = (cam, H = 1920) => { if (!last || !group.visible) return; group.updateMatrixWorld();
    const p = new THREE.Vector3(0, height * 0.6, 0).applyMatrix4(group.matrixWorld), d = p.clone().sub(cam.position).dot(cam.getWorldDirection(new THREE.Vector3())); /* the lens goes through him: the size must not stay from the frame before */
    const px = d < -0.5 ? 0 : height * group.scale.y / Math.max(d, 0.05) / (2 * Math.tan(cam.fov * Math.PI / 360)) * H / 1000, n = px > 2 ? 2.9 : px > 1.25 ? 2.1 : px > 0.35 ? 1.3 : 0.8; if (n !== k) { k = n; size(); tx.dispose(); paint(last); }
    // the fingers in front of a prop are nearer to the camera than the hand: slide and shrink them along the view line, so they stay exactly on the hand
    const c = group.worldToLocal(cam.position.clone()); for (const i of ['L', 'R']) { const f = FRONT[i]; if (!f?.m.visible || !f.base || c.z < 0.5) continue; const z = f.m.position.z, q = (c.z - z) / (c.z - f.base.z); f.m.position.set(c.x + (f.base.x - c.x) * q, c.y + (f.base.y - c.y) * q, z); f.m.scale.setScalar(q); }
    for (const i of ['L', 'R']) { const f = OVER[i]; if (!f?.m.visible || c.z < 0.5) continue; const q = (c.z - f.z) / c.z; f.m.position.set(c.x * (1 - q), mesh.position.y * q + c.y * (1 - q), f.z); f.m.scale.setScalar(q); } };   // after the redraw: it puts the fingers back
  /** turn the card part-way toward the camera (keeps it from going edge-on) */
  hero.face = (cam, k = 0.6) => { group.rotation.y = Math.atan2(cam.position.x - group.position.x, cam.position.z - group.position.z) * k; };
  /**
   * Walks the hero up to a thing, so that a hand of normal length really lands on it: hero.stepTo('L', point, cam).
   *   at: where the hand is from the shoulder, in design units (default out to the side; 360 is the longest arm);  y: height of the floor there.
   * The card is put through the point, so the hand meets it from any camera. Then handTo: { L: point } for as long as the point stays near.
   */
  hero.stepTo = (side, p, cam, { at = [side === 'L' ? -170 : 170, 0], y = 0, turn = 0.5, front = 0.012 } = {}) => { const sh = side === 'L' ? 200 : 400, G = group.position, n = new THREE.Vector3(); group.visible = true; G.set(p[0], y, p[2]); const b = hero.body; hero.body = null;
    for (let i = 0; i < 4; i++) { hero.face(cam, turn); group.updateMatrixWorld(true); n.set(Math.sin(group.rotation.y), 0, Math.cos(group.rotation.y)); const x = hero.w2d(p, true)[0], q = group.worldToLocal(new THREE.Vector3(...p)), dx = (x - sh - at[0]) / 1000 * height * (BUILD[build ?? 'normal'] ?? BUILD.normal)[0]; G.x += Math.cos(group.rotation.y) * dx + n.x * (q.z + height * front); G.z += -Math.sin(group.rotation.y) * dx + n.z * (q.z + height * front); }
    hero.body = b; group.updateMatrixWorld(true); return G.toArray(); };
  /** squash & stretch on impacts: s>0 squash */
  hero.squash = (s) => group.scale.set(1 + s, 1 - s, 1);
  return hero;
}
/** linear blend of two arm poses {L:[[x,y],[x,y]], R:[...]} */
export const armMix = (a, b, k) => ({ L: a.L.map((p, i) => p.map((v, j) => v + (b.L[i][j] - v) * k)), R: a.R.map((p, i) => p.map((v, j) => v + (b.R[i][j] - v) * k)) });
/** arm reaching a design-space hand point H from shoulder (400,490) right / (200,490) left, elbow bent outward */
export function reach(H, side = 'R', bend = [45, 35]) { const sh = side === 'R' ? [400, 490] : [200, 490]; const bx = side === 'R' ? bend[0] : -bend[0];
  const el = [sh[0] + (H[0] - sh[0]) * 0.5 + bx, sh[1] + (H[1] - sh[1]) * 0.5 + bend[1]]; return [[el[0] - sh[0], el[1] - sh[1] - 75], [H[0] - sh[0], H[1] - sh[1]]]; }
export const ARMS = {
  rest: { L: [[-24, 10], [-46, 176]], R: [[24, 10], [46, 176]] },
  hold: { L: [[40, 10], [120, 60]], R: [[-40, 10], [-110, 60]] },        // both hands at the chest
  up: { L: [[-60, -30], [-10, -10]], R: [[90, -60], [150, -40]] },          // right hand raised to the side
  point: { L: [[-60, -30], [-10, -10]], R: [[110, -90], [230, -170]] },     // right arm points up-right
  shrug: { L: [[-90, -20], [-150, -90]], R: [[90, -20], [150, -90]] },
  cheer: { L: [[-60, -120], [-90, -300]], R: [[60, -120], [90, -300]] },
  droop: { L: [[-30, 10], [-50, 178]], R: [[30, 10], [50, 178]] },
  chin: { L: [[-30, 10], [-46, 176]], R: [[60, 30], [-62, -66]] },     // hand to chin (thinking)
  cross: { L: [[40, 80], [170, 70]], R: [[-40, 90], [-160, 60]] },          // arms folded over the chest
  hips: { L: [[-110, 0], [-20, 190]], R: [[110, 0], [20, 190]] },           // fists on the hips
  belly: { L: [[-70, 40], [66, 128]], R: [[70, 40], [-66, 128]] },          // both hands on the stomach
  mouth: { L: [[-70, 30], [92, -100]], R: [[70, 30], [-92, -100]] },        // a hand over the mouth
  offer: { L: [[-60, 60], [-130, 30]], R: [[60, 60], [130, 30]] },          // hand held out, palm up
};

// hand shape (and the way its fingers point) that goes with an arm pose, used when the pose does not name one
const HANDS = new Map([[ARMS.point.R, 'point'], [ARMS.shrug.L, 'open'], [ARMS.shrug.R, 'open'], [ARMS.cheer.L, 'fist'], [ARMS.cheer.R, 'fist'], [ARMS.up.R, 'open'], [ARMS.chin.R, 'point'], [ARMS.cross.L, 'flat'], [ARMS.hips.L, 'fist'], [ARMS.hips.R, 'fist'], [ARMS.belly.L, 'flat'], [ARMS.belly.R, 'flat'], [ARMS.mouth.L, 'flat'], [ARMS.mouth.R, 'flat'], [ARMS.offer.L, 'cup'], [ARMS.offer.R, 'cup']]);
const ANGS = new Map([[ARMS.hips.L, 0.5], [ARMS.hips.R, 2.64], [ARMS.chin.R, -2.0], [ARMS.mouth.L, -0.9], [ARMS.mouth.R, -2.24], [ARMS.offer.L, -1.9], [ARMS.offer.R, -1.24], [ARMS.shrug.L, -2.3], [ARMS.shrug.R, -0.85]]);

/** Whole poses: arms, hands and face together. Use in act() keys or spread into life(): { ...POSE.hips, talk: [0, 2] } */
export const POSE = {
  rest: { armL: ARMS.rest.L, armR: ARMS.rest.R },
  hips: { armL: ARMS.hips.L, armR: ARMS.hips.R },
  idea: { armL: ARMS.rest.L, armR: [[70, -20], [150, -150]], handR: 'point', handAngR: -1.45, browUp: 16, mouth: 'grin' },
  shush: { armL: ARMS.rest.L, armR: [[60, 40], [-96, -100]], handR: 'point', handAngR: -1.52, mouth: 'o', lids: 0.85, body: { x: 0, y: 14, rot: 0.04 } },
  think: { armL: [[-60, 60], [110, 120]], handL: 'flat', armR: ARMS.chin.R, look: [0.5, -0.7], mouth: 'skew', browR: 20, tilt: 0.08 },
  facepalm: { armL: ARMS.rest.L, armR: [[100, 0], [-66, -226]], handR: 'flat', handAngR: -2.2, eyeShape: 'closed', mouth: 'frown', tilt: 0.12, body: { x: 0, y: 8, rot: 0.05 } },
  shrug: { armL: ARMS.shrug.L, armR: ARMS.shrug.R, mouth: 'pout', browUp: 18, tilt: 0.1 },
  thumb: { armL: ARMS.rest.L, armR: [[70, 30], [110, -20]], handR: 'thumb', mouth: 'grin' },
  wink: { armL: ARMS.hips.L, armR: [[70, 30], [110, -20]], handR: 'thumb', eyeShape: [null, 'happy'], mouth: 'smirk' },
  stop: { armL: ARMS.rest.L, armR: [[80, -20], [140, -60]], handR: 'flat', handAngR: -1.5, brows: [1, 1], mouth: 'flat' },
  angry: { armL: ARMS.hips.L, armR: ARMS.hips.R, brows: [1, 1], mouth: 'grit', vein: true, lidLow: 0.3 },
  smug: { armL: ARMS.cross.L, armR: ARMS.cross.R, lids: 0.95, mouth: 'smirk', browR: 22, turn: 0.2 },
  scared: { armL: [[-40, 60], [70, 20]], armR: [[40, 60], [-70, 20]], handL: 'claw', handR: 'claw', handAngL: -1.2, handAngR: -1.94, mouth: 'wobble', pupil: 11, brows: [-1, -1], sweat: true, body: { x: 0, y: 26, rot: 0 } },
  shock: { armL: ARMS.mouth.L, armR: [[90, 0], [150, 40]], handR: 'open', mouth: 'shock', pupil: 10, eyeR: 70, browUp: 30, body: { x: 0, y: 0, rot: -0.07 } },
  beg: { armL: [[-60, 60], [86, 10]], armR: [[60, 60], [-86, 10]], handL: 'flat', handR: 'flat', handAngL: -1.35, handAngR: -1.79, brows: [-1, -1], mouth: 'wobble', body: { x: 0, y: 40, rot: 0 } },
  sit: { armL: [[-40, 60], [10, 190]], armR: [[40, 60], [-10, 190]], handL: 'flat', handR: 'flat', body: { x: 0, y: 92, rot: 0 }, feet: { L: [-26, 0, 0], R: [26, 0, 0] } },
};

/**
 * Poses over time, so a hero moves from one to the next instead of jumping: keys = [[t0, pose], [t1, pose], ...].
 * Arms, look, brows, tilt, lean blend over `dur` with a small wind-up before and an overshoot after; mouth, hands and
 * talk/laugh ranges switch. Use inside life():   life(hero, t, act(t, [[0, { armR: ARMS.rest.R }], [0.8, { armR: ARMS.point.R, talk: [0.8, 2] }]]))
 */
export function act(t, keys, dur = 0.34) {
  let i = 0; while (i + 1 < keys.length && t >= keys[i + 1][0] - 0.08) i++;
  const own = (p) => { const o = { ...p }; for (const s of ['L', 'R']) { o['hand' + s] ??= HANDS.get(p['arm' + s]); if (o['handAng' + s] === undefined) { const a = ANGS.get(p['arm' + s]); if (a !== undefined) o['handAng' + s] = a; } } return o; };
  const cur = own(keys[i][1]); if (!i) return cur; const prev = act(keys[i][0] - 0.09, keys.slice(0, i), dur), U = (t - keys[i][0] + 0.08) / dur; if (U >= 1.9) return cur;
  // the eyes lead, then the body, then the arms, the fingers last: nothing on a living body moves all at once
  const LAG = { look: -0.16, lids: -0.16, brows: -0.1, browL: -0.1, browR: -0.1, browUp: -0.1, turn: -0.06, body: 0, lean: 0, feet: 0, tilt: 0.08, armL: 0.14, armR: 0.14 };
  const ease = (n) => { const u = U - (LAG[n] ?? 0); return u <= 0 ? 0 : u < 0.22 ? -0.08 * Math.sin(u / 0.22 * Math.PI) : u < 1 ? (() => { const v = (u - 0.22) / 0.78, c = 1.5; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); })() : 1; };   // wind-up, then ease out past the pose
  const mix = (a, b, k) => Array.isArray(b) ? b.map((v, j) => mix(a?.[j] ?? 0, v, k)) : typeof b === 'object' && b ? Object.fromEntries(Object.entries(b).map(([n, v]) => [n, mix(a?.[n] ?? (Array.isArray(v) ? [0, 0, 0] : 0), v, k)])) : a + (b - a) * k, out = { ...cur };
  const D = { armL: ARMS.rest.L, armR: ARMS.rest.R, look: [0, 0], brows: [0, 0], browL: 0, browR: 0, browUp: 0, tilt: 0, lean: 0, turn: 0, lids: 0, body: { x: 0, y: 0, rot: 0 }, feet: { L: [0, 0, 0], R: [0, 0, 0] } };
  for (const [n, d] of Object.entries(D)) if (cur[n] !== undefined || prev[n] !== undefined) { const k = ease(n); out[n] = mix(prev[n] ?? d, cur[n] ?? d, k);
    if (n === 'armL' || n === 'armR') { const p = (prev[n] ?? d)[1], q = (cur[n] ?? d)[1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), w = Math.sin(Math.min(1, Math.max(0, k)) * Math.PI) * l * 0.16; if (l > 30) { out[n][1] = [out[n][1][0] + (n === 'armL' ? -w : w), out[n][1][1] - w * 0.3]; } } }   // hands travel on arcs
  const kh = Math.min(1, Math.max(0, (U - 0.36) / 0.5)), ka = Math.min(1, Math.max(0, ease('armR')));
  for (const s of ['L', 'R']) { const h = 'hand' + s, a = 'handAng' + s, ph = prev[h]?.b ?? prev[h] ?? 'ball', ch = cur[h]?.b ?? cur[h] ?? 'ball'; out[h] = ph === ch || kh >= 1 ? ch : { a: ph, b: ch, k: kh };
    const pa = prev[a]?.b ?? prev[a], ca = cur[a]?.b ?? cur[a]; if (pa !== ca) out[a] = { a: pa, b: ca, k: ka }; else out[a] = ca; }
  return out;
}

/** walk from p0 to p1 over k 0..1: places the hero and returns the gait for life(). The planted foot goes back exactly as
 *  fast as the hero goes forward, so it never slides. gait: 'run' for a run (use about twice the stride). */
export function walkTo(hero, k, p0, p1, { gait, stride = (hero.stride ?? 0.6) * (gait === 'run' ? 1.6 : 1), ease = (x) => x } = {}) {
  const e = ease(Math.min(1, Math.max(0, k))), d = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]), n = Math.max(1, Math.round(d / stride)), ph = e * n * Math.PI + Math.PI / 2;   // whole steps, starting and ending with the feet together
  hero.group.position.set(...p0.map((v, i) => v + (p1[i] - v) * e)); if (hero.shadow) hero.shadow.position.set(hero.group.position.x, hero.shadow.position.y, hero.group.position.z + 0.02);
  return e <= 0 || e >= 1 ? {} : { walk: ph, walkDir: Math.sign(p1[0] - p0[0]) || 1, gait, stepAmp: Math.min(1, (d / n) / stride) * Math.min(1, e * n * 2, (1 - e) * n * 2) };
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
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ARM = 355;   // the longest an arm gets, design units from the shoulder
/** a point on a table in front of the card: where the card has to show the hand so that the camera sees it lying there */
function overAt(hero, p, q, i) { const cam = globalThis.__film?.cam, G = hero.group; G.updateWorldMatrix(true, true); const a = G.worldToLocal(new THREE.Vector3(...p)); if (!cam) { q['over' + i + 'z'] = Math.max(0.03, a.z + 0.03); return p; } const c = G.worldToLocal(cam.position.clone()), fall = Math.max(0.06, (c.y - a.y) / Math.max(0.1, c.z - a.z));   // the lower half of the hand would dip under the table top: the card comes nearer to the camera until it is all above it
  q['over' + i + 'z'] = Math.min(c.z * 0.75, Math.max(0.03, a.z) + hero.height * 0.075 / fall); const k = c.z / Math.max(0.1, c.z - a.z); return G.localToWorld(new THREE.Vector3(c.x + (a.x - c.x) * k, c.y + (a.y - c.y) * k, 0)).toArray(); }
export function life(hero, t, p = {}) {
  const ph = hero.seed, e = p.energy ?? 1, inR = (r, T = t) => r && T >= r[0] && T < r[1], talking = inR(p.talk), laughing = inR(p.laugh), walk = p.walk !== undefined, run = p.gait === 'run', dir = p.walkDir ?? 1;
  const q = { ...p }, vm = p.lips === false ? null : voiceMouth();
  hero.aims = {}; for (const i of ['L', 'R']) { const to = p.handTo?.[i]; if (to) hero.aims[i] = Array.isArray(to) ? { p: to, k: 1 } : { k: 1, ...to }; }   // for audit.js
  // the body leans and bobs over planted feet (the card itself stays upright)
  const rotAt = (T) => { let r = wob(T, 0.9, ph) * 0.022 * e; if (inR(p.laugh, T)) r += -0.07 + Math.sin((T - p.laugh[0]) * 7.5) * 0.04; if (inR(p.talk, T)) r += Math.sin((T - p.talk[0]) * 2.7 + ph) * 0.026 * e; return r; };
  const b = { x: 0, y: 0, rot: 0, ...(p.body || {}) }; let rot = rotAt(t) + (p.lean ?? 0) + b.rot, y = b.y + 2.5 + Math.sin(t * 2.2 + ph) * 2.5, x = b.x + wob(t, 0.6, ph + 1) * 4 * e;
  if (laughing) y += 10 + Math.abs(Math.sin((t - p.laugh[0]) * 15)) * 13; if (talking) y += (vm ? vm.open * 7 : Math.abs(Math.sin((t - p.talk[0]) * 6)) * 5);
  if (walk) { const u = (((p.walk % Math.PI) + Math.PI) % Math.PI) / Math.PI, am = p.stepAmp ?? 1; y += run ? (18 - Math.sin(u * Math.PI) * 40) * am : (Math.pow(2 * u - 1, 2) * 26 - 3) * am; rot += dir * (run ? 0.2 : 0.055) * am + Math.sin(p.walk) * 0.02; x += Math.sin(p.walk) * 4; q.step = p.walk; q.stepDir = dir; q.turn = (p.turn ?? 0) + dir * 0.5; }
  q.body = { x, y, rot }; hero.group.scale.setScalar(p.ride ?? 1); hero.group.rotation.z = p.roll ?? 0; hero.mesh.position.y = (p.hop ?? 0); hero.body = q.body;
  if (p.hop) { const k = cl(p.hop / 0.15); q.feet = { L: [-8, -34 * k, 0.3 * k], R: [8, -34 * k, -0.3 * k], ...(p.feet || {}) }; q.body.y += -8 * k; }
  // hair, tie, scarf and laces come after the body
  q.sway = cl((rotAt(t - 0.14) - rotAt(t)) * 4 + (walk ? -dir * (run ? 0.3 : 0.1) + Math.sin(p.walk * 2) * 0.05 : 0) + wob(t, 1.7, ph) * 0.03 * e + (p.sway ?? 0) - rot * 0.8, -0.5, 0.5);
  // eyes and head: lookTo follows a point in the world
  let lk = p.look ?? [0, 0]; if (p.lookTo) { const [hx, hy] = hero.w2d(p.lookTo), dx = (hx - 300) / 320, dy = (hy - 250) / 320, m = Math.max(1, Math.hypot(dx, dy)); lk = [dx / m, dy / m]; q.turn = (q.turn ?? 0) + cl(dx, -1, 1) * 0.55; q.nod = cl(dy, -1, 1) * 0.5; }
  q.tilt = (p.tilt ?? 0) - rot * 0.35 + wob(t, 1.3, ph + 2) * 0.05 * e + (talking ? Math.sin((t - p.talk[0]) * 5.5) * 0.045 : 0) + (laughing ? -0.1 + Math.sin((t - p.laugh[0]) * 15) * 0.05 : 0);
  q.turn = (q.turn ?? 0) + wob(t, 0.55, ph + 4) * 0.22 * e;
  q.nod = (q.nod ?? 0) + (p.nod ?? 0) + (talking ? (vm ? vm.open * 0.5 : Math.abs(Math.sin((t - p.talk[0]) * 6.5)) * 0.5) : laughing ? Math.abs(Math.sin((t - p.laugh[0]) * 15)) : 0);
  // eyes dart every ~1.2 s and blink, now and then twice
  const k = Math.floor(t / 1.2 + ph), dart = [(hsh(k) - 0.5) * 0.5, (hsh(k + 9) - 0.5) * 0.3], dk = p.lookTo ? 0.3 : 1; q.look = [lk[0] + dart[0] * e * dk, lk[1] + dart[1] * e * dk];
  const bt = t + ph, bn = Math.floor(bt / 3.1), bk = bt % 3.1, shut = (z) => z >= 0 && z < 0.17 ? Math.sin(z / 0.17 * Math.PI) * 2.1 : 0; q.lids = Math.max(p.lids ?? 0, Math.min(2, shut(bk) + (hsh(bn) > 0.7 ? shut(bk - 0.24) : 0)));
  q.brows = p.brows ?? [0, 0]; q.browUp = (p.browUp ?? 0) + (talking ? Math.abs(Math.sin((t - p.talk[0]) * 4.3)) * 12 : 0) + (shut(bk) ? -4 : 0);
  if (talking) { q.mouth = 'talk'; if (vm) { q.open = vm.open; q.wide = vm.wide; q.browUp += vm.open > 0.75 ? (vm.open - 0.75) * 24 : 0; } else { q.open = Math.abs(Math.sin((t - p.talk[0]) * 13 + Math.sin(t * 5) * 2)); q.wide = Math.sin((t - p.talk[0]) * 5.3) * 0.8; } }
  if (laughing) { q.mouth = 'laugh'; q.eyeShape = 'happy'; q.open = Math.abs(Math.sin((t - p.laugh[0]) * 15)); q.lids = 0; }
  // what is held weighs something: knees and back give, the free arm balances, the breath is heavier (film({ alive: true }))
  if (hero.alive && p.heft !== false) { const [l, r] = ['L', 'R'].map(i => hero.held[i]?.obj.userData.kg ?? 0), both = l && hero.held.L.load, kg = Math.max(l, r), w = cl(Math.log(kg / 0.5) / Math.log(60)); if (w > 0.2) { const s = both ? 0 : l > r ? -1 : 1, br = Math.sin(t * (2.6 + 2.4 * w) + ph); q.body.y += 20 * w + br * 4 * w + (walk ? Math.abs(Math.cos(p.walk)) * 16 * w : 0); q.body.rot += -s * 0.1 * w + (both && walk ? -dir * 0.05 * w : 0); q.body.x += -s * 14 * w; q.nod += br * 0.12 * w; if (both && !walk && !p.feet) q.feet = { L: [-22 * w, 0, 0], R: [22 * w, 0, 0] }; if (w > 0.7) { if (p.sweat === undefined) q.sweat = true; if (!talking && p.mouth === undefined) q.mouth = 'grit'; q.body.x += Math.sin(t * 43) * 1.6 * (w - 0.5); }
    if (!both && !p['arm' + (s > 0 ? 'L' : 'R')] && !walk) p = { ...p, ['arm' + (s > 0 ? 'L' : 'R')]: [[-s * (40 + 40 * w), 0], [-s * (60 + 90 * w), 150 - 60 * w]] }; } }
  if (p.mouth === 'chew' && q.open === undefined) q.open = t * 2.2 % 1;
  // arms: gestures on the beat of the speech, a drift otherwise, a swing against the legs when walking
  const g = talking ? 1 : 0.25 * e, ga = t * 2.6 + ph, mv = (arm, s) => arm.map((pt, i) => [pt[0] + Math.sin(ga + i + s) * 13 * g * (i + 1) / 2, pt[1] + Math.cos(ga * 1.3 + i + s) * 13 * g * (i + 1) / 2 - (talking && vm && i ? vm.open * 22 : 0)]);
  const am = p.stepAmp ?? 1, sw = (s) => { const a = Math.cos(p.walk - (s * dir > 0 ? 0.5 : 0)) * am;   // walk: both arms swing with the shoulders, the far one a little late; run: bent elbows, fists pumping in turn
    if (run) return [[s * 46 - dir * 20, 44], [s * 4 + dir * (46 + a * s * 34), 60 - a * s * dir * 74]]; return [[s * 20 - dir * a * 12, 10], [s * 20 + a * dir * 62 + dir * 8, 172 - Math.max(0, a) * 34]]; };
  const aL = p.armL ?? (walk ? sw(-1) : ARMS.rest.L), aR = p.armR ?? (walk ? sw(1) : ARMS.rest.R), still = (i) => p.handTo?.[i] || p.steady;
  q.armL = still('L') ? aL : mv(aL, 0); q.armR = still('R') ? aR : mv(aR, 2);
  // an arm does not stretch: a hand that cannot get there stops, and the audit says so
  for (const i of ['L', 'R']) { const to = p.handTo?.[i]; if (!to) continue; const P = Array.isArray(to) ? { p: to, k: 1 } : to, H = hero.w2d(P.over ? overAt(hero, P.p, q, i) : P.p, true), s = i === 'L' ? 200 : 400, D = Math.hypot(H[0] - s, H[1] - 490), M = P.stretch ? 9999 : ARM; if (D > M) { H[0] = s + (H[0] - s) * M / D; H[1] = 490 + (H[1] - 490) * M / D; hero.aims[i].short = D - M; } const A = reach(H, i, P.bend), K = P.k ?? 1; q['arm' + i] = (i === 'L' ? aL : aR).map((pt, n) => pt.map((v, j) => v + (A[n][j] - v) * K)); }
  const auto = (i, s) => p['hand' + i] ?? HANDS.get(p['arm' + i]) ?? (run ? 'fist' : talking && Math.sin(t * 1.7 + ph + s) > 0.35 ? 'open' : 'ball'); q.handL = auto('L', 0); q.handR = auto('R', 2);
  for (const i of ['L', 'R']) if (q['handAng' + i] === undefined) { const a = ANGS.get(p['arm' + i]); if (a !== undefined) q['handAng' + i] = a; }
  for (const n of ['talk', 'laugh', 'energy', 'lean', 'walk', 'walkDir', 'lips', 'handTo', 'lookTo', 'hop', 'roll', 'steady', 'heft']) delete q[n];
  return q;
}

/**
 * Small pieces of acting: MOVES.name(seconds since it began, options) -> a pose for life(), so
 *   hero.draw(life(hero, lt, { ...MOVES.cough(lt - 0.4), lookTo: p }))
 * They loop or settle by themselves; combine with talk, lookTo, turn.
 */
const pulse = (t, f) => Math.abs(Math.sin(t * f)), sm = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const MOVES = {
  /** waves a raised hand from the elbow */
  wave: (t) => ({ ...act(t, [[-1, POSE.rest], [0, { armR: [[70, 10], [124, -150]], handR: 'open', handAngR: -1.5, mouth: 'grin', browUp: 10 }]]), ...(t > 0.3 ? { armR: [[70, 10], [124 + Math.sin(t * 13) * 24, -150 + Math.abs(Math.sin(t * 13)) * 6]], handAngR: -1.5 + Math.sin(t * 13 - 0.6) * 0.42 } : {}) }),
  /** slaps the dust off the palms, three times, and is done with it */
  dust: (t) => { const c = Math.max(0, t - 0.15), k = c < 1.05 ? Math.sin(c * 18) : 0; return { armL: [[-60, 60], [92, 60 + k * 26]], armR: [[60, 60], [-92, 60 - k * 26]], handL: 'flat', handR: 'flat', handAngL: -0.2 + k * 0.25, handAngR: 3.34 + k * 0.25, lids: 0.9, mouth: 'smirk', browL: 12, steady: true, body: { x: 0, y: 5 + pulse(c, 18) * 5, rot: 0 } }; },
  cough: (t) => { const c = Math.max(0, Math.sin(t * 9.5)) ** 2, big = Math.floor(t * 9.5 / 6.283) % 3 === 2 ? 0.2 : 1; return { armR: ARMS.mouth.R, armL: [[-70, 40], [66, 120]], handL: 'flat', handR: 'fist', handAngR: -2.1, eyeShape: c * big > 0.15 ? 'squeeze' : undefined, mouth: c * big > 0.15 ? 'o' : 'frown', tilt: 0.06 + c * big * 0.16, nod: c * big, body: { x: 0, y: 14 + c * big * 26, rot: 0.06 + c * big * 0.08 }, blush: 0.5, steady: true }; },
  /** laughs with both hands on the stomach, bending back and forth */
  belly: (t) => { const k = Math.sin(t * 3.2); return { armL: ARMS.belly.L, armR: ARMS.belly.R, laugh: [-9, 99], tears: t > 1.2 ? 0.5 : 0, lean: k * 0.1 - 0.02 }; },
  /** the feet go, the arms windmill; caught: balance comes back, otherwise ends on the floor */
  slip: (t, { caught = true, dir = 1 } = {}) => { const k = sm(0, 0.16, t) * (caught ? 1 - sm(0.75, 1.15, t) : 1), w = t * 17; return { armL: [[-90, -40], [-130 + Math.cos(w) * 46 * k, -60 + Math.sin(w) * 80 * k]], armR: [[90, -40], [130 + Math.cos(w + 2) * 46 * k, -60 + Math.sin(w + 2) * 80 * k]], handL: 'open', handR: 'open', mouth: k > 0.1 ? 'shock' : 'grit', pupil: 11, eyeR: 68, sweat: true, browUp: 24 * k, body: { x: -20 * dir * k, y: 34 * k, rot: -0.3 * dir * k }, feet: { [dir > 0 ? 'R' : 'L']: [100 * dir * k, -70 * k, -0.7 * dir * k], [dir > 0 ? 'L' : 'R']: [0, 0, 0] }, steady: true }; },
  /** gets under a load and pushes it over the head; k 0..1 = how far it is up */
  lift: (t, { k = sm(0, 1, t), shake = 1 } = {}) => { const s = Math.sin(t * 47) * 3 * shake; return { armL: [[-90, -60 * k], [-46, 40 - 440 * k + s]], armR: [[90, -60 * k], [46, 40 - 440 * k - s]], handL: 'flat', handR: 'flat', handAngL: -1.75, handAngR: -1.39, eyeShape: k < 0.85 ? 'squeeze' : undefined, mouth: 'grit', sweat: true, vein: true, brows: [1, 1], body: { x: s * 0.6, y: 96 - 76 * k, rot: 0 }, feet: { L: [-38, 0, 0], R: [38, 0, 0] }, overL: false, overR: false, steady: true, tilt: s * 0.004 }; },
  clap: (t) => { const k = pulse(t, 11); return { armL: [[-70, 50], [58 + k * 34, 10]], armR: [[70, 50], [-58 - k * 34, 10]], handL: 'flat', handR: 'flat', handAngL: -1.1, handAngR: -2.04, mouth: 'grin', eyeShape: 'happy', steady: true, body: { x: 0, y: k * 8, rot: 0 } }; },
  salute: (t) => act(t, [[-1, POSE.rest], [0, { armL: ARMS.rest.L, armR: [[120, -80], [26, -300]], handR: 'flat', handAngR: -2.6, overR: true, mouth: 'flat', brows: [0.5, 0.5] }]], 0.24),
  knock: (t) => { const k = Math.max(0, Math.sin(t * 12)); return { armR: [[80, -10], [128 + k * 26, -70]], handR: 'fist', handAngR: -0.9, body: { x: k * 5, y: 4, rot: 0.04 }, steady: true }; },
  /** leans into something heavy at the side and walks it on */
  push: (t, { dir = 1 } = {}) => { const k = Math.sin(t * 5), a = [[70, 20], [150, -10 + k * 5]], m = (p) => p.map(([x, y]) => [-x, y]), far = [[180, 30], [345, 0 + k * 5]]; return { ...(dir > 0 ? { armR: a, armL: far } : { armL: m(a), armR: m(far) }), handL: 'flat', handR: 'flat', handAngL: dir > 0 ? -0.5 : -2.64, handAngR: dir > 0 ? -0.5 : -2.64, mouth: 'grit', brows: [1, 1], sweat: true, turn: dir * 0.6, body: { x: dir * 22, y: 44 + k * 6, rot: dir * 0.3 }, feet: { L: [dir > 0 ? -110 : 0, 0, 0, dir], R: [dir > 0 ? 0 : 110, 0, 0, dir] }, steady: true }; },
  type: (t) => ({ armL: [[-60, 60], [66, 110 + Math.max(0, Math.sin(t * 23)) * 9]], armR: [[60, 60], [-66, 110 + Math.max(0, Math.sin(t * 23 + 2)) * 9]], handL: 'claw', handR: 'claw', handAngL: 0.5, handAngR: 2.64, look: [0, 0.6], lids: 0.4, mouth: 'flat', steady: true }),
  tremble: (t) => ({ ...POSE.scared, body: { x: Math.sin(t * 52) * 4, y: 28, rot: Math.sin(t * 47) * 0.012 }, tilt: Math.sin(t * 43) * 0.02, steady: true }),
  /** jumps for joy, over and over: crouch, air, landing */
  joy: (t, { hero, every = 0.62 } = {}) => { const u = (t / every) % 1, h = hero?.height ?? 2.35, air = u > 0.28 && u < 0.86 ? Math.sin((u - 0.28) / 0.58 * Math.PI) : 0, c = u < 0.28 ? Math.sin(u / 0.28 * Math.PI) : u > 0.86 ? Math.sin((u - 0.86) / 0.14 * Math.PI) * 0.8 : 0; return { armL: [[-60, -120], [-96, -290 + c * 130]], armR: [[60, -120], [96, -290 + c * 130]], handL: 'fist', handR: 'fist', mouth: 'laugh', open: 0.6, eyeShape: 'happy', hop: air * h * 0.12 + 1e-6, body: { x: 0, y: c * 56, rot: Math.sin(t * 5) * 0.04 }, steady: true }; },
  eat: (t) => { const c = (t % 1.5) / 1.5, k = sm(0, 0.25, c) * (1 - sm(0.42, 0.62, c)); return { armR: [[80, 60], [60 - 152 * k, 40 - 130 * k]], handAngR: -1.5 - 0.5 * k, handR: 'pinch', mouth: k > 0.75 ? 'shock' : 'chew', lids: 0.5, overR: true, steady: true }; },
  no: (t) => ({ turn: Math.sin(t * 11) * 0.6, lids: 1, mouth: 'flat', brows: [0.4, 0.4] }),
  yes: (t) => ({ nod: Math.sin(t * 10) * 1.1, mouth: 'smile' }),
};
