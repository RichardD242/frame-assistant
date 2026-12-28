# Frame Assistant

## Watch the videos

| [Why do airplanes leave white trails?](docs/why-planes-leave-trails.mp4) | [El Silbón, the Whistler](docs/el-silbon.mp4) | [What if El Silbón locks in at chess?](docs/el-silbon-chess.mp4) | [El Silbón mogs Clavicular (parody)](docs/el-silbon-mogs.mp4) | [El Silbón vs Jynxzi and Magnus Carlsen (parody)](docs/el-silbon-boss-fight.mp4) |
| :---: | :---: | :---: | :---: | :---: |
| [<img src="docs/why-planes-leave-trails.jpg" width="200" alt="Watch: Why do airplanes leave white trails?">](docs/why-planes-leave-trails.mp4) | [<img src="docs/el-silbon.jpg" width="200" alt="Watch: El Silbón, the Whistler">](docs/el-silbon.mp4) | [<img src="docs/el-silbon-chess.jpg" width="200" alt="Watch: What if El Silbón locks in at chess?">](docs/el-silbon-chess.mp4) | [<img src="docs/el-silbon-mogs.jpg" width="200" alt="Watch: El Silbón mogs Clavicular (parody)">](docs/el-silbon-mogs.mp4) | [<img src="docs/el-silbon-boss-fight.jpg" width="200" alt="Watch: El Silbón vs Jynxzi and Magnus Carlsen (parody)">](docs/el-silbon-boss-fight.mp4) |
| 40 seconds | 60 seconds | 70 seconds | 55 seconds | 76 seconds |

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
npm run voice:setup                         # download the voice model, once (326 MB)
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
| `npm run narrate -- <id>` | Builds the voice and sound mix, so the preview has audio. `--voice bm_george` changes the voice |
| `npm run voices` | Lists the voices and saves short previews in `output/voices/` |
| `npm run still -- <id> 1.5 4` | Saves frames as PNG, the fastest way to check a picture |
| `npm run render -- <id>` | Exports the MP4 and verifies it. `--workers 1` uses less memory |
| `npm run verify -- <id>` | Checks size, frame rate, length and that every frame decodes |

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
| `{source: 'kokoro', voice: 'af_heart'}` | A natural voice, generated on your computer, with measured word timings |
| `{source: 'file', file: 'audio/voice.mp3', offset: 0}` | Your recording (WAV or MP3) for the whole episode. Set `at` and `duration` on each line to match it |

#### Choosing a voice

The voice is [Kokoro 82M v1.0](https://huggingface.co/hexgrad/Kokoro-82M), an
open model that runs on an ordinary processor.

```
npm run voices                        # list all voices, preview three
npm run voices -- bf_emma am_fenrir   # preview any others
npm run narrate -- <id> --voice bm_george
npm run render -- <id>
```

`--voice` saves your choice in `episode.ts`. Good places to start:

| Voice | Accent |
| --- | --- |
| `af_heart` (default) | American woman. The model's authors grade it highest |
| `am_michael` | American man |
| `bm_george` | British man |

Two more settings go beside `voice`: `speed` (0.7 to 1.3, normally 1) and
`pause` (seconds between lines, normally 0.3). A line can have its own `pause`
and `speed` too. Generated speech is kept, so only scenes you change are spoken again.

If the model cannot run, the command stops and says why. It never switches to
another voice or an online service.

#### Your own recordings

You can also give one line its own recording with `audio: 'audio/line-1.wav'`;
its length is measured for you. Paths are relative to the episode folder.

`sounds` accepts your own licensed files or the built-in synthesised effects:
`synth:pop`, `whoosh`, `sparkle`, `wind`, `jet`, `whistle`, `whistleFar`,
`crickets`, `boom`, `rattle`, `heartbeat`, `knock`, `rumble`,
`riser`, `sting`, `buzzer`, `slide`, `tick`, `punch`, `ding`, `fail` and `crash`, each written with the `synth:` prefix.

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

- Characters face the viewer. There is no true side or back view, and walking
  is a front-facing rig turned slightly.
- Mouths open with loudness. They do not form individual sounds.
- Generated narration is English only. Unusual names may need a phonetic `say`.
- Narration and rendering have only been tested on Windows.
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
