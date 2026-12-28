import {describe, expect, it} from 'vitest';
import {blinkAt, footAt, hash, layerTransform, pop, solveLimb} from '../src/core';

const distance = (a: {x: number; y: number}, b: {x: number; y: number}) => Math.hypot(a.x - b.x, a.y - b.y);

describe('solveLimb', () => {
  const root = {x: 0, y: 0};
  it('keeps bone lengths for any reachable target', () => {
    for (let a = 0; a < 6.28; a += 0.3) {
      const target = {x: Math.cos(a) * 110, y: Math.sin(a) * 110};
      const {joint, end} = solveLimb(root, target, 88, 86, 1);
      expect(distance(root, joint)).toBeCloseTo(88, 3);
      expect(distance(joint, end)).toBeCloseTo(86, 3);
      expect(distance(end, target)).toBeLessThan(0.001);
    }
  });
  it('stops at full reach and survives a zero-length target', () => {
    expect(distance(root, solveLimb(root, {x: 900, y: 0}, 88, 86, 1).end)).toBeLessThanOrEqual(174);
    const folded = solveLimb(root, root, 88, 86, 1);
    expect(Number.isFinite(folded.joint.x + folded.end.y)).toBe(true);
  });
  it('bends to opposite sides for opposite signs', () => {
    const side = (bend: number) => solveLimb(root, {x: 100, y: 0}, 88, 86, bend).joint.y;
    expect(side(1)).toBeCloseTo(-side(-1));
    expect(side(0)).toBeCloseTo(0);
  });
});

it('a planted foot does not slide while the body moves', () => {
  const stride = 120;
  const world = [0.05, 0.2, 0.35, 0.45].map(p => p * 2 * stride + footAt(p, stride, 30).x);
  world.forEach(x => expect(x).toBeCloseTo(world[0], 6));
  expect(footAt(0.499999, stride, 30).x).toBeCloseTo(footAt(0.5, stride, 30).x, 2);
});

it('blinks are short, complete and repeatable', () => {
  const samples = Array.from({length: 1800}, (_, i) => blinkAt(i / 60, 2));
  expect(Math.min(...samples)).toBeLessThan(0.2);
  expect(samples.filter(v => v < 1).length / samples.length).toBeLessThan(0.1);
  expect(blinkAt(4.2, 2)).toBe(blinkAt(4.2, 2));
});

it('hash is deterministic and spread over 0..1', () => {
  const values = Array.from({length: 2000}, (_, i) => hash(i, 3));
  expect(hash(7, 3)).toBe(values[7]);
  expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...values)).toBeLessThan(1);
  expect(values.reduce((a, b) => a + b) / 2000).toBeCloseTo(0.5, 1);
});

it('distant layers move and zoom less', () => {
  const camera = {x: 100, y: 0, zoom: 1.5};
  expect(layerTransform(camera, 1)).toEqual({x: -150, y: -0, scale: 1.5});
  expect(Math.abs(layerTransform(camera, 0.2).x)).toBeLessThan(150);
  expect(layerTransform(camera, 0).scale).toBe(1);
});

it('pop starts at 0, overshoots and settles at 1', () => {
  expect([pop(0), pop(1)]).toEqual([0, 1]);
  expect(Math.max(...Array.from({length: 50}, (_, i) => pop(i / 49)))).toBeGreaterThan(1.02);
});
