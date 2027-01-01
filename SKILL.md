---
name: comic-print-short
description: Make a vertical 9:16 animated explainer or story short (Reels / Shorts / TikTok, 10-70 s) in the "comic print" style. Flat 2D cartoon heroes (tall tile head, huge round eyes, halftone shading, navy ink) stand in a deep toon-shaded 3D world with ink outlines, light shafts, glow and lens blur, with comic caption boxes, speech bubbles, gliding cameras, and an original synthesized score and SFX made for each film. It explains ANY topic (money, psychology, science, history, health, AI) through one hero acting the idea out. Second mode, no heroes: a clockwork city, where landmarks of any city assemble themselves from gears and plates in one flight, on the beats of a track. Pure code: three.js in headless Chrome, no image or video generator. Use whenever the user asks for a comic-print short, "2D comic heroes in a 3D world", an animated explainer or story short in this style, or a scene, insert or test in it, even if they don't name the skill.
---

# Comic-print short

A style of its own, built on what works in cartoon-3d-short (MIT), with its own look:
- the **hero** is a flat card, redrawn every frame: tile head, huge touching eyes, halftone crescent shading, navy ink `#16163a`;
- the **world** is real 3D: toon ramp with 7 steps, inverted-hull ink, halftone dots only in deep shadow;
- text is **comic boxes and bubbles**, not subtitles.

**Look v2 (the current default):** the world is no longer toon. Build it with `engine/cine.js`, which gives:
- PBR paint, chrome and glass;
- a sky with clouds and IBL;
- soft shadows and AO;
- puddle reflections;
- grass and particles;
- true motion blur from sub-frames, depth-buffer DOF, bloom, a Neutral tone map and a grade.

Heroes stay comic cards (`makeHero(..., glow .95)`); caption boxes and bubbles stay comic. Read `references/LOOK-V2.md` before any new film. The template is `scenes/look/` (gas station). The visual comes first, and the voice is the last step.


**Clockwork city, a mode of its own:** landmarks that assemble themselves, no heroes, no voice, cut to a track. Read `references/CLOCKWORK.md` and copy `scenes/eiffel/` (one building, 10.5 s) or `scenes/london/` (four places, 32 s); the pipeline, heroes and captions below are not for it, the render, audit and stills rules are.

