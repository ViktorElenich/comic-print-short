# Look v2: cinematic world

The bar: a cinematic 3D story short (stormy coast, steam trains) of the kind that does well on Reels and Shorts. Not "like it" but better. Visual first; the voice comes last.

## What a strong story short does (measured)
- **Format.** 720x1280, 30 fps, 23 shots in 63 s, so the average shot is 2.7 s.
  - Mean motion on our frozen.py: 13.7. Ours was 14-17, so the gap is NOT motion.
  - Loudness is -14 LUFS, with a voice.
- **Colour.**
  - Median luma .37, p5 .09, p95 .73.
  - Chroma p50 .15, p90 .45: a muted grey-blue world with one or two saturated hero objects (red and green locos, brass).
  - Ours had p50 .17 and p90 .35: everything mid-saturated, with no hero colour.
- **World.** Lit physically, NOT toon:
  - clear-coat lacquer with sharp specular streaks;
  - brass and chrome reflecting the sky;
  - wet ground that mirrors the lamps;
  - glowing lamps with halos;
  - fog, rain, sea spray and steam.
  - There is no ink line on the world. Only the characters are inked.
- **Detail density.** Rivets, gold trim lines, lamps, number plates, ballast stones, sleepers, grass tufts, fences, a lighthouse, ships, hills.
  - Every shot has 20+ objects.
  - The near ground is always textured: stones, grass, puddles.
- **Camera.**
  - Low (knee height) and wide.
  - Tracking alongside the moving hero object, with heavy motion blur on the ground and on foreground grass.
  - Foreground objects blurred by depth of field. Big objects cropped by the frame.
- **Characters.** 2D cards: flat, with a dark outline, painted soft shading on the head and cap, and costume texture (pinstripes).
  - They sit inside the machines (cab, boat). They are small compared to the world, except in close-ups.
- **The explaining device.** A holographic glass box inside the world fills with water, with a big number beside it ("1.4 t" → "6.0 t"). The data lives in the 3D world, not on a card.
- **Captions.** One or two words, white, bold, with a shadow, in the lower third.

## What we build
- **Engine:** `engine/cine.js`, used instead of the toon world from comic.js. Heroes stay comic cards.
  - The world:
    - `MAT.paint` (clearcoat), `metal`, `chrome`, `brass`, `matte`, `plastic`, `rubber`, `glass`, `glow` (HDR emissive);
    - `sky()` dome with fbm clouds, sun disc and glow, plus matching IBL in `scene.environment`;
    - `sunLight()` with `.fit(center, size)` for each shot, plus a hemisphere fill;
    - `lamp()` for practical lights.
  - Ground and atmosphere:
    - `grass()` instanced blades with wind;
    - `scatter()` for gravel, coal and rocks;
    - `motes()` for dust and sparks;
    - `puddles()`: Reflector mirrors in a noise mask, with ripple and fresnel.
  - Post (`cinePost`):
    - AccumPass: N sub-frames over the shutter = true motion blur, MSAA x4, HDR;
    - GTAO contact shadows (cards and `userData.noAO` objects are left out);
    - depth-of-field from the real depth buffer (cards keep crisp cut-out edges);
    - HDR bloom (threshold 1);
    - Neutral tone map;
    - grade (sat, contrast, split tone, vignette, optional print dots).
  - `setTime(t)` must place EVERYTHING for time t. The pass calls it once for each sub-frame.
- **Heroes in v2:** `makeHero(scene, design, pos, h, glow)` with glow about .95. A card in back-light goes grey otherwise.
- **Our edge** (keep it, it is the style):
  - comic heroes (big eyes, halftone crescent);
  - comic caption boxes and bubbles;
  - our own synthesized music;
  - in-world explaining props (glass column, counters) drawn in comic manner.

