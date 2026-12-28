export interface Point {
  x: number;
  y: number;
}

export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Progress of `v` through [from, to], clamped to 0..1. */
export const progress = (v: number, from: number, to: number) =>
  to === from ? (v >= to ? 1 : 0) : clamp((v - from) / (to - from));
export const smooth = (t: number) => t * t * (3 - 2 * t);
/** Overshoots a little before settling on 1. */
export const pop = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

/** Deterministic 0..1 noise for an integer index, so every render is identical. */
export function hash(index: number, seed = 0): number {
  let h = Math.imul(index ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Smooth -1..1 wobble built from sines that never line up. */
export const wobble = (t: number, seed = 0) =>
  0.6 * Math.sin(t * 1.1 + seed * 2.3) + 0.4 * Math.sin(t * 2.3 + seed * 5.1);

/**
 * Two-bone inverse kinematics. Returns the joint and the reachable end point.
 * `bend` runs from -1 to 1: the sign picks the side the joint bends towards
 * and passing through 0 straightens the limb instead of snapping it over.
 */
export function solveLimb(
  root: Point,
  target: Point,
  upper: number,
  lower: number,
  bend: number,
): {joint: Point; end: Point} {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const wanted = Math.hypot(dx, dy) || 0.0001;
  const reach = clamp(wanted, Math.abs(upper - lower) + 0.5, upper + lower - 0.5);
  const ux = dx / wanted;
  const uy = dy / wanted;
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along)) * clamp(bend, -1, 1);
  return {
    joint: {x: root.x + ux * along - uy * out, y: root.y + uy * along + ux * out},
    end: {x: root.x + ux * reach, y: root.y + uy * reach},
  };
}

/**
 * Foot position relative to the hip's ground point at a given gait phase.
 * The planted half of the cycle moves back exactly as fast as a body covering
 * `2 * stride` per cycle moves forward, so feet do not slide.
 */
export function footAt(phase: number, stride: number, lift: number): Point {
  const p = phase - Math.floor(phase);
  if (p < 0.5) return {x: stride * (0.5 - p * 2), y: 0};
  const swing = (p - 0.5) * 2;
  return {x: stride * (smooth(swing) - 0.5), y: -lift * Math.sin(Math.PI * swing)};
}

/** 1 = open, 0 = closed. Blinks roughly every three seconds, irregularly. */
export function blinkAt(time: number, seed = 0): number {
  const slot = 3;
  const index = Math.floor(time / slot);
  const start = index * slot + 0.4 + hash(index, seed) * 2;
  const t = (time - start) / 0.18;
  return t <= 0 || t >= 1 ? 1 : Math.abs(t * 2 - 1);
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

/**
 * Where a parallax layer sits for a camera. Depth 1 is the subject plane,
 * 0 is infinitely far away and values above 1 are in front of the subject.
 */
export function layerTransform(camera: CameraState, depth: number) {
  const scale = Math.max(0.05, 1 + (camera.zoom - 1) * depth);
  return {x: -camera.x * depth * scale, y: -camera.y * depth * scale, scale};
}