## Files
| Path | What |
|---|---|
| `engine/comic.js` | Core library: renderer/scene setup, toon ramps, ink, halftone post, composer (DOF + bloom + halftone), hero drawing (`drawHero`, hair/outfit/glasses variants), `captionBox`, `bubble`, `liveHeroCard`. |
| `engine/anim.js` | Easing, keyframes, camera rig with DOF focus, `pop` text, flying cards, wings, bounce physics, blinks. |
| `engine/kit/room.js` | Deep interior set with a REAL window hole. Outside: sky, sun or moon, two skyline layers. Inside: light shaft, pane pattern, dust, wainscot, pendant lamp. Presets `night` / `day`. |
| `engine/kit/street.js` | Town street (look v2): road with zebra, puddles when wet, pavements, two rows of brick/stucco facades with shop fronts, awnings and signs, ornate lamps, trees by season, weeds and fallen leaves, poles with wires, benches, bins, hydrant, traffic light, bus stop, and parked cars that are ready 3D models (code-made `car()` if the models are missing). `S.night(b)`, `S.wet(b)` per shot; `await S.ready`. Heroes on the far pavement (`S.marks`). |
| `engine/kit/rooms.js` | `kitchen()` and `lab()` on a room shell (window with real trees and a bright sky, curtains, side walls, ceiling, pendant lamps). Kitchen: lino floor, wallpaper, cabinets, sink, stove with burners that glow, and models: retro fridge (`fridgeOpen: true` = open Soviet fridge with shelves), kettle, enamel pot, microwave, dining table with chairs, fruit bowl, tea set, plants, pictures, wall clock. Lab: tiled walls, shelves of flasks that glow, fume hood, whiteboard you draw on, and models: microscopes, chemistry set, burette stand, multimeter, desk lamp, stools, steel shelving. `await K.ready`. Light `indoor`. |
| `engine/kit/factory.js` | Factory hall: concrete with safety lines, I-beam columns, corrugated walls with pipes and valves, skylight shafts, high-bay lamps, a running conveyor carrying real cardboard boxes, robot arms (the end one turns with `pose`), an overhead crane with a hook (`move`), pallets of boxes, drums, gas bottles, tool carts, drill press, beacons, sparks. `await Fc.ready`. Also a forklift (`Fc.fork`) and a loading gate (`Fc.gate`). |
| `engine/kit/sea.js` | Sea: waves in a shader with the same `height(x, z, t)` in JS, a pier for the heroes with barrels, crates, a lantern; a fishing boat model that rides the swell, a rowing boat, a sailing ship far out, coast rocks and a cliff line, a buoy with a light, gulls, a lighthouse. `await Sea.ready`. `storm(k)` raises the sea (0.3 calm … 2 storm), `wall(x, height, width)` sends one giant wave. |
| `engine/kit/space.js` | Moon surface with craters and scanned moon rocks, an Apollo-style lunar module, Earth with clouds and a blue rim, a ringed planet, a rocket on a pad with `launch(k)` (flame, smoke ring, lift-off), a satellite. Light `space`. `await Sp.ready`. `rocket: 'toy' \| 'saturn' \| 'falcon'` picks the rocket. |
| `engine/kit/body.js` | Anatomy figure 2.6 m tall on a plinth in a dark gallery: an écorché (muscles) as the skin, `xray(k)` turns it to glass and shows a real skeleton, lungs (breathe), heart (beats), liver, stomach, gut, kidneys, brain, bladder; `organs.X.glow(k)` lights one in its own colour, `at('heart')` gives its centre. `await B.ready`. |
| `engine/kit/model.js` | 1,213 ready 3D models by id from `models/catalog.json` (each with its link, author, licence, real size). Search: `python3 scripts/get_models.py --find horse`. Look before using: `node engine/render.mjs --look horse,rat sheet.jpg` (both sides, size, a hero for scale). A model downloads by itself the first time a scene asks for it, once. `await model(id, { height, length, color, turn })` stands it on the ground at real size; `put(parent, id, pos, o)` loads and places it (never throws); `swap(group, id)` shows a model in place of a code-made object and keeps its animation. Sketchfab needs a free token in `~/.config/sketchfab/token`, Poly Haven none. A final render writes `<film>.credits.txt` with the authors of the models in it: paste it under the video. Models with `"moves": true` (61 in the catalog: running tiger, walking elephant, swimming shark) move by themselves: `m.play(lt, { clip: 'walk', speed: 1 })` in every frame, names in `m.clips` and in the `--look` output; `scenes/parade/` shows it. `o.part` (a regex) takes one part of a model; cars carry `lights(on)`. |
| `engine/kit/cutaway.js` | The explaining device for any object: glass box with glowing edges around it (or around one part of it, `box`), with a liquid level, a stack of items or drifting gas inside; `ghost` keeps the object as a faint shell; follows a moving object. With `counter()` from comic.js on screen. |
| `engine/kit/props.js` | Paper/calendar (redrawable), clock, shelf+books, jar, plant, side table, piggy bank, mug, rug, contact shadow, coin, bill/moth drawings. |
| `engine/kit/hero.js` | `makeHero(scene, design, pos)`: a lit card + `d2w()` (design point → world), `face(cam)`, `squash()`. 34 hair and hat types, 21 outfits, 7 builds (`giant` plus `headScale` / `handScale` in the pose for a tiny head and huge hands), 6 patterns; the full list is in the head of the file, the picture in `docs/heroes.jpg` of the repo. 27 ready heroes: `makeHero(scene, CAST.mechanic, pos)` (`kit/cast.js`; change colours and hair, never reuse one as it is). Hands have fingers: ball open flat fist point two thumb pinch grip cup claw, and change shape on the move. `life(hero, t, o)` breathes, blinks, talks, sways over planted feet, looks at a world point (`lookTo`) and puts a hand on one (`handTo`); `act(t, [[0, POSE.think], [0.7, POSE.idea]])` blends poses in arcs (`POSE`: hips idea shush think facepalm shrug thumb wink stop angry smug scared shock beg sit); `MOVES.wave(t)` and dust cough belly slip lift clap salute knock push type tremble joy eat no yes are whole movements; `walkTo(hero, k, p0, p1, { gait })` walks or runs without sliding. `hero.hold('R', object, { hand: 'grip', r })` puts a real object into the hand with the fingers in front of it. |
| `engine/kit/grip.js` | Hands on things and bodies on seats, measured from the model itself, no numbers by eye. `const HAM = grip(await model('sledgehammer_01'))` finds the handle, its thickness and the head; then every frame before `draw()`: `take(hero, 'R', HAM, { dir: 90 })` (one hand; dir = where the head points), `both(hero, HAM, { at, dir })` (two hands on a shaft), `carry(hero, BOX, { at })` (two hands on a box, a sheet, a TV), `...sip(hero, 'R', MUG, k)` (drinks). Sitting: `const S = seat(chair)`, `...sitOn(hero, S, cam, { table })`; hands on a table: `handTo: { L: rest(hero, 'L', [x, topOf(table, x, z), z]) }`. Cars: `const C = cabin(car)`, `...rideIn(hero, C, { face: 'side' \| 'front' })`, out with `leaveCar(hero)`. Proof scenes: `scenes/_grip/` (index, moves, cars). |
| `engine/kit/herolight.js` | Heroes take the light of the scene: `film({ heroLight: true })` (new films have it from `new_film.py`; old ones stay as they were). Highlight and halftone turn to the side the light comes from, a coloured rim from the sun and from every `lamp()`, a glowing outline with the light behind, shadows of the set across the hero, a contact shadow under the soles. `hero.lightK = 0.5` half as strong, `0` flat (a hero on a poster or a screen), `hero.noContact = true` no shadow under the feet. Proof scene `scenes/_light/` |
| `engine/rich.js`, `richstate.js` | The rich look: `film({ rich: true })`; new films have it from `new_film.py`, older ones stay as they were. For rain and night use `light: ['rainy']` so that nothing is dark (LOOK-V2, "Light first"). Bounced light, layers for water and glass, wear, wet, and a switch 0..1 for every trick: `F.rich.knobs = (t) => ({ all: 0, wet: ramp(t, 1.2) })`. Table of switches, trial scenes and traps: `references/LOOK-V2.md`, Round 5 |
| `engine/kit/water.js`, `glass.js`, `detail.js` | Water you can look into (waves, foam, wake, a piece of water in a bottle or a tank); thick glass; scans, moss, stones, ropes, lanterns, lit windows, spray. `scan('wood_table_worn')` takes a CC0 surface from Poly Haven and downloads it by itself; names: `python3 scripts/get_scans.py --find planks` |
| `engine/kit/rainy.js` | Rain that shows on things, 12 tricks: overcast light, stone getting dark in spots, puddles with a true mirror, rings, splash crowns, rain in front of a lamp, long reflections, a fogged pane you can draw on, running drops, drops from an edge, wet cloth, neon. Start from `scenes/_rich/books.js` |
| `engine/kit/storm.js`, `pier.js` | Ready worlds of the rich look: a boat in a night storm with lightning (also inside a bottle), a pier at sunset |
| `engine/kit/action.js` | Actions with weight, for `film({ alive: true })` (new films have it). `standFor(hero, HAM, point, cam, { dir })` then `life(hero, t, strike(hero, HAM, lt, { at: point, hitAt: 0.9, give }))` = wind-up, hang, swing, contact, recoil; `heave` / `setDown` (crouch, strain, up; slow when heavy), `throwIt` / `catchIt` (real curve, bounce, the knees give), `jump`, `plus(pose, react(lt - 1, { dir, force }))` = pushed or hit, `flinch` = a start at a noise. `hero.hit` = seconds since the contact, for sound, dust and the thing that breaks. Weight comes from `grip(model, { kg })`; whoever holds something heavy bends the knees, leans away, breathes. Proof scene `scenes/_act/` |
| `engine/cloth.js` | Real cloth and combed hair, for `film({ detail: true })` (new films have it). Ten relief tiles from Poly Haven scans (CC0) in `engine/assets/cloth/`; each outfit and hat gets its own by itself (jeans denim, suit wool, robe velvet, jacket leather). Another one: `cloth`, `pantsCloth` in the design: denim, jersey, wool, linen, knit, boucle, velvet, fleece, leather, straw, `none`. Add a scan: a line in `scripts/make_cloth.py`. Hair is drawn lock by lock, hangs and lags behind the body. Proof scene `scenes/_hair/` |
| `engine/memory.json` + `engine/seen.js` | The memory of mistakes: every defect a person noticed in a finished film, with the check that catches it now. `render.mjs --memory` (15 s) makes each of them on purpose in `scenes/_memory/` and proves that it is still caught and that the right version is not. |
| `engine/render.mjs` | Renderer: `node engine/render.mjs scene.html out.mp4`, or `--stills 0,45,120`, or `--shots` (animatic: one numbered still per shot → `shots/sheet.jpg`), or `--check` (every spoken number vs the caption/bubble numbers on screen at that word, unit-aware). Serves `/engine`, `/three`, `/fonts/SF.ttf`, `/scene`. `--draft` renders half size at 15 fps, about eight times faster, with the same light as the final. `--stills` takes frame numbers, not seconds. |
| `engine/doctor.mjs`, `platform.mjs` | `node engine/doctor.mjs` checks Node, packages, Chrome, ffmpeg, Python, fonts and models, prints the exact fix for this system and renders a test frame; `--fix` installs the npm and pip parts. `platform.mjs` finds Chrome and ffmpeg on macOS, Windows and Linux (`CHROME`, `FFMPEG`, `COMIC_FONT`, `COMIC_ANGLE` override). |
| `audio/instruments.py`, `dsp.py` | Instruments from cartoon-3d-short (MIT): pluck, glock, vibes, musicbox, brass, pad, timpani, cymbal, brush… |
| `audio/sfx_lib.py` | Cartoon SFX kit + `Track`: pop, cork, snap, thud, clink, flap, whip, squeak, boing, creak, puff, fizz, stretch, sparkle, hop, tick. |
| `audio/voice.py` | Voice in, one command: speed (`--speed` or `--fit` seconds), local Whisper word times aligned to the script (script spelling, digits for numbers, ElevenLabs tags dropped), one cut per line of `cues.txt`, `timing.json`, optional `warp.json`. Prints the shot table and flags shots under 1 s or over 4 s. Also writes the mouth track: heroes with `talk` open and shape the mouth from the sound of the voice. |
| `audio/speak.py` | The voice itself: `script.txt` → `take.wav`. `--engine elevenlabs` (key in `ELEVENLABS_API_KEY` or `~/.config/elevenlabs/key`), `kokoro` (free, runs locally) or `say` (macOS, for timing only); `--voices` lists them. |
| `engine/film.js` | The frame of a film: renderer, light presets (day, noon, golden, night, indoor, space) with a switch per shot, camera moves (`move`, `orbit`, `look`), shot runner on `timing.json` cuts (or shot lengths before a voice), post, word subtitles. |
| `engine/kit/clockwork.js`, `mechcity.js` | The clockwork city: metals and stones, `Part` (thousands of pieces in a few draw calls), `gothic` / `classic` walls, `turret`, `petals`, `lattice`, `gear`, `table`, the move `mech`; the dusk city with a river, streets, lamps and cars, light that walks with the story, the closing medallion with your words, `cityFilm`. How: `references/CLOCKWORK.md` |
| `engine/beatwarp.js`, `audio/beats.py`, `audio/clockwork_sfx.py` | A film on the beats of a track: `beats.py track.mp3` measures beat, bar and the first strong beat; `anchors.json` says what lands on which bar, picture and sounds read the same file; ratchets, grinding, slams, a great bell |
| `engine/kit/camera.js` | **The camera of every new film: one path through one world** (`camera(F, keys)` → `F.run(shots, { camera: CAM })`). A key says on which word it arrives, at what, how close (`macro … face … wide … aerial`), from which side, how long it stands. Follows moving things, steps back on long flights, warns about blur, swinging and dead spots, and the audit finds walls in its way. `ownHands`: the viewer's own hands in the frame. |
| `engine/kit/seethru.js` | A thing turns to glass **in its own shape** and its insides are seen at work (`X.inside.add(...)`, `X.open(0..1)`); from a side, or a hole growing from a point; `only` opens one part (a cabin). `cutaway.js` stays for levels and counts in a box. |
| `engine/kit/ground.js` | The ground cut open from the side: layers, stones, roots, tunnels and cellars; above and below in one frame. |
| `scripts/camera.py` | Measures the camera of a finished film (stands, pushes, goes round, breaks a minute) against vertical films with a million views; part of `check.py`. |
| `scripts/new_film.py` | Beat sheet (`beats.md`) → a scene that renders at once: heroes, one function per shot with its camera, pose, caption or bubble; cues.txt, placeholder timing.json, music/sfx sketches. Example: `references/beats-example.md`. |
| `engine/timing.js`, `audio/timing.py` | Read `timing.json` in the scene and in music.py/sfx.py: `T.cuts`, `at(T, 'phrase')`, `warper(old, new)`, `wordSubs()`. |
| `audio/mix.py` | Final mix at fixed levels like cartoon-3d-short: voice -15 LUFS, music -26 (a background bed, 3 dB dip under the voice), SFX -28. Music is never normalised up on its own. |
| `scripts/check.py` | **One command before showing anything:** `python3 scripts/check.py SCENE_DIR [--video final.mp4] [--ref reference.mp4]`. Text on faces, safe zone, text size and reading time, heads cut or hidden, spoken numbers vs screen, holds over 2 s, motion and cut rate next to a reference, sound level; makes `check.jpg` (and a fast `draft.mp4` when no video is given). |
| `scripts/sheet.py`, `compare.py`, `frozen.py` | The parts of it on their own: contact sheet; side by side with a reference video; holds and motion. |
| `scenes/payday/` | Film 1 (night, money): wallet → winged bills fly out of the window → calendar crosses → sad hero, moth on head. |
| `scenes/honey/` | Film 2 (day, science): old honey pot → glowing honey drip → germs dry out → "STILL GOOD!". **Copy this as the template.** |
| `scenes/spill/` | Film 5 (36.7 s, voice, storm → day → year 3000): how a container of toy bricks fell into the sea. Built with the whole pipeline, so it shows every new piece: `act`, `walkTo`, the voice-driven mouth, `Sea.storm/wall`, hundreds of instanced bricks. |
| `references/STYLE.md` | Look values, palette, camera and depth rules, every trap already hit. |
| `references/frames/` | Approved frames to compare new work against. |
| `scenes/rail/` | Film 4 (look v2, 62 s, with voice): two steam engines, a storm, and a scoop that picks up water at speed. **The template for a full film in the v2 look.** |
| `scenes/look/` | Look v2 test: a gas station at golden hour. |

