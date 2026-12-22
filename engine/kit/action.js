// Living actions: a blow with a wind-up, a load that is heavy, a body that answers. Nothing here starts or stops at once.
//   const HAM = grip(await model('sledgehammer_01'), { kg: 5 });        // kg: guessed from the size when it is not given
//   standFor(hero, HAM, [1, 0.8, 0], cam, { dir: 1 });                  // the hero stands where the head of the tool lands on the point
//   hero.draw(life(hero, t, strike(hero, HAM, lt, { at: [1, 0.8, 0], hitAt: 0.9 })));      // hero.hit = seconds since the contact: start dust, sound, the thing that breaks from it
//   heave(hero, BOX, lt)        crouch, grab, strain, up;   setDown(hero, BOX, lt)   the way back
//   throwIt(hero, BALL, lt, { to: [2, 0, 0], at: 0.7 })     catchIt(hero, BALL, lt, { from: [3, 2, 0], at: 0.8 })
//   jump(lt, { hero, high: 0.5 })    a crouch, the air, a landing that gives
//   plus(pose, react(lt - 1.2, { dir: 1, force: 1 }))       a push or a blow taken: the head goes first, then the body, the arms last
//   plus(pose, flinch(lt - 1.2))     a start at a noise
// All are pure functions of time. In a film({ alive: true }) life() also shows the weight of whatever is held, and the audit looks for blows without a wind-up, heavy things that fly up and shots where nobody does anything.
import { io, bounceY } from '../anim.js';
import { ARMS, reach } from './hero.js';
import { take, both, carry } from './grip.js';

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, L2 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), seg = (t, a, b) => cl((t - a) / Math.max(1e-4, b - a)), RAD = Math.PI / 180;
/** a spring let go at t = 0: rises to about 1, swings back, dies out */
export const spring = (t, f = 2.4, d = 6) => t <= 0 ? 0 : Math.exp(-d * t) * Math.sin(Math.PI * 2 * f * t) * 1.45;
/** how heavy a thing feels: 0 (a mug) .. 1 (30 kg) */
export const heft = (G) => cl(Math.log((typeof G === 'number' ? G : G?.kg ?? 1) / 0.5) / Math.log(60));
const unit = (hero) => 1000 / hero.height, sizeOf = (hero, G) => hero.height / 1.75 * unit(hero) / hero.scaleY;   // metres of the prop -> design units
const B0 = { x: 0, y: 0, rot: 0 }, mixB = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), rot: lerp(a.rot, b.rot, k) });
/** a point of the card -> the same point for a body that leans */
const toBody = (hero, p, b) => { const old = hero.body; hero.body = null; const w = hero.d2w(p[0], p[1], 0, true); hero.body = b; const q = hero.w2d(w, true); hero.body = old; return q; };
const onCard = (hero, p) => { const old = hero.body; hero.body = null; const q = hero.w2d(p, true); hero.body = old; return q; };

/** adds a reaction to any pose: bodies, heads and arms add up, a face of the reaction wins */
export function plus(p, q) { if (!q || q.idle) return p; const o = { ...p }, sum = (a, b) => ({ x: (a?.x ?? 0) + (b?.x ?? 0), y: (a?.y ?? 0) + (b?.y ?? 0), rot: (a?.rot ?? 0) + (b?.rot ?? 0) });
  for (const [k, v] of Object.entries(q)) { if (v === undefined || k === 'idle') continue; if (k === 'body') o.body = sum(p.body, v); else if (k === 'push') { for (const s of ['L', 'R']) { if (p.handTo?.[s]) continue; const a = p['arm' + s] ?? ARMS.rest[s]; o['arm' + s] = a.map((e, i) => [e[0] + v[s][i][0], e[1] + v[s][i][1]]); } } else if (k === 'feet') { o.feet = { ...(p.feet ?? {}) }; for (const s of ['L', 'R']) if (v[s]) { const f = p.feet?.[s] ?? [0, 0, 0]; o.feet[s] = f.map((x, i) => i < 3 ? x + (v[s][i] ?? 0) : x); } } else if (['tilt', 'turn', 'lean', 'nod', 'hop', 'sway'].includes(k)) o[k] = (p[k] ?? 0) + v; else o[k] = v; }
  return o; }

