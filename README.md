# comic-print-short

A free skill for Claude Code that makes vertical animated shorts entirely in code: flat 2D comic heroes in a lit 3D world, with its own music and sound effects.

![Frames from the rail film](docs/rail-frames.jpg)

**Demo:** [docs/rail-demo.mp4](docs/rail-demo.mp4), a 62 s story about British steam engines that picked up water at full speed.

No image or video generator. Claude writes a three.js scene, headless Chrome renders it frame by frame, and Python composes the score and the sound effects for each film.

## What you get
- **Comic heroes.** Big round eyes, halftone shading, ink outlines; they talk, laugh, lean and react in every shot.
- **A real 3D world.** Physical materials, sky and clouds, soft shadows, rain, smoke and spray, motion blur, depth of field, bloom.
- **Comic text.** Caption boxes, speech bubbles and word-by-word subtitles that stay off faces.
- **Its own sound.** A composed theme per film (bossa, jazz trio, galop…) plus effects from the film's own objects, mixed under a voice.
- **Voice in one command.** Word times, shot cuts, subtitles and music timing from your voice file and script; a check that every number on screen matches the number spoken.
- **Checks.** Contact sheets, a side-by-side against any reference video, and a detector for shots that stand still for more than 2 seconds.

## Install
1. Put this folder at `~/.claude/skills/comic-print-short`:
   ```bash
   git clone https://github.com/ViktorElenich/comic-print-short ~/.claude/skills/comic-print-short
   ```
2. Install the renderer's dependencies:
   ```bash
   cd ~/.claude/skills/comic-print-short/engine && npm install
   ```
3. You also need Google Chrome, ffmpeg and Python 3 with numpy and scipy (`pip install numpy scipy`). On a system without Chrome at the macOS path, set `CHROME=/path/to/chrome`.
4. Download the 3D models the worlds use (about 1 GB; not stored in this repo). Poly Haven models need nothing. Sketchfab models need a free account: copy your API token from sketchfab.com → Settings → Password & API, and save it to `~/.config/sketchfab/token`. Then:
   ```bash
   cd ~/.claude/skills/comic-print-short && python3 scripts/get_models.py          # all of them; or give ids: get_models.py fridge_retro heart_real
   python3 scripts/get_models.py --list                                             # what is downloaded
   ```
   Without the models every world still builds from its code-made objects, it just looks simpler.

Then ask Claude Code: *"Make a comic-print short about why honey never spoils."*

## From beat sheet to animatic in a minute
Write one row per shot (cue words, camera, who, action, caption or bubble), and one command makes a scene that renders at once:
```bash
python3 scripts/new_film.py references/beats-example.md scenes/jar
node engine/render.mjs scenes/jar/index.html --shots     # one numbered still per shot -> scenes/jar/shots/sheet.jpg
```
Cameras: wide, medium, close, push, pull, orbit, crane, low, track. Lights: day, noon, golden, night, indoor, space. Then Claude builds the world, the acting and the score on top of it.

## Ready worlds
One line in the beat sheet, `world: street`, and the heroes stand in a built set with its light:

![worlds](docs/worlds.jpg)

| world | what is in it |
|---|---|
| `street` | facades with shops and signs, ten real car models, ornate lamps, trees by season, weeds, wires, zebra, traffic light; day or night, dry or wet per shot |
| `kitchen` | retro fridge (or an open one with shelves), stove with glowing burners, kettle, microwave, dining table with fruit and a tea set, plants, pictures, window with real trees |
| `lab` | flasks that glow, beaker on a burner, microscopes, chemistry set, burette stand, multimeter, fume hood, whiteboard |
| `factory` | conveyor carrying real boxes, industrial robot arms, pipes with valves, overhead crane, pallets, drums, gas bottles, sparks |
| `sea` | waves, a pier with barrels and crates, a fishing boat riding the swell, rowing boat, sailing ship, coast rocks, lighthouse |
| `space` | moon craters with scanned rocks, a lunar module, Earth with clouds, ringed planet, a rocket that launches |
| `body` | écorché figure whose muscles turn to glass: real skeleton, heart beats, lungs breathe, liver, gut, kidneys, brain; any organ glows |

Any of about 125 ready models goes into a scene by id: `put(scene, 'fridge_retro', [x, 0, z], { height: 1.8 })`. The list is `models/catalog.json`.

**Cutaway for anything.** `cutaway(scene, object, { liquid | items | gas })` puts a glowing glass box around a fuel tank, a fridge, a box on the belt, and shows the level, the items or the gas inside, with a counter on screen that runs to the spoken number.

## Render an example yourself
```bash
cd ~/.claude/skills/comic-print-short
node engine/render.mjs scenes/honey/index.html honey.mp4
python3 scenes/honey/music.py music.wav && python3 scenes/honey/sfx.py sfx.wav
python3 audio/mix.py honey.mp4 music.wav sfx.wav honey-final.mp4
```
A frame takes about 0.3 s on a laptop, so a 60 s film renders in about 10 minutes.

## Add a voice
Record or generate the voice, then one command does the rest: speed, word times (local Whisper), a cut before every shot's first word, word-by-word subtitles and the score moved to the new cut.
```bash
pip install openai-whisper
python3 audio/voice.py scenes/rail --voice take.mp3 --script scenes/rail/script.txt --fit 62
node engine/render.mjs scenes/rail/index.html --check   # numbers on screen vs the voice
```
The rail film was voiced with ElevenLabs; that file is not in the repo, but its `timing.json` is, so the scene renders with subtitles as it is.

## Inside
| Folder | What |
|---|---|
| `SKILL.md` | The instructions Claude follows: pipeline, rules, traps. |
| `engine/` | `cine.js` (cinematic world), `comic.js` (heroes, captions, bubbles), `anim.js`, `render.mjs`, and kits for rooms, props, heroes and railways. |
| `audio/` | Instruments, an SFX kit and the mixer. |
| `scenes/` | Four complete films to copy: payday, honey, look (gas station), rail. |
| `references/` | Style values and every trap already hit, with fixes. |

## Credits
3D models: Sketchfab authors under CC-BY 4.0 and Poly Haven (CC0); every model with its author and link is in `models/CREDITS.md`. If you publish a film that shows a CC-BY model, credit its author.

The instruments and the mix levels come from cartoon-3d-short (MIT); its license is in `THIRD_PARTY_LICENSE-cartoon-3d-short`. Built with [three.js](https://threejs.org) and [Puppeteer](https://pptr.dev).

This is a work in progress: new kits and films will be added.