Needs: Node 18+, openai-whisper for voiced films (`pip install openai-whisper`), Google Chrome (or set `CHROME=/path/to/chrome`), ffmpeg, python3 with numpy and scipy. Run `npm install` once in `engine/` (three 0.169, puppeteer-core). Text uses the macOS system font; elsewhere put any heavy bold font at `engine/fonts/SF.ttf`.

## Pipeline
1. **Topic and facts.**
   - One idea that can be *acted out by objects*: money flies away, germs shrivel, a brain lights up.
   - Facts come from the last 3-5 years with a source, and must be checked against the full text.
   - No disputed numbers. When unsure, use a safe wording ("NEVER SPOILS", not "3,000 years").
2. **Script.**
   - English, spoken style. The hook is a strange scene or a contradiction with a stake.
   - One action per phrase.
   - Without a voice, the captions carry the story: 2-4 caption boxes plus one bubble per 10 s.
   - With a voice:
     - your own recording or a TTS voice (e.g. ElevenLabs);
     - every visual event lands 0-3 frames before its word.
   - **Voice in, one command** (see "Voice" below): `audio/voice.py` gives word times, shot cuts, subtitles and the score's timing.
3. **Beat sheet before code, then one command makes the scene.** Write `beats.md` (format: `references/beats-example.md`): title, light, heroes, and a table with one row per shot: cue words, light, camera (macro | hand | face | medium | full | group | wide | aerial | top | low | push | pull | orbit | crane | track, plus `cut` for a hard cut; the rows become one camera path), who, action (talk | laugh | point | cheer | shrug | think | sad | angry | surprised | arms), text (`caption: …` or `bubble NAME: …`, `/` breaks a line), len. Header line `world:` picks the set (step 5).
   - `python3 scripts/new_film.py beats.md <scene dir>` writes `index.html` on `engine/film.js` (world placeholder, heroes, one function per shot), `cues.txt`, `script.txt`, a placeholder `timing.json` (cuts from len) and music/sfx sketches on the same cuts.
   - `node engine/render.mjs <scene>/index.html --shots` gives the animatic: one numbered still per shot in `shots/sheet.jpg`. Show it before building the world.
   - Then build up: the world (step 5), acting and props per shot, the composed score (step 9). With a voice, `audio/voice.py` replaces the placeholder timing and every shot follows.
   - Something must change every 1-1.5 s. No hold over 2 s without movement.
