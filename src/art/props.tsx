import {Node, NodeProps} from '@motion-canvas/2d';
import {ellipse, Flat, Ink, roundRect} from './draw';
import {C} from './theme';

/** Woven palm hat. Its origin is the centre of the brim. */
export const StrawHat = ({color = '#e3bf6d', shade = '#b98f43', band = C.coral, ...props}: NodeProps & {color?: string; shade?: string; band?: string}): Node => (
  <Node {...props}>
    <Ink d={ellipse(0, 0, 172, 34)} fill={color} />
    <Flat d={'M-150,8C-80,32 80,32 150,8C110,20 60,14 0,14C-60,14 -110,20 -150,8Z'} fill={shade} />
    <Ink d={'M-84,-4C-96,-74 -58,-98 -22,-92C-8,-86 8,-86 22,-92C58,-98 96,-74 84,-4Q0,20 -84,-4Z'} fill={color} />
    <Flat d={'M-85,-30Q0,-8 85,-30L84,-6Q0,16 -84,-6Z'} fill={band} />
    <Flat d={'M-60,-72Q-54,-56 -56,-40M-24,-76V-34M24,-76V-34M60,-72Q54,-56 56,-40'} stroke={shade} lineWidth={5} lineCap={'round'} />
  </Node>
);

export const Bone = ({color = C.paper, ...props}: NodeProps & {color?: string}): Node => {
  const d = [[-50, -11], [-50, 11], [50, -11], [50, 11]].map(([x, y]) => ellipse(x, y, 16)).join('') + roundRect(-46, -11, 92, 22, 4);
  return (
    <Node {...props}>
      <Flat d={d} stroke={C.ink} lineWidth={13} lineJoin={'round'} />
      <Flat d={d} fill={color} />
      <Flat d={'M-40,7H40'} stroke={'#1c254126'} lineWidth={6} lineCap={'round'} />
    </Node>
  );
};

export const Chili = (props: NodeProps): Node => (
  <Node {...props}>
    <Ink d={'M-14,-44C18,-58 44,-34 36,2C28,42 -12,70 -58,72C-30,50 -24,18 -32,-10C-36,-30 -30,-40 -14,-44Z'} fill={'#e0402f'} />
    <Flat d={'M8,-32C24,-26 26,-4 18,14'} stroke={'#ffffff80'} lineWidth={8} lineCap={'round'} />
    <Ink d={'M-26,-34C-22,-56 -8,-58 2,-58C4,-72 12,-80 24,-84L32,-74C22,-70 18,-64 17,-54C32,-48 34,-38 34,-32C22,-40 14,-38 6,-30C-4,-40 -14,-38 -26,-34Z'} fill={'#5aa04c'} w={6} />
  </Node>
);

export const Whip = (props: NodeProps): Node => {
  const cord = 'M-24,30C10,-6 66,-6 66,30C66,64 0,62 0,18C0,-26 70,-34 62,-66C56,-84 30,-80 22,-66';
  return (
    <Node {...props}>
      <Flat d={cord} stroke={C.ink} lineWidth={22} lineCap={'round'} />
      <Flat d={cord} stroke={'#c98a4b'} lineWidth={10} lineCap={'round'} />
      <Flat d={'M-66,72L-24,30'} stroke={C.ink} lineWidth={34} lineCap={'round'} />
      <Flat d={'M-66,72L-24,30'} stroke={'#7b4a32'} lineWidth={20} lineCap={'round'} />
    </Node>
  );
};
