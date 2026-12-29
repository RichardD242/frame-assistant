# Frame Assistant

## Watch the videos

### 🆕 New

| [What if El Silbón plays chess? (the rematch)](docs/el-silbon-chess-rematch.mp4) | [El Silbón mogs Clavicular and Marlon (parody)](docs/el-silbon-mogs-rematch.mp4) |
| :---: | :---: |
| [<img src="docs/el-silbon-chess-rematch.jpg" width="200" alt="Watch: What if El Silbón plays chess? (the rematch)">](docs/el-silbon-chess-rematch.mp4) | [<img src="docs/el-silbon-mogs-rematch.jpg" width="200" alt="Watch: El Silbón mogs Clavicular and Marlon (parody)">](docs/el-silbon-mogs-rematch.mp4) |
| 70 seconds | 51 seconds |

### Earlier videos

| [El Silbón vs Jynxzi and Magnus Carlsen (parody)](docs/el-silbon-boss-fight.mp4) | [Why do airplanes leave white trails?](docs/why-planes-leave-trails.mp4) | [El Silbón, the Whistler](docs/el-silbon.mp4) |
| :---: | :---: | :---: |
| [<img src="docs/el-silbon-boss-fight.jpg" width="200" alt="Watch: El Silbón vs Jynxzi and Magnus Carlsen (parody)">](docs/el-silbon-boss-fight.mp4) | [<img src="docs/why-planes-leave-trails.jpg" width="200" alt="Watch: Why do airplanes leave white trails?">](docs/why-planes-leave-trails.mp4) | [<img src="docs/el-silbon.jpg" width="200" alt="Watch: El Silbón, the Whistler">](docs/el-silbon.mp4) |
| 76 seconds | 40 seconds | 60 seconds |

| [What if El Silbón locks in at chess?](docs/el-silbon-chess.mp4) | [El Silbón mogs Clavicular (parody)](docs/el-silbon-mogs.mp4) |
| :---: | :---: |
| [<img src="docs/el-silbon-chess.jpg" width="200" alt="Watch: What if El Silbón locks in at chess?">](docs/el-silbon-chess.mp4) | [<img src="docs/el-silbon-mogs.jpg" width="200" alt="Watch: El Silbón mogs Clavicular (parody)">](docs/el-silbon-mogs.mp4) |
| 70 seconds | 55 seconds |

## What it is

Make original 2D animated explainers for TikTok, YouTube Shorts and Instagram
Reels from code, on your own computer. You write a script and a few lines of
staging; Frame Assistant supplies the characters, scenery, camera, captions,
voice timing and a finished 1080×1920, 30 fps MP4.

![Frames from the sample episode](docs/frames.png)

## Quick start

You need [Node.js](https://nodejs.org) 20 or later, and Chrome or Edge (Edge
comes with Windows). FFmpeg is installed with the packages.

```
npm install
npm run voice:setup                         # install the narrator, once (about 5 GB on disk)
npm run narrate -- why-planes-leave-trails  # build the sound for the preview
npm run dev -- why-planes-leave-trails      # preview; open the printed address
npm run render -- why-planes-leave-trails   # writes output/why-planes-leave-trails.mp4
```

If PowerShell refuses to run `npm`, type `npm.cmd` instead. No security
setting needs to change.

After `npm install` and `voice:setup`, everything works offline. There are no
accounts, keys or paid services.

## Make your own episode

```
npm run new -- why-is-the-sky-blue "Why is the sky blue?"
npm run dev -- why-is-the-sky-blue
```

This creates `episodes/why-is-the-sky-blue/` with two files to edit:

- **`episode.ts`** is the script: scenes, lines, transitions, sounds, timing.
- **`stages.tsx`** is what happens on screen, one function per scene.

The preview reloads when you save. Then:

| Command | What it does |
| --- | --- |
| `npm run check -- <id>` | Validates the episode and prints every scene and caption time |
| `npm run narrate -- <id>` | Speaks the script, checks the words, times them and mixes the sound |
| `npm run voices` | Saves three readings of the narrator in `output/voices/` to compare |
| `npm run still -- <id> 1.5 4` | Saves frames as PNG, the fastest way to check a picture |
| `npm run render -- <id>` | Exports the MP4 and verifies it. `--workers 1` uses less memory |
| `npm run verify -- <id>` | Checks size, frame rate, length and that every frame decodes |
| `npm run sheet -- <id>` | Tiles frames of the rendered video into one picture. `--every 1` sets the seconds between them (default 2) |
| `npm run audit -- <id>` | Looks through the rendered video for sliding feet, flicker, camera jumps, covered faces and more. It cannot judge taste |

[docs/authoring.md](docs/authoring.md) covers the episode format and the
animation API. It is written so that a coding agent can work from it.

### Adjusting timing

Captions follow the voice, but every time can be overridden in `episode.ts`:

```ts
{text: 'It is *very* cold.', at: 2.1}                       // when a line starts
{text: 'One. Two.', phrases: [{text: 'One.', at: 2}, {text: 'Two.', at: 3.4}]}
```

Named `beats` show up on the Motion Canvas timeline. You can drag them there
to try a timing, then copy the number into `episode.ts`; dragging is not saved.

### Narration

| `narration` | Result |
| --- | --- |
| `{source: 'none'}` | Captions only, timed by reading speed |
| `{source: 'chatterbox'}` | The narrator, generated on your computer, with every word checked and timed |
| `{source: 'kokoro', voice: 'af_heart'}` | Smaller, simpler voices, with a choice of 28. Generated on your computer too |
| `{source: 'file', file: 'audio/voice.mp3', offset: 0}` | Your recording (WAV or MP3) for the whole episode. Set `at` and `duration` on each line to match it |