4. **A new hero per film.** Pick `hair`, `outfit`, build, pattern, accessories (all types: head of `engine/kit/hero.js`), then skin, clothes and shoe colours; in beats.md `hero tom: like mechanic, hoodie #2a6a4a` starts from a ready one. Give every shot a real action (a `MOVES` one, a prop in the hand, a walk), not only a pose. Never repeat the previous film's hero or palette.
5. **Set.**
   - Start from a world kit: `world:` in beats.md (street | kitchen | lab | factory | sea | space | body) builds it, puts the heroes on its marks and picks the light (`indoor`, `space`, `day`...). Then dress it for this film: the film's own props, colours (`palette`, `cab`, `wall`, `hull`, `rocketCol` options), signs. Never ship a kit as it comes: two films in the same kit must not look alike.
   - Explaining what is inside something (a tank, a fridge, a lung, a box): `cutaway(scene, object, { liquid | items | gas, ghost, box })` plus `counter()` tied to the spoken number with `at(T, 'two thousand', 'end')`.
   - No kit fits: `buildRoom()` (look v1) or build a set from `rbox`/`mesh`/`M`.
   - Real things are ready models, not code boxes. Cars, appliances, furniture, tools, boats, rocks, plants, organs come from `models/catalog.json` (`put(scene, id, pos, { height })` from `kit/model.js`). The thing the story is about (the car, the fridge, the heart) is always a model, close to the lens. Search the catalog first (`python3 scripts/get_models.py --find word`); in beats.md `models: police_car, fire_hydrant` puts them into the scene. Not there? `get_models.py --add <sketchfab link> <id> length 4.2` checks the licence, adds it to the catalog and downloads it. Look at every new model (`render.mjs --look id sheet.jpg`): if it faces the wrong way add `"turn": 1.57` to its catalog line, if it has a stray floor add `"drop": "^Floor"`. Code-made objects are for what has to move in a special way (a glowing flask, a rocket lifting off, a cutaway box).
   - Depth checklist:
     - (a) something near the lens, blurred;
     - (b) the hero in the middle;
     - (c) far layers (city, a corridor) with fog;
     - (d) a visible light source (glow plus bloom);
     - (e) a light shaft or light pool;
     - (f) 5-8 small props;
     - (g) something alive in every shot: dust, clock, flapping, swinging lamp.
