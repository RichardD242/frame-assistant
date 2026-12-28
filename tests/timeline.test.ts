import {describe, expect, it} from 'vitest';
import {buildTimeline, Episode, FPS, findCue, scriptHash} from '../src/core';

const episode = (scenes: Episode['scenes'], extra: Partial<Episode> = {}): Episode => ({id: 'demo', title: 'Demo', scenes, ...extra});

describe('buildTimeline', () => {
  it('places scenes back to back on whole frames', () => {
    const {scenes, duration} = buildTimeline(episode([
      {id: 'a', lines: [{text: 'A line of some length here.'}]},
      {id: 'b', duration: 2.01},
    ]));
    expect(scenes[1].start).toBeCloseTo(scenes[0].duration, 6);
    expect(duration * FPS).toBeCloseTo(Math.round(duration * FPS), 6);
  });
  it('uses measured audio over estimates, and explicit times over both', () => {
    const e = episode([{id: 'a', lines: [{text: 'One two'}, {text: 'Three', at: 5, duration: 1}]}]);
    const [line, second] = buildTimeline(e, {scriptHash: '', envelope: [], lines: {'a.0': {duration: 2, words: [0, 1.5]}}}).scenes[0].lines;
    expect(line.end - line.start).toBeCloseTo(2);
    expect(line.words[1].start).toBeCloseTo(line.start + 1.5);
    expect([second.start, second.end]).toEqual([5, 6]);
  });
  it('uses the line pause, then the episode pause, between lines', () => {
    const e = episode([{id: 'a', lines: [{text: 'One', duration: 1}, {text: 'Two', duration: 1}, {text: 'Three', duration: 1, pause: 0.9}]}], {narration: {source: 'kokoro', pause: 0.5}});
    const [a, b, c] = buildTimeline(e).scenes[0].lines;
    expect(b.start - a.end).toBeCloseTo(0.5);
    expect(c.start - b.end).toBeCloseTo(0.9);
  });
  it('ignores word marks that do not match the caption', () => {
    const e = episode([{id: 'a', lines: [{text: 'One two three'}]}]);
    const [line] = buildTimeline(e, {scriptHash: '', envelope: [], lines: {'a.0': {duration: 2, words: [0]}}}).scenes[0].lines;
    expect(line.words.every(w => w.start >= line.start && w.start < line.end)).toBe(true);
  });
  it('honours hand-set phrases', () => {
    const e = episode([{id: 'a', lines: [{text: 'One two', at: 0, duration: 2, phrases: [{text: 'One', at: 0}, {text: '*two*', at: 1.2}]}]}]);
    expect(buildTimeline(e).scenes[0].lines[0].phrases.map(p => [p.start, p.end])).toEqual([[0, 1.2], [1.2, 2]]);
  });
  it('reports overlapping lines, overruns and late beats together', () => {
    const bad = episode([{id: 'a', duration: 2, beats: {late: 9}, lines: [{text: 'x', at: 0, duration: 1.5}, {text: 'y', at: 1, duration: 3}]}]);
    expect(() => buildTimeline(bad)).toThrow(/3 problem\(s\)[\s\S]*before the previous line[\s\S]*its lines end[\s\S]*"late"/);
  });
});

describe('findCue', () => {
  const scene = buildTimeline(episode([{id: 'a', beats: {boom: 0.4, two: 0.9}, lines: [{text: 'One *two,* three'}]}])).scenes[0];
  it('finds beats, then spoken words without punctuation', () => {
    expect(findCue(scene, 'boom')).toBe(0.4);
    expect(findCue(scene, 'two')).toBe(0.9);
    expect(findCue(scene, 'Three')).toBeGreaterThan(0.4);
  });
  it('lists what exists when a cue is missing', () => {
    expect(() => findCue(scene, 'nope')).toThrow(/Available: boom, two, one/);
  });
});

it('scriptHash changes with the words but not with timing', () => {
  const base = scriptHash(episode([{id: 'a', lines: [{text: 'Hi'}]}]));
  expect(scriptHash(episode([{id: 'a', tail: 2, lines: [{text: 'Hi', at: 1}]}]))).toBe(base);
  expect(scriptHash(episode([{id: 'a', lines: [{text: 'Ho'}]}]))).not.toBe(base);
});
