import {hash} from '../../src/core/math';
import type {SynthSound} from '../../src/core/validate';
import {RATE} from './audio';

const generate = (seconds: number, sample: (t: number, i: number) => number) =>
  Float32Array.from({length: Math.floor(seconds * RATE)}, (_, i) => sample(i / RATE, i));

/** White noise through a one-pole low-pass whose cutoff may move over time. */
function noise(seconds: number, seed: number, cutoff: (t: number) => number, level: (t: number) => number) {
  let low = 0;
  let lower = 0;
  return generate(seconds, (t, i) => {
    const k = 1 - Math.exp((-2 * Math.PI * cutoff(t)) / RATE);
    low += k * (hash(i, seed) * 2 - 1 - low);
    lower += k * (low - lower);
    return lower * level(t);
  });
}

const hump = (t: number, length: number) => Math.sin(Math.PI * Math.min(1, t / length)) ** 2;

/** Original effects made from arithmetic, so there is nothing to license. */
export const SYNTH: Record<SynthSound, () => Float32Array> = {
  pop: () => generate(0.14, t => Math.sin(2 * Math.PI * (420 * t + 900 * t * t)) * Math.exp(-t * 32) * Math.min(1, t * 400) * 0.5),
  whoosh: () => noise(0.75, 11, t => 300 + 2600 * hump(t, 0.75), t => hump(t, 0.75) * 1.1),
  sparkle: () => generate(1.3, t =>
    [1318.5, 1568, 1975.5, 2637].reduce((sum, f, i) => {
      const local = t - i * 0.07;
      return local < 0 ? sum : sum + Math.sin(2 * Math.PI * f * local) * Math.exp(-local * 5.5) * Math.min(1, local * 500) * 0.12;
    }, 0)),
  wind: () => noise(6, 23, t => 420 + 220 * Math.sin(t * 1.9), t => hump(t, 6) * 0.9),
  jet: () => noise(7, 31, t => 260 + 420 * hump(t, 7), t => hump(t, 7) * 1.5),
};
