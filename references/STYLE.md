# Comic-print look book (values that are in the code, and why)

## Hero (engine/comic.js drawHero, 600x1000 design canvas, soles at y 975)
- Head: rounded tile 300x330, r 110, centre (300, 280). Eyes touch: centres ±62, radius 62 (shock 70-72, pupil 14). Brows are thick 16 px strokes.
- Ink #16163a, 12 px. Shading is a halftone crescent: the shape minus a copy shifted toward the light (evenodd clip), dots 3.6 px on a 12 px grid, plus a 16 % tint.
- Card height 2.35 m. Arms are stick limbs, 50 px wide, two segments. Poses live in kit/hero.js `ARMS`. Hands are 30 px circles. `handsDraw` puts props in hands.
- Expressions: mouth smile | grin | shock | wobble | flat; brows [-1..1] (−1 = sad, +1 = angry/surprised); `lids` 0..1; `eyeSquash` for squints; `sweat` drops.
- Keep everything inside the card: hair top y ≥ 10, hands within x −200..800 (the card is 1000 wide, hero drawn at offset 200).
- The card is LIT (Lambert + 0.6 emissive) and turns 60 % toward the camera (`hero.face(cam)`), with a contact-shadow blob under it.

## World
- Toon ramp with 7 steps (`softRamp()`): `[46, 78, 112, 150, 190, 225, 250]`. The old 3-step ramp looked flat.
- Ink: inverted hull, 0.025 for big objects, 0.008-0.015 for small ones.
- Post chain: render → Bokeh DOF → UnrealBloom (strength 0.5-0.55, radius 0.4, threshold 1.02) → halftone (threshold 0.34-0.36, dot darkness 0.62-0.66, cell 9 px) → output.
  - Only emissive things above 1.0 glow: moon, bulb, honey. Lit walls must stay below 1.0, otherwise frames and clocks burn white.
- Lens blur: aperture 0.0014-0.0016 on wide shots, 0.0024-0.0028 on close-ups and inserts. Focus = the camera's look point (`camRig`).
- Light presets live in kit/room.js:
  - **night**: moon key #9fb0ff 1.1, hemisphere #6f7fd8 0.55, warm pendant #ffb866 9, fill #ff9a6a 2.5.
  - **day**: sun #fff1d6 2.3, hemisphere #cfe3ff 1.05, fill #ffd2a0 2.2.
- Fog: night ['#1b2350', 7, 26], day ['#bfe0ff', 8, 32]. It only touches the outside layers, so they recede.

## Depth checklist (the reason v1 looked flat)
Near blurred object · hero in the middle · far layers outside a real window hole (skyline at −6.5 m and −14 m, sky at −24 m) · a light source you can see (with glow) · a light shaft or pool · 5-8 props on shelves and walls · wainscot and rails for relief · moving life in every shot (dust in the beam, clock, swinging lamp, wings).

## Camera
- **The film is one flight** (`engine/kit/camera.js`). Hard cuts only between two worlds or between "my eyes" and "outside".
  - Every key arrives ON the word that names the thing, stands 0.5-1.5 s while the thing acts, then flies on in 0.6-1.2 s. One move per phrase: a straight push or pull, one long arc in one direction, or following something.
  - Sizes alternate: whole → hands or macro → over the shoulder or from above → face. Two neighbours of the same size read as a dead spot.
  - Never swing left and right. A turn back needs a stop of 1.2 s first. The horizon stays level.
  - Stand still for the thing that changes (a section, a level, a crowd), with `creep: 0`, 3 s at most. Everywhere else a slow push stays in the hold (`creep` 0.05-0.1).
  - Come back to the same view to show what has changed.
  - Through things: into a machine, under the ground, through glass (`through: true`). It is the strongest move there is: at least one per film if the topic has an inside.
  - Out of the viewer's own eyes: `eye` + `ownHands` for "you …" lines.
  - Corridor (`scripts/camera.py`): stands under 30 % of the time, pushes over 22 %, goes round over 22 %, under 18 cuts and jerks a minute. A calm film with a strong topic can do without: it is a habit of hits, not a law.
- 1080x1920, fov 40. The visible width is only ~0.36 × distance, so a 1 m object needs ≥ 2.8 m of distance. Head height on screen: CU 0.3, MS 0.45.
- Eased keyframes (`keys`), with a new move every 1-2 s. Whip pans are fine (0.6-0.8 s), but check that the hero card doesn't sweep through the frame (payday: fixed with a high key at 4.55 s).
- No shake. Squash ±5 % on impacts.

## Text
- `captionBox(g, lines, x=80..120, y=250..360, rot ±0.02-0.035)`: yellow #ffe14d, or white for the second line; 900 weight, 60-66 px, offset ink shadow. Pops in over 0.28 s with overshoot.
- `bubble(...)`: placed beside the head, from the screen position of `hero.d2w(470, 90)`. The tail points down to the head. Never over the face.
- Watch for: captions over the face in an opening close-up. Fix by framing the head lower, or by moving the caption.

## Sound
- The music is an original cue per film from audio/instruments.py, laid out by beats: each section of the story gets its own colour, and stabs land on the punch words.
- SFX come from audio/sfx_lib.py: one sound per visible event (pop on every caption, flap on wings, clink on metal, fizz on shrivel).
- mix.py: voice −15, music −26, SFX −28 LUFS (cartoon-3d-short levels). No voice → the film plays at about −23 LUFS on purpose; never push music to −14.

## Traps already hit
- A shader with `pow()` of a number a hair below zero gives NaN, and the bloom spreads one such pixel over a black rectangle. Clamp the base.
- A tag inside a cut of the ground is hidden by the soil in front of it: put it in front of the face of the cut, or at a place in the frame.
- A flat label on a round pot sinks into it. Curve it (lathe slice).
- A spoon flying on its own reads as nothing. The hand must carry it (kit/hero.js `reach`, `w2d`).
- Canvas: a builder that calls beginPath() wipes the clip. Build shapes into Path2D.
- textAlign leaks between draws. Set it explicitly (captionBox sets 'left').
- Thought-cloud gaps showed as black triangles. Fix with moveTo before each arc and a central ellipse.
- A bloom threshold of 0.85 burnt window frames and clocks white; 1.02 is safe.
- A pendant bulb or clock behind the hero's head looks like a hat. Check the opening frame.
- A lid or prop flying toward the lens fills the frame. Fly props sideways.
- A spoon left at the mouth crosses the face. Hide or remove props after their beat.
- A bubble tail above the bubble happens when the head point is above it. Compute the tail from a point at the side of the head.
