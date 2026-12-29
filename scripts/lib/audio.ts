import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import ffprobeInstaller from '@ffprobe-installer/ffprobe';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import type {Span} from '../../src/core';
import {UserError} from './episodes';

const run = promisify(execFile);
export const RATE = 48000;

export async function ffmpeg(args: string[]): Promise<Buffer> {
  const {stdout} = await run(ffmpegInstaller.path, ['-hide_banner', '-v', 'error', ...args], {encoding: 'buffer', maxBuffer: 1 << 29});
  return stdout as unknown as Buffer;
}

export async function ffprobe(file: string): Promise<any> {
  const {stdout} = await run(ffprobeInstaller.path, ['-v', 'error', '-count_packets', '-show_streams', '-show_format', '-of', 'json', file]);
  return JSON.parse(stdout);
}

/** Decodes any audio file to 48kHz mono samples. */
export async function decode(file: string): Promise<Float32Array> {
  try {
    const raw = await ffmpeg(['-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']);
    return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  } catch (error) {
    throw new UserError(`Could not read audio file ${file}: ${(error as Error).message.split('\n').at(-2) ?? error}`);
  }
}

export function toWav(samples: Float32Array, rate = RATE): Buffer {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2));
  return data;
}

export const peak = (samples: Float32Array) => samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0);

/** Adds `clip` into `target` starting at a time in seconds. */
export function mixInto(target: Float32Array, clip: Float32Array, at: number, gain = 1): void {
  const start = Math.round(at * RATE);
  for (let i = Math.max(0, -start); i < clip.length && start + i < target.length; i++) target[start + i] += clip[i] * gain;
}

const FADE = Math.round(RATE * 0.008);

/** Copies part of a recording, fading the first and last few milliseconds so cuts do not click. */
function cut(samples: Float32Array, from: number, to: number): Float32Array {
  const clip = samples.slice(Math.max(0, from), Math.min(samples.length, to));
  const fade = Math.min(FADE, clip.length / 2);
  for (let i = 0; i < fade; i++) {
    clip[i] *= i / fade;
    clip[clip.length - 1 - i] *= i / fade;
  }
  return clip;
}

/**
 * Removes silence from both ends, keeping a little room for soft consonants
 * and breaths. `lead` is how many seconds came off the start.
 */
export function trim(samples: Float32Array): {samples: Float32Array; lead: number} {
  const threshold = peak(samples) * 0.015;
  const first = samples.findIndex(s => Math.abs(s) > threshold);
  if (first < 0) return {samples, lead: 0};
  const last = samples.findLastIndex(s => Math.abs(s) > threshold);
  const from = Math.max(0, Math.floor(first - RATE * 0.04));
  return {samples: cut(samples, from, Math.ceil(last + RATE * 0.09)), lead: from / RATE};
}

/** The middle of the quietest 30ms between two times: the safest place to cut. */
export function quietest(samples: Float32Array, from: number, to: number): number {
  const window = Math.round(RATE * 0.03);
  const step = Math.round(RATE * 0.005);
  let best = {level: Infinity, at: (from + to) / 2};
  for (let i = Math.max(0, Math.round(from * RATE)); i + window <= Math.min(samples.length, to * RATE); i += step) {
    let level = 0;
    for (let j = i; j < i + window; j++) level += samples[j] * samples[j];
    if (level < best.level) best = {level, at: (i + window / 2) / RATE};
  }
  return best.at;
}

export const slice = (samples: Float32Array, from: number, to: number) => cut(samples, Math.round(from * RATE), Math.round(to * RATE));

/** RMS level of the parts that are not silent. */
export function speechLevel(samples: Float32Array): number {
  const threshold = peak(samples) * 0.05;
  let sum = 0;
  let count = 0;
  for (const s of samples) if (Math.abs(s) > threshold) { sum += s * s; count++; }
  return count ? Math.sqrt(sum / count) : 0;
}

/**
 * Turns down only the moments that exceed the ceiling. The gain moves smoothly
 * over 25ms either side of a peak, so it is not heard as distortion, and
 * everything below the ceiling is left exactly as it was.
 */