/** the times of a blow. A heavy thing takes longer to lift, hangs longer at the top and needs a longer way to get fast */
export function blow(G, hitAt) { const w = heft(G), wind = 0.3 + 0.36 * w, hang = 0.05 + 0.09 * w, swing = 0.15 + 0.04 * w, T = hitAt ?? wind + hang + swing; return { w, T, sw: T - swing, ha: T - swing - hang, wi: T - swing - hang - wind, end: T + 0.5 + 0.35 * w, back: T + 1.0 + 0.65 * w }; }
const two = (G, o) => o.two ?? (G.kind === 'stick' && heft(G) > 0.42);
/** where the hands are in the three moments of a blow (points of the card), and where the tool points (degrees) */
function plan(hero, G, o) { const d = o.dir ?? 1, T2 = two(G, o), u = sizeOf(hero, G), Lh = Math.max(40, G.y[1] * u * 0.9), half = Math.min(G.hw * u, Lh * 0.4) * 0.8;
  const guard = T2 ? [300 + d * 20, 655] : [300 + d * 195, 610], top = T2 ? [300 - d * 165, 455] : [300 + d * 215, 265], want = T2 ? [300 + d * 95, 610] : [300 + d * 235, 560];
  let hit = want, a1 = d > 0 ? -8 : 188; if (o.at) { let q = onCard(hero, o.at); for (let i = 0; i < 3; i++) { const p = [q[0], q[1] - half * Math.abs(Math.cos(a1 * RAD))]; a1 = Math.atan2(want[1] - p[1], p[0] - want[0]) / RAD; hit = [p[0] - Lh * Math.cos(a1 * RAD), p[1] + Lh * Math.sin(a1 * RAD)]; } if (d < 0 && a1 < 0) a1 += 360; }
  return { d, T2, guard, top, hit, a0: 90 - d * 42, aT: 90 + d * (T2 ? 26 : 40), a1, Lh, half, want }; }
/** puts the hero where the blow lands on the point `at`; the card goes through the point. y: height of the floor there */
export function standFor(hero, G, at, cam, { dir = 1, two: t2, turn = 0.35, y = 0 } = {}) { const g = hero.group; g.visible = true; g.position.set(at[0], y, at[2]); for (let i = 0; i < 4; i++) { hero.face(cam, turn); g.updateMatrixWorld(true); const P = plan(hero, G, { dir, two: t2, at }), q = onCard(hero, at), dy = P.want[1] - (q[1] - P.half), x = P.want[0] + dir * Math.sqrt(Math.max(0, P.Lh * P.Lh - dy * dy)), dx = (q[0] - x) / unit(hero); g.position.x += Math.cos(g.rotation.y) * dx; g.position.z -= Math.sin(g.rotation.y) * dx; } hero.face(cam, turn); g.updateMatrixWorld(true); return g.position.toArray(); }
/**
 * A blow with a hammer, an axe, a bat, a stamp: guard, wind-up away from the target, a short hang, an accelerating swing, a stop at the contact, the recoil, back to the guard.
 *   t: seconds;  at: world point that is hit;  hitAt: when it lands (put it on the word);  dir: 1 to the right of the picture, -1 to the left;  two: both hands (heavy tools by themselves);  every: repeat after so many seconds;  give: how far the target sinks under the blow, metres (a nail, a peg)
 * hero.hit = seconds since the contact (negative before it).
 */
