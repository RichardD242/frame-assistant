import {expect, it} from 'vitest';
import {limitPeaks, loudness, mixInto, onsets, quietest, RATE, silences, speechLevel, tightenGaps, toWav, trim} from '../scripts/lib/audio';
import {SYNTH} from '../scripts/lib/synth';
import {matchLevels} from '../scripts/lib/narrate';

const tone = (seconds: number) => Float32Array.from({length: seconds * RATE}, (_, i) => 0.5 * Math.sin(i / 20));

it('trims silence and reports how much came off the front', () => {
  const padded = new Float32Array(RATE * 3);
  padded.set(tone(1), RATE);
  const {samples, lead} = trim(padded);
  expect(lead).toBeCloseTo(0.96, 2);
  expect(samples.length / RATE).toBeCloseTo(1.13, 1);
  expect(trim(new Float32Array(10)).lead).toBe(0);
});

it('mixes at a time and drops samples outside the target', () => {
  const target = new Float32Array(RATE);
  mixInto(target, new Float32Array(RATE).fill(0.5), 0.5, 0.5);
  expect([target[0], target[RATE - 1]]).toEqual([0, 0.25]);
  mixInto(target, new Float32Array(RATE).fill(1), -0.5);
  expect(target[0]).toBe(1);
});

it('measures loudness once per frame', () => {
  const signal = new Float32Array(RATE * 2);
  signal.set(tone(1), 0);
  const envelope = loudness(signal, 30);
  expect(envelope).toHaveLength(60);
  expect(envelope[10]).toBeGreaterThan(0.8);
  expect(envelope[50]).toBe(0);
});

it('writes a valid WAV header', () => {
  const wav = toWav(new Float32Array(100));
  expect(wav.toString('ascii', 0, 4) + wav.toString('ascii', 8, 12)).toBe('RIFFWAVE');
  expect(wav.readUInt32LE(24)).toBe(RATE);
  expect(wav.length).toBe(244);
});

it('synthesised effects are repeatable and never clip', () => {
  for (const make of Object.values(SYNTH)) {
    const clip = make();
    expect(clip.every(s => Math.abs(s) <= 1)).toBe(true);
    expect(clip.some(s => Math.abs(s) > 0.02)).toBe(true);
    expect(make().subarray(0, 500)).toEqual(clip.subarray(0, 500));
  }
}, 30_000);

it('fades the ends of a clip so cuts do not click', () => {
  const {samples} = trim(tone(1));
  expect(samples[0]).toBeCloseTo(0);
  expect(samples.at(-1)).toBeCloseTo(0);
});

it('finds the quiet gap between two sounds', () => {
  const signal = tone(1);
  signal.fill(0, 0.5 * RATE, 0.6 * RATE);
  const at = quietest(signal, 0.2, 0.9);
  expect(at).toBeGreaterThan(0.5);
  expect(at).toBeLessThan(0.6);
});

it('limits peaks and leaves everything else untouched', () => {
  const signal = tone(1);
  const original = signal.slice();
  for (let i = 0; i < 60; i++) signal[RATE / 2 + i] *= 1.8;
  limitPeaks(signal, 0.6);
  expect(signal.every(s => Math.abs(s) <= 0.6001)).toBe(true);
  expect(signal.subarray(0, RATE * 0.4)).toEqual(original.subarray(0, RATE * 0.4));
  expect(signal.subarray(RATE * 0.6)).toEqual(original.subarray(RATE * 0.6));
});

it('evens out levels gently', () => {
  const clips = [1, 0.8, 0.1].map(gain => tone(0.2).map(s => s * gain));
  const before = clips.map(speechLevel);
  matchLevels(clips);
  expect(speechLevel(clips[0])).toBeCloseTo(before[1], 2);
  // Far-off clips move by 3dB at most, rather than being pumped up.
  expect(speechLevel(clips[2]) / before[2]).toBeCloseTo(1.41, 2);
});

/** Two seconds: silence, then sound from 0.5 to 0.9 and from 1.5 to 1.8. */
const twoWords = () => Float32Array.from({length: RATE * 2}, (_, i) => {
  const t = i / RATE;
  return (t >= 0.5 && t < 0.9) || (t >= 1.5 && t < 1.8) ? 0.3 * Math.sin(t * 1500) : 0;
});

it('finds the silences between words', () => {
  expect(silences(twoWords(), 0.3).map(s => [s.start, s.end])).toEqual([[0, 0.5], [0.9, 1.5], [1.8, 2]].slice(0, 2).map(p => p.map(v => expect.closeTo(v, 1))));
});

it('moves a roughly timed word to where its sound begins', () => {
  const words = onsets(twoWords(), [{start: 0.2, end: 0.95}, {start: 0.95, end: 1.8}]);
  expect(words[0].start).toBeCloseTo(0.5, 1);
  expect(words[0].end).toBeCloseTo(0.9, 1);
  expect(words[1].start).toBeCloseTo(1.5, 1);
});

it('tightens long gaps without cutting sound, and moves the words along', () => {
  const before = twoWords();
  const {samples, words} = tightenGaps(before, [{start: 0.5, end: 0.9}, {start: 1.5, end: 1.8}], 0.2);
  const energy = (x: Float32Array) => x.reduce((n, v) => n + v * v, 0);
  expect(energy(samples)).toBeCloseTo(energy(before), 1);
  expect(words[1].start - words[0].end).toBeCloseTo(0.2, 1);
  expect(silences(samples, 0.3)).toEqual([]);
  // The second word still lines up with its sound.
  expect(silences(samples, 0.1).some(s => Math.abs(s.end - words[1].start) < 0.02)).toBe(true);
});
