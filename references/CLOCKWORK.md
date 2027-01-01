# Clockwork city: buildings that put themselves together

A city at dusk seen from above. Landmarks rise out of turntables full of gears, one after another, in one flight; every part locks on a beat of the music; a medallion closes over the city at the end. No heroes, no voice. 8 s for one building, 30 s for four.

Files: `engine/kit/clockwork.js` (parts and the move), `engine/kit/mechcity.js` (the city, light, cars, medallion, the film), `engine/beatwarp.js` + `audio/beats.py` (the track), `audio/clockwork_sfx.py` (sounds). Copy `scenes/eiffel/` for one building, `scenes/london/` for a whole flight.

**What it costs.** The city, light, camera and medallion are ready in minutes. Every landmark is built by hand from the parts: a plain tower is an hour of work for Claude at most, a cathedral with arms, columns and a dome takes several rounds of stills. Say so to the person before starting; never promise "any city in one click".

## Order of work
1. **Pick the places.** One that everybody knows first, 3-4 in all, each with a different way of assembling (walls fold up, a fan opens, a dome shuts, two halves meet). Two towers that both slide up = one of them is dull.
2. **Look at 3-4 photographs of each** and write down what makes it recognisable at the size of a thumb: the outline, the number of storeys, the roof, one detail. Build those, leave the rest.
3. **One building first**, stills at 5 moments, next to a photograph. Only then the next one.
4. Put the places on the map, set the flight, render a draft, then put the events on the track, then the sounds.

## A building
```js
import { THREE } from '/engine/cine.js';
import { Part, table, gothic, turret, petals, glow, mech, on, ss, PI, RY, TR, MAX } from '/engine/kit/clockwork.js';
export function tower(parent, m) {
  const g = new THREE.Group(); parent.add(g); const T = table(g, m, 6), lit = glow('#ffc070');     // turntable, top at y = 0
  const shaft = new THREE.Group(); g.add(shaft);
  { const P = new Part(shaft); P.sides(() => { P.pre.multiply(TR(0, 0, 1)); gothic(P, m, 2, 8, { bays: 3, rows: 4, glass: lit }); }); P.done(); }
  return { g, pose(lt, t) {                                          // lt = seconds since ITS first move, t = the scene's clock
    T.turn(t); const k = mech(lt, 0.2, 1.4); shaft.visible = k > 0; shaft.position.y = -8.2 * (1 - k);
    lit.emissiveIntensity = 0.1 + 3 * on(lt, 2.0); } };                // the windows come on last
}
```
- `m` = materials from `dusk()`: stone pale gold dgold copper steel iron slate night blue lead letter red green cream.
- `new Part(group)` collects geometry and merges it per material in `.done()`: `box(mat, w, h, d, x, y, z, rot)`, `cyl`, `ring`, `ball`, `lathe(mat, [[r, y]...])`, `ext(mat, shape, depth, pos, rot)`, `sides(fn, n)` (the same wall n times round), `P.pre` = a matrix for everything that follows. One moving piece = one group with one Part.
- Ready: `gothic` and `classic` walls, `turret`, `petals` (four-leaf roof), `truss`, `bar` (from point to point), `lattice` (an iron mast), `gear`, `table`, `dialTex` (clock face), `roman`, shapes `poly lancet archFrame roundTop roundFrame annulus`.
- `mech(t, a, b, over)` is the only move: slow start, arrives with speed, locks at **b** with a small ring. So b is the moment of the hit: put b on the beat, not a. `over` up to 0.05 for small parts, 0.005-0.012 for big ones (a big part that rings looks like rubber).
- `pose` is a pure function of time. Nothing is remembered between frames, and everything a child reads from its parent (`hub.position`) is computed first: a wrong order shows the last frame's value and the renderer refuses to start ("depends on the shots before it").
- A part that comes out of the ground or of another part starts hidden INSIDE it (`visible = k > 0`), never floating beside it.
- Every building has 3-6 steps, 0.3-0.5 s apart, overlapping; the big mass first, the tip last, then the lights.
- The first frame is a close-up of something worth looking at (a rose, a compass, an emblem): bare plates look poor. What the film opens on must be visible at lt = 0.
- Big flat gold plates look cheap: a stone or dark top with a gold rim. Lamps of `stage` near metal burn white spots: keep `f` under 10 when parts lie close to them (`r`).
- Gold edges on every silhouette line: at thumb size that is what is seen. Stone alone reads as plaster.

## The film
```js
const { F, m } = await dusk(), { scene } = F;
const { water } = city(F, m, { places: [{ at: [0, 0], r: 12 }], river: { z: (x) => -30, half: 7 }, crossings: [{ x: -9, z0: -10, z1: -62 }], bounds: { x: [-115, 115] } });
const B = tower(scene, m), M = await medal(scene, m, { title: 'PARIS', small: 'COMMENT', big: 'WORD' }); M.g.position.set(0, 62, 0);
const light = stage(F, [{ until: 7, c: [0, 0, 0], sp: [[-7, 1, 8], [8, 1, 6]], y: 12, k: (t) => 40 + 300 * ss(t, 2, 6), r: 5, f: 20 }, { sky: true, c: [0, 62, 0], sp: [[9, 12, 10], [-3, 14, -9]], y: 0, k: () => 170, r: 9, f: 9 }]);
cityFilm(F, { len: 11, light, more: (t) => { water.T.value = t; }, places: [{ b: B, at: 0 }, { b: M, at: 7, before: 0 }], labels: [['TOWER', 4, 6.5]], keys: [ ... ] });
```
- `places[].r` = the radius of the turntable + 1. `block(x, z)` keeps more ground empty.
- Stations of `stage` have to end (`until`) where the camera leaves, or the next place is dark.
- Camera keys: start close to something that turns, fly up with the building, stand low and wide when it is finished (`up` 9-15), then over the roofs to the next one. `size` = how many metres fit in the height of the frame: about 1.6 x the height of the building. Keep `az` turning one way.
- The medallion hangs at y 62 and is seen from straight above (`up: 80..86`, `az` = its `rotation.y` in degrees). 3D letters are Latin only; long names shrink by themselves.
- Allowed on purpose, with the reason: `allow: { camera: 'the plates shut in front of the lens on purpose' }`.

## The track
1. `python3 audio/beats.py track.mp3` prints the beat, the bar and the first strong beat. Check three loud places against it.
2. Write the building on round seconds first, without music. Then `anchors.json` next to the scene: `[second of the scene, { "bar": 5 }, "roof shut"]` for each thing that locks.
3. `python3 audio/beats.py SCENE_DIR` shows how much every stretch is sped up or slowed down. Keep between 0.55 and 1.6, outside that change the scene.
4. The picture reads the same file through `beatWarp`, the sounds through `beats.load(__file__)`, so they cannot drift apart.
5. The track itself never goes into the repository or into a file you hand out unless the person owns it. For Instagram put the film without music into Edits and add the track from its library: start of the track at 0, no more than 60 s, colour SDR, 30 fps.

## Checks
- Stills at the middle of every move, not only at the ends: that is where parts run through each other.
- Look at the frames just before, on and after every hit.
- Faces of clocks and letters that turn while they arrive trip the `label` check: look at the close-up, then allow it with the reason.
- Own look: change the plates of the turntables, the sky (`dusk({ sky: [...] })`), the houses (`palette`) and the emblem. Two cities must not look alike. No names, logos or title cards of films and series.