6. **Scene file.** Made by `new_film.py` in a project folder (one folder per video) on `engine/film.js`: `F.run(shots, { reset, update, overlay })`, each shot `{ cue, light, len, shot: (lt, len, k) => { F.move(k, p0, p1, look0, look1) or F.orbit(...); ...; return { focus, coc } } }`. Lights: `day | noon | golden | night | indoor | space` (`F.mood`). `scenes/rail/` is the full example of a hand-built film.
   - Contract: `window.FRAMES`, `window.FPS`, `window.renderFrame(f)`, `window.READY` (film.js sets them).
   - All motion is a pure function of `t`, which keeps renders deterministic and lets you jump to any frame.
7. **Stills check (mandatory before a full render).**
   - Run `node <skill>/engine/render.mjs index.html --stills 10,45,80,...`.
   - Tile the stills into a sheet and LOOK at it. Check faces under text, giant props in front of the lens, clipped hair or hands, unreadable signs, the hero sliding into frame on whip pans.
   - Then run `python3 scripts/compare.py` against a reference video you want to match for depth and brightness.
   - **Show no still before `--audit` has run on that scene.** Only the audit catches rubber arms: an arm that reaches (`handTo`) longer than 295 units is an `arm` error.
   - **Audit (mandatory, 20 s for a 48 s film):** `node <skill>/engine/render.mjs index.html --audit --scale 0.5` (`--only 4,7` = some shots). It goes through the whole film without drawing it and marks ✗: a hand that does not reach or reaches for nothing, a hand sunk in or behind its thing, a held thing that is invisible, floating or too thick for the grip, a wrist bent further than a wrist bends, a face too dark or burnt out, a blow without a wind-up, a heavy thing without weight, a shot where nobody acts, a prop over the eyes, a head or chest cut by the set (a car roof), feet in the air or in the floor, a pose or place that jumps in one frame, hair or clothes that change inside a film, a face cut in two by the side of the frame (also when only the last frames of a shot do it), unknown names. What it cannot see: a prop of the next shot lying in this one, so look at the corners of the frames too. `audit.jpg` shows each defect close up; `contacts.jpg` shows every hand on a thing.
   - Then LOOK at `contacts.jpg`: the audit measures geometry, it cannot see an ugly pose, a hidden hero or a thing that reads wrong.
   - The full render runs the audit itself and does not start while there is a ✗. A thing meant that way is allowed in its shot with the reason: `{ cue, ok: { feet: 'sits on the packet edge' }, shot(...) }`.
   - How to fix: the hand is short → `hero.stepTo('R', point, cam, { at: [120, 0] })` walks the hero there (arms no longer stretch past 355); a jump → `act()` or a `k` going 0..1, never `t > x ? POSE_A : POSE_B`; thick → hold the handle or the thin neck; over the eyes → handle on the far side, lower `at`.
