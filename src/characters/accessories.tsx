import {Node} from '@motion-canvas/2d';
import {ellipse, Flat, Ink, roundRect} from '../art/draw';
import {StrawHat} from '../art/props';
import {C} from '../art/theme';
import type {AccessoryName, CharacterLook} from './looks';

/** Where an accessory is drawn. Head slots use head space (chin at 0,0). */
type Slot = 'face' | 'hat' | 'chest';

interface Accessory {
  slot: Slot;
  /** `turn` is -1..1; shift facial items by it so they follow the head. */
  draw: (look: CharacterLook, turn: () => number, sway: () => number) => Node;
}

export const ACCESSORIES: Record<AccessoryName, Accessory> = {
  scarf: {
    slot: 'chest',
    draw: (look, _turn, sway) => (
      <Node y={-182}>
        <Node x={34} y={10} rotation={sway}>
          <Ink d={'M-18,-6L-22,86Q-22,94 -14,94H16Q24,94 23,86L16,-6Z'} fill={look.accent} />
          <Flat d={'M-19,56L22,56L22.5,70L-20,70Z'} fill={'#fff1cf'} />
        </Node>
        <Ink d={'M-62,-14C-40,-30 40,-30 62,-14C72,4 66,22 52,26C22,38 -22,38 -52,26C-66,22 -72,4 -62,-14Z'} fill={look.accent} />
        <Flat d={'M-50,12C-20,24 20,24 50,12C48,20 44,22 40,23C14,31 -16,31 -42,23Z'} fill={'#1c254126'} />
      </Node>
    ),
  },
  tie: {
    slot: 'chest',
    draw: look => (
      <Node y={-176}>
        <Flat d={'M-34,-14L0,40L34,-14Z'} fill={C.paper} />
        <Ink d={'M-9,0H9L6,16L15,74L0,92L-15,74L-6,16Z'} fill={look.accent} w={5} />
      </Node>
    ),
  },
  glasses: {
    slot: 'face',
    draw: (look, turn) => (
      <Node x={() => turn() * 22} y={-98}>
        <Flat d={ellipse(-41, 0, 34) + ellipse(41, 0, 34)} fill={'#ffffff22'} />
        <Flat d={`${ellipse(-41, 0, 34)}${ellipse(41, 0, 34)}M-8,-4Q0,-10 8,-4`} stroke={look.accent} lineWidth={8} />
      </Node>
    ),
  },
  moustache: {
    slot: 'face',
    draw: (look, turn) => (
      <Ink x={() => turn() * 26} y={-58} d={'M0,-8C16,-18 44,-8 52,10C36,12 14,14 0,4C-14,14 -36,12 -52,10C-44,-8 -16,-18 0,-8Z'} fill={look.hair.color} w={5} />
    ),
  },
  beanie: {
    slot: 'hat',
    draw: look => (
      <Node>
        <Ink d={ellipse(0, -276, 24)} fill={C.paper} />
        <Ink d={'M-104,-160C-112,-262 -52,-270 0,-270C52,-270 112,-262 104,-160Z'} fill={look.accent} />
        <Flat d={'M-60,-168C-62,-226 -36,-252 -10,-262C-26,-236 -32,-206 -30,-168Z'} fill={'#ffffff2e'} />
        <Ink d={roundRect(-114, -188, 228, 46, 20)} fill={C.paper} />
        {[-78, -47, -16, 15, 46, 77].map(x => <Flat d={roundRect(x - 2, -178, 5, 26, 2)} fill={'#1c254133'} />)}
      </Node>
    ),
  },
  headset: {
    slot: 'hat',
    draw: (look, turn) => (
      <Node>
        <Flat d={'M-104,-100C-122,-270 122,-270 104,-100'} stroke={C.ink} lineWidth={34} lineCap={'round'} />
        <Flat d={'M-104,-100C-122,-270 122,-270 104,-100'} stroke={'#3b3d52'} lineWidth={20} lineCap={'round'} />
        <Ink d={roundRect(-128, -132, 44, 82, 20) + roundRect(84, -132, 44, 82, 20)} fill={look.accent} />
        <Flat d={() => `M-104,-52Q-92,-14 ${-34 + turn() * 20},-16`} stroke={C.ink} lineWidth={9} lineCap={'round'} />
        <Flat d={ellipse(0, 0, 11)} x={() => -32 + turn() * 20} y={-16} fill={C.ink} />
      </Node>
    ),
  },
  strawHat: {slot: 'hat', draw: look => <StrawHat y={-166} band={look.accent} />},
  pilotCap: {
    slot: 'hat',
    draw: look => (
      <Node>
        <Ink d={'M-100,-172C-140,-214 -124,-250 -70,-262C-30,-272 30,-272 70,-262C124,-250 140,-214 100,-172Z'} fill={look.coat.color} />
        <Ink d={'M-100,-196H100V-162H-100Z'} fill={look.coat.shade} />
        <Flat d={'M-97,-172H97V-164H-97Z'} fill={look.accent} />
        <Ink d={'M-86,-162C-50,-134 50,-134 86,-162Z'} fill={C.ink} />
        <Ink d={'M0,-240L16,-222L0,-200L-16,-222Z'} fill={look.accent} w={5} />
      </Node>
    ),
  },
};
