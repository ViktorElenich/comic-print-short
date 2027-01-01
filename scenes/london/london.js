// London, 32 s, one shot: Big Ben, the Eye, St Paul's, Tower Bridge and a medallion put themselves together. Instagram @viktor.builds.ai, January 2027.
// The track is not in the repository (it belongs to its owner): anchors.json holds only where its beats are. Another track: python3 audio/beats.py track.mp3, then new numbers there.
import { THREE } from '/engine/cine.js';
import { Part, glow, PI, ss } from '/engine/kit/clockwork.js';
import { dusk, city, traffic, roadPaths, stage, medal, cityFilm } from '/engine/kit/mechcity.js';
import { beatWarp } from '/engine/beatwarp.js';
import { bigBen } from './bigben.js';
import { eye, paul, bridge } from './places.js';
const LEN = 32, END = 32.2, warp = beatWarp(await (await fetch('/scene/anchors.json')).json());
const E = [5, 0, -47], P0 = [48, 0, -2], BRX = 92, AT = { eye: 8.3, paul: 14.4, bridge: 20.6, medal: 27.3 };   // where the places stand and when each one starts
const { F, m } = await dusk(), { scene } = F;

// ================= the city
const RZ = (x) => -30 - 5 * Math.sin(x * 0.035 + 0.5), BZ = RZ(BRX), BX = -9.5, roads = [0, PI * 0.5, PI * 0.27, -PI * 0.36, PI * 0.82];
const places = [{ at: [0, 0], r: 12.0 }, { at: [E[0], E[2]], r: 6.4 }, { at: [P0[0], P0[2]], r: 11.6 }, { at: [BRX, BZ], r: 0 }];
const road = []; for (let z = -110; z < 45; z += 1.6) if (Math.abs(z - BZ) > 13) for (const s of [-1, 1]) road.push([BRX + s * 0.95, 0.0, z]);   // the road to Tower Bridge
const { R, water } = city(F, m, { seed: 41, places, roads, river: { z: RZ, half: 7.5 }, crossings: [{ x: BX, z0: -10, z1: -62 }], bounds: { x: [-115, 215] }, lamps: road,
  rings: [[0, 0, 17.4, true], [0, 0, 26, true], [P0[0], P0[2], 16.5, true], [E[0], E[2], 7.4, false]], block: (x, z) => Math.abs(x - BRX) < 1.7 && Math.abs(z - BZ) > 6 && Math.abs(z - BZ) < 70,
  tall: (x, z) => z < -58 ? 0.05 : 0.004, farHeight: (x, d) => Math.abs(x + 0.158 * d) < 11 ? 0.45 : 1 });
// the skyline: the Shard, the Gherkin
{ const P = new Part(scene), gl = new THREE.MeshStandardMaterial({ color: '#7fa6c4', roughness: 0.3, metalness: 0.5, emissive: '#3a5a78', emissiveIntensity: 0.35 }), w = glow('#ffd9a0'); w.emissiveIntensity = 2.6; const sx = -79, sz = -165;
  P.cyl(gl, 0.35, 5.2, 38, sx, 17.5, sz, 4, [0, 0.5, 0]); for (let k = 0; k < 90; k++) { const y = 2 + R() * 32, r = (0.35 + 4.85 * (1 - (y + 1.5) / 38)) * 0.72, a = 0.5 + PI / 4 + (R() < 0.5 ? 0 : -PI / 2); P.box(w, 0.4, 0.16, 0.1, sx + Math.sin(a) * r + Math.cos(a) * (R() - 0.5) * r * 1.7, y, sz + Math.cos(a) * r - Math.sin(a) * (R() - 0.5) * r * 1.7, [0, a, 0], 0.01); } const tip = glow('#cfe6ff'); tip.emissiveIntensity = 4; P.cyl(tip, 0.05, 0.6, 4, sx, 37.5, sz, 4, [0, 0.5, 0]);
  P.lathe(gl, [[4, -1], [5, 8], [4.9, 14], [3.8, 20], [2.2, 24], [0, 26]], 34, 0, -170, 24); for (let k = 0; k < 9; k++) for (let i = 0; i < 24; i++) { const y = 2 + i * 0.95, u = y / 26, r = 5.05 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, u - 0.3) / 0.7, 2))) , a = k * 2 * PI / 9 + i * 0.16; if (Math.cos(a) > 0 && r > 1) P.box(w, 0.28, 0.3, 0.1, 34 + Math.sin(a) * r, y, -170 + Math.cos(a) * r, [0, a, 0], 0.01); } P.done(); }
const over = { a: [BX, -10.5], b: [BX, -68.5], y: 0.12, lane: 0.55 }, drive = traffic(F, m, [over, over, ...roadPaths({ at: [0, 0], r: 12 }, roads.slice(0, 4))]);

