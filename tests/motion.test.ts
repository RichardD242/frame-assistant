import {describe, expect, it} from 'vitest';
import {contactPoint, footfalls, mouthAt, mouthKeys, MOUTHS, planWalk, project, shapesOf, solveLimb3, turnOutline, walkAt} from '../src/core';

const FPS = 30;

describe('walking', () => {
  for (const [from, to] of [[-700, 0], [300, -250], [0, 90]]) {
    it(`keeps weight-bearing feet still from ${from} to ${to}`, () => {
      const plan = planWalk(from, to);
      let checked = 0;
      for (const which of ['first', 'second'] as const) {
        for (let f = 1; f <= plan.duration * FPS; f++) {
          const [a, b] = [walkAt(plan, (f - 1) / FPS)[which], walkAt(plan, f / FPS)[which]];
          if (!a.contact || a.contact !== b.contact) continue;
          const [p, q] = [contactPoint(a, plan.direction), contactPoint(b, plan.direction)];
          expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(0.001);
          expect(p.y).toBeCloseTo(0);
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(plan.steps * 3);
    });
  }

  it('takes equally long steps between staggered standing feet', () => {
    const plan = planWalk(0, 500, {stance: {first: -15, second: 15}});
    expect([walkAt(plan, 0).first.x, walkAt(plan, 0).second.x]).toEqual([-15, 15]);
    const landed = footfalls(plan).slice(0, -2).map((t, i) => walkAt(plan, t + plan.beat * 0.4)[i % 2 ? 'second' : 'first'].x);
    landed.slice(1).forEach((x, i) => expect(x - landed[i]).toBeCloseTo(plan.step));
    const end = walkAt(plan, plan.duration);
    expect(Math.abs(end.first.x - end.second.x)).toBeCloseTo(30);
  });

  it('starts and ends standing, and moves without jumps', () => {
    const plan = planWalk(-700, 0);
    const [start, end] = [walkAt(plan, 0), walkAt(plan, plan.duration)];
    expect(start.x).toBe(-700);
    expect(end.x).toBeCloseTo(0);
    for (const foot of [start.first, start.second, end.first, end.second]) expect(foot.pitch).toBeCloseTo(0);
    expect([end.first.x, end.second.x].map(Math.round)).toEqual([0, 0].map(v => v - 0));
    for (let f = 1; f <= plan.duration * 120; f++) {
      const [a, b] = [walkAt(plan, (f - 1) / 120), walkAt(plan, f / 120)];
      expect(Math.abs(b.x - a.x)).toBeLessThan(6);
      for (const foot of ['first', 'second'] as const) expect(Math.hypot(b[foot].x - a[foot].x, b[foot].y - a[foot].y)).toBeLessThan(12);
    }
    expect(footfalls(plan)).toHaveLength(plan.steps);
  });
});

describe('turning', () => {
  it('projects front, side and depth', () => {
    expect(project({x: 10, y: 5, z: 0}, 0)).toMatchObject({x: 10, y: 5});
    const side = project({x: -10, y: 0, z: 40}, Math.PI / 2);
    expect(side.x).toBeCloseTo(40);
    expect(side.near).toBeCloseTo(10);
  });

  it('bends a limb towards its pole and reaches the target', () => {
    const {joint, end} = solveLimb3({x: 0, y: 0, z: 0}, {x: 0, y: 120, z: 0}, 80, 80, {x: 0, y: 0, z: 1});
    expect(joint.z).toBeGreaterThan(20);
    expect(Math.hypot(joint.x, joint.y, joint.z)).toBeCloseTo(80);
    expect(end.y).toBeCloseTo(120);
  });

  it('mirrors outlines and passes through the front without a jump', () => {
    const front = [[0, -10], [10, 0], [0, 10], [-10, 0]] as const;
    const half = [[1, -10], [12, 0], [1, 10], [-8, 0]] as const;
    const side = [[2, -10], [14, 0], [2, 10], [-6, 0]] as const;
    const at = (t: number) => turnOutline(front, half, side, t);
    expect(at(Math.PI / 2)[1]).toEqual([14, 0]);
    expect(at(-Math.PI / 2)[3]).toEqual([-14, 0]);
    expect(at(1e-6)[1][0]).toBeCloseTo(at(-1e-6)[1][0], 3);
  });
});

describe('mouth shapes', () => {
  it('reads pronunciations', () => {
    expect(shapesOf('mˈɔːnɪŋ').map(s => s.shape)).toEqual(['closed', 'oval', 'tip', 'smile']);
    expect(shapesOf('fˈaɪv').map(s => s.shape)).toEqual(['bite', 'wide', 'smile', 'bite']);
  });

  it('starts every word on its measured time, in order', () => {
    const starts = [0.1, 0.5, 0.62];
    const keys = mouthKeys(['blˈuː', 'skˈaɪ', 'wˈaɪ'], starts, 1.4);
    for (const s of starts) expect(keys.some(k => k.at === s)).toBe(true);
    keys.slice(1).forEach((k, i) => expect(k.at).toBeGreaterThan(keys[i].at));
    expect(keys.at(-1)!.shape).toBe('rest');
  });

  it('closes the lips fully on m, b and p for a visible frame', () => {
    const keys = mouthKeys(['bˈeɪbi'], [0], 0.45);
    const second = keys.filter(k => k.shape === 'closed')[1];
    expect(mouthAt(keys, second.at + 0.035).open).toBeCloseTo(0);
    expect(mouthAt([], 1)).toEqual(MOUTHS.rest);
  });
});
