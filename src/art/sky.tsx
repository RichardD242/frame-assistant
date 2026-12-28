import {Gradient, Node, NodeProps, Rect} from '@motion-canvas/2d';
import {SignalValue, unwrap} from '@motion-canvas/core';
import {hash, wobble} from '../core/math';
import {blob, ellipse, Flat, Ink} from './draw';
import {C} from './theme';

type Stops = [string, string] | [string, string, string];

export const SKIES = {
  day: ['#4fb0dc', '#9ad9ec', '#e4f6f3'],
  high: ['#143a72', '#2f77b4', '#8fd0ea'],
  night: ['#161f45', '#2b3a70', '#6c78b0'],
  blood: ['#070611', '#2c0f22', '#7d2432'],
  midnight: ['#0c1430', '#1b3a5e', '#4d8790'],
  sunset: ['#3b5a9a', '#f08a6b', '#ffd58a'],
} satisfies Record<string, Stops>;

export const Sky = ({mood = 'day', ...props}: NodeProps & {mood?: keyof typeof SKIES}): Node => {
  const stops = SKIES[mood];
  return (
    <Rect
      width={1400}
      height={2200}
      fill={
        new Gradient({
          from: [0, -960],
          to: [0, 700],
          stops: stops.map((color, i) => ({offset: i / (stops.length - 1), color})),
        })
      }
      {...props}
    />
  );
};

/** Cloud silhouette: bumps along the top of a flat, rounded base. */
export function cloudPath(width: number, height: number, seed = 0): string {
  const bumps = Math.max(3, Math.round(width / (height * 0.62)));
  const step = width / bumps;
  let d = `M${-width / 2},0`;
  let y = 0;
  for (let i = 0; i < bumps; i++) {
    const t = (i + 1) / bumps;
    const next = t >= 1 ? 0 : -height * Math.sin(Math.PI * t) * (0.55 + 0.4 * hash(i, seed));
    const r = step * 0.62 + Math.abs(next - y) * 0.25;
    d += `A${r.toFixed(1)},${r.toFixed(1)} 0 0 1 ${(-width / 2 + step * (i + 1)).toFixed(1)},${next.toFixed(1)}`;
    y = next;
  }
  const b = height * 0.16;
  return `${d}Q${width / 2 + b},${b * 1.6} ${width / 2 - b},${b * 1.6}H${-width / 2 + b}Q${-width / 2 - b},${b * 1.6} ${-width / 2},0Z`;
}

export interface CloudProps extends NodeProps {
  width?: number;
  height?: number;
  seed?: number;
  color?: string;
  shade?: string;
  /** Foreground clouds take the ink outline. */
  outlined?: boolean;
}

export const Cloud = ({
  width = 320, height = 120, seed = 1, color = C.white, shade = '#d7ecf5', outlined = false, ...props
}: CloudProps): Node => {
  const d = cloudPath(width, height, seed);
  const Shape = outlined ? Ink : Flat;
  return (
    <Node {...props}>
      <Shape d={d} fill={shade}>
      </Shape>
      <Flat d={d} fill={shade} clip>
        <Flat d={d} fill={color} y={-height * 0.16} x={-width * 0.02} />
      </Flat>
    </Node>
  );
};

/** Evenly scattered clouds; `drift` is a signal in pixels, wrapped to `span`. */
export const CloudField = ({
  count, span = 1700, top, bottom, size = 300, seed = 1, drift = 0, color, shade, ...props
}: NodeProps & {
  count: number; span?: number; top: number; bottom: number; size?: number; seed?: number;
  drift?: SignalValue<number>; color?: string; shade?: string;
}): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => {
      const w = size * (0.65 + 0.7 * hash(i, seed + 1));
      const base = ((i + 0.6 * hash(i, seed + 2)) / count) * span;
      return (
        <Cloud
          width={w}
          height={w * 0.36}
          seed={seed * 31 + i}
          color={color}
          shade={shade}
          x={() => ((((base + unwrap(drift)) % span) + span) % span) - span / 2}
          y={top + (bottom - top) * hash(i, seed + 3)}
        />
      );
    })}
  </Node>
);

export const Sun = ({
  radius = 90, color = '#ffe08a', time, ...props
}: NodeProps & {radius?: number; color?: string; time?: () => number}): Node => (
  <Node {...props}>
    <Flat d={() => ellipse(0, 0, radius * (1.9 + 0.05 * wobble(time?.() ?? 0)))} fill={`${color}33`} />
    <Flat d={() => ellipse(0, 0, radius * (1.4 + 0.04 * wobble((time?.() ?? 0) * 1.4, 2)))} fill={`${color}55`} />
    <Flat d={ellipse(0, 0, radius)} fill={color} />
  </Node>
);