export function strike(hero, G, t, o = {}) { const B = blow(G, o.hitAt), { w, T } = B, need = B.back - B.wi; if (o.every) { const P = Math.max(o.every, need); if (t > B.wi) t = B.wi + (t - B.wi) % P; } hero.hit = t - T;
  const P = plan(hero, G, o), { d } = P, u = io(seg(t, B.wi, B.ha)), s = Math.pow(seg(t, B.sw, T), 2), q = t - T - 0.06, rb = q > 0 ? Math.exp(-7 * q) * Math.abs(Math.sin(q * 11)) * (1 - 0.45 * w) : 0, r = io(seg(t, B.end, B.back));
  const dip = Math.sin(seg(t, B.wi, B.ha) * Math.PI) , bW = { x: -d * (16 + 22 * w), y: 12 + 22 * w, rot: -d * (0.1 + 0.08 * w) }, bH = { x: d * (22 + 16 * w), y: 24 + 30 * w, rot: d * (0.13 + 0.08 * w) };
  let b = mixB(mixB(mixB(B0, bW, u), bH, s), B0, r); const k = spring(t - T, 2.6, 6.5); b = { x: b.x - d * 8 * k * (1 - r), y: b.y + 20 * k * (0.6 + w) * (1 - r), rot: b.rot - d * 0.05 * k * (1 - r) };
  // the hands go over the shoulder on a bow, the tool turns late and catches up: that is what makes it heavy
  const over = (a, z, m, n) => { const v = 1 - n; return [0, 1].map(i => v * v * a[i] + 2 * v * n * m[i] + n * n * z[i]); };
  let h = u < 1 ? over(P.guard, P.top, [P.guard[0] - d * 60, P.guard[1] - 60], u) : P.top; if (s > 0) h = over(P.top, P.hit, [300 + d * 70, P.T2 ? 330 : 170], s); if (r > 0) h = over(P.hit, P.guard, [P.hit[0], P.guard[1] - 70], r);
  let a = lerp(P.a0, P.aT, io(seg(t, B.wi + 0.05 + 0.08 * w, B.ha + 0.02))); if (t > B.ha) a = P.aT + d * (6 + 8 * w) * Math.sin(seg(t, B.ha, B.sw) * Math.PI / 2) * (1 - s); if (s > 0) a = lerp(a, P.a1, Math.pow(s, 1.25)); a += d * 26 * rb * (1 - r); h = [h[0], h[1] - 34 * rb * (1 - r) + (o.give ?? 0) * unit(hero) * cl((t - T) * 14) * (1 - r)]; if (r > 0) a = lerp(a, P.a0, r);
  const F = d > 0 ? 'R' : 'L', lift = u * (1 - seg(t, B.sw, B.sw + (T - B.sw) * 0.7)) * (1 - r) * (w > 0.2 ? 1 : 0.5), feet = { [F]: [d * 34 * Math.max(s, u * 0.25) * (1 - r), -30 * lift - 16 * Math.sin(r * Math.PI), 0] };
  const pose = { steady: true, heft: false, body: b, feet, brows: [0.9 * (1 - r), 0.9 * (1 - r)], mouth: r > 0.5 ? 'flat' : u > 0.1 ? 'grit' : 'flat', eyeShape: t > T - 0.02 && t < T + 0.13 ? 'squeeze' : undefined, tilt: d * (-0.06 * u * (1 - s) + 0.1 * s * (1 - r)) + d * 0.09 * spring(t - T, 3.2, 8), sweat: w > 0.6 && u > 0.5, lookTo: o.at };
  const p = toBody(hero, h, b); if (P.T2) both(hero, G, { at: p, dir: a, gap: 0.15 - 0.03 * u, top: F }); else { take(hero, F, G, { dir: a }); pose['arm' + F] = reach(p, F, [40, -10]); const O = F === 'R' ? 'L' : 'R', e = -d; pose['arm' + O] = [[e * lerp(30, 70, u), 20], [e * lerp(46, lerp(-40, 150, s), u * (1 - r)), lerp(170, lerp(20, 110, s), u * (1 - r))]]; }
  return pose; }

