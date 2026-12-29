import {clamp, Point} from './math';

/**
 * A character lives in simple 3D: x to its own left-hand side of the picture
 * when it faces us, y down, z out of its chest. `turn` is its angle in radians:
 * 0 faces the viewer, +90 degrees faces screen right, -90 screen left.
 */
export interface Space extends Point {
  z: number;
}

/** Screen position plus `near`, which is larger for things closer to the viewer. */
export function project(p: Space, turn: number): Point & {near: number} {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return {x: p.x * c + p.z * s, y: p.y, near: p.z * c - p.x * s};
}

/**
 * Two-bone limb in 3D. The joint bends towards `pole`, a direction, so that an
 * elbow or knee keeps pointing the right way while the body turns.
 */
export function solveLimb3(root: Space, target: Space, upper: number, lower: number, pole: Space): {joint: Space; end: Space} {
  const d = {x: target.x - root.x, y: target.y - root.y, z: target.z - root.z};
  const wanted = Math.hypot(d.x, d.y, d.z) || 0.0001;
  const u = {x: d.x / wanted, y: d.y / wanted, z: d.z / wanted};
  const reach = clamp(wanted, Math.abs(upper - lower) + 0.5, upper + lower - 0.5);
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along));
  // The part of the pole at right angles to the limb.
  const dot = pole.x * u.x + pole.y * u.y + pole.z * u.z;
  const side = {x: pole.x - u.x * dot, y: pole.y - u.y * dot, z: pole.z - u.z * dot};
  const length = Math.hypot(side.x, side.y, side.z) || 1;
  return {
    joint: {
      x: root.x + u.x * along + (side.x / length) * out,
      y: root.y + u.y * along + (side.y / length) * out,
      z: root.z + u.z * along + (side.z / length) * out,
    },
    end: {x: root.x + u.x * reach, y: root.y + u.y * reach, z: root.z + u.z * reach},
  };
}

export type Outline = readonly (readonly [number, number])[];

/**
 * One outline drawn from the front, at 45 degrees and from the side, blended
 * for any angle. All three list the same points in the same order, clockwise
 * from the top; the turned ones face screen right and are mirrored for left.
 */
export function turnOutline(front: Outline, half: Outline, side: Outline, turn: number): [number, number][] {
  const t = clamp(Math.abs(turn) / (Math.PI / 2)) * 2;
  const n = front.length;
  const pick = (shape: Outline, i: number): readonly [number, number] => {
    if (turn >= 0 || shape === front) return shape[i];
    const [x, y] = shape[(n - i) % n];
    return [-x, y];
  };
  const [a, b, k] = t < 1 ? [front, half, t] : [half, side, t - 1];
  return front.map((_, i) => {
    const [p, q] = [pick(a, i), pick(b, i)];
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  });
}
