import {describe, expect, it} from 'vitest';
import {alignWords} from '../src/core';

/** One tenth of a second per sound. */
const align = (text: string, sounds: string) => alignWords(text.split(' '), ['$', ...sounds, '$'], Array(sounds.length + 2).fill(0.1));

describe('alignWords', () => {
  it('reads each word from its own sounds', () => {
    const {spans, exact} = align('Hot air, rises.', 'hot er, rize.');
    expect(exact).toBe(true);
    expect(spans.map(s => s.start)).toEqual([0.1, 0.5, 0.9].map(v => expect.closeTo(v)));
    expect(spans[1].end).toBeCloseTo(0.7);
  });
  it('keeps clause times measured when the voice runs words together', () => {
    const {spans, exact} = align('Part of the sky, today.', 'part ofthe sky, tude.');
    expect(exact).toBe(false);
    expect(spans[0].start).toBeCloseTo(0.1);
    expect(spans[3].end).toBeCloseTo(1.5);
    expect(spans[4].start).toBeCloseTo(1.7);
  });
  it('gives a lone dash no time of its own', () => {
    const {spans, exact} = align('ice — cold', 'is — kold');
    expect(exact).toBe(true);
    expect(spans[1].start).toBeCloseTo(spans[0].end);
    expect(spans[2].start).toBeGreaterThan(spans[1].end);
  });
  it('always moves forward, even if the clauses do not match', () => {
    const {spans, exact} = align('Dr. Who ran away. Fast', 'dokt hu ran awe. fast');
    expect(exact).toBe(false);
    spans.slice(1).forEach((s, i) => expect(s.start).toBeGreaterThanOrEqual(spans[i].start));
  });
});
