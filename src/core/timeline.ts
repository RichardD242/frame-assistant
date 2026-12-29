import {estimateWordTimes, parseWords, toPhrases} from './captions';
import {
  AudioTrack, Episode, FPS, LineSpec, TimedLine, TimedScene, TimedWord, Timeline,
} from './types';
import {EpisodeError} from './validate';

/** Silence between lines when neither the line nor the episode sets one. */
const LINE_GAP = 0.3;
const FIRST_LINE = 0.3;
const TAIL = 0.6;
const DEFAULT_MAX_CHARS = 32;

export const toFrame = (seconds: number) => Math.round(seconds * FPS);
const snap = (seconds: number) => toFrame(seconds) / FPS;

/** Reading-speed estimate used until real audio has been measured. */
export function estimateDuration(text: string): number {
  const words = parseWords(text);
  const pauses = (text.match(/[.!?,;:…]/g) ?? []).length;
  return Math.max(0.8, words.length / 2.7 + pauses * 0.12);
}

/** The words a voice would read, used to detect audio that is out of date. */
export function scriptHash(episode: Episode): string {
  const narration = episode.narration ?? {source: 'none'};
  const text = JSON.stringify([
    {...narration, pause: undefined},
    episode.scenes.map(s => (s.lines ?? []).map(l => [l.say ?? l.text, l.audio ?? '', ...(l.speed === undefined ? [] : [l.speed])])),
  ]);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

/** Turns an episode into absolute times. Pure: same input, same timeline. */
export function buildTimeline(episode: Episode, track?: AudioTrack | null): Timeline {
  const maxChars = episode.captions?.maxChars ?? DEFAULT_MAX_CHARS;
  const pause = ((episode.narration?.source === 'kokoro' || episode.narration?.source === 'chatterbox') && episode.narration.pause) || LINE_GAP;
  const problems: string[] = [];
  const scenes: TimedScene[] = [];
  let clock = 0;

  for (const spec of episode.scenes) {
    let previousEnd = 0;
    const lines: TimedLine[] = (spec.lines ?? []).map((line, i) => {
      const key = `${spec.id}.${i}`;
      const audio = track?.lines[key];
      const start = line.at ?? (i === 0 ? line.pause ?? FIRST_LINE : previousEnd + (line.pause ?? pause));
      const end = start + (line.duration ?? audio?.duration ?? estimateDuration(line.text));
      if (start < previousEnd - 0.02) {
        problems.push(`${key} starts at ${start.toFixed(2)}s, before the previous line ends at ${previousEnd.toFixed(2)}s`);
      }
      previousEnd = end;
      const words = timeWords(line, start, end, audio?.words);
      return {key, start, end, spec: line, words, phrases: phrasesFor(line, words, end, maxChars)};
    });

    const spokenEnd = lines.at(-1)?.end ?? 0;
    const duration = snap(spec.duration ?? spokenEnd + (spec.tail ?? TAIL));
    if (spokenEnd > duration + 0.02) {
      problems.push(`${spec.id} lasts ${duration.toFixed(2)}s but its lines end at ${spokenEnd.toFixed(2)}s; raise duration or shorten the text`);
    }
    for (const [name, at] of Object.entries(spec.beats ?? {})) {
      if (at > duration) problems.push(`${spec.id} beat "${name}" (${at}s) is after the scene ends (${duration.toFixed(2)}s)`);
    }
    scenes.push({spec, start: clock, duration, lines});
    clock = snap(clock + duration);
  }
  if (problems.length) throw new EpisodeError(episode.id, problems);
  return {duration: clock, scenes};
}

function timeWords(line: LineSpec, start: number, end: number, measured?: number[]): TimedWord[] {
  const words = parseWords(line.text);
  // Word marks only apply when the voice read the same number of words.
  const times =
    measured?.length === words.length
      ? measured.map(t => start + t)
      : estimateWordTimes(words, start, end - start);
  return words.map((w, i) => ({...w, start: times[i]}));
}

function phrasesFor(line: LineSpec, words: TimedWord[], end: number, maxChars: number) {
  if (line.caption === false) return [];
  if (!line.phrases) return toPhrases(words, end, maxChars);
  return line.phrases.map((phrase, i) => {
    const until = line.phrases![i + 1]?.at ?? end;
    const parsed = parseWords(phrase.text);
    const times = estimateWordTimes(parsed, phrase.at, until - phrase.at);
    return {start: phrase.at, end: until, words: parsed.map((w, j) => ({...w, start: times[j]}))};
  });
}

const normalise = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Scene time of a named beat, or of the first time a word is spoken. */
export function findCue(scene: TimedScene, name: string): number {
  const beat = scene.spec.beats?.[name];
  if (beat !== undefined) return beat;
  const wanted = normalise(name);
  for (const line of scene.lines) {
    const word = line.words.find(w => normalise(w.text) === wanted);
    if (word) return word.start;
  }
  const available = [
    ...Object.keys(scene.spec.beats ?? {}),
    ...scene.lines.flatMap(l => l.words.map(w => normalise(w.text))),
  ];
  throw new Error(`Scene "${scene.spec.id}" has no beat or spoken word "${name}". Available: ${available.join(', ') || 'none'}`);
}