/** the hands go down to a thing at the feet, take it, the body strains, and only then does it come up; heavy = slowly. to: where it ends, design units */
export function heave(hero, G, t, { to = [300, 640], w = heft(G) } = {}) { const T = heave.times(G, w); return hoist(hero, G, { grab: io(seg(t, 0, T.grab)), pull: seg(t, T.grab, T.up), up: seg(t, T.up, T.top), after: t - T.top, t, to, w }); }
heave.times = (G, w = heft(G)) => { const grab = 0.36, up = grab + 0.06 + 0.42 * w; return { grab, up, top: up + 0.34 + 0.8 * w }; };
/** puts it down again: heavy things come down fast at the end and the knees give. from: where it is carried */
export function setDown(hero, G, t, { from = [300, 640], w = heft(G) } = {}) { const T = setDown.times(G, w), k = seg(t, 0, T.down); return hoist(hero, G, { grab: 1 - io(seg(t, T.down + 0.12, T.free)), pull: 0, up: 1 - Math.pow(k, 1.4 + 0.5 * w) * (1 + 0.0 * k), after: -1, t, to: from, w, thud: t - T.down }); }
setDown.times = (G, w = heft(G)) => { const down = 0.42 + 0.3 * w; return { down, free: down + 0.5 }; };
function hoist(hero, G, { grab, pull, up, after, t, to, w, thud = -1 }) { const u = sizeOf(hero, G), yF = 966 + G.y[0] * u, C = cl(yF - 760, 30, 118), e = io(up), late = io(cl(up * 1.25 - 0.25)), sh = Math.sin(t * 46) * 2.6 * w * Math.max(pull > 0 && pull < 1 ? 1 : 0, up > 0 && up < 1 ? 1 - up * 0.6 : 0), g = spring(after, 1.9, 5) * (0.4 + w), d = spring(thud, 2.4, 7) * (0.4 + w);
  const y = Math.max(0, lerp(0, C, grab) * (1 - e) + Math.sin(pull * Math.PI) * 14 * w - Math.sin(up * Math.PI) * 6) + (4 + 22 * w) * e * grab + 16 * g + 16 * Math.max(0, d), at = [lerp(300, to[0], late) + sh, lerp(yF, to[1], late) + 20 * g];
  const body = { x: sh * 0.5, y, rot: Math.sin(up * Math.PI) * 0.03 * w }, wide = 20 + 22 * w, strain = pull > 0 && up < 0.75 ? 1 : 0;
  carry(hero, G, { at, abs: true, k: grab }); return { steady: true, heft: false, body, feet: { L: [-wide * Math.max(grab, e), 0, 0], R: [wide * Math.max(grab, e), 0, 0] }, look: [0, lerp(0.7, 0.15, e)], nod: 0.5 * grab * (1 - e), mouth: w > 0.45 && grab > 0.95 && up < 1 ? 'grit' : 'flat', eyeShape: strain && w > 0.55 && pull < 1 ? 'squeeze' : undefined, brows: strain ? [0.8 * w, 0.8 * w] : [0, 0], sweat: w > 0.6 && (strain > 0 || e > 0.3), blush: w > 0.6 && strain ? 0.4 : undefined, tilt: sh * 0.004 }; }

