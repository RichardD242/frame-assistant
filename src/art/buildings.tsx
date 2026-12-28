import {Node, NodeProps} from '@motion-canvas/2d';
import {hash} from '../core/math';
import {ellipse, Flat, Ink, roundRect} from './draw';
import {C} from './theme';

export interface HouseProps extends NodeProps {
  width?: number;
  floors?: number;
  wall?: string;
  roof?: string;
  lit?: boolean;
  outlined?: boolean;
  snow?: boolean;
}

/** A small townhouse standing on y=0. */
export const House = ({
  width = 150, floors = 2, wall = '#f3dcc0', roof = C.coral, lit = false, outlined = false, snow = false, ...props
}: HouseProps): Node => {
  const Shape = outlined ? Ink : Flat;
  const h = floors * 78 + 24;
  const columns = Math.max(1, Math.floor(width / 62));
  const glass = lit ? '#ffd873' : '#6f93b8';
  const e = width / 2 + 14;
  const peak = h + width * 0.42;
  return (
    <Node {...props}>
      <Shape d={roundRect(width * 0.18, -peak + 4, 26, 60, 3)} fill={'#a8604c'} />
      <Shape d={`M${-width / 2},0V${-h}H${width / 2}V0Z`} fill={wall} />
      <Flat d={`M${width / 2 - 18},0V${-h}H${width / 2}V0Z`} fill={'#1c254118'} />
      <Shape d={`M${-e},${-h}L0,${-peak}L${e},${-h}Z`} fill={roof} />
      {snow && <Flat d={`M${-e},${-h}L0,${-peak}L${e},${-h}Q${e * 0.7},${-h - 26} ${e * 0.45},${-h - 20}Q${e * 0.2},${-h - 40} 0,${-h - 24}Q${-e * 0.3},${-h - 42} ${-e * 0.5},${-h - 18}Z`} fill={C.frost} />}
      {Array.from({length: floors * columns}, (_, i) => {
        const floor = Math.floor(i / columns);
        const x = ((i % columns) + 0.5) * (width / columns) - width / 2;
        const door = floor === 0 && i === 0 && columns > 1;
        return (
          <Flat
            d={door ? roundRect(x - 16, -52, 32, 52, 6) : roundRect(x - 14, -h + (floors - 1 - floor) * 78 + 26, 28, 36, 5)}
            fill={door ? '#6d4a3e' : glass}
          />
        );
      })}
    </Node>
  );
};

const WALLS = ['#f3dcc0', '#e7c6a5', '#cfe0d8', '#f0cdb8'];
const ROOFS = [C.coral, '#3f7f8c', '#c97b4a', '#54618f'];

/** A street of houses with repeatable variation. */
export const Town = ({count = 8, span = 1300, seed = 1, lit, snow, ...props}: NodeProps & {count?: number; span?: number; seed?: number; lit?: boolean; snow?: boolean}): Node => (
  <Node {...props}>
    {Array.from({length: count}, (_, i) => (
      <House
        lit={lit}
        snow={snow}
        width={110 + 60 * hash(i, seed)}
        floors={1 + Math.floor(hash(i, seed + 1) * 2.6)}
        wall={WALLS[Math.floor(hash(i, seed + 2) * WALLS.length)]}
        roof={ROOFS[Math.floor(hash(i, seed + 3) * ROOFS.length)]}
        x={((i + 0.5) / count - 0.5) * span}
      />
    ))}
  </Node>
);

export const ControlTower = (props: NodeProps): Node => (
  <Node {...props}>
    <Flat d={'M-30,0L-20,-300H20L30,0Z'} fill={'#e8eef2'} />
    <Flat d={'M4,0L6,-300H20L30,0Z'} fill={'#1c254118'} />
    <Flat d={'M-46,-300H46L64,-366H-64Z'} fill={C.window} />
    <Flat d={'M-20,-300L-28,-366H-22L-16,-300ZM16,-300L22,-366H28L20,-300Z'} fill={'#e8eef2'} />
    <Flat d={roundRect(-72, -384, 144, 20, 8)} fill={C.coral} />
    <Flat d={roundRect(-3, -440, 6, 58, 3)} fill={C.ink} />
    <Flat d={ellipse(0, -442, 7)} fill={C.coral} />
  </Node>
);