## Traps hit on the first look test (gas station)
- **Accumulation blending.** With AdditiveBlending, rgb is multiplied by alpha, which is the weight again, so the image goes almost black. Use CustomBlending with One/One.
- **Back-lit low sun.** Everything facing the camera is dark. Put the sun front-side (3/4) unless the shot is about a silhouette.
- **Sky colours.** A deep blue sky top plus blue split-tone gives a dull "night" look. Golden hour needs a bright warm horizon, exposure about 1.85 and split ≤ .05.
- **Flat extruded body sides.** They look like plywood. Bulge them by scaling z with height (tumblehome) so the paint catches highlights.
- **Parts on bevelled bodies.** Lights and grilles must sit outside the bevel (about +0.12), or they sink in.
- **Wide grass blades near the lens.** They read as yellow paper strips. Use .012 wide blades, 100k+ in the near strip, a dark base and a light tip.
- **Where the hero stands.** Never park the hero behind the car from the camera side. Put the camera on the hero's side, with the car as background.
- **DOF strength.** CoC 25+ blurs the subject itself. Keep it at 9-12 px and focus on the nearest face of the subject.

## Round 2: "soapy, too smooth"
Measured on 720x1280 frames. The Laplacian mean is high-frequency detail.
- **Detail before the fix:** target 29.5, ours 10.4 (3x less). The "soap" was real.
- **Brightness before the fix:**
  - median luma: target .37, ours .24;
  - p95: target .74, ours .46.
  - So the whole frame was dim and had no bright spots, which reads as a muddy film.

Fixes, now the defaults:
1. **Post.**
   - bloom 0.3 / 0.4 / threshold 1.3 (it was 0.6 / 0.55 / 1.0 and hazed the whole frame);
   - unsharp mask in the grade (`sharp` .7);
   - shutter .35;
   - DOF CoC 4-7 px on close-ups only, 0 on wides.
   - Wide shot detail went from 10 to 35.
2. **Relief textures on every big surface** (`surface(kind)` in cine.js): canvas colour + height → normal map. Kinds: brick, planks, tiles, slabs (cracks, stains), stucco (grime at the bottom), rivets, corrugated.
   - A flat colour on a big surface = soap.
3. **Daylight with a high sun, not dusk.**
   - Sun about 40° up, front-side.
   - Sky #2a6fe0 → #79acef → #eaf1f6, white clouds.
   - Exposure 3.2 with the Neutral tone map. That gives luma .34 / .65.
   - Dusk with a low sun left 70 % of the frame in shade.
4. **Dry asphalt has no clearcoat.** Otherwise the whole road is a navy mirror at grazing angles. Only puddles are wet, with cover ≤ .3.
5. **Glass quads use a single winding plus DoubleSide.** With both windings, computed normals cancel and the glass renders as a black hole.
6. **AO and cards** (the hero looked "transparent"):
   - GTAO cannot see alpha-tested cards, so cards are left out of its G-buffer. Its occlusion of the world BEHIND the hero was then printed on the hero: the horizon line through the eyes, the car edge through the face.
   - Fix: AccumPass renders a card mask (`userData.noAO`), and a pass after AO puts the pre-AO beauty back on card pixels.
   - Any new screen-space pass must respect that mask too.

## Round 3: the rail film (14.12)
Template: `scenes/rail/` (58 s, 2 halves: summer day, storm night). A history story told with our own characters, livery, captions and music.
- **New kit `engine/kit/rail.js`:**
  - `locomotive()`: single driver, lining, splashers with nameplates, open cab, tender with coal, scoop, gauge glass, `xray` tank view, and `tick(d)` for the wheels and rods;
  - `carriage()`, `track()` (sleepers, ballast, water trough);
  - `waterTower()` (swinging arm), `signal()`, `steamer()`, `lighthouse()`, `platform()`.
- **New in `cine.js`:**
  - `smoke()`: billboard puffs, seek-safe (emitter(tb) gives the chimney at birth time). The same system makes steam, scoop spray, wave bursts, boat spray and wake.
  - `rain()`: streaks in a box that follows the camera.