#### The narrator

[Chatterbox Nano](https://huggingface.co/ResembleAI/chatterbox-nano) by Resemble
AI speaks the script in its own built-in voice. It runs on an ordinary
processor, inside a private copy of Python in `.voice-env/`. Nothing is
installed elsewhere in Windows; to remove it, delete `.voice-env/` and `models/`.

After changing a script, one command does everything:

```
npm run narrate -- <id>
```

It speaks each scene, listens back with
[faster-whisper](https://github.com/SYSTRAN/faster-whisper), and compares the
words with your script. A scene with lost or added words is spoken again, up to
four times, and then stops with an error. Words that only sounded different are
listed for you to check by ear. Captions, highlights, mouths, actions and scene
lengths all follow the measured times. Long gaps are shortened; words are never cut.

Each episode has its own settings:

```ts
narration: {source: 'chatterbox', temperature: 0.8, topP: 0.95, seed: 1, pause: 0.22},
```

| Setting | Effect |
| --- | --- |
| `temperature` | 0.6 to 1.2. Lower is steadier, higher is livelier and less predictable. Below 0.6 the model tends to get stuck |
| `topP` | 0.95 to 1. Higher allows more unusual readings |
| `seed` | Any whole number. A new one gives a new reading of the same words |
| `pause` | Seconds between lines |

There is no speed or emotion setting: the pace and feeling come from how the
script is written. Speech carries Resemble AI's inaudible watermark, which
marks it as generated. It is left in place.

#### Kokoro voices

```
npm run voices -- kokoro              # list them
npm run voices -- bf_emma am_fenrir   # save previews
npm run narrate -- <id> --voice bm_george
```

These have a `speed` setting (0.7 to 1.3) for the episode or a single line. The
El Silbón episodes use them. `--voice` saves your choice in `episode.ts`.

If a model cannot run, the command stops and says why. It never switches to
another voice or an online service.

#### Your own recordings

You can also give one line its own recording with `audio: 'audio/line-1.wav'`;
its length is measured for you. Paths are relative to the episode folder.

`sounds` accepts your own licensed files or the built-in synthesised effects:
`synth:pop`, `whoosh`, `sparkle`, `wind`, `jet`, `whistle`, `whistleFar`,
`crickets`, `boom`, `rattle`, `heartbeat`, `knock`, `rumble`,
`riser`, `sting`, `buzzer`, `slide`, `tick`, `punch`, `ding`, `fail` and `crash`, each written with the `synth:` prefix.
Use them sparingly. `narrate` reports any that come within 12 dB of the voice.

## How it is organised

```
src/core/         Episode types, validation, timeline, captions, maths. No drawing.
src/art/          Scenery, vehicles, weather, diagrams and the colour palette.
src/characters/   The rig, its poses and expressions, and the cast.
src/engine/       Parallax camera, caption drawing, transitions, project setup.
scripts/          The command line: narration, rendering, checking.
episodes/<id>/    One folder per video.
templates/        What `npm run new` copies.
tests/            Unit tests for everything that does not need a browser.
```

Art never refers to a story, and `core` never refers to drawing. Everything
that moves on its own is calculated from the scene clock, and "random" variation
comes from a fixed hash, so the same episode always renders the same pictures.

### What comes from Motion Canvas, and what is ours

[Motion Canvas](https://github.com/motion-canvas/motion-canvas) (MIT) provides
the scene graph, signals and tweening, the canvas renderer, the editor and the
FFmpeg exporter. It is used as published, with no changes.

Frame Assistant adds the episode format and validation, the character rig, all
artwork, the parallax camera, captions, transitions, narration and sound mixing,
lip movement, and command-line rendering. The renderer splits an episode between
a few headless browser tabs, each running the Motion Canvas exporter, then joins
the parts and adds the audio.

## Add a character

Copy a look in [src/characters/looks.ts](src/characters/looks.ts) and change it:

```ts
export const ADA: CharacterLook = {
  ...MIKA,
  name: 'Ada',
  hair: {style: 'short', color: '#7a3b2e'},
  coat: {color: '#2a9d8f', shade: '#1f7a72', trim: '#fff8ea'},
  accessories: ['glasses'],
};
```

- New hats, glasses or scarves go in `src/characters/accessories.tsx`.
- New poses and expressions are plain numbers in `src/characters/poses.ts`.
- New hair styles are paths in `drawHead` in `src/characters/character.tsx`.

## Limitations

- `Character`, the rig the finished episodes use, faces the viewer. Walking is
  the same rig turned slightly, and its mouth opens with loudness.
- `Actor`, a newer rig with front, three-quarter and side views, is a
  [prototype](docs/authoring.md#actor-prototype). So far it draws the
  hair styles, scarf, glasses and moustache, and there is no back view.
- `Actor` lip sync is partly an estimate: the start of each word is measured,
  but the mouth shapes inside it come from its pronunciation. Recordings without
  word timings use loudness.
- Generated narration is English only. Unusual names may need a phonetic `say`.
- Everything has only been tested on Windows. macOS and Linux are untested.
- Generating speech takes longer than the speech lasts on a small laptop.
- Imported recordings are not transcribed, so you set those line times yourself.
- The caption safe area is a cautious blend of published guidance. The apps move
  their buttons, so check a private upload.

## Development

```
npm test           # unit tests
npm run build      # type check and bundle
```

## License

MIT for the code and artwork; see [LICENSE](LICENSE). Dependencies keep their own
licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