const G9 = 9.8;
/** flight from a to b in time T under gravity g (metres of the scene) */
export const flight = (a, b, T, g) => (t) => { const k = t / T; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + 0.5 * g * t * (T - t), lerp(a[2], b[2], k)]; };
const loose = (hero, G, p, rz) => { for (const s of ['L', 'R']) if (hero.held[s]?.obj === G.g) hero.drop(s); hero.loose = G.g; const P = hero.outside ?? hero.group.parent; if (G.g.parent !== P) P.add(G.g); G.g.scale.setScalar(hero.height / 1.75); G.g.position.set(...p); G.g.rotation.set(0, 0, rz); G.g.visible = true; };
/** throws a thing: the arm goes back, the body follows the throw, the thing flies on a real curve, turns, bounces and lies. at: the moment it leaves the hand;  to: where it lands (floor height);  high: the top of the curve over the hand;  spin: turns. hero.hit = seconds since it landed */
export function throwIt(hero, G, t, { to, at = 0.75, dir = 1, high = 0.35, spin = 1, side = dir > 0 ? 'R' : 'L' } = {}) { const w = heft(G), g = G9 * hero.height / 1.75, w0 = 0.34 + 0.3 * w, u = io(seg(t, at - 0.16 - w0, at - 0.16)), s = Math.pow(seg(t, at - 0.16, at), 1.9), f = io(seg(t, at, at + 0.22)), r = io(seg(t, at + 0.35, at + 0.95));
  const bw = { x: -dir * (24 + 16 * w), y: 18 + 20 * w, rot: -dir * (0.12 + 0.08 * w) }, bt = { x: dir * 30, y: 10, rot: dir * (0.14 + 0.05 * w) }, body = mixB(mixB(mixB(B0, bw, u), bt, s), B0, r), sh = side === 'R' ? 400 : 200, pr = [300 + dir * 190, 600], pb = [sh + dir * 60, 700], pt = [sh + dir * 235, 400], pf = [sh + dir * 160, 560];
  let h = L2(pr, pb, u); h = [h[0] - dir * 60 * Math.sin(u * Math.PI / 2) * (1 - s), h[1]]; if (s > 0) h = [lerp(pb[0] - dir * 60, pt[0], s), lerp(pb[1], pt[1], s) + 40 * Math.sin(s * Math.PI)]; if (f > 0) h = L2(pt, pf, f); if (r > 0) h = L2(pf, [sh + dir * 40, 665], r);
  const O = side === 'R' ? 'L' : 'R', F = dir > 0 ? 'R' : 'L', pose = { steady: true, heft: false, body, feet: { [F]: [dir * 40 * Math.max(s, 0) * (1 - r), -28 * u * (1 - seg(t, at - 0.16, at - 0.03)) - 12 * Math.sin(r * Math.PI), 0] }, ['arm' + side]: reach(h, side, [30, 10]), ['arm' + O]: ARMS.rest[O].map((e, i) => L2(e, [[-dir * 60, 10], [-dir * 150, 20]][i], u * (1 - s))), mouth: u > 0.2 && t < at + 0.1 ? 'grit' : 'o', brows: t < at ? [0.7, 0.7] : [0, 0], tilt: dir * (-0.05 * u + 0.12 * s) * (1 - r) };
  const from = () => { const old = hero.body; hero.body = bt; const p = hero.d2w(pt[0], pt[1], 0.06, true); hero.body = old; return p; };
  if (t < at) { if (G.kind === 'box') carry(hero, G, { at: [h[0], h[1]] }); else take(hero, side, G, {}); pose.lookTo = to; hero.hit = -1; } else { const a = from(), k = hero.height / 1.75, end = [to[0], to[1] - G.y[0] * k, to[2]], top = Math.max(high * hero.height / 2, end[1] - a[1] + 0.05), T = Math.sqrt(2 * top / g) + Math.sqrt(2 * (top + a[1] - end[1]) / g), v = Math.sqrt(2 * g * top), q = t - at;
    // the way up and down has its own times: height by the speed at the hand, the rest evenly
    const land = q - T, p = land < 0 ? [lerp(a[0], end[0], q / T), a[1] + v * q - 0.5 * g * q * q, lerp(a[2], end[2], q / T)] : [end[0] + dir * 0.22 * (1 - w) * (1 - Math.exp(-3 * land)) * k, bounceY(land + Math.sqrt(2 * 0.12 * (1 - 0.8 * w) / G9), end[1] + 0.12 * (1 - 0.8 * w), end[1], 0.4), end[2]];
    loose(hero, G, p, -dir * Math.PI * 2 * spin * Math.min(1, q / T)); hero.hit = land; if (t < at + T + 0.3) { pose.lookTo = p; pose['hand' + side] = 'open'; } else pose.lookTo = p; }
  return pose; }