- **Day/night in one scene:** two `sky()` domes with their own IBL plus two `sunLight()`s, swapped per shot by `mood(night)`. It also handles fog, rain, smoke colour, the card tint (cards are self-lit, so tint `mesh.material.emissive`: moon blue at night, orange by the firebox) and lightning `flash(t)`.
- **Hero card additions** (comic.js): `pattern: 'pinstripe'`, `colors.mustache`, `colors.scarf`, hair `captain` / `driver`. Also `ARMS.cross`.
- **Traps:**
  - the cab needs a big side opening (waist-high sheet), with the crew standing on the cab floor inside it, otherwise the card floats outside;
  - a camera tracking at the train's speed gives a dead frame (motion 7.5). Let the train pass through the frame: the camera moves slower than the train.
  - a spotlight headlamp over ~150 floods the ground flat yellow.

## Round 4: characters act
What good card characters do in every shot: they constantly turn their heads, tilt and bob, lean their bodies, laugh with screwed-up eyes and a bouncing body, and move their mouths on their lines.
Ours used to stand still in one pose for a whole shot.
- **`life(hero, t, pose)` in kit/hero.js.** Wrap every `hero.draw(...)` in it. It adds:
  - breathing (squash) and a body sway;
  - `lean`;
  - a head tilt and turn (`turn`: face features slide sideways), and a nod;
  - eye darts every ~1.2 s and blinks;
  - small hand gestures;
  - `talk: [t0, t1]`: mouth flaps, nods, raised brows;
  - `laugh: [t0, t1]`: bounce, head thrown back, `eyeShape: 'happy'` (^ ^), the 'laugh' mouth;
  - `energy`: 0.5 for a stoic, 1.4 for a show-off.
- **New face options in comic.js:** `turn`, `nod`, `eyeShape: 'happy'`, mouth `talk` (with `open`) and `laugh`. Angry or determined = `brows: [1, 1]`; surprise = `browUp: 30`.
- **Rule:** every character in the frame does something with emotion. Whoever has a bubble talks for its duration, then reacts (laughs, frowns, turns away).
- **Glare trap (v3):** a bright smeared blob on a close shot at night was the moonlit sky reflected in the glossy clearcoat of a flat top surface seen from above. Fix: put the camera below the edge of that surface.
- **Body part that must cross a hull or wall** (a hand into the water): add a separate small arm card with the same ink outline and dip its end below the water plane.
- **More cuts (v4):** a long shot is split into two angles from the same world state (`fX = (lt) => {...}` then `[t, t1, (lt) => { fX(lt + d); look(new angle) }]`). This took us from 19 shots to 25 and motion from 10.6 to 11.4.
- **A boat must read as a boat:** an open hull (walls + floor via an extruded ring), thwarts, a funnel, a flag, a bow wave and a wake. A character sitting in it is raised so the chest is above the gunwale. Seen from the side at the waterline, a solid extrude looked like "a log".
- **A character card standing on the track** must be lifted above the rail/trough tops (y≥0.36), otherwise the legs sink into them.
- **Voice in (v5):** whisper `--word_timestamps`, voice ×1.15 (atempo). Each shot cut sits 0.12 s before its phrase's first word; the old cut→new cut map lives in `warp.json`, and music.py/sfx.py push every event through `W(t)`, so the score follows the new cut with no rewrite. Split shots take their offset from the first half's new length. Word subtitles: white 900-weight, 22 px ink outline, y 1490 (lower and faces stay clear), pop 0.08 s. A counter on screen must hit the spoken number on the word: clamp `io()` (it overshoots past 1).
- **Faster voice later (v6):** to speed the voice up again, don't re-cut. Scale the film clock: `const TS = old/new` speed, `t = f / 30 / TS`, `FRAMES = round(len * TS * 30)`, and multiply warp.json's `new` list by TS. Words, bubbles and counters stay in sync because they all live in film time.