8. **Render.**
   - `nice -n 19 node <skill>/engine/render.mjs index.html video.mp4`. It takes 0.25-0.55 s per frame on an 8 GB laptop: 60 s of film ≈ 7-16 min, the draft ≈ 1-2 min. If a whole film looks dim, raise its light: `F.LIGHTS.day.exposure *= 1.3` before `F.run`.
   - Run one heavy job at a time on small machines (8 GB).
   - **Only what changed is drawn again.** Render into the SAME file after an edit: the engine compares every frame by what it is built from, draws only the changed shots and glues them to the old ones without recompressing. Keep `<out>.shots.json` next to the video. `--changed` only says which shots changed (about 25 s); `--fresh` draws everything. A stopped render goes on from the last finished shot when started again.
   - For this a shot must look the same drawn alone and in the run of the film, and the engine refuses to start if it does not ("depends on the shots before it"). So: everything a shot moves, turns or shows is put back in `reset()`; a parked thing gets `visible = false`, not `y = -9`; call `updateMatrixWorld()` before reading `matrixWorld`; never `Math.random()`, take a seeded number.
   - A change in `engine/cine.js` (post effects) redraws the whole film.
   - `--from/--to` renders a separate piece.
   - First a draft: `--draft`, then `python3 scripts/check.py <scene>`; fix every ✗, look at `check.jpg`, and only then render the final. After the mix run `check.py <scene> --video final.mp4`.
9. **Sound: always made for the film.**
   - `music.py`: a real piece, composed the way `scenes/moonroad/music.py` is (read it first):
     - a written 4-8 bar theme (melody) over a chord progression;
     - a band with roles: bass line, chords/comping, drums or brushes, melody, soft pad;
     - each story section is an arrangement of that theme (full / stripped / minor / reprise);
     - stabs only on 1-3 key hits.
     NOT a string of sound effects with notes. Genre to fit the story (jazz trio, caper funk, march, waltz, bossa…); key, tempo and genre different from the last film (see the log below).
   - `sfx.py`: built from `audio/sfx_lib.py`, from the film's own objects.
   - Then `python3 audio/mix.py video.mp4 music.wav sfx.wav final.mp4 [voice.wav]`.
10. **Deliver.**
    - Send the mp4 and a contact sheet.
    - A draft with a known weak spot is not ready to show: fix it, or stage the shot differently. Never hand over a list of weak spots.