/** catches a thing with both hands: the eyes see it come, the hands go to meet it, the arms and the knees give as much as it weighs. at: the moment of the catch. hero.hit = seconds since the catch */
export function catchIt(hero, G, t, { from, at = 0.8, high = 0.5, spin = 1, to = [300, 600] } = {}) { const w = heft(G), g = G9 * hero.height / 1.75, ready = io(seg(t, at - 0.42, at - 0.06)), q = t - at, give = spring(q, 1.5 - 0.4 * w, 4.2) * (0.35 + 0.9 * w), body = { x: 0, y: 18 * ready + 60 * Math.max(-0.2, give) + 14 * w * io(seg(q, 0, 0.4)), rot: 0 }; hero.hit = q;
  const p = [to[0], to[1] + 70 * give], pose = { steady: true, heft: false, body, feet: { L: [-26 * ready, 0, 0], R: [26 * ready, 0, 0] }, mouth: q < 0 ? 'o' : q < 0.25 && w > 0.3 ? 'grit' : 'grin', eyeShape: q > -0.03 && q < 0.12 ? 'squeeze' : undefined, browUp: 14 * ready * (q < 0 ? 1 : 0) };
  if (q >= 0) { carry(hero, G, { at: p, abs: true }); return pose; }
  const e = hero.d2w(to[0], to[1], 0.12, true), old = hero.body; hero.body = null; const E = hero.d2w(to[0], to[1], G.r * hero.height / 1.75 + 0.012, true); hero.body = old; const top = Math.max(0.05, high * hero.height / 2 + Math.max(0, E[1] - from[1])), T = Math.sqrt(2 * top / g) + Math.sqrt(2 * Math.max(0.01, top + from[1] - E[1]) / g), v = Math.sqrt(2 * g * top), k = T + q;
  if (k > 0) { const pt = [lerp(from[0], E[0], k / T), from[1] + v * k - 0.5 * g * k * k, lerp(from[2], E[2], k / T)]; loose(hero, G, pt, -Math.sign(E[0] - from[0] || 1) * Math.PI * 2 * spin * (k / T - 1)); pose.lookTo = pt; } else pose.lookTo = from;
  const hw = Math.min(150, G.hw * sizeOf(hero, G) + 30); for (const [s, i] of [['L', -1], ['R', 1]]) { const z = L2([(s === 'L' ? 200 : 400) + ARMS.rest[s][1][0], 490 + ARMS.rest[s][1][1]], toBody(hero, [to[0] + i * hw, to[1]], body), ready); pose['arm' + s] = reach(z, s, [50, 30]); pose['hand' + s] = ready > 0.3 ? 'open' : 'ball'; if (ready > 0.3) pose['handAng' + s] = i < 0 ? -0.7 : -2.44; }
  return pose; }

