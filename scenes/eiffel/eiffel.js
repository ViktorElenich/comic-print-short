// Paris, 10.5 s: one building and the medallion. The smallest clockwork film: copy this folder to start your own city (references/CLOCKWORK.md).
import { ss, PI } from '/engine/kit/clockwork.js';
import { dusk, city, traffic, roadPaths, stage, medal, cityFilm } from '/engine/kit/mechcity.js';
import { eiffel } from './tower.js';
const { F, m } = await dusk({ sky: ['#665f86', '#d58a86', '#6a6aa8', '#23295a'] }), { scene } = F;
const centre = { at: [0, 0], r: 12.4 }, roads = [0, PI * 0.3, PI * 0.72, PI, -PI * 0.3, -PI * 0.72], RZ = (x) => -27 + 4 * Math.sin(x * 0.03 - 0.6);
const { water } = city(F, m, { seed: 12, places: [centre], roads, river: { z: RZ, half: 6 }, crossings: [{ x: 0, z0: -13, z1: -44, paint: m.pale }], bounds: { x: [-120, 120] }, houses: 24000,
  tall: () => 0, farHeight: () => 0.3, palette: ['#c2ab8c', '#b39a80', '#a79a92', '#8d93a6', '#7d8aa0', '#c9b79c', '#97877f'] });
const drive = traffic(F, m, roadPaths(centre, roads.filter(q => q !== PI)), { side: -1, body: m.cream });   // they keep right here
const T = eiffel(scene, m), ME = await medal(scene, m, { title: 'PARIS', under: 'MADE WITH CLAUDE', small: 'ASSEMBLED', big: 'IN CODE' }), AZ = 40, MY = 62; ME.g.position.set(0, MY, 0); ME.g.rotation.y = AZ * PI / 180;
const light = stage(F, [
  { until: 7.9, c: [0, 0, 0], sp: [[-8, 0.8, 9], [9, 0.8, 7]], y: 11, k: (t) => 60 + 280 * ss(t, 2, 5.5), r: 3.2, f: 9 },
  { sky: true, c: [0, MY, 0], sp: [[9, 12, 10], [-3, 14, -9]], y: 0, k: () => 170, r: 9, f: 9 }]);
cityFilm(F, { len: 10.5, light, cue: 'Paris', more: (t) => { water.T.value = t; drive(t); }, labels: [['EIFFEL TOWER', 5.3, 7.3]],
  places: [{ b: T, at: 0, until: 9.5 }, { b: ME, at: 7.3, before: 0 }], allow: { camera: 'the plates of the medallion shut in front of the lens on purpose' },
  keys: [
    { at: 0, on: [0, 0.9, 0], size: 4.6, up: 50, az: -66 },
    { at: 1.3, on: [0, 2.0, 0], size: 21, up: 40, az: -42 },
    { at: 3.0, on: [0, 5.5, 0], size: 25, up: 24, az: -20 },
    { at: 5.0, on: [0, 12.5, 0], size: 37, up: 13, az: 2 },
    { at: 7.0, on: [0, 13.5, 0], size: 40, up: 10, az: 14 },
    { at: 8.7, on: [0, MY, 0], size: 28, up: 80, az: AZ, hop: 0 },
    { at: 10.5, on: [0, MY + 0.5, 0], size: 25, up: 86, az: AZ },
  ] });
