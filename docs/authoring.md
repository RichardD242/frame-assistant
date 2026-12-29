# Writing an episode

For people and coding agents. Import drawing tools from `frame-assistant`, and
only `defineEpisode` from `frame-assistant/episode`.

## Workflow

1. `npm run new -- <id> "Title"`
2. Write the lines in `episode.ts`. Run `npm run narrate -- <id>` to get real times.
3. Write one stage per scene in `stages.tsx`.
4. `npm run still -- <id> <seconds...>` and look at the pictures. Check both ends
   of each scene and the middle of each transition.
5. Fix any `warning:` lines, then `npm run render -- <id>`.

Run `narrate` again after changing any spoken words. Until you do, the preview
is silent and uses estimated times, and the editor shows a warning.

## `episode.ts`

```ts
export default defineEpisode({
  id: 'why-is-the-sky-blue',            // must match the folder
  title: 'Why is the sky blue?',
  sources: ['https://…'],
  narration: {source: 'chatterbox', temperature: 0.8, seed: 1, pause: 0.22},
  captions: {size: 78, maxChars: 32},   // optional
  scenes: [
    {
      id: 'intro',
      transition: {type: 'clouds', duration: 0.9},
      lines: [{text: 'Sunlight holds *every color.*', at: 0.6}],
      beats: {reveal: 1.8},
      tail: 0.8,
    },
  ],
});
```

- `duration` is optional: a scene ends `tail` seconds (default 0.6) after its last line.
- `lines` run one after another unless you set `at`. Start the first line at
  about 0.6 when the scene has a transition.
- `text` is the caption and `say` is the spoken version, for when they differ.
- `pause` is the silence before a line, if the episode's usual pause is wrong for it.
- `caption: false` hides a line that is already on screen.
- Transitions: `cut`, `fade`, `slideUp`, `slideLeft`, `iris`, `clouds`. The
  previous scene keeps moving underneath, and transitions do not add time.

The full list of fields, with comments, is in `src/core/types.ts`.

### Writing for the voice

- Write the way you would tell a friend: open with the question, keep sentences
  short, use contractions, and let one small joke per scene be enough.
- Spell numbers out ("minus forty"), so each spoken word can be timed.
- Dislike a reading? Change `narration.seed`, or reword the line.
- With Kokoro, a line can also have its own `speed` (0.8 lands a punchline).
- Each scene is spoken as one paragraph, so its lines should read on naturally.
  One or two full sentences work better than fragments.
- Punctuation is the direction. A comma is a short breath, a full stop settles,
  a question mark lifts. Use exclamation marks rarely.
- Keep `tail` near 0.4 and start lines about 0.4 into a scene, so the talk keeps moving.
- A new reading changes the scene times, so look at the stills again.
- Start with no `sounds`. Add one only for something seen or a joke, at a `gain`
  of about 0.1 to 0.2.

## `stages.tsx`

```tsx
const intro: Stage = function* ({clock, world, overlay, voice, at, cue, duration}) {
  const host = new Character({look: MIKA, clock, voice, x: -150, y: 330});

  world.layer(0, <Sky mood={'day'} />);                    // far away
  world.layer(1, <Hills y={330} />, host.node);            // the subject

  yield* all(
    world.moveTo({zoom: 1.1, y: -30}, 3),
    chain(at('color'), host.pointAt({x: 300, y: -400}), host.express('happy')),
  );
};
export const stages: Record<string, Stage> = {intro};
```

| Context | Meaning |
| --- | --- |
| `clock()` | Seconds since the scene began. Use it for anything that moves on its own |
| `at(when, offset?)` | Waits until a time, beat or spoken word: `yield* at('color', -0.2)` |
| `cue(name)` | The same moment as a number |
| `world.layer(depth, ...nodes)` | Adds a parallax layer. Add back to front: 0 is the sky, 1 the subject, above 1 the foreground |
| `world.moveTo({x, y, zoom}, seconds)` | Moves the camera. `world.frame({...})` jumps |
| `overlay` | For titles, labels and diagrams that ignore the camera |
| `voice` | Give it to whoever is talking |
| `lines`, `duration` | The timed script and scene length |

`all` runs actions together, `chain` one after another, and `yield* waitFor(1)`
pauses. These come from `@motion-canvas/core`. To start something that may
outlast the scene, such as a plane crossing the sky, write `yield x(500, 6)`
without the star.

### Layout

(0, 0) is the centre of a 1080×1920 frame, and y increases downwards.

- Keep important things between y −740 and 580, and x −410 to 410.
- Captions sit around y 485. Put feet near y 330 so they stand above the captions.
- A character is about 640 tall at scale 1, so its head is near y −200.

### Character

| Action | Notes |
| --- | --- |
| `enter('left', x)`, `exit('right')`, `walkTo(x, seconds?)` | Leave out the seconds for a natural pace |
| `express(name)` | `neutral happy curious surprised thinking worried cold blowing` |
| `pose(name, seconds?, mirror?)` | `rest explain present pointUp think shrug cheer hug` |
| `pointAt({x, y})`, `lookAt({x, y})` | Coordinates of the layer the character is in |
| `look(x, y)`, `lookAround()`, `nod()`, `wave()` | `look(0, 0)` faces the viewer |
| `react(expression, height)` | A small jump |
| `speaks(0)` | Keeps the mouth shut while someone else talks |
| `shiver(1)` | Trembles |

Breathing, blinking and talking happen by themselves. Do not run two actions
that move the same arm at once.

### Artwork

- **Sky:** `Sky` (`day high night midnight blood sunset`), `Sun`, `Moon`, `Stars`, `Cloud`, `CloudField`, `Contrail`
- **Land:** `Hills`, `Tree`, `Treeline`, `Palm`, `Campfire`, `Bush`, `Flower`, `Tufts`, `House`, `Town`, `ControlTower`
- **Vehicles:** `Airliner`, `JetEngine`, `Car`
- **Animals and props:** `Dog`, `StrawHat`, `Bone`, `Chili`, `Whip`
- **Chess:** `ChessBoard` plays a list of timed moves; `ChessPiece`
- **El Silbón:** `Whistler`, `WhistlerInGloom`; `tint` turns him into a shadow
- **Weather:** `Snow`, `Rain`, `WindLines`, `Puff`
- **Diagrams:** `Title`, `Label`, `Arrow` with `drawArrow`, `Lens`, `Thermometer`, `Icon`, `SoundWaves`, `MusicNote`, `Vignette`, `Drift`, `Water`, `Soot`, `IceCrystal`

`yield* world.shake(0, 0.5)` after `world.shake(30)` jolts the camera.

To draw something new, use `<Ink d="…svg path…" fill={C.coral} />` for outlined
subjects and `<Flat …/>` for shading and backgrounds. Only subjects get outlines;
that is what separates them from the scenery. Take colours from `C`. If more than
one episode could use it, put it in `src/art/`.

### Keep it repeatable

Never use `Math.random()` or `Date`. Use `hash(index, seed)` for variation and
`wobble(clock())` for drifting motion.
