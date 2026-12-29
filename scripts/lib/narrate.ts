import {mkdir, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {
  AudioTrack, buildTimeline, DEFAULT_VOICE, Episode, findCue, FPS, LineAudio, plainText, scriptHash, SynthSound,
} from '../../src/core';
import {decode, limitPeaks, loudness, measureLevels, mixInto, peak, quietest, RATE, slice, speechLevel, toWav, trim} from './audio';
import {episodeDir, mixPath, trackPath} from './episodes';
import {speakWithChatterbox, Take} from './chatterbox';
import {speak, Speech, unload} from './kokoro';
import {pronounce} from './pronounce';
import {SYNTH} from './synth';

/** Usual loudness for speech online, and headroom so that AAC cannot clip. */
const TARGET_LUFS = -16;
const PEAK_DB = -1.8;
/** Most that a brief peak may be turned down to reach the target. */
const MAX_LIMITING = 5;
/** Longer passages make Kokoro rush, so scenes beyond this are split between lines. */
const MAX_PASSAGE = 380;
/** Effects closer to the voice than this, in dB, are reported. */
const EFFECT_HEADROOM = 12;

interface Spoken {
  key: string;
  text: string;
  /** Set when the line has a speed of its own. */
  speed?: number;
}

export interface Narration {
  duration: number;
  voiced: number;
  /** Lines whose word times are partly shared rather than individually measured. */
  approximate: string[];
  /** Things worth checking by ear. */
  notes: string[];
}

/**
 * Builds `audio/mix.wav`, exactly as long as the video, and `audio/track.json`
 * with the measured timings and mouth movement.
 */
export async function narrate(episode: Episode): Promise<Narration> {
  const dir = episodeDir(episode.id);
  const cache = join(dir, 'audio', 'cache');
  await mkdir(cache, {recursive: true});
  const narration = episode.narration ?? {source: 'none'};

  const lines: Record<string, LineAudio> = {};
  const clips = new Map<string, Float32Array>();
  const approximate: string[] = [];
  const notes: string[] = [];
  const spoken: Spoken[][] = [];

  for (const scene of episode.scenes) {
    const passages: Spoken[][] = [[]];
    for (const [i, line] of (scene.lines ?? []).entries()) {
      const key = `${scene.id}.${i}`;
      if (line.audio) {
        const clip = trim(await decode(join(dir, line.audio))).samples;
        clips.set(key, clip);
        lines[key] = {duration: round(clip.length / RATE)};
        passages.push([]);
      } else if (narration.source === 'kokoro' || narration.source === 'chatterbox') {
        const text = (line.say ?? plainText(line.text)).trim();
        const length = passages.at(-1)!.reduce((n, l) => n + l.text.length + 1, 0);
        const own = line.speed !== undefined || passages.at(-1)!.some(l => l.speed !== undefined);
        if (length + text.length > MAX_PASSAGE || own) passages.push([]);
        passages.at(-1)!.push({key, text, speed: line.speed});
      }
    }
    spoken.push(...passages.filter(p => p.length));
  }
  const speeches: Speech[] = [];
  if (narration.source === 'chatterbox') {
    const {temperature = 0.8, topP = 0.95, seed = 1} = narration;
    const takes = await speakWithChatterbox(spoken.map(p => ({text: textOf(p), temperature, topP, seed})), cache);
    speeches.push(...takes);
    notes.push(...describe(takes));
  } else if (narration.source === 'kokoro') {
    for (const passage of spoken) {
      speeches.push(await speak(textOf(passage), narration.voice ?? DEFAULT_VOICE, passage[0].speed ?? narration.speed ?? 1, cache));
    }
    await unload();
  }
  for (const [i, passage] of spoken.entries()) {
    for (const line of splitPassage(passage, speeches[i])) {
      clips.set(line.key, line.samples);
      lines[line.key] = {duration: round(line.samples.length / RATE), words: line.words.map(round), sounds: await pronounce(passage.find(l => l.key === line.key)!.text)};
      if (!line.exact) approximate.push(line.key);
    }
  }
  matchLevels([...clips.values()]);

  const track: AudioTrack = {scriptHash: scriptHash(episode), lines, envelope: []};
  const timeline = buildTimeline(episode, track);
  const length = Math.ceil(timeline.duration * RATE);

  const voice = new Float32Array(length);
  if (narration.source === 'file') mixInto(voice, await decode(join(dir, narration.file)), narration.offset ?? 0);
  for (const scene of timeline.scenes) {
    for (const line of scene.lines) {
      const clip = clips.get(line.key);
      if (clip) mixInto(voice, clip, scene.start + line.start);
    }
  }
  if (peak(voice) > 0) {
    await normalise(voice, join(cache, 'voice.wav'));
    track.envelope = loudness(voice, FPS);
  }

  const effects = new Float32Array(length);
  for (const sound of episode.sounds ?? []) {
    const scene = timeline.scenes.find(s => s.spec.id === sound.scene)!;
    const at = typeof sound.at === 'number' ? sound.at : findCue(scene, sound.at);
    const clip = sound.file.startsWith('synth:') ? SYNTH[sound.file.slice(6) as SynthSound]() : await decode(join(dir, sound.file));
    mixInto(effects, clip, scene.start + at, sound.gain ?? 1);
    const below = 20 * Math.log10(speechLevel(voice) / (speechLevel(clip) * (sound.gain ?? 1)));
    if (peak(voice) > 0 && below < EFFECT_HEADROOM) notes.push(`${sound.file} in ${sound.scene} is ${below.toFixed(0)}dB below the voice; ${EFFECT_HEADROOM}dB or more keeps it in the background`);
  }
  // Effects that land together are tamed on their own first, so a loud hit
  // neither quietens the whole video nor buries the voice speaking over it.
  const ceiling = 10 ** (PEAK_DB / 20);
  limitPeaks(effects, ceiling);
  const mix = voice.slice();
  mixInto(mix, effects, 0);
  limitPeaks(mix, ceiling);

  await writeFile(mixPath(episode.id), toWav(mix));
  await writeFile(trackPath(episode.id), `${JSON.stringify(track)}\n`);
  return {duration: timeline.duration, voiced: clips.size, approximate, notes};
}

const textOf = (passage: Spoken[]) => passage.map(l => l.text).join(' ');

/** What the listening check found, for someone to judge by ear. */
function describe(takes: Take[]): string[] {
  const marked = takes.filter(t => t.made.watermark > 0.5).length;
  return [
    `Spoken by ${takes[0]?.made.engine}; its watermark was found in ${marked} of ${takes.length} passages`,
    ...takes.flatMap(t => t.check.different.map(d => `"${d.said}" was heard as "${d.heard}"`)),
  ];
}

/**
 * Consecutive lines are spoken as one paragraph, so the intonation carries
 * across them. This separates them at the quietest moment in between.
 */
function splitPassage(passage: Spoken[], speech: Speech) {
  let first = 0;
  let from = 0;
  return passage.map((line, i) => {
    const count = line.text.split(/\s+/).length;
    const words = speech.words.slice(first, first + count);
    first += count;
    const next = speech.words[first];
    const to = i === passage.length - 1 ? speech.samples.length / RATE : quietest(speech.samples, words.at(-1)!.end - 0.02, next.start + 0.02);
    const {samples, lead} = trim(slice(speech.samples, from, to));
    const offset = from + lead;
    from = to;
    return {key: line.key, samples, exact: speech.exact, words: words.map(w => Math.max(0, w.start - offset))};
  });
}

/** Evens out small level differences between passages; at most 3dB either way. */
export function matchLevels(clips: Float32Array[]): void {
  const levels = clips.map(speechLevel);
  const middle = [...levels].sort((a, b) => a - b)[Math.floor(levels.length / 2)];
  clips.forEach((clip, i) => {
    if (levels[i] > 0) scale(clip, Math.min(1.41, Math.max(0.71, middle / levels[i])));
  });
}

/**
 * One gain for the whole narration, so its dynamics stay as they were spoken.
 * Only brief peaks are limited; a very peaky voice is left a little quieter
 * rather than squashed.
 */
export async function normalise(samples: Float32Array, scratch: string, target = TARGET_LUFS): Promise<void> {
  await writeFile(scratch, toWav(samples));
  const levels = await measureLevels(scratch);
  await rm(scratch, {force: true});
  if (!Number.isFinite(levels.lufs)) return;
  scale(samples, 10 ** (Math.min(target - levels.lufs, PEAK_DB - levels.peak + MAX_LIMITING) / 20));
  limitPeaks(samples, 10 ** (PEAK_DB / 20));
}

function scale(samples: Float32Array, gain: number): void {
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
}

const round = (v: number) => Number(v.toFixed(3));
