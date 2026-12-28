import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import ffprobeInstaller from '@ffprobe-installer/ffprobe';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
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

export function toWav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28);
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

/** Removes silence from both ends. `lead` is how many seconds came off the start. */
export function trim(samples: Float32Array): {samples: Float32Array; lead: number} {
  const threshold = peak(samples) * 0.02;
  const margin = RATE * 0.03;
  const first = samples.findIndex(s => Math.abs(s) > threshold);
  if (first < 0) return {samples, lead: 0};
  const last = samples.findLastIndex(s => Math.abs(s) > threshold);
  const from = Math.max(0, Math.floor(first - margin));
  return {samples: samples.slice(from, last + margin), lead: from / RATE};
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
