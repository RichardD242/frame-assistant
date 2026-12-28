import {expect, it} from 'vitest';
import {loudness, mixInto, RATE, toWav, trim} from '../scripts/lib/audio';
import {SYNTH} from '../scripts/lib/synth';
import {wordStarts} from '../scripts/lib/tts';

const tone = (seconds: number) => Float32Array.from({length: seconds * RATE}, (_, i) => 0.5 * Math.sin(i / 20));

it('trims silence and reports how much came off the front', () => {
  const padded = new Float32Array(RATE * 3);
  padded.set(tone(1), RATE);
  const {samples, lead} = trim(padded);
  expect(lead).toBeCloseTo(0.97, 2);
  expect(samples.length / RATE).toBeCloseTo(1.06, 1);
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
});

it('maps speech marks to words, leaving gaps as null', () => {
  const words = wordStarts('It is cold', '0:0,6:2205');
  expect(words[0]).toBe(0);
  expect(words[1]).toBeNull();
  expect(words[2]).toBeCloseTo(1.6);
});
