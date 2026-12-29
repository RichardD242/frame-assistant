import {describe, expect, it} from 'vitest';
import {auditPixels, auditProbes, FrameProbe, Grid} from '../src/core';

const FRAME = {width: 1080, height: 1920};
const SAFE = {top: 220, bottom: 380, left: 90, right: 130};
const probe = (frame: number, extra: Partial<FrameProbe> = {}): FrameProbe => ({frame, scene: 'a', feet: [], heads: [], captions: [], ...extra});
const probes = (count: number, make: (f: number) => Partial<FrameProbe>) => Array.from({length: count}, (_, f) => probe(f, make(f)));
const check = (list: FrameProbe[]) => auditProbes(list, FRAME, SAFE, 30);

describe('auditProbes', () => {
  it('reports a planted foot that slides, but not one that is swinging', () => {
    const walk = (planted: boolean) => probes(10, f => ({feet: [{id: 'left', x: f * 5, y: 0, planted}]}));
    expect(check(walk(true))).toMatchObject([{check: 'feet', frame: 1, to: 9}]);
    expect(check(walk(false))).toEqual([]);
  });

  it('reports camera jumps inside a scene, not between scenes', () => {
    const camera = (f: number) => ({x: f < 5 ? 0 : 400, y: 0, zoom: 1});
    expect(check(probes(10, f => ({camera: camera(f)})))).toMatchObject([{check: 'camera', frame: 5}]);
    expect(check(probes(10, f => ({camera: camera(f), scene: f < 5 ? 'a' : 'b'})))).toEqual([]);
  });

  it('reports a caption over a face', () => {
    const head = {id: 'Mika', left: 400, top: 800, right: 600, bottom: 1000};
    expect(check([probe(0, {heads: [head], captions: [{left: 300, top: 900, right: 700, bottom: 1000}]})])).toMatchObject([{check: 'captions'}]);
    expect(check([probe(0, {heads: [head], captions: [{left: 300, top: 1100, right: 700, bottom: 1200}]})])).toEqual([]);
  });

  it('allows a face to pass through the unsafe area, but not to stay there', () => {
    const at = (left: number) => ({heads: [{id: 'Mika', left, top: 800, right: left + 100, bottom: 900}]});
    expect(check(probes(60, f => at(f * 10)))).toEqual([]);
    expect(check(probes(60, () => at(0)))).toMatchObject([{check: 'safe area'}]);
  });
});

describe('auditPixels', () => {
  const video = (count: number, value: (f: number, cell: number) => number): Grid => ({
    columns: 4, rows: 4, frames: Array.from({length: count}, (_, f) => Uint8Array.from({length: 16}, (_, c) => value(f, c))),
  });
  const alive = (f: number) => 100 + (f % 2) * 2;
  const run = (grid: Grid, cuts: number[] = [0]) => auditPixels(grid, {fps: 30, cuts});

  it('finds a flash of one frame', () => {
    expect(run(video(40, (f, c) => (c === 5 && f === 20 ? 200 : alive(f))))).toMatchObject([{check: 'flicker', frame: 20}]);
  });

  it('finds something that appears at once, except at a cut', () => {
    const grid = video(40, (f, c) => (c === 5 && f >= 20 ? 200 : alive(f)));
    expect(run(grid)).toMatchObject([{check: 'pop', frame: 20}]);
    expect(run(grid, [0, 20])).toEqual([]);
  });

  it('accepts something small that crosses the picture quickly', () => {
    expect(run(video(40, (f, c) => (c === f - 18 ? 200 : alive(f))))).toEqual([]);
  });

  it('accepts smooth movement', () => {
    expect(run(video(60, (f, c) => 120 + Math.round(60 * Math.sin(f / 6 + c))))).toEqual([]);
  });

  it('finds a long still picture', () => {
    expect(run(video(120, f => (f < 100 ? 90 : 90 + (f - 99) * 3)))).toMatchObject([{check: 'static', frame: 0}]);
  });
});
