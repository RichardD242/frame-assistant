# Quality upgrade plan

Status: waiting for approval. No upgrade code has been written yet.

**Approach:** keep Motion Canvas, our scene clock, our art and the new voice. Of
the source code we would use, only the music generator is worth porting nearly
as it is. The drawing code targets SVG, plain canvas or three.js, so we take the
method and write it again for our nodes.

**Starting point**

- Branch `upgrade/quality`, from commit `2921346`. The tree was clean and the voice work committed.
- 70 tests and the build pass.
- Baseline: `output/baseline/why-planes-leave-trails.mp4`, 46.0 s, −17.9 LUFS,
  peak −1.7 dB. It is a copy of the render made at the end of the voice work.

## Terms used in the tables

- **Port**: translate the source code to TypeScript and credit it.
- **Rewrite**: use the idea, write our own code.
- **Effort**: S is one small module, M is a module plus changes to existing code, L is several modules.
- **Risk**: the chance of a poor result or of breaking existing episodes.

## Phase 1: characters and animation

| Feature | Best source | What we have now | Decision and why | Effort | Risk |
| --- | --- | --- | --- | --- | --- |
| Side and three-quarter views, turns | cartoon-shorts-skill `engine/styles/toon.js` | Front view only; `turn` slides the features sideways | **Rewrite.** Its single `turn` value, which moves shoulders, hips, ears and face together, is the right model. The code writes SVG and has its own character design | L | High: the hardest drawing work here |
| Walk and run with planted feet | stickman-skill `engine/motion.js`; swing-foot arc from cartoon-shorts-kit `kit/character/motion.ts` | `walkTo` with leg IK, front view, one stride length | **Rewrite.** Step position comes from distance travelled, so a planted foot cannot slide. It also gives exact step times for sounds | M | Medium |
| Anticipation, follow-through, overlap, squash | cartoon-shorts-kit `references/acting_and_poses.md` | Anticipation and squash in `react` only | **Rewrite.** Pose changes get a wind-up, and hair, arms and accessories settle late. The guide advises against overshoot; your brief asks for it, so it will be adjustable | M | Medium: too much looks rubbery |
| More poses and expressions | toon.js `FACES`; documentary skill `rig.ts` | 8 poses, 8 expressions | **Rewrite** as data in our format. Target: about 16 of each | M | Low |
| Blinks and eye movement | kit `motion.ts` (`faceChange`) | Blinks seeded per character | Keep our blinks. **Rewrite** the face change hidden inside a blink; add small eye movements that lead the head | S | Low |
| Hands that hold props | stickman-skill `engine/props.js` | 3 hand shapes, nothing can be held | **Rewrite.** Draw the prop between palm and fingers, and place the hand from the prop's grip point | M | Medium |
| 9 mouth shapes from speech | kit `motion.ts` (`MOUTHS`, `talk`) for the shape set | One mouth opened by loudness | **Rewrite.** See "Lip sync" below | M | Medium |
| 4 new characters, two-person dialogue | None; our own designs | Mika and Otis | **Own work.** Different body shapes, ages and outlines. Each line names its speaker; the listener looks and reacts | L | Medium |

**Lip sync.** Kokoro reports how long each sound lasts, so its mouths can follow
real sound timings. Chatterbox gives us only measured word times. For it, we
would get each word's sounds from the pronunciation library we already install
and spread them inside the measured word. Words start and end correctly; shapes
inside a word are estimated. Imported recordings keep the loudness mouth.

**Two voices.** Chatterbox Nano's built-in narrator is one voice, and you asked
me not to clone others. In a dialogue, the second character would use a Kokoro
voice, chosen per line.

## Phase 2: frames, camera and art

| Feature | Best source | What we have now | Decision and why | Effort | Risk |
| --- | --- | --- | --- | --- | --- |
| Shots: wide, medium, close-up, over-the-shoulder, insert, reveal | documentary skill `shots.ts`; explainroo `director.js` (`frameBox`) | Manual `frame` and `moveTo` | **Rewrite.** Name a shot and a subject, and the camera works out position and zoom. No repo has a ready over-the-shoulder shot | M | Medium |
| Motivated camera moves | explainroo `director.js`; kit `references/camera_and_cuts.md` | `moveTo`, `drift`, `shake` | **Rewrite** the useful rules: start just before the subject appears, hold after arriving, leave time between zooms. Skip its automatic director, which is built for diagrams | M | Low |
| Depth, light and shadow | cartoon-shorts-skill `paper.js` (rim light); kit guide | Parallax; no general light or shadow system | **Rewrite.** Light direction per scene, contact shadows, foreground layers | M | Medium: blurs slow rendering |
| Better transitions | explainroo `transitions.js`; hyperframes for ideas | 6 types | **Rewrite** 3: match cut, whip pan, paper wipe. More would look like a preset pack | S | Low |
| Painted storybook style | cartoon-shorts-skill `painted.js` | One flat style | **Rewrite.** Its scenery is tied to one story. We need general brush edges, paint texture and a palette that work with our art | L | High: hard to do well |
| Cut paper style | cartoon-shorts-skill `paper.js` | None | **Port** the torn-edge function. **Rewrite** paper grain and layered shadows | M | Medium |
| Varied composition, safe areas | kit camera guide; explainroo `readability.js` | Caption area only | **Rewrite.** One safe-area definition used by shots, captions and the audit | S | Low |

Styles are chosen per episode. Without a choice, an episode looks as it does now.

## Phase 3: sound