// ================= the places
const BB = bigBen(scene, m), EY = eye(scene, m), PA = paul(scene, m), BR = bridge(scene, m), ME = await medal(scene, m, { title: 'LONDON', under: 'MADE WITH CLAUDE', small: 'COMMENT', big: 'COMIC', emblem: false });
EY.g.position.set(...E); EY.g.rotation.y = 0.52; PA.g.position.set(...P0); PA.g.rotation.y = 0.1; BR.g.position.set(BRX, 0, BZ); BR.g.rotation.y = PI / 2;
const MAZ = 1.22, MY = 62; ME.g.position.set(BRX, MY, BZ); ME.g.rotation.y = MAZ;
{ const q = BB.rose.clone(); q.rotation.y = 0; q.position.set(0, 1.0, -2.75); q.scale.setScalar(0.72); ME.face.add(q); }
const light = stage(F, [
  { until: 7.7, c: [0, 0, 0], sp: [[-6.5, 0.8, 7.5], [7.5, 0.8, 5.5]], y: 13, k: (t) => 40 + 300 * ss(t, 2.2, 5.9), r: 5, f: 22 },
  { until: 13.7, c: E, sp: [[-1, 2.5, 13], [12, 2.5, 7]], y: 14, k: (t) => 120 + 120 * ss(t, 9, 12), r: 3, f: 16 },
  { until: 20.4, c: P0, sp: [[-13, 1.5, 20], [15, 1.5, 17]], y: 7, k: (t) => 150 + 150 * ss(t, 16, 19), r: 9.2, f: 14 },
  { until: 27.9, c: [BRX, 0, BZ], sp: [[17, 3, 10], [17, 3, -8]], y: 15, k: (t) => 200 + 260 * ss(t, 23, 26), r: 7.5, f: 0 },
  { sky: true, c: [BRX, MY, BZ], sp: [[9, 12, 10], [-3, 14, -9]], y: 0, k: () => 170, r: 9, f: 9 } ]);

cityFilm(F, { len: LEN, warp, light, cue: 'London', more: (t) => { water.T.value = t; drive(t); },
  places: [{ b: BB, at: 0, until: 10 }, { b: EY, at: AT.eye }, { b: PA, at: AT.paul, until: 23.6 }, { b: BR, at: AT.bridge }, { b: ME, at: AT.medal, before: 0 }],
  labels: [['BIG BEN', 5.75, 7.4], ['LONDON EYE', 12.0, 13.6], ["ST PAUL'S", 18.8, 20.3], ['TOWER BRIDGE', 24.6, 27.0]],
  allow: { label: 'the clock face is still screwing itself in, the numerals read in the close-up', camera: 'the plates of the medallion shut in front of the lens on purpose' },
  keys: [
  { at: 0, on: [0, 0.2, 0], size: 3.9, up: 52, az: -75 },
  { at: 1.15, on: [0, 0, 0], size: 19, up: 64, az: -40 },
  { at: 2.3, on: [0, 3.2, 0], size: 25, up: 36, az: -22 },
  { at: 3.7, on: [0, 9, 0], size: 27, up: 21, az: -10 },
  { at: 5.5, on: [0, 16.4, 0], size: 41, up: 13, az: 4 },
  { at: 7.3, on: [0, 18, 0], size: 43.5, up: 11, az: 9 },
  { at: 8.9, on: [E[0], 3.5, E[2]], size: 23, up: 27, az: 47, hop: 0 },
  { at: 10.6, on: [E[0], 8.5, E[2]], size: 33, up: 15, az: 39 },
  { at: 13.2, on: [E[0], 11, E[2]], size: 37, up: 9, az: 27 },
  { at: 15.0, on: [P0[0], 0.8, P0[2] + 1], size: 25, up: 50, az: -8, hop: 0 },
  { at: 16.6, on: [P0[0], 3.8, P0[2]], size: 27, up: 30, az: 6 },
  { at: 20.0, on: [P0[0], 9.4, P0[2]], size: 31, up: 15, az: 26 },
  { at: 22.0, on: [BRX, 2.5, BZ], size: 27, up: 32, az: 48, hop: 0 },
  { at: 24.2, on: [BRX, 8.0, BZ], size: 33, up: 15, az: 62 },
  { at: 26.7, on: [BRX, 11.5, BZ], size: 37, up: 9, az: 69 },
  { at: 28.7, on: [BRX, MY, BZ], size: 28, up: 80, az: MAZ * 180 / PI, hop: 0 },
  { at: END, on: [BRX, MY + 0.5, BZ], size: 25, up: 86, az: MAZ * 180 / PI },
  ] });
