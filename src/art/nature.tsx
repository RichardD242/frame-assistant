import {Node, NodeProps} from '@motion-canvas/2d';
import {hash} from '../core/math';
import {ellipse, Flat, Ink, roundRect} from './draw';
import {C} from './theme';

/** Rolling ground from y=0 downwards. Higher `rough` makes steeper hills. */
export const Hills = ({
  color = C.grass, width = 2400, height = 1200, rough = 60, seed = 1, ...props
}: NodeProps & {color?: string; width?: number; height?: number; rough?: number; seed?: number}): Node => {
  const top = (x: number) =>
    -rough * (0.6 * Math.sin(x * 0.0042 + seed * 1.7) + 0.4 * Math.sin(x * 0.0091 + seed * 4.1));
  let d = `M${-width / 2},${height}`;
  for (let x = -width / 2; x <= width / 2; x += 40) d += `L${x},${top(x).toFixed(1)}`;
  return <Flat d={`${d}L${width / 2},${height}Z`} fill={color} {...props} />;
};

export const Tree = ({
  size = 1, kind = 'round', outlined = false, color = kind === 'pine' ? C.pine : C.grassDark, snow = false, sway = 0, ...props
}: NodeProps & {size?: number; kind?: 'round' | 'pine'; outlined?: boolean; color?: string; snow?: boolean; sway?: number | (() => number)}): Node => {
  const Shape = outlined ? Ink : Flat;
  const pine = 'M0,-250L52,-168L30,-172L76,-92L46,-97L94,-18H-94L-46,-97L-76,-92L-30,-172L-52,-168Z';
  return (
    <Node scale={size} {...props}>
      <Shape d={roundRect(-11, -40, 22, 46, 5)} fill={'#7b5544'} />
      <Node rotation={sway}>
        {kind === 'pine' ? (
          <>
            <Shape d={pine} fill={color} />
            {snow && <Flat d={'M0,-250L52,-168L30,-172L18,-186L4,-170L-12,-184L-30,-172L-52,-168ZM-66,-108L-46,-97L-30,-106L-10,-92L12,-108L30,-96L46,-97L66,-108L46,-140H-46Z'} fill={C.frost} />}
          </>
        ) : (
          <>
            <Shape d={'M-70,-90C-92,-150 -44,-214 0,-210C52,-214 92,-150 70,-90C60,-44 -58,-40 -70,-90Z'} fill={color} />
            <Flat d={'M-40,-120C-46,-160 -20,-186 6,-188C-14,-170 -26,-150 -22,-118Z'} fill={'#ffffff2e'} />
          </>
        )}
      </Node>
    </Node>
  );
};

/** A row of trees with repeatable variation. */
export const Treeline = ({
  count = 14, span = 1500, seed = 1, kind = 'round', color, snow, size = 0.7, ...props
}: NodeProps & {count?: number; span?: number; seed?: number; kind?: 'round' | 'pine'; color?: string; snow?: boolean; size?: number}): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => (
      <Tree
        kind={kind}
        color={color}
        snow={snow}
        size={size * (0.75 + 0.5 * hash(i, seed))}
        x={((i + 0.7 * hash(i, seed + 1)) / count - 0.5) * span}
        y={hash(i, seed + 2) * 26}
      />
    ))}
  </Node>
);

/** Scattered blades of grass (or, in white, wind-blown snow ridges). */
export const Tufts = ({count = 12, span = 1200, depth = 300, seed = 1, color = '#3f7d50', ...props}: NodeProps & {count?: number; span?: number; depth?: number; seed?: number; color?: string}): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => {
      const near = (i + hash(i, seed)) / count;
      return (
        <Flat
          d={'M-30,0Q-26,-22 -34,-34Q-14,-24 -10,-4Q-8,-34 2,-50Q8,-28 10,-4Q18,-26 34,-34Q24,-18 28,0Z'}
          fill={color}
          scale={0.6 + near * 0.9}
          x={(((i * 0.618 + hash(i, seed + 1) * 0.3) % 1) - 0.5) * span}
          y={near * depth}
        />
      );
    })}
  </Node>
);

export const Bush = ({color = C.grassDark, ...props}: NodeProps & {color?: string}): Node => (
  <Node {...props}>
    <Ink d={'M-90,0C-104,-46 -60,-66 -44,-54C-34,-92 30,-94 40,-58C66,-72 104,-40 90,0Z'} fill={color} />
    <Flat d={'M-40,-38C-34,-66 -8,-74 10,-70C-8,-60 -16,-50 -18,-34Z'} fill={'#ffffff30'} />
  </Node>
);

export const Flower = ({color = C.coral, ...props}: NodeProps & {color?: string}): Node => (
  <Node {...props}>
    <Ink d={'M0,0Q4,-20 0,-38'} w={5} />
    {[0, 72, 144, 216, 288].map(a => <Flat d={ellipse(0, -10, 7, 9)} fill={color} y={-42} rotation={a} />)}
    <Flat d={ellipse(0, -42, 6)} fill={C.mustard} />
  </Node>
);

/** Fan palm standing on y=0, about 520 tall at size 1. */
export const Palm = ({size = 1, color = C.pine, trunk = '#6b5147', sway = 0, ...props}: NodeProps & {size?: number; color?: string; trunk?: string; sway?: number | (() => number)}): Node => (
  <Node scale={size} {...props}>
    <Flat d={'M-15,4C-10,-140 -12,-280 -7,-420H7C12,-280 10,-140 15,4Z'} fill={trunk} />
    <Node y={-414} rotation={sway}>
      {[-205, -180, -155, -130, -108, -90, -72, -50, -25, 0, 25].map(a => (
        <Flat d={'M0,-5C50,-30 92,-22 138,6L104,2L112,18L78,6L74,20C48,10 24,8 0,5Z'} rotation={a} fill={color} />
      ))}
    </Node>
  </Node>
);

/** Logs and flickering flames, standing on y=0. */
export const Campfire = ({time, ...props}: NodeProps & {time: () => number}): Node => {
  const flame = 'M0,0C-62,0 -66,-56 -36,-88C-32,-66 -22,-62 -16,-72C-26,-118 0,-150 14,-168C12,-126 60,-96 58,-46C56,-14 34,0 0,0Z';
  const flicker = (i: number) => () => [1 + 0.07 * Math.sin(time() * 9 + i * 2), 1 + 0.12 * Math.sin(time() * 13 + i * 3) + 0.06 * Math.sin(time() * 21 + i)] as [number, number];
  return (
    <Node {...props}>
      <Flat d={() => ellipse(0, -60, 250 + 12 * Math.sin(time() * 8))} fill={'#ffb14a1c'} />
      <Flat d={() => ellipse(0, -60, 165 + 9 * Math.sin(time() * 11))} fill={'#ffb14a2e'} />
      <Node y={-14} scale={flicker(0)}><Ink d={flame} fill={C.coral} /></Node>
      <Node y={-14} scale={flicker(1)}><Flat d={flame} scale={0.68} fill={C.mustard} /></Node>
      <Node y={-14} scale={flicker(2)}><Flat d={flame} scale={0.36} fill={'#fff1cf'} /></Node>
      <Ink d={roundRect(-88, -14, 176, 28, 14)} rotation={9} fill={'#7b4a32'} />
      <Ink d={roundRect(-88, -14, 176, 28, 14)} rotation={-9} fill={'#94603f'} />
    </Node>
  );
};