## Rules
- Flat-looking = rejected: depth comes from the world, not the hero. Put frames side by side with a reference before showing.
- Music and SFX are made by the skill for every film, matched to the story. Music is light, in the background: a composed theme with harmony, at -26 LUFS.
- A prop never moves by itself: a hero holds it (`reach()` + `hero.w2d/d2w`, the prop is placed from the hand point every frame) or something visible pushes it. A hero who uses a prop first picks it up on screen.
- **Passers-by must not skate.** Move a walker by exactly the speed of its clip (metres a second at real size): `walk_man_tshirt` 1.23, `walk_man_dark` 1.68, `walk_crowd` 1.49, the two Labradors about 1.0, the dachshund 0.6 (the dogs by eye). `walk_man_shirt` (1.52, clip 1.17 s) and `walk_woman_coat` (0.93, clip 2.8 s) already walk forward inside the clip: take that shift out before you move them. `walk_crowd` holds 18 people, pick one with `{ part: /^Object_23$/ }`. Many copies of one walker: `SkeletonUtils.clone(m.g)` with its own `AnimationMixer` on `m.anims[0]`, do not load the model again.
- Things with a handle are held by the handle, not with a fist over the body: `hero.hold('R', cup({ color }), { ...HANDLE, ang: -0.1 })` from `kit/props.js` (left hand: `cup({ side: 'L' })`, `ang: Math.PI + 0.1`). Anything as wide as a glass (`hand: 'grip'`, r >= 0.05) lies in the hand with only the thumb in front. Look at every held prop in a close crop before the final render.
- **Every held prop, seat and car goes through `kit/grip.js`.** `hero.hold()` with own numbers only for props drawn in code. When the guess of `grip()` is wrong, name the kind: `{ by: 'top' }` for a bucket, a lantern, a basket; `{ size: 0.16 }` when the model has the wrong size; `{ flip: true }` when a phone or a clipboard shows its back. The arm pose sets where the hand is, `dir` sets where the prop points: change `dir` first, then the arm.
- **Light on heroes.** Place the lamp first, the hero follows by itself: never paint a light side by hand. The audit measures every face in two real frames of each shot (`light`): white of the eyes under 36 % = too dark, more than 22 % pure white = burnt out; `--faces` prints the numbers; `ok: { light: 'why' }` allows a dark face on purpose. Heroes in cars: `rideIn()` clears tinted windows. Motion blur stops at the cut, so a frame never mixes two shots.
- **Nothing starts or stops at once.** Every blow, lift, throw and jump goes through `kit/action.js`, put `hitAt` / `at` on the word. A blow without somebody or something answering it is half a blow: the target gives (`give`), the neighbour gets `react()` or `flinch()`. Name `kg` whenever the size lies (lead, foam, an empty box). The audit marks `blow` (no wind-up, or it stops dead), `weight` (8 kg and more fly up like a feather), `idle` (a shot of 1.6 s and longer where nobody acts); allow on purpose with `ok: { idle: 'why' }`.
- **Cloth and hair.** Do not paint threads or strands by hand, `detail` does it. The audit marks `hair` (hair of the skin's colour, a hat under a helmet) and `cut` (hair, hat or arm outside the hero's canvas). Films made before stay as they were: `detail` is off unless the film asks for it.
- **A remark becomes a check.** When somebody points at a defect in a film: 1) fix the film; 2) add a line to `engine/memory.json` (what was seen, in plain words); 3) add a pair of shots to `scenes/_memory/index.html`, the defect and the right version; 4) write the check in `engine/seen.js` or `audit.js` until `render.mjs --memory` is all ✓; 5) run the audit of the last two films, a check with false alarms gets switched off in people's heads. If no machine can see it, the line gets `eyes` with a question instead of `kind`, and `check.py` asks it before every delivery: answer each one on the contact sheet.
- **Kinds that came from remarks:** `ghost` (world shines through a hero), `label` (writing half buried), `wire` (a wire runs into a wall), `fly` (a small thing sets off by itself), `rain` (falls up), `smooth` (over a quarter of the picture is one surface without texture), `dark` (picture too dark), `twin` (a hero of one of the last three films again, compared through `cast.json` next to the scenes). On purpose = `ok: { twin: 'the same host in every film' }`.
- In a car the camera looks from the driver's side (`side: -1`, camera on -z) or through the windscreen. A car whose windows are solid is no use with a driver: `cabin()` warns and the audit marks `face`. `car_volvo240` is a set of several cars.
- A held object must read as that object from the first frame: hands grip its edges and are drawn ON TOP of it (thumbs over the front), arms never cross it, and it carries its tell-tale details (wallet: stitching, a bill peeking out, a snap tab).
- Labels and signs on round objects are curved to the surface (a slice of the same lathe/cylinder, a few mm proud), never a flat plane that sinks into it.
- Every film looks new: new hero, palette, set layout and light. Only the manner stays the same.
- No camera shake. Use smooth eased moves; small squash on impacts is OK.
- **One camera path, not a move per phrase** (`references/STYLE.md`, Camera). Build the world on every side the camera will see. Plan at least one look inside something (`seethru`, `groundCut`) when the film explains how a thing works.
- Text must be readable. Caption boxes go at the top (y ≈ 250, inside the Instagram safe zone x 80-1000), word subtitles low (y ≈ 1490), never over a face. Bubbles sit beside the head, with the tail pointing at the mouth from below or the side.
- The camera stays above the ground: on a slope take the height from the ground function (`ground(x, z) + 0.9`). Below it the sand disappears and the frame shows the sea underneath.
- Look at the film with eyes after the checks: they catch text, holds and numbers, not a dull or strange shot.
- Whip pans must not pass in front of a hero's head at head height: route the camera above it (an extra key) and check stills mid-pan.
- Never put text or plates on faces. Never let props cut through other geometry.
- Never use competitors' characters, names or assets. Facts must be checked.