export const Stars = ({count = 60, seed = 3, time, ...props}: NodeProps & {count?: number; seed?: number; time?: () => number}): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => (
      <Flat
        d={ellipse(0, 0, 2 + 3 * hash(i, seed))}
        fill={C.paper}
        x={(hash(i, seed + 1) - 0.5) * 1200}
        y={-960 + hash(i, seed + 2) * 1000}
        opacity={() => 0.55 + 0.35 * Math.sin((time?.() ?? 0) * (1 + 2 * hash(i, 9)) + i)}
      />
    ))}
  </Node>
);

export interface ContrailProps extends NodeProps {
  /** Where the exhaust leaves the engine, in the parent's coordinates. */
  headX: SignalValue<number>;
  headY: SignalValue<number>;
  /** Length behind the engine; the far end never passes `originX`. */
  length: SignalValue<number>;
  originX?: SignalValue<number>;
  /** Clear air between the engine and the first visible ice. */
  gap?: SignalValue<number>;
  /** Half-width near the engine. */
  width?: SignalValue<number>;
  /** 'fade' thins out with distance, 'spread' widens. A number blends (0..1). */
  spread?: SignalValue<number>;
  color?: string;
  shade?: string;
  /** 1 for a plane flying right, -1 for left. */
  direction?: 1 | -1;
}

/**
 * A trail behind a straight flight path. Its bumps are fixed in space, so the
 * plane leaves the trail behind instead of dragging it along.
 */
export const Contrail = ({
  headX, headY, length, originX, gap = 90, width = 16, spread = 0.5,
  color = C.white, shade = C.trailShade, direction = 1, ...props
}: ContrailProps): Node => {
  const outline = (inset: number) => () => {
    const start = unwrap(gap);
    const head = unwrap(headX) * direction;
    let total = unwrap(length);
    if (originX !== undefined) total = Math.min(total, head - unwrap(originX) * direction);
    if (total <= start + 4) return '';
    const s = unwrap(spread);
    const base = unwrap(width);
    const steps = 36;
    const top: [number, number][] = [];
    const bottom: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const behind = start + (total - start) * u;
      const x = head - behind;
      const taper = Math.min(1, u * 9) * (s < 0.5 ? 1 - Math.pow(u, 1.3) * (1 - s * 1.2) : 1) * Math.min(1, (1 - u) * 8 + 0.15);
      const growth = 1 + u * Math.max(0, s) * 4.2;
      const lumps = 0.78 + 0.22 * Math.abs(Math.sin(x * 0.017)) + 0.16 * Math.sin(x * 0.041 + 1);
      const lumps2 = 0.78 + 0.2 * Math.abs(Math.sin(x * 0.021 + 2)) + 0.14 * Math.sin(x * 0.037);
      const h = base * taper * growth;
      top.push([x * direction, -h * lumps * inset]);
      bottom.push([x * direction, h * lumps2 * (inset < 1 ? 0.35 : 1)]);
    }
    return blob([...top, ...bottom.reverse()]);
  };
  return (
    <Node y={headY} {...props}>
      <Flat d={outline(1)} fill={shade} />
      <Flat d={outline(0.92)} fill={color} />
    </Node>
  );
};

/** A full moon with a soft halo. */
export const Moon = ({radius = 90, color = '#fdf3cf', ...props}: NodeProps & {radius?: number; color?: string}): Node => (
  <Node {...props}>
    <Flat d={ellipse(0, 0, radius * 1.9)} fill={`${color}14`} />
    <Flat d={ellipse(0, 0, radius * 1.4)} fill={`${color}22`} />
    <Flat d={ellipse(0, 0, radius)} fill={color} />
    <Flat d={ellipse(-radius * 0.35, -radius * 0.2, radius * 0.22) + ellipse(radius * 0.3, radius * 0.35, radius * 0.16) + ellipse(radius * 0.25, -radius * 0.45, radius * 0.11)} fill={'#d9c99a88'} />
  </Node>
);

/** Darkens the edges of the frame. Add it to the overlay. */
export const Vignette = ({color = '#05060f', strength = 0.9, ...props}: NodeProps & {color?: string; strength?: number}): Node => {
  const alpha = Math.round(strength * 255).toString(16).padStart(2, '0');
  return (
    <Rect
      width={1400}
      height={2200}
      fill={new Gradient({type: 'radial', from: [0, -60], to: [0, -60], fromRadius: 330, toRadius: 1080, stops: [{offset: 0, color: `${color}00`}, {offset: 1, color: `${color}${alpha}`}]})}
      {...props}
    />
  );
};