export function limitPeaks(samples: Float32Array, ceiling: number): void {
  const reach = Math.round(RATE * 0.025);
  const n = samples.length;
  const needed = Float32Array.from(samples, s => Math.min(1, ceiling / Math.max(ceiling, Math.abs(s))));
  // Lowest gain needed within reach of each sample, using a sliding window.
  const lowest = new Float32Array(n).fill(1);
  const queue: number[] = [];
  let head = 0;
  for (let i = 0; i < n + reach; i++) {
    if (i < n) {
      while (queue.length > head && needed[queue.at(-1)!] >= needed[i]) queue.pop();
      queue.push(i);
    }
    const centre = i - reach;
    if (centre < 0) continue;
    while (queue[head] < centre - reach) head++;
    lowest[centre] = needed[queue[head]];
  }
  // Averaging over the same reach smooths the gain without letting a peak through.
  let sum = 0;
  for (let i = -reach; i <= reach; i++) sum += lowest[Math.min(n - 1, Math.max(0, i))];
  for (let i = 0; i < n; i++) {
    samples[i] *= sum / (2 * reach + 1);
    sum += lowest[Math.min(n - 1, i + reach + 1)] - lowest[Math.max(0, i - reach)];
  }
}

/** Integrated loudness (LUFS) and true peak (dB) of a file, by the EBU R128 method. */
export async function measureLevels(file: string): Promise<{lufs: number; peak: number}> {
  const {stderr} = await run(ffmpegInstaller.path, ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
  const report = JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1));
  return {lufs: Number(report.input_i), peak: Number(report.input_tp)};
}

/** Loudness per video frame, scaled so normal speech spans 0..1. */
export function loudness(samples: Float32Array, fps: number): number[] {
  const size = RATE / fps;
  const rms = Array.from({length: Math.ceil(samples.length / size)}, (_, f) => {
    let sum = 0;
    const from = Math.floor(f * size);
    const to = Math.min(samples.length, Math.floor(from + size));
    for (let i = from; i < to; i++) sum += samples[i] * samples[i];
    return Math.sqrt(sum / Math.max(1, to - from));
  });
  const loud = [...rms].filter(v => v > 0.005).sort((a, b) => a - b);
  const reference = loud[Math.floor(loud.length * 0.9)] ?? 1;
  return rms.map(v => Number(Math.min(1, Math.max(0, v / reference - 0.08)).toFixed(3)));
}

const FRAME = Math.round(RATE * 0.01);

/**
 * Stretches with no speech, in seconds. The threshold sits about 40dB below
 * the voice, so quiet consonants and breaths count as sound.
 */
export function silences(samples: Float32Array, shortest: number): Span[] {
  const threshold = speechLevel(samples) * 0.012;
  const found: Span[] = [];
  let from = 0;
  const close = (to: number) => {
    if ((to - from) * FRAME >= shortest * RATE) found.push({start: (from * FRAME) / RATE, end: (to * FRAME) / RATE});
  };
  const frames = Math.floor(samples.length / FRAME);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let i = f * FRAME; i < (f + 1) * FRAME; i++) sum += samples[i] * samples[i];
    if (Math.sqrt(sum / FRAME) > threshold) {
      close(f);
      from = f + 1;
    }
  }
  close(frames);
  return found;
}

/**
 * Speech recognition places a word that follows a pause only roughly. The
 * pause itself can be measured, so the word is moved to where the sound begins.
 */
export function onsets<T extends Span>(samples: Float32Array, words: T[]): T[] {
  const quiet = silences(samples, 0.08);
  const result = words.map(w => ({...w}));
  result.forEach((word, i) => {
    const previous = result[i - 1];
    const pause = quiet.findLast(q =>
      q.end > word.start - 0.25 && q.end < word.end - 0.03 && (!previous || q.start > previous.start + 0.05)
      // Recognition may start a word before the pause; a brief hush later on is only a consonant.
      && (q.start < word.start + 0.05 || (q.start < word.start + 0.2 && q.end - q.start > 0.12)));
    if (!pause) return;
    word.start = pause.end;
    if (previous) previous.end = Math.min(previous.end, pause.start);
  });
  return result;
}

/**
 * Shortens every silence inside a recording to `longest` seconds, by taking
 * out its middle. Sound is never cut. Word times move with it.
 */
export function tightenGaps<T extends Span>(samples: Float32Array, words: T[], longest: number): {samples: Float32Array; words: T[]} {
  const cuts = silences(samples, longest + 0.05).map(({start, end}) => ({start: start + longest / 2, end: end - longest / 2}));
  if (!cuts.length) return {samples, words};
  const edges = [0, ...cuts.flatMap(c => [c.start, c.end]), samples.length / RATE];
  const parts: Float32Array[] = [];
  for (let i = 0; i < edges.length; i += 2) parts.push(slice(samples, edges[i], edges[i + 1]));
  const joined = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    joined.set(part, at);
    at += part.length;
  }
  const move = (t: number) => t - cuts.reduce((n, c) => n + Math.max(0, Math.min(t, c.end) - c.start), 0);
  return {samples: joined, words: words.map(w => ({...w, start: move(w.start), end: move(w.end)}))};
}
