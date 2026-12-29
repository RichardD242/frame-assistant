import type {Node} from '@motion-canvas/2d';
import {Vector2} from '@motion-canvas/core';
import type {Box, FrameProbe} from '../core/audit';

type Reading = Partial<Pick<FrameProbe, 'camera' | 'feet' | 'heads' | 'captions'>>;

/**
 * Lets scenes report what is in the picture, for `npm run audit`. Readings are
 * taken while a video renders and never change what is drawn.
 */
const readers = new Map<string, (() => Reading)[]>();
let current = '';

/** Forgets what an earlier run of this scene reported. */
export function beginProbes(scene: string): void {
  current = scene;
  readers.set(scene, []);
}

export function report(read: () => Reading): void {
  readers.get(current)?.push(read);
}

export function readProbes(scene: string, frame: number): FrameProbe {
  const probe: FrameProbe = {frame, scene, feet: [], heads: [], captions: []};
  for (const read of readers.get(scene) ?? []) {
    const {camera, feet = [], heads = [], captions = []} = read();
    if (camera) probe.camera = camera;
    probe.feet.push(...feet);
    probe.heads.push(...heads);
    probe.captions.push(...captions);
  }
  return probe;
}

/** The screen rectangle around a box drawn in a node's own coordinates. */
export function screenBox(node: Node, {left, top, right, bottom}: Box): Box {
  const matrix = node.localToWorld();
  const corners = [[left, top], [right, top], [right, bottom], [left, bottom]].map(([x, y]) => new Vector2(x, y).transformAsPoint(matrix));
  const xs = corners.map(c => c.x);
  const ys = corners.map(c => c.y);
  return {left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys)};
}
