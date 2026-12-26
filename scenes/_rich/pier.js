// the pier at sunset, one camera point; pier.html = rich, pier-before.html = the engine as it was
import { film, LIGHTS } from '/engine/film.js';
import { sea } from '/engine/kit/sea.js';
export const SHOT = { eye: [5.2, 1.55, 4.7], at: [0.75, 0.42, -1.9], fov: 38 };
export async function pier(rich) {
  const d = [0.72, 0.24, 0.62]; LIGHTS.golden.sky.sunDir = d; LIGHTS.golden.sun.dir = d;
  LIGHTS.golden.exposure = 3.3; const F = await film({ fov: SHOT.fov, light: ['golden'], heroLight: true, alive: true, detail: true, ...(rich ? { rich: true } : {}) }), { scene, renderer } = F;
  const S = sea(scene, { calm: 0.55, boatX: 9.5 }); await S.ready; S.rowboat.position.set(3.15, 0, -1.3); S.rowboat.rotation.y = 0.95; S.rowYaw = 0;
  if (rich) { F.rich.area([0.6, 1.5, 0], [15, 5, 16], [6, 3, 6], [2.6, 1.1, 1.2]); F.rich.knobs = () => window.KN ?? {}; }
  F.run([{ cue: 'pier', light: 'golden', len: 5, shot: () => { F.look(SHOT.eye, SHOT.at); return { focus: 6.4, coc: 2 }; } }], { update(t) { S.update(t); } });
  window.S = S; window.F = F;
}
