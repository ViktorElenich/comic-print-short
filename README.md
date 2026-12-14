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
| `street` | facades with shops and signs, cars, lamps, trees, zebra, traffic light; day or night per shot |
| `kitchen` | cabinets, stove with glowing burners, kettle, fridge, table, window with a view |
| `lab` | flasks that glow, beaker on a burner, microscope, centrifuge, fume hood, whiteboard |
| `factory` | running conveyor with boxes, robot arm, overhead crane, skylights, sparks |
| `sea` | waves, a pier, a boat riding the swell, buoy, gulls, lighthouse island |
| `space` | moon craters, Earth with clouds, ringed planet, a rocket that launches |
| `body` | anatomy model whose skin turns to glass: heart beats, lungs breathe, any organ glows |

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
The instruments and the mix levels come from cartoon-3d-short (MIT); its license is in `THIRD_PARTY_LICENSE-cartoon-3d-short`. Built with [three.js](https://threejs.org) and [Puppeteer](https://pptr.dev).

This is a work in progress: new kits and films will be added.
