import {Line, Node, NodeProps, Path, Rect, Txt} from '@motion-canvas/2d';
import {createRef, easeInOutCubic, Reference, SignalValue, ThreadGenerator, unwrap} from '@motion-canvas/core';
import {hash, lerp, wobble} from '../core/math';
import {ellipse, Flat, Ink, roundRect} from './draw';
import {C, FONT, OUTLINE} from './theme';

/** Rounded tag with outlined edge, for naming things on screen. */
export const Label = ({text, color = C.paper, ink = C.ink, size = 46, ...props}: NodeProps & {text: SignalValue<string>; color?: SignalValue<string>; ink?: SignalValue<string>; size?: number}): Node => (
  <Node {...props}>
    <Rect layout fill={color} stroke={C.ink} lineWidth={OUTLINE} radius={size * 0.55} padding={[size * 0.12, size * 0.6, size * 0.02, size * 0.6]}>
      <Txt text={text} fontFamily={FONT} fontWeight={800} fontSize={size} fill={ink} />
    </Rect>
  </Node>
);

/**
 * Curved arrow that can draw itself on. Get a reference to the curve and tween
 * `end` from 0 to 1, or use `drawArrow`.
 */
export const Arrow = ({from, to, bow = 0, color = C.paper, width = 12, curve, ...props}: NodeProps & {from: [number, number]; to: [number, number]; bow?: number; color?: string; width?: number; curve?: Reference<Path>}): Node => {
  const line = curve ?? createRef<Path>();
  const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const data = `M${from[0]},${from[1]}Q${mx - dy * bow},${my + dx * bow} ${to[0]},${to[1]}`;
  const start = () => line().start();
  const end = () => line().end();
  const shown = () => (end() - start() > 0.02 ? 1 : 0);
  return (
    <Node {...props}>
      <Path data={data} stroke={C.ink} lineWidth={width + OUTLINE * 2} lineCap={'round'} start={start} end={end} endArrow arrowSize={width * 2.9} opacity={shown} />
      <Path ref={line} data={data} stroke={color} lineWidth={width} lineCap={'round'} endArrow arrowSize={width * 2.1} opacity={shown} />
    </Node>
  );
};

export function* drawArrow(curve: Reference<Path>, seconds = 0.5): ThreadGenerator {
  curve().end(0);
  yield* curve().end(1, seconds, easeInOutCubic);
}

/** Thermometer reading in degrees Celsius. */
export const Thermometer = ({value, min = -60, max = 40, ...props}: NodeProps & {value: SignalValue<number>; min?: number; max?: number}): Node => {
  const level = () => lerp(150, -190, (unwrap(value) - min) / (max - min));
  const color = () => (unwrap(value) < 0 ? '#3d8fd1' : C.coral);
  return (
    <Node {...props}>
      <Ink d={'M-38,150V-200A38,38 0 0 1 38,-200V150A66,66 0 1 1 -38,150Z'} fill={C.paper} />
      <Flat d={ellipse(0, 204, 46)} fill={color} />
      <Flat d={() => `M-15,200V${level().toFixed(1)}A15,15 0 0 1 15,${level().toFixed(1)}V200Z`} fill={color} />
      {[40, 20, 0, -20, -40, -60].map(t => (
        <Flat d={roundRect(20, lerp(150, -190, (t - min) / (max - min)) - 3, 16, 6, 3)} fill={C.ink} />
      ))}
      <Flat d={ellipse(-18, 188, 9, 13)} fill={'#ffffff99'} />
    </Node>
  );
};

/** Magnifying lens. Children are clipped to the glass. */
export const Lens = ({radius = 330, fill = '#143a72', children, ...props}: NodeProps & {radius?: number; fill?: string}): Node => {
  const d = ellipse(0, 0, radius);
  return (
    <Node {...props}>
      <Line points={[[radius * 0.74, radius * 0.74], [radius * 1.25, radius * 1.25]]} stroke={C.ink} lineWidth={78} lineCap={'round'} />
      <Line points={[[radius * 0.74, radius * 0.74], [radius * 1.25, radius * 1.25]]} stroke={C.mustard} lineWidth={78 - OUTLINE * 2} lineCap={'round'} />
      <Flat d={d} fill={fill} clip>{children}</Flat>
      <Flat d={`M${-radius * 0.78},${-radius * 0.2}A${radius * 0.8},${radius * 0.8} 0 0 1 ${-radius * 0.2},${-radius * 0.78}`} stroke={'#ffffff55'} lineWidth={16} lineCap={'round'} />
      <Flat d={d} stroke={C.ink} lineWidth={44} />
      <Flat d={d} stroke={C.paper} lineWidth={30} />
    </Node>
  );
};

/** Water molecule: one oxygen, two hydrogens. */
export const Water = (props: NodeProps): Node => (
  <Node {...props}>
    <Ink d={ellipse(-20, 16, 13)} fill={C.paper} w={5} />
    <Ink d={ellipse(20, 16, 13)} fill={C.paper} w={5} />
    <Ink d={ellipse(0, 0, 21)} fill={'#55b6e4'} w={5} />
    <Flat d={ellipse(-7, -7, 5)} fill={'#ffffffaa'} />
  </Node>
);

/** An irregular exhaust particle. */
export const Soot = ({size = 1, ...props}: NodeProps & {size?: SignalValue<number>}): Node => (
  <Node scale={size} {...props}>
    <Ink d={'M-40,-10C-48,-34 -20,-46 -8,-38C6,-54 36,-42 34,-20C52,-10 46,22 26,24C18,44 -12,42 -20,28C-44,30 -52,8 -40,-10Z'} fill={'#54566b'} />
    <Flat d={'M-26,-14C-26,-28 -12,-32 -4,-28C-14,-22 -18,-14 -16,-6Z'} fill={'#8a8ca3'} />
  </Node>
);