| Feature | Best source | What we have now | Decision and why | Effort | Risk |
| --- | --- | --- | --- | --- | --- |
| Generated music with moods | explainroo `engine/audio/` (`music`, `synth`, `instruments`, `theory`, `dsp`, `rng`) | None | **Port** 4 to 5 moods. It is plain seeded JavaScript, needs no samples and is far better than a quick rewrite | L | Medium: I cannot hear it |
| Ducking under the voice | explainroo `soundtrack.js` | None | **Rewrite** using our measured word times. Start from its values: 8 dB lower, 0.2 s down, 0.5 s up | S | Low |
| Effects on the exact frame | stickman-skill footfall times | Effects placed by beat or word | **Rewrite.** Steps, landings and grabs report their own times. The sound file is made before the picture, so those times must be computed without drawing | M | Medium |
| Recorded effects | Kenney files in stickman-skill `sfx/` (credited there as CC0) | Generated effects only | **Optional.** Add about 10 footsteps and impacts, after checking each file against Kenney's own pages | S | Low |
| Music and effects from stickman-video-director | `b-audio-library` | None | **Skip.** Much of it is CC BY, so every video would need credits | – | – |
| Master to −14 LUFS, true peak ≤ −1 dBTP | kit `audio/loudness.py` for the method | Voice aimed at −16 LUFS; the baseline measures −17.9 | **Rewrite** with a true-peak limiter, then measure the finished MP4 | M | Medium: the baseline needs about 4 dB more, which can flatten the voice |

Music stays **off unless an episode asks for it**, because you did not want it in
the contrails video.

## Phase 4: authoring and checks

| Feature | Best source | What we have now | Decision and why | Effort | Risk |
| --- | --- | --- | --- | --- | --- |
| Short scene helpers | documentary skill `shots.ts` (shot list) | 273 to 449 lines per `stages.tsx` | **Rewrite.** Set, cast, shots and actions tied to words. Full code stays possible. Target: half the lines for a normal scene | L | Medium |
| `npm run sheet` | cartoon-shorts-skill `render.mjs` | Single stills | **Rewrite** on our still renderer, with a time on each picture | S | Low |
| `npm run audit`: picture checks | kit `checkers/flaw_scan.py` | `verify` checks the file format only | **Rewrite** in TypeScript: flicker, pops, long static shots | M | Medium: false alarms need tuning |
| `npm run audit`: scene checks | kit `contacts.ts`, `camera_check.ts`; stickman-skill `audit.py` | None | **Rewrite.** Scenes report feet, camera, faces and captions per frame, so sliding, jumps, overlap and safe areas are measured, not guessed from pixels | M | Low |
| Script guidance | stickman-skill `script-playbook.md`; kit references | Basic workflow guide | **Rewrite** in our words in `docs/authoring.md` | S | Low |
| Windows, macOS, Linux | cartoon-shorts-skill `render.mjs` (browser paths) | Rendering code has paths for all three; Chatterbox setup is Windows only | **Rewrite** the setup for all three | M | High: I can test only Windows here |
| Upload texts | cartoon-shorts-skill `engine/kit.py` | None | **Skip.** It does not improve the video | – | – |

I would build a basic `sheet` and `audit` at the **start of Phase 1**. You want
the audit after every phase, so it has to exist first. Phase 4 then completes it.

## Licences

| Repo (commit) | Licence | Use |
| --- | --- | --- |
| cartoon-shorts-skill (`984fb65`) | MIT, © 2026 Matteoikarieth96 | Torn edges ported; ideas |
| cartoon-shorts-kit (`168c535`) | MIT, © 2026 the cartoon-shorts-kit authors; earlier parts © 2026 Mr omi | Ideas |
| stickman-skill (`d3f9321`) | MIT, © 2026 michxlai; sounds credited to Kenney, CC0 | Ideas, optional sounds |
| explainroo (`5dbd3af`) | MIT, © 2026 Vincent Schmalbach | Music code ported |
| claude-animated-documentary-skill (`70419b1`) | MIT, © 2026, no holder named | Ideas |
| stickman-video-director (`a51dfdf`) | MIT for code; audio licensed file by file | Nothing copied. Most of its guidance is about prompting video generators |
| hyperframes (`805304e`) | Apache-2.0 | Ideas only |

Every ported file will be listed in `THIRD_PARTY_NOTICES.md` with its repo,
commit, original path, licence and copyright line. No fonts will be copied, and
no characters or named styles.

## Main risks

1. **Existing episodes change by accident.** The new body views go in beside the
   current rig. Before and after stills of all five episodes are compared in every phase.
2. **Render time.** The 46-second baseline takes about 3.5 minutes on this laptop.
   Paint and paper textures will be drawn once and reused. I will report the new times.
3. **Drawing quality.** Side views and the painted style may need several rounds.
   If one still looks worse than the current style, I will say so and not ship it.
4. **Sound.** I can measure loudness, timing and clipping, but not whether music is
   pleasant. You will get a short sample of each mood.

## Order of work

Each phase ends with tests, build, audit, stills I have looked at, small commits
and before and after pictures. Then I stop for your OK.

1. **Phase 1:** basic sheet and audit, walk, side views, acting, mouths, characters
2. **Phase 2:** shots, camera and light, cut paper, painted storybook
3. **Phase 3:** music, ducking, exact effects, mastering
4. **Phase 4:** scene helpers, full audit, guidance, other systems
5. **Final proof:** one new 40 to 60 second episode, and the baseline rendered again

## Decisions for you

| Question | My suggestion |
| --- | --- |
| May dialogue use a Kokoro voice for the second character? | Yes |
| Add about 10 recorded CC0 sounds by Kenney? | Yes; real footsteps are hard to generate |
| Re-master old episodes to −14 LUFS? | No; only when they are next narrated |
