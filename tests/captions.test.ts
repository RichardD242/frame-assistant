import {describe, expect, it} from 'vitest';
import {estimateWordTimes, parseWords, phraseVisible, plainText, splitPhrases, toPhrases, wrapBalanced} from '../src/core';

describe('parseWords', () => {
  it('reads highlights that span words and touch punctuation', () => {
    expect(parseWords('hot *water vapor.* rises')).toEqual([
      {text: 'hot', highlight: false},
      {text: 'water', highlight: true},
      {text: 'vapor.', highlight: true},
      {text: 'rises', highlight: false},
    ]);
    expect(plainText('But it *isn’t!*')).toBe('But it isn’t!');
  });
});

describe('splitPhrases', () => {
  const split = (text: string, max = 32) => splitPhrases(parseWords(text), max).map(p => p.map(w => w.text).join(' '));

  it('breaks at sentence ends', () => {
    expect(split('It looks like smoke. But it isn’t!')).toEqual(['It looks like smoke.', 'But it isn’t!']);
  });
  it('never exceeds the limit, loses words or orphans the last word', () => {
    const text = 'But up here the air around the airplane can be far colder than a kitchen freezer ever gets';
    const phrases = split(text, 24);
    expect(phrases.join(' ')).toBe(text);
    for (const phrase of phrases) expect(phrase.length).toBeLessThanOrEqual(24);
    expect(phrases.at(-1)!.split(' ').length).toBeGreaterThan(1);
  });
  it('keeps a highlighted pair together', () => {
    expect(split('It’s a lot like seeing *your breath* on a cold day.').some(p => p.includes('your breath'))).toBe(true);
  });
  it('gives an over-long word its own phrase', () => {
    expect(split('a supercalifragilistic b', 10)).toContain('supercalifragilistic');
  });
});

describe('wrapBalanced', () => {
  it('keeps every row inside the width and evens them out', () => {
    const widths = [100, 100, 100, 100, 100];
    const rows = wrapBalanced(widths, 10, 440);
    expect(rows).toEqual([[0, 1, 2], [3, 4]]);
    expect(wrapBalanced([], 10, 100)).toEqual([]);
    expect(wrapBalanced([500], 10, 100)).toEqual([[0]]);
  });
});

it('shows exactly one phrase at every moment of a line', () => {
  const words = parseWords('Burning jet fuel makes hot, invisible *water vapor.*');
  const times = estimateWordTimes(words, 1, 3);
  const phrases = toPhrases(words.map((w, i) => ({...w, start: times[i]})), 4, 20);
  expect(phrases.length).toBeGreaterThan(1);
  for (let t = 1; t < 4; t += 1 / 60) expect(phrases.filter(p => phraseVisible(p, t))).toHaveLength(1);
});

describe('estimateWordTimes', () => {
  it('starts on time and always moves forward inside the line', () => {
    const times = estimateWordTimes(parseWords('One, two three. Four'), 2, 3);
    expect(times[0]).toBe(2);
    times.slice(1).forEach((t, i) => expect(t).toBeGreaterThan(times[i]));
    expect(times.at(-1)).toBeLessThan(5);
  });
});
