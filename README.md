# comic-print-short

A free skill for Claude Code that makes vertical animated shorts entirely in code: flat 2D comic heroes in a lit 3D world, with a voice, its own music and its own sound effects.

![Moving frames from the sample films](docs/demo.gif)

No image or video generator. Claude writes a three.js scene, headless Chrome renders it frame by frame, and Python composes the score and the sounds for each film.

## Examples
Click a picture to watch the film with sound.

| Drive straight up (9 s) | Look inside you (10 s) |
|:---:|:---:|
| [![A car drives up a vertical road into space](docs/moon-road.gif)](https://cdn.jsdelivr.net/gh/ViktorElenich/comic-print-short@main/docs/moon-road-demo.mp4) | [![A glass body: heart, vein, lungs, brain](docs/look-inside.gif)](https://cdn.jsdelivr.net/gh/ViktorElenich/comic-print-short@main/docs/look-inside-demo.mp4) |
| A road bends up into the sky, past the Earth, to the Moon. The driver's beard grows on the way.<br>Code: [`scenes/moonroad`](scenes/moonroad) | Muscles turn to glass, the camera dives to the heart, rides a vein, then visits the lungs and the brain.<br>Code: [`scenes/inside`](scenes/inside) |

| Rain on a bookshop (6 s, silent) | A boat in a storm (5 s, silent) |
|:---:|:---:|
| [![A dry street gets wet: puddles, a fogged window, neon](docs/rain.gif)](https://cdn.jsdelivr.net/gh/ViktorElenich/comic-print-short@main/docs/rain-demo.mp4) | [![A grey model turns into a ship at sea](docs/storm.gif)](https://cdn.jsdelivr.net/gh/ViktorElenich/comic-print-short@main/docs/storm-demo.mp4) |
| The stone darkens, puddles fill and mirror the window, the glass fogs up.<br>Code: [`scenes/_rich/books-trial.html`](scenes/_rich/books-trial.html) | Texture, water, foam, lamps and rain switch on one after another. There is a flash of lightning near the end.<br>Code: [`scenes/_rich/trial.html`](scenes/_rich/trial.html) |

The first two use the free local voice, and each has its own score and sound effects written in Python. The facts and their sources are at the top of each `script.txt`. To make your own, say something like *"Make a 10-second comic-print short about what happens inside a volcano."*

**Longer films:** [the container of toys that fell into the sea](https://cdn.jsdelivr.net/gh/ViktorElenich/comic-print-short@main/docs/spill-demo.mp4) (37 s, free local voice) · [the steam engines that drank at full speed](https://cdn.jsdelivr.net/gh/ViktorElenich/comic-print-short@main/docs/rail-demo.mp4) (62 s)

## A city that builds itself
| London (32 s) | Paris (10 s) |
|:---:|:---:|
| [![Big Ben, the London Eye, St Paul's and Tower Bridge assemble themselves](docs/london.gif)](https://cdn.jsdelivr.net/gh/ViktorElenich/comic-print-short@main/docs/london-demo.mp4) | [![The Eiffel Tower folds up from a turntable](docs/paris.gif)](https://cdn.jsdelivr.net/gh/ViktorElenich/comic-print-short@main/docs/paris-demo.mp4) |
| Four landmarks in one flight, every part lands on a beat.<br>Code: [`scenes/london`](scenes/london) | One building, the one to copy first.<br>Code: [`scenes/eiffel`](scenes/eiffel) |

No heroes and no voice here. Landmarks rise out of turntables full of gears, walls fold up, domes shut like flowers, and a medallion with your words closes over the city. The dusk, the river, 33,000 houses, the street lamps and the cars are ready, and so are the sounds of the machinery. Everything is built in code, without 3D models.

Say *"Make a clockwork city film about Rome, start with the Colosseum."* Claude reads [`references/CLOCKWORK.md`](references/CLOCKWORK.md) and builds the landmark from the parts.

Be ready for some work: this is not "any city in one click". A plain tower comes together quickly, a cathedral takes several rounds. Start with one building.

To put it on music, `python3 audio/beats.py track.mp3` finds the beat and the bars, and `anchors.json` says which part lands on which one. The films above have only their own sounds, add a track you have the rights to (or one from the Instagram library).

## First film in 15 minutes

Fifteen minutes gets you a moving draft with a voice. A finished film with its own props and score took Claude about 25 minutes from script to final render in the case of the toy-container film above.

1. **Install** (once):
   ```bash
   git clone https://github.com/ViktorElenich/comic-print-short ~/.claude/skills/comic-print-short
   cd ~/.claude/skills/comic-print-short
   node engine/doctor.mjs --fix
   ```
   The doctor checks every part, installs the npm and Python packages, and prints the exact command for anything it can't install on its own. It ends with a test frame.
2. **Make a scene from the example beat sheet** (one row per shot: words, camera, who, what they do, text):
   ```bash
   python3 scripts/new_film.py references/beats-example.md scenes/jar
   node engine/render.mjs scenes/jar/index.html --shots      # one still per shot: scenes/jar/shots/sheet.jpg
   ```
3. **Give it a voice.** Yours, ElevenLabs, or the free local one:
   ```bash
   pip install openai-whisper kokoro-onnx soundfile
   python3 audio/speak.py scenes/jar                         # script.txt -> take.wav
   python3 audio/voice.py scenes/jar --voice scenes/jar/take.wav --script scenes/jar/script.txt
   ```
   The cuts, the subtitles and the heroes' mouths now follow the voice.
4. **See it move, with all checks:**
   ```bash
   python3 scripts/check.py scenes/jar                       # draft.mp4 + check.jpg + a list of what to fix
   ```
5. **Hand it to Claude Code:** *"Finish the film in scenes/jar: build the world, the acting and the score."* Or skip steps 2-4 and just say *"Make a comic-print short about why honey never spoils."*

## Heroes
![Heroes](docs/heroes.jpg)

Every hero is drawn in code and redrawn on every frame: 34 hair and hat types, 21 outfits, 7 builds, patterns, beards, glasses, and hands with fingers that point, pinch, grip a mug or make a fist. They blink, breathe, walk, run, cough, clap, slip and laugh, and their mouths follow the sound of the voice. In a beat sheet a hero is one line, from scratch or starting from one of 27 ready ones:
```
hero mia: kid, beanie, hoodie, skin #f2c49b, hoodie #ffd23c
hero tom: like mechanic, hoodie #2a6a4a
```

**They touch things properly.** Grips, seats and car cabins are measured from the 3D model itself, so a hand closes around the handle and a driver fits under the roof. Heroes take the light of the scene, wear real cloth (relief from CC0 scans) and swing, lift, throw and catch with weight.

![Six heroes in real cloth with combed hair](docs/detail.jpg)

## Worlds
![Worlds](docs/worlds.jpg)

One line in the beat sheet, `world: street`, and the heroes stand in a built set with its light.

| world | what is in it |
|---|---|
| `street` | facades with shops and signs, ten real car models, ornate lamps, trees by season, zebra, traffic light; day or night, dry or wet per shot |
| `kitchen` | retro fridge (or an open one with shelves), stove with glowing burners, kettle, microwave, dining table, plants, window with real trees |
| `lab` | island bench, glowing glassware, microscopes, chemistry set, fume hood, whiteboard |
| `factory` | conveyor with real boxes, robot arms, forklift, loading gate, pipes with valves, overhead crane, pallets, drums, sparks |
| `sea` | waves from calm to storm, one giant wave on demand, a pier, a fishing boat riding the swell, sailing ship, rocks, lighthouse |
| `space` | moon craters with scanned rocks, a lunar module, Earth, a ringed planet, three rockets to launch |
| `body` | an écorché figure whose muscles turn to glass: real skeleton, beating heart, breathing lungs, liver, gut, kidneys, brain |

## Water, glass and rain
![A bookshop in the rain, a hero under an umbrella, a boat in a storm, the same storm in a bottle](docs/rich.jpg)

`film({ rich: true })` turns on the rich look, and `new_film.py` writes it into every new film. You get water you can look into, thick glass, scanned wood and stone, light that things throw on each other, and rain that shows on what it hits: puddles with a mirror, rings, splashes, a fogged window you can draw on, wet cloth.

Every trick has a switch from 0 to 1, so a scene can start as grey plastic and come alive on the words:
```js
F.rich.knobs = (t) => ({ all: 0, wet: ramp(t, 1.2), puddle: ramp(t, 2) });
```
The scans come from Poly Haven (CC0) and download by themselves. Start from a scene in `scenes/_rich/`; the table of switches and the traps are in `references/LOOK-V2.md`, Round 5. A rich scene takes about twice as long to render. Films made without the flag look the same as before.

## Models
1,213 ready models, from a pigeon to the Eiffel Tower, go into any scene by id and stand there in their real size: `put(scene, 'tram_vintage', [x, 0, z])`, or `models: tram_vintage, fire_hydrant` in the beat sheet. The files are not in this repo. `models/catalog.json` has a link, the author, the licence and the size of each, and the renderer downloads a model the first time a scene asks for it.
```bash
python3 scripts/get_models.py --find train                  # search
node engine/render.mjs --look tram_vintage,horse sheet.jpg  # see them from both sides, with a hero for scale
python3 scripts/get_models.py --add https://sketchfab.com/3d-models/... my_boat length 6   # add your own find
```
72 of them can move: an elephant walks, a tiger runs, a shark swims (`m.play(t, { clip: 'walk' })`). See `scenes/parade/`.

For a living street there are walking people (`walk_man_tshirt`, `walk_man_shirt`, `walk_man_dark`, `walk_woman_coat`, `walk_crowd`), dogs on a walk (`dog_walk_yellow`, `dog_walk_black`, `dog_walk_dachshund`), a pecking pigeon (`pigeon_moves`) and a flying dove (`dove_flying`).

Poly Haven models (about 520) need nothing. Sketchfab models need a free account: copy your API token from sketchfab.com → Settings → Password & API, and save it to `~/.config/sketchfab/token`. Without a model the worlds use simple objects made in code. `python3 scripts/get_models.py` downloads everything the built-in worlds use at once, about 1 GB.

## One camera for the whole film
The camera flies one path through one world instead of making a new little move for every phrase. A key says on which word it arrives, at what, how close and from which side:
```js
const CAM = camera(F, [
  { at: 0, on: [0, 1.2, 0], size: 'medium', az: 20 },
  { at: 'wheels', on: rollers, size: 'macro', az: -30, hold: 0.8 },
  { at: 'you', on: hero, size: 'face' },
]);
F.run(shots, { camera: CAM });
```
It follows things that move, goes through walls when told to (`through: true`), and warns about blur, swinging and dead spots. The audit finds anything that blocks the view. `new_film.py` writes the path for you from the camera column of the beat sheet.

**See-through things.** `seethru(scene, object, { from: 'front' })` turns the shell of a machine, a cabin or a head to glass in its own shape, and whatever you add with `X.inside.add(...)` is seen working inside.

**Under the ground.** `groundCut(scene, { layers, holes, stones, roots })` cuts the ground open from the side: the street above and the cable, tunnel or cellar below in one frame.

`python3 scripts/camera.py film.mp4` measures the camera of any finished film: how long it stands, pushes and goes round, and how many cuts and jerks there are in a minute.

**Cutaway for anything.** `cutaway(scene, object, { liquid | items | gas })` puts a glowing glass box around a fuel tank, a fridge or a box on the belt, and shows what is inside, with a counter that runs to the spoken number.

## The engine looks for its own mistakes
```bash
node engine/render.mjs scenes/jar/index.html --audit --scale 0.5   # the whole film, without drawing it
node engine/render.mjs scenes/jar/index.html jar.mp4               # runs the audit first, does not start on a ✗
node engine/render.mjs --memory                                    # proves that the known mistakes are still caught
```
The audit measures every shot: a hand that misses or sinks into its prop, feet in the floor, a head through a car roof, a wrist bent too far, a face too dark, a pose that jumps, a blow without a wind-up, a thing that flies by itself, a half buried label. It writes `audit.jpg` with a close-up of each defect. If something is meant that way, say so in the shot: `ok: { feet: 'sits on the edge' }`.

`engine/memory.json` is the list of mistakes people noticed in finished films. Fourteen of them are checks with a test scene in `scenes/_memory`. Fourteen more need eyes, and `check.py` asks them as questions before a film is shown.

**Edits are quick.** Render into the same file again and only the changed shots are drawn. A stopped render goes on from the last finished shot.

## Checks before you show a film
`python3 scripts/check.py SCENE_DIR --video final.mp4 --ref any-video-you-like.mp4` looks for:
- text on a face, outside the safe zone, too small, or gone before it can be read;
- a head cut by the frame or hidden behind the set;
- a number on screen that differs from the spoken one;
- shots that stand still for more than 2 seconds;
- motion and cuts per minute next to your reference video;
- a camera that stands too long, jerks or cuts too often;
- the sound level.

It also makes a contact sheet. Look at it: the checks don't know whether a shot is dull.

## What you need
Node 18+, Chrome (or Edge, Chromium), ffmpeg, Python 3 with numpy and scipy. The font is in the repo.

| | install |
|---|---|
| macOS | `brew install node ffmpeg python` and `brew install --cask google-chrome` |
| Windows | `winget install OpenJS.NodeJS Google.Chrome Gyan.FFmpeg Python.Python.3.12`, then a new terminal; write `python` where these docs say `python3` |
| Linux | `sudo apt install nodejs npm ffmpeg python3 python3-pip chromium` |

Developed and tested on a Mac with 8 GB of memory. The Windows and Linux paths are written but not tested yet: if something breaks there, please open an issue with the output of `node engine/doctor.mjs`. Own paths: `CHROME`, `FFMPEG`, `COMIC_FONT`.

## Render a sample film yourself
```bash
node engine/render.mjs scenes/honey/index.html honey.mp4            # add --draft for a quick look
python3 scenes/honey/music.py music.wav && python3 scenes/honey/sfx.py sfx.wav
python3 audio/mix.py honey.mp4 music.wav sfx.wav honey-final.mp4
```
A 60 s film takes 7-16 minutes on that laptop, depending on the scene; a draft takes 1-2. Add `--gentle` to keep the computer usable while it renders: pauses after every frame, about 20 minutes for a 10 s film.

## Inside
| Folder | What |
|---|---|
| `SKILL.md` | The instructions Claude follows: pipeline, rules, traps. |
| `engine/` | The renderer, the cinematic world, the heroes, the world kits, `doctor.mjs`. |
| `audio/` | Voice, word times, instruments, an SFX kit and the mixer. |
| `scripts/` | Beat sheet to scene, model downloader, checks. |
| `scenes/` | Nine films to copy from: payday, honey, look (gas station), rail, spill, moonroad, inside, london, eiffel. |
| `references/` | Style values and every trap already hit, with fixes. |

## Credits
3D models and scanned surfaces: Sketchfab authors under CC-BY 4.0 and Poly Haven (CC0); every model has its author and link in `models/catalog.json`. The rain scene shows [An Animated Cat](https://sketchfab.com/3d-models/aec25699660043a29595f9572149d1e8) by Evil_Katz and [Vintage Bicycle](https://sketchfab.com/3d-models/1795f6e907634afda88fdaf45f67b279) by VladNeko (CC-BY 4.0). If you publish a film that shows a CC-BY model, credit its author: the renderer writes the list next to the video (`<film>.credits.txt`). Earth texture: NASA Blue Marble. Font: Inter (OFL).

The instruments and the mix levels come from cartoon-3d-short (MIT); its license is in `THIRD_PARTY_LICENSE-cartoon-3d-short`. Built with [three.js](https://threejs.org) and [Puppeteer](https://pptr.dev); the free voice is [Kokoro](https://github.com/thewh1teagle/kokoro-onnx).

LEGO® is a trademark of the LEGO Group, which does not sponsor or endorse this project; the film about the 1997 container spill is an independent story about a news event.