/** a jump on the spot: a crouch, the air, a landing that gives. high: metres;  at: the moment the feet leave. hero.hit = seconds since the landing */
export function jump(t, { hero, high = 0.35, at = 0.32 } = {}) { const g = G9 * hero.height / 1.75, T = 2 * Math.sqrt(2 * high / g), c = io(seg(t, at - 0.32, at - 0.07)) * (1 - seg(t, at - 0.07, at)), q = t - at, air = q > 0 && q < T, l = q - T, y = air ? high * 4 * (q / T) * (1 - q / T) : 0, s = l > 0 ? Math.exp(-7 * l) * Math.sin(Math.min(Math.PI, l * 13)) * 1.6 : 0, f = l > 0.2 ? spring(l - 0.2, 2, 6) * 0.25 : 0; hero.hit = l; const arm = q > -0.07 ? (l < 0 ? 1 - Math.max(0, q / T) * 0.5 : 0.5 * (1 - io(seg(l, 0, 0.16)))) * io(seg(q, -0.07, 0.1)) : 0, a = (i) => [[i * (30 + 40 * arm), 20 - 110 * arm + 20 * c], [i * (46 + 60 * arm + 30 * s), 172 - 330 * arm - 20 * c + 0 * s]];
  return { steady: true, heft: false, fly: air ? 0.5 * io(seg(q / T, 0.3, 1)) : l >= 0 ? 0.5 * Math.exp(-7 * l) * Math.cos(l * 11) : 0, hop: air ? y + 1e-6 : 0, body: { x: 0, y: 74 * c + 82 * s - 12 * f, rot: 0 }, armL: a(-1), armR: a(1), handL: air ? 'open' : 'fist', handR: air ? 'open' : 'fist', mouth: air ? 'grin' : c > 0.2 ? 'grit' : 'smile', eyeShape: l > 0 && l < 0.09 ? 'squeeze' : undefined, browUp: air ? 16 : 0 }; }

/** the body takes a push or a blow from one side (dir: where it is pushed). Add it to a pose with plus(). The head goes first, the body follows, the arms fly behind, a foot catches the weight */
export function react(t, { dir = 1, force = 1 } = {}) { if (t <= 0) return { idle: true }; const F = cl(force, 0.2, 1.6), hd = spring(t, 2.1, 5.5), bd = spring(t - 0.04, 1.5, 4.6), ar = spring(t - 0.02, 1.7, 4.2), st = F > 0.6 ? io(seg(t, 0.08, 0.26)) : 0, off = F > 0.6 ? st * (1 - io(seg(t, 0.9, 1.35))) : 0, up = F > 0.6 ? Math.sin(seg(t, 0.08, 0.26) * Math.PI) + Math.sin(seg(t, 0.9, 1.35) * Math.PI) * 0.7 : 0, S = dir > 0 ? 'R' : 'L', a = [[-dir * 40 * ar * F, -20 * ar * F], [-dir * 95 * ar * F, -46 * Math.abs(ar) * F]];
  return { body: { x: dir * F * (34 * bd + 26 * off), y: 22 * Math.abs(bd) * F + 10 * off, rot: dir * 0.2 * F * bd }, tilt: dir * 0.34 * F * hd - dir * 0.12 * F * bd, push: { L: a, R: a }, feet: { [S]: [dir * 62 * off * Math.min(1.2, F), -34 * up * F, 0] }, sway: -dir * 0.3 * bd * F, mouth: t < 0.55 ? (t < 0.14 ? 'grit' : 'o') : undefined, eyeShape: t < 0.16 ? 'squeeze' : undefined, browUp: t > 0.16 && t < 0.9 ? 16 * F : undefined }; }
/** a start at a noise: eyes shut, shoulders up, then wide eyes; small and quick */
export function flinch(t, { dir = 1, force = 1 } = {}) { if (t <= 0 || t > 1.6) return { idle: true }; const k = Math.exp(-5 * t) * Math.sin(Math.min(Math.PI / 2, t * 26)) * 1.25 * force; return { body: { x: dir * 14 * k, y: -8 * k, rot: dir * 0.05 * k }, tilt: dir * 0.09 * k, push: { L: [[-16 * k, -26 * k], [30 * k, -92 * k]], R: [[16 * k, -26 * k], [-30 * k, -92 * k]] }, eyeShape: t < 0.13 ? 'squeeze' : undefined, mouth: t < 0.7 ? 'o' : undefined, browUp: t > 0.13 ? 22 * Math.exp(-1.6 * t) : undefined, eyeR: t > 0.13 && t < 0.8 ? 66 : undefined }; }
