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

/** A buzzy low chord that swells and stops after `length` seconds. */
function brass(notes: number[], t: number, length: number): number {
  if (t < 0 || t > length) return 0;
  const level = Math.min(1, t * 40, (length - t) * 14) * (0.6 + 0.4 * Math.exp(-t * 3));
  return level * notes.reduce((sum, f) => sum + [1, 2, 3, 4, 5, 6].reduce((s, h) => s + (0.13 / h) * Math.sin(2 * Math.PI * f * h * t), 0), 0);
}

/** Seconds between the notes of the whistle. */
const NOTE = 0.22;
const SCALE = [1046.5, 1174.7, 1318.5, 1396.9, 1568, 1760, 1975.5];

/** A person whistling do to si, sliding between notes and holding the last. */
function whistle(level: number, echoes: [delay: number, gain: number][], dry: number) {
  let phase = 0;
  let pitch = SCALE[0];
  let air = 0;
  const end = NOTE * 6 + 0.8;
  const voice = generate(end, (t, i) => {
    const note = Math.min(6, Math.floor(t / NOTE));
    pitch += (SCALE[note] - pitch) / (0.022 * RATE);
    const held = Math.max(0, t - NOTE * 6);
    phase += (2 * Math.PI * pitch * (1 + 0.007 * Math.min(1, held * 4) * Math.sin(2 * Math.PI * 5.5 * t))) / RATE;
    air += 0.35 * (hash(i, 47) * 2 - 1 - air);
    const dip = note === 6 && held > 0.05 ? 1 : 0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, (t % NOTE) / NOTE));
    return (Math.sin(phase) + 0.07 * Math.sin(2 * phase) + 0.05 * air) * dip * Math.min(1, t * 25, (end - t) * 4);
  });
  return generate(end + echoes.at(-1)![0] + 0.05, (_, i) =>
    level * ((voice[i] ?? 0) * dry + echoes.reduce((sum, [delay, gain]) => sum + (voice[i - Math.floor(delay * RATE)] ?? 0) * gain, 0)));
}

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
  whistle: () => whistle(0.5, [[0.19, 0.16], [0.41, 0.07]], 1),
  whistleFar: () => whistle(0.16, [[0.07, 0.4], [0.16, 0.38], [0.29, 0.32], [0.47, 0.24], [0.7, 0.15], [1, 0.08]], 0.4),
  crickets: () => generate(7, t => {
    const chirp = (offset: number, every: number, pitch: number) => {
      const local = (t + offset) % every;
      return local > 0.2 ? 0 : Math.sin(2 * Math.PI * pitch * t) * Math.sin(Math.PI * local * 5) * Math.sin(Math.PI * local * 25) ** 2;
    };
    return 0.09 * (chirp(0, 0.62, 4200) + 0.6 * chirp(0.3, 0.83, 4650)) * Math.min(1, t * 2, (7 - t) * 2);
  }),
  boom: () => generate(1.8, t => Math.sin(2 * Math.PI * (44 * t + 5 * (1 - Math.exp(-t * 9)))) * Math.exp(-t * 2.6) * Math.min(1, t * 120) * 0.85),
  heartbeat: () => generate(3.6, t => {
    const beat = (at: number, gain: number) => {
      const local = (t % 1.2) - at;
      return local < 0 ? 0 : gain * Math.sin(2 * Math.PI * (52 * local + 2 * (1 - Math.exp(-local * 30)))) * Math.exp(-local * 16) * Math.min(1, local * 200);
    };
    return 0.8 * (beat(0, 1) + beat(0.28, 0.7));
  }),
  knock: () => generate(0.2, t => (Math.sin(2 * Math.PI * 310 * t) * Math.exp(-t * 45) + 0.5 * Math.sin(2 * Math.PI * 870 * t) * Math.exp(-t * 90)) * Math.min(1, t * 900) * 0.55),
  rumble: () => noise(6, 53, t => 90 + 40 * Math.sin(t * 2.3), t => hump(t, 6) * 3.2),
  riser: () => {
    let phase = 0;
    const air = noise(1.8, 61, t => 300 + 3500 * (t / 1.8) ** 2, t => (t / 1.8) ** 2 * 0.9);
    return generate(1.8, (t, i) => {
      phase += (2 * Math.PI * (160 + 900 * (t / 1.8) ** 2)) / RATE;
      return (air[i] + 0.22 * Math.sin(phase) * (t / 1.8) ** 2) * Math.min(1, (1.8 - t) * 60);
    });
  },
  sting: () => generate(1.9, t => brass([110, 130.8, 155.6], t, 0.22) + brass([103.8, 123.5, 146.8], t - 0.3, 1.5)),
  buzzer: () => generate(0.7, t => 0.22 * (Math.tanh(4 * Math.sin(2 * Math.PI * 118 * t)) + Math.tanh(4 * Math.sin(2 * Math.PI * 125 * t))) * Math.min(1, t * 200, (0.7 - t) * 60)),
  slide: () => {
    let phase = 0;
    return generate(0.9, t => {
      phase += (2 * Math.PI * (1500 - 1150 * (t / 0.9) ** 1.4) * (1 + 0.012 * Math.sin(t * 50))) / RATE;
      return 0.35 * Math.sin(phase) * Math.min(1, t * 40, (0.9 - t) * 12);
    });
  },
  tick: () => generate(0.08, t => 0.5 * Math.sin(2 * Math.PI * 2100 * t) * Math.exp(-t * 130) * Math.min(1, t * 3000)),
  punch: () => {
    const slap = noise(0.35, 71, () => 2400, t => 2.2 * Math.exp(-t * 28));
    return generate(0.35, (t, i) => Math.max(-0.95, Math.min(0.95, slap[i] + 0.8 * Math.sin(2 * Math.PI * (60 * t + 4 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 14))) * Math.min(1, t * 900, (0.35 - t) * 60));
  },
  ding: () => generate(1.4, t => [[1318.5, 0.26], [2637, 0.12], [3955, 0.05]].reduce((sum, [f, a], i) => sum + a * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (3.2 + 2 * i)), 0) * Math.min(1, t * 900)),
  fail: () => generate(2.4, t => [311.1, 293.7, 277.2, 261.6].reduce((sum, f, i) => {
    const local = t - i * 0.38;
    const wah = i === 3 ? 1 + 0.02 * Math.sin(local * 34) : 1;
    return sum + brass([f * 0.5 * wah], local, i === 3 ? 1.1 : 0.32) * 1.5;
  }, 0)),
  crash: () => {
    const burst = noise(1.2, 83, () => 9000, t => 0.9 * Math.exp(-t * 9));
    return generate(1.2, (t, i) => Math.max(-0.95, Math.min(0.95, burst[i] + Array.from({length: 9}, (_, k) => {
      const local = t - 0.3 * hash(k, 4);
      return local < 0 ? 0 : 0.09 * Math.sin(2 * Math.PI * (2200 + 3800 * hash(k, 6)) * local) * Math.exp(-local * 13);
    }).reduce((a, b) => a + b, 0))) * Math.min(1, t * 900, (1.2 - t) * 20));
  },
  rattle: () => generate(0.8, t =>
    [0, 0.09, 0.15, 0.27, 0.34, 0.46, 0.52].reduce((sum, at, i) => {
      const local = t - at;
      return local < 0 ? sum : sum + Math.sin(2 * Math.PI * (820 + 540 * hash(i, 5)) * local) * Math.exp(-local * 60) * Math.min(1, local * 900) * 0.4;
    }, 0)),
  jet: () => noise(7, 31, t => 260 + 420 * hump(t, 7), t => hump(t, 7) * 1.5),
};