## Film log (pick a different genre, key, tempo and light next time)
| Film | Light / palette | Hero | Music |
|---|---|---|---|
| payday | night; violet walls, moonlight + warm pendant | spiky hair, red hoodie | light bossa nova, D major, 128: nylon guitar, bass, shaker, flute theme → dead stop on the whip pan → three low hits on the X marks → Gmaj7→Gm6 droop → Dmaj7 |
| honey | day; peach walls, blue kitchen | bun, glasses, green dress, dark skin | cool-jazz trio, Eb major, 109 swing: walking bass, brushes, vibes theme over ii-V-I → C minor sneaky bar for germs → soft horn hit → Eb6/9 |
| rail | summer day → storm night; red vs green engines, brass | captain (moustache, pinstripes), driver in a cap | Victorian galop, G major, 2/4 at 120: glock and plucked tune → oom-pah band → pompous tuba for the rival → storm → full band on the scoop |
| spill | storm night → grey-blue day → golden beach → neon year 3000; toy-brick colours | captain with a white beard, boy in a red beanie, scientist in a lab coat, mohawk in a spacesuit | sea shanty, D major, 6/8: timpani and horn in minor → plucked tune → full crew → music box → tiptoe and a dead stop |


**Acting:** never pass a bare pose to `hero.draw`. Always use `hero.draw(life(hero, t, {...}))` with `talk`/`laugh` ranges for every bubble, and an emotion (brows, turn, lean) in each shot. See LOOK-V2.md, round 4. Template for a full film in the v2 look: `scenes/rail/`.

## Voice
0. No recording? `python3 audio/speak.py scenes/X` makes `take.wav` from `script.txt`.
1. Put the voiced text in `script.txt` in the scene folder (ElevenLabs tags in [brackets] are fine; a line starting with `#` is a note).
2. Write `cues.txt`: one line per shot, the first words that shot starts on, as in the script ("forty miles out" or "40 miles out"). Line 1 is shot 1 (starts at 0). A long phrase may get two lines: that is how a shot splits.
3. `python3 audio/voice.py scenes/X --voice take.mp3 --script scenes/X/script.txt --fit 60` (or `--speed 1.25`). Read its shot table: under 1 s is a flash, over 4 s should split.
4. In the scene: `const T = await loadTiming(); const C = T.cuts;` shots are `[C[i], C[i+1], fn]`, `FRAMES = Math.round(T.duration * 30)`, subtitles `wordSubs(g2, t, T.words)`, events tied to words with `at(T, 'dropped the spoon')`, bubbles as `C[i] + 0.3 .. C[i+1]`. A split shot continues with `fX(lt + C[i] - C[i-1])`. Never hard-code a time.
5. In music.py/sfx.py: `T = timing.load(__file__)`, length `T.duration`, hits on `T.at('phrase')`. A score written before the voice goes through `T.warp(t)` (`voice.py --warp-old` with the old cut list).
6. `node engine/render.mjs scenes/X/index.html --check`: every ✗ is a number on screen that disagrees with the voice. Fix before the full render.
7. Re-voicing (new take, other speed) = run step 3 again and re-render. Nothing else changes.

## Rendering while someone is using the computer
Add `--gentle` to any `render.mjs` mode: background priority, two encoder threads, a pause after every frame (the GPU has
no priorities, only pauses help). A 10 s film takes about 20 min. Check framing first with `--stills ... --scale 0.4 --gentle`.
A black render with "Context Lost" means the GPU was hung by one drawing call: usually `ctx.filter = 'blur()'` set on
hundreds of strokes of a big canvas. Draw first, blur the finished canvas once (see `soften` in `scenes/moonroad`).
Short films to copy from: `scenes/moonroad` (road into space, 9.4 s), `scenes/inside` (body, vein, lungs, brain, 10 s).
