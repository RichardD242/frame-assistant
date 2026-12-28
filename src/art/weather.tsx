import {Node, NodeProps} from '@motion-canvas/2d';
import {SignalValue, unwrap} from '@motion-canvas/core';
import {hash, progress} from '../core/math';
import {ellipse, Flat} from './draw';
import {C} from './theme';

type Falling = NodeProps & {time: () => number; count?: number; seed?: number; width?: number; height?: number};
const wrap = (v: number, span: number) => ((v % span) + span) % span;

export const Snow = ({time, count = 60, seed = 1, width = 1200, height = 2000, ...props}: Falling): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => {
      const r = 4 + 7 * hash(i, seed);
      return (
        <Flat
          d={ellipse(0, 0, r)}
          fill={C.white}
          opacity={0.6 + 0.4 * hash(i, seed + 1)}
          x={() => wrap(hash(i, seed + 2) * width + 26 * Math.sin(time() * 1.3 + i) - time() * 30, width) - width / 2}
          y={() => wrap(hash(i, seed + 3) * height + time() * (70 + r * 16), height) - height / 2}
        />
      );
    })}
  </Node>
);

export const Rain = ({time, count = 70, seed = 1, width = 1300, height = 2000, ...props}: Falling): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => (
      <Flat
        d={'M0,0L-7,40L-11,39Z'}
        fill={'#cfe9f5aa'}
        x={() => wrap(hash(i, seed) * width - time() * 180, width) - width / 2}
        y={() => wrap(hash(i, seed + 1) * height + time() * 1100, height) - height / 2}
      />
    ))}
  </Node>
);

/** Thin speed lines that pass a moving subject. */
export const WindLines = ({time, count = 9, seed = 1, speed = 900, width = 1500, top = -700, bottom = 500, ...props}: NodeProps & {time: () => number; count?: number; seed?: number; speed?: number; width?: number; top?: number; bottom?: number}): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => {
      const length = 90 + 160 * hash(i, seed);
      return (
        <Flat
          d={`M0,0L${length},-2.5V2.5Z`}
          fill={'#ffffff88'}
          x={() => width / 2 - wrap(hash(i, seed + 1) * width + time() * speed * (0.7 + 0.6 * hash(i, seed + 2)), width)}
          y={top + (bottom - top) * hash(i, seed + 3)}
        />
      );
    })}
  </Node>
);

/**
 * A puff of vapour that shoots out, swells, rises and shrinks away. `age` runs
 * 0..1 and nothing shows at either end, so any signal can drive it.
 */
export const Puff = ({age, size = 60, seed = 1, reach = 200, rise = 60, color = C.white, shade = '#c9e2f2', ...props}: NodeProps & {age: SignalValue<number>; size?: number; seed?: number; reach?: number; rise?: number; color?: string; shade?: string}): Node => {
  const lobes = Array.from({length: 10}, (_, i) => {
    const angle = (hash(i, seed + 2) - 0.5) * 0.9;
    const t = () => progress(unwrap(age), hash(i, seed) * 0.25, 0.75 + 0.25 * hash(i, seed + 1));
    const out = () => 1 - Math.pow(1 - t(), 2.4);
    return {
      r: () => size * (0.6 + 0.5 * hash(i, seed + 3)) * Math.min(1, t() * 3.2) * Math.pow(1 - progress(t(), 0.45, 1), 0.8),
      x: () => reach * out() * Math.cos(angle) * (0.55 + 0.5 * hash(i, seed + 4)),
      y: () => reach * out() * Math.sin(angle) * 0.6 - rise * t() * t(),
    };
  });
  // All shading first, so the lobes merge into one cloud.
  return (
    <Node {...props}>
      {lobes.map(l => <Flat d={() => ellipse(0, 0, l.r())} x={l.x} y={l.y} fill={shade} />)}
      {lobes.map(l => <Flat d={() => ellipse(0, 0, l.r() * 0.86)} x={l.x} y={() => l.y() - l.r() * 0.12} fill={color} />)}
    </Node>
  );
};
