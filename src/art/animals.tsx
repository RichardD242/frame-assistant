import {Node, NodeProps} from '@motion-canvas/2d';
import {SignalValue, unwrap} from '@motion-canvas/core';
import {ellipse, Flat, Ink, roundRect} from './draw';
import {C} from './theme';

/** A dog standing on y=0, facing right. `bark` runs 0..1. About 240 tall. */
export const Dog = ({time, bark = 0, color = '#c98a4b', shade = '#a66c35', ...props}: NodeProps & {time: () => number; bark?: SignalValue<number>; color?: string; shade?: string}): Node => (
  <Node {...props}>
    <Flat d={ellipse(0, 4, 120, 13)} fill={'#1c254130'} />
    <Ink d={roundRect(-62, -78, 30, 80, 12) + roundRect(40, -78, 30, 80, 12)} fill={shade} />
    <Node x={-88} y={-122} rotation={() => 14 * Math.sin(time() * 11)}>
      <Ink d={'M4,14C-34,4 -58,-40 -46,-76C-28,-70 -20,-34 12,-14Z'} fill={color} />
    </Node>
    <Ink d={'M-102,-116C-102,-152 -60,-158 0,-150C50,-158 94,-152 98,-110C100,-70 70,-56 20,-62C-30,-54 -102,-58 -102,-116Z'} fill={color} />
    <Ink d={roundRect(-94, -80, 32, 82, 12) + roundRect(68, -84, 32, 86, 12)} fill={color} />
    <Flat d={'M-88,-104C-86,-72 -30,-68 20,-74C50,-70 78,-74 88,-98C80,-62 60,-60 20,-65C-30,-57 -84,-64 -88,-104Z'} fill={'#fff1cf'} />
    <Node x={80} y={-146 } rotation={() => -16 * unwrap(bark)}>
      <Ink d={'M-34,-6L-14,42L34,26L20,-18Z'} fill={C.coral} />
      <Node x={24} y={8} rotation={() => 24 * unwrap(bark)}><Ink d={'M-10,-4L58,-2C64,12 44,24 10,22Z'} fill={'#fff1cf'} /></Node>
      <Ink d={'M-42,0C-52,-52 -10,-78 28,-66C48,-60 54,-44 58,-36L94,-30C108,-26 108,-4 94,0L50,8C24,28 -34,32 -42,0Z'} fill={color} />
      <Flat d={ellipse(98, -24, 13, 10)} fill={C.ink} />
      <Flat d={ellipse(30, -36, 7, 8)} fill={C.ink} />
      <Ink d={'M-20,-60C-60,-54 -66,-6 -48,18C-26,14 -6,-22 -4,-50Z'} fill={shade} />
    </Node>
  </Node>
);
