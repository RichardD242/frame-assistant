import {describe, expect, it} from 'vitest';
import {matchTranscript} from '../src/core';

/** Every heard word lasts 0.4s, half a second apart. */
const match = (script: string, heard: string) =>
  matchTranscript(script.split(' '), heard.split(' ').filter(Boolean).map((text, i) => ({text, start: i / 2, end: i / 2 + 0.4})));

describe('matchTranscript', () => {
  it('ignores case, punctuation and the style of apostrophes', () => {
    const {spans, ...problems} = match('So it isn’t *smoke.*', "so, it isn't Smoke");
    expect(problems).toEqual({missing: [], extra: [], different: []});
    expect(spans.map(s => s.start)).toEqual([0, 0.5, 1, 1.5]);
  });
  it('reports words that were skipped or added, and keeps the rest in time', () => {
    const {missing, extra, spans} = match('freezes into ice crystals', 'freezes ice crystals banana');
    expect(missing).toEqual(['into']);
    expect(extra).toEqual(['banana']);
    expect([spans[2].start, spans[3].start]).toEqual([0.5, 1]);
  });
  it('reports a misheard word but still knows when it was said', () => {
    const {different, missing, spans} = match('much cooler literally', 'much color literally');
    expect(different).toEqual([{said: 'cooler', heard: 'color'}]);
    expect(missing).toEqual([]);
    expect(spans[1].start).toBe(0.5);
  });
  it('does not pass an unrelated word off as a match', () => {
    expect(match('a cloud', 'a zebra')).toMatchObject({missing: ['cloud'], extra: ['zebra']});
  });
  it('joins compounds that were heard as two words', () => {
    const {spans, different} = match('why airplanes fly', 'why air planes fly');
    expect(different).toEqual([]);
    expect(spans[1]).toEqual({start: 0.5, end: 1.4});
    expect(spans[2].start).toBe(1.5);
  });
  it('gives a lone dash no time of its own', () => {
    expect(match('ice — cold', 'ice cold').spans[1]).toEqual({start: 0.4, end: 0.4});
  });
  it('reports everything as missing when nothing was heard', () => {
    expect(match('hello there', '').missing).toEqual(['hello', 'there']);
  });
});