/** Six-armed ice crystal, `size` pixels in radius. */
export const IceCrystal = ({size = 100, detail = true, outlined = true, color = C.frost, ...props}: NodeProps & {size?: number; detail?: boolean; outlined?: boolean; color?: string}): Node => {
  const s = size;
  const arm = `M0,0V${-s}${detail ? `M0,${-s * 0.52}L${-s * 0.26},${-s * 0.78}M0,${-s * 0.52}L${s * 0.26},${-s * 0.78}` : ''}`;
  const width = s * 0.13;
  const hex = 'M' + Array.from({length: 6}, (_, i) => `${(s * 0.36 * Math.sin((i * Math.PI) / 3)).toFixed(1)},${(-s * 0.36 * Math.cos((i * Math.PI) / 3)).toFixed(1)}`).join('L') + 'Z';
  const arms = [0, 60, 120, 180, 240, 300];
  return (
    <Node {...props}>
      {outlined && arms.map(a => <Flat d={arm} rotation={a} stroke={C.ink} lineWidth={width + OUTLINE * 2} lineCap={'round'} />)}
      {arms.map(a => <Flat d={arm} rotation={a} stroke={color} lineWidth={width} lineCap={'round'} />)}
      <Flat d={hex} fill={C.ice} stroke={color} lineWidth={width * 0.7} lineJoin={'round'} />
    </Node>
  );
};

/** Particles that hover in place, for steam, gas or dust. */
export const Drift = ({count, seed = 1, width, height, time, amount = 26, make, ...props}: NodeProps & {count: number; seed?: number; width: number; height: number; time: () => number; amount?: number; make: (index: number) => Node}): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => (
      <Node
        x={() => (hash(i, seed) - 0.5) * width + amount * wobble(time(), i)}
        y={() => (hash(i, seed + 1) - 0.5) * height + amount * wobble(time() * 0.9, i + 40)}
        rotation={() => 30 * wobble(time() * 0.6, i + 80)}
      >
        {make(i)}
      </Node>
    ))}
  </Node>
);

export type IconName = 'vapor' | 'flame' | 'drop' | 'ice' | 'check' | 'cross';

export const Icon = ({name, ...props}: NodeProps & {name: IconName}): Node => (
  <Node {...props}>
    {name === 'vapor' && <Water scale={1.35} y={-8} />}
    {name === 'flame' && <Ink d={'M0,38C-34,38 -36,4 -18,-12C-16,0 -8,2 -6,-4C-12,-26 4,-38 12,-44C10,-26 34,-12 32,10C31,28 18,38 0,38Z'} fill={C.coral} />}
    {name === 'flame' && <Flat d={'M0,32C-14,32 -16,16 -4,4C0,14 14,10 13,20C12,28 8,32 0,32Z'} fill={C.mustard} />}
    {name === 'drop' && <Ink d={'M0,-42C16,-14 30,0 30,16A30,28 0 0 1 -30,16C-30,0 -16,-14 0,-42Z'} fill={'#55b6e4'} />}
    {name === 'drop' && <Flat d={'M-16,14C-16,24 -10,30 -2,32C-22,34 -24,18 -16,14Z'} fill={'#ffffffaa'} />}
    {name === 'ice' && <IceCrystal size={42} />}
    {name === 'check' && <><Ink d={'M-26,2L-8,22L28,-22'} w={26} /><Stroke color={'#8fe0a8'} d={'M-26,2L-8,22L28,-22'} /></>}
    {name === 'cross' && <><Ink d={'M-22,-22L22,22M22,-22L-22,22'} w={26} /><Stroke color={C.coral} d={'M-22,-22L22,22M22,-22L-22,22'} /></>}
  </Node>
);

const Stroke = ({d, color}: {d: string; color: string}): Node => (
  <Flat d={d} stroke={color} lineWidth={13} lineCap={'round'} lineJoin={'round'} />
);

export const MusicNote = ({color = C.mustard, ...props}: NodeProps & {color?: SignalValue<string>}): Node => {
  const d = 'M20,-104V-6C20,16 -30,28 -36,4C-40,-14 -16,-26 4,-20V-108C24,-86 58,-82 50,-40C46,-60 34,-68 20,-70Z';
  return <Node {...props}><Ink d={d} fill={color} /></Node>;
};

/** Arcs that spread from a sound towards `direction`. `level` is 0..1. */
export const SoundWaves = ({time, level, reach = 420, count = 4, direction = -1, color = C.paper, ...props}: NodeProps & {time: () => number; level: SignalValue<number>; reach?: number; count?: number; direction?: 1 | -1; color?: string}): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => {
      const age = () => (time() * 0.9 + i / count) % 1;
      const arc = () => {
        const r = 40 + reach * age();
        const [x, y] = [r * Math.cos(0.62) * direction, r * Math.sin(0.62)];
        return `M${x.toFixed(1)},${(-y).toFixed(1)}A${r.toFixed(1)},${r.toFixed(1)} 0 0 ${direction > 0 ? 1 : 0} ${x.toFixed(1)},${y.toFixed(1)}`;
      };
      return <Flat d={arc} stroke={color} lineWidth={() => 7 + 11 * unwrap(level)} lineCap={'round'} opacity={() => Math.min(1, unwrap(level) * 1.4) * Math.sin(Math.PI * age())} />;
    })}
  </Node>
);
