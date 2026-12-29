import {makeScene2D, Node} from '@motion-canvas/2d';
import {
  createSignal, finishScene, FullSceneDescription, linear, makeProject, Plugin, ProjectSettings,
  ThreadGenerator, useLogger, useScene, useThread, ValueDispatcher, waitFor,
} from '@motion-canvas/core';
import '@fontsource/baloo-2/latin-800.css';
import {C, FONT} from '../art/theme';
import {mouthAt, mouthFromLoudness, mouthKeys, MouthKey, MouthPose} from '../core/mouths';
import {findCue, scriptHash, buildTimeline} from '../core/timeline';
import {AudioTrack, Episode, FPS, TimedLine, Timeline} from '../core/types';
import {EpisodeError, validateEpisode} from '../core/validate';
import {rendererBridge} from './bridge';
import {beginProbes} from './probe';
import {Captions} from './captions';
import {playTransition, transitionSeconds} from './transitions';
import {World} from './world';

/** What a stage function receives. All times are seconds since the scene began. */
export interface StageContext {
  /** Current scene time. Drive ambient motion from it to stay deterministic. */
  clock: () => number;
  duration: number;
  /** Parallax layers and camera. */
  world: World;
  /** Fixed to the screen: above the world, below the captions. */
  overlay: Node;
  /** Loudness of the narration, 0..1. Pass to a character to lip-sync it. */
  voice: () => number;
  /** Mouth shape for the sound being spoken. Pass to an `Actor` to lip-sync it. */
  mouth: () => MouthPose;
  lines: TimedLine[];
  /** Time of a beat from the episode file, or of a spoken word. */
  cue: (name: string) => number;
  /** Waits until a scene time or cue, plus an optional offset. */
  at: (when: number | string, offset?: number) => ThreadGenerator;
}

export type Stage = (ctx: StageContext) => ThreadGenerator;

export interface EpisodeProject {
  episode: Episode;
  /** One stage per scene id. */
  stages: Record<string, Stage>;
  /** From `import.meta.glob`, so a missing file means a silent preview. */
  audio?: Record<string, string>;
  track?: Record<string, AudioTrack>;
}

/** Turns an episode and its stages into a Motion Canvas project. */
export async function createEpisodeProject(input: EpisodeProject): Promise<ProjectSettings> {
  const episode = validateEpisode(input.episode);
  const ids = episode.scenes.map(s => s.id);
  const problems = [
    ...ids.filter(id => !input.stages[id]).map(id => `scene "${id}" has no stage function in stages.tsx`),
    ...Object.keys(input.stages).filter(id => !ids.includes(id)).map(id => `stage "${id}" does not match any scene`),
  ];
  if (problems.length) throw new EpisodeError(episode.id, problems);

  let track: AudioTrack | null = Object.values(input.track ?? {})[0] ?? null;
  const stale = track !== null && track.scriptHash !== scriptHash(episode);
  if (stale) track = null;
  const timeline = buildTimeline(episode, track);
  await document.fonts.load(`800 40px ${FONT}`);

  const notes: Plugin = {
    name: 'frame-assistant/notes',
    project(project) {
      if (stale) project.logger.warn(`The narration was made from an older script. Run: npm run narrate -- ${episode.id}`);
    },
  };
  return makeProject({
    name: episode.id,
    scenes: timeline.scenes.map((_, i) => describeScene(timeline, i, input, track)),
    // Out-of-date audio would play against the wrong pictures.
    audio: stale ? undefined : Object.values(input.audio ?? {})[0],
    plugins: [notes, rendererBridge(timeline)],
  });
}

function describeScene(timeline: Timeline, index: number, input: EpisodeProject, track: AudioTrack | null) {
  const timed = timeline.scenes[index];
  const next = timeline.scenes[index + 1];
  const overlap = transitionSeconds(next?.spec);

  const description = makeScene2D(function* (view) {
    view.fill(C.ink);
    beginProbes(timed.spec.id);
    const clock = createSignal(0);
    const total = timed.duration + overlap + 1;
    // Registered first so every other task sees this frame's time.
    yield clock(total, total, linear);

    const worldRoot = (<Node />) as Node;
    const overlay = (<Node />) as Node;
    view.add([worldRoot, overlay, <Captions scene={timed} clock={clock} style={input.episode.captions} />]);

    const events = useScene().timeEvents;
    const moved = new Map<string, number>();
    const cue = (name: string) => {
      if (timed.spec.beats?.[name] === undefined) return findCue(timed, name);
      // Beats appear on the editor's timeline and can be dragged to audition.
      // `register` returns how far the beat has been dragged, not its time.
      if (!moved.has(name)) {
        const time = findCue(timed, name);
        moved.set(name, time + events.register(name, time));
      }
      return moved.get(name)!;
    };
    const lips = lipKeys(timed.lines, track);
    const ctx: StageContext = {
      clock,
      duration: timed.duration,
      world: new World(worldRoot, clock),
      overlay,
      voice: () => voiceAt(timed.lines, track, timed.start, clock()),
      mouth: () => (lips ? mouthAt(lips, clock()) : mouthFromLoudness(voiceAt(timed.lines, track, timed.start, clock()))),
      lines: timed.lines,
      cue,
      *at(when, offset = 0) {
        const target = (typeof when === 'number' ? when : cue(when)) + offset;
        const now = useThread().time();
        if (target < now - 1 / FPS) {
          useLogger().warn(`${timed.spec.id}: "${when}" is at ${target.toFixed(2)}s but the stage only got there at ${now.toFixed(2)}s`);
        }
        yield* waitFor(Math.max(0, target - now));
      },
    };

    let finished = false;
    yield (function* () {
      yield* input.stages[timed.spec.id](ctx);
      finished = true;
    })();
    yield playTransition(view, timed.spec);
    yield* waitFor(timed.duration);
    if (!finished) useLogger().warn(`${timed.spec.id}: the stage is still animating when the scene ends at ${timed.duration.toFixed(2)}s`);
    if (overlap) {
      // Keep moving underneath while the next scene arrives.
      finishScene();
      yield* waitFor(overlap);
    }
  }) as unknown as FullSceneDescription;
  description.name = timed.spec.id;
  description.onReplaced = new ValueDispatcher(description);
  return description;
}

/** Mouth shapes for a scene, or null if a spoken line has no measured words. */
function lipKeys(lines: TimedLine[], track: AudioTrack | null): MouthKey[] | null {
  const keys: MouthKey[] = [];
  for (const line of lines) {
    const {words, sounds, duration} = track?.lines[line.key] ?? {};
    if (!words || !sounds || !duration) return null;
    keys.push(...mouthKeys(sounds, words, duration).map(k => ({...k, at: k.at + line.start})));
  }
  return keys;
}

/** Mouth movement: real loudness if there is audio, otherwise invented syllables. */
function voiceAt(lines: TimedLine[], track: AudioTrack | null, sceneStart: number, time: number): number {
  const line = lines.find(l => time >= l.start && time < l.end);
  if (!line) return 0;
  if (track) {
    const position = (sceneStart + time) * FPS;
    const i = Math.floor(position);
    const [a, b] = [track.envelope[i] ?? 0, track.envelope[i + 1] ?? 0];
    return a + (b - a) * (position - i);
  }
  const word = line.words.findLast(w => w.start <= time);
  if (!word) return 0;
  const since = time - word.start;
  return Math.max(0, Math.sin(since * 16)) * Math.exp(-since * 1.2) * 0.8;
}
