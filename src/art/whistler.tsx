import {Node, NodeProps} from '@motion-canvas/2d';
import {SignalValue, unwrap} from '@motion-canvas/core';
import {lerp, solveLimb, wobble} from '../core/math';
import {ellipse, Flat, Ink} from './draw';
import {Bone} from './props';
import {C} from './theme';

const line = (...points: {x: number; y: number}[]) => `M${points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L')}`;

export interface WhistlerProps extends NodeProps {
  time: () => number;
  /** 0..1 length of his stride. */
  walk?: SignalValue<number>;
  /** 0 arm hanging, 1 hand at the hat. */
  tip?: SignalValue<number>;
  /** 0..1 puts his hand over his eyes. */
  cover?: SignalValue<number>;
  /** 0..1 how far apart the feet stand. */
  stance?: SignalValue<number>;
  /** 0..1 rattles the sack. */
  shake?: SignalValue<number>;
  /** 0 closed, 1 open, up to 2 for a wide stare. */
  eyes?: SignalValue<number>;
  /** Paints him in one colour, for shadows and distance. */
  tint?: string;
}

/** El Silbón: 1000 tall, with his feet on y=0. */
export const Whistler = ({time, walk = 0, tip = 0, cover = 0, stance = 0, shake = 0, eyes = 1, tint, ...props}: WhistlerProps): Node => {
  const c = (color: string) => tint ?? color;
  const ink = tint ?? C.ink;
  const skin = c('#a9bda6');
  const cloth = c('#46456e');
  const sway = () => 1.3 * wobble(time() * 0.8, 3);

  const Limb = ({d, width, color}: {d: () => string; width: number; color: string}) => (
    <Node>
      <Flat d={d} stroke={ink} lineWidth={width + 14} lineCap={'round'} lineJoin={'round'} />
      <Flat d={d} stroke={color} lineWidth={width} lineCap={'round'} lineJoin={'round'} />
    </Node>
  ) as Node;

  const leg = (side: 1 | -1) => {
    const phase = () => time() * 3 + (side === 1 ? Math.PI : 0);
    const foot = () => ({
      x: side * lerp(46, 116, unwrap(stance)) + 90 * unwrap(walk) * Math.sin(phase()),
      y: -26 - 34 * unwrap(walk) * Math.max(0, Math.cos(phase())),
    });
    const joints = () => solveLimb({x: side * 38, y: -470}, foot(), 232, 232, -side * 0.5);
    return (
      <Node>
        <Limb d={() => line({x: side * 38, y: -470}, joints().joint, joints().end)} width={26} color={skin} />
        <Limb d={() => line({x: side * 38, y: -470}, joints().joint)} width={42} color={c('#3a3450')} />
        <Ink d={`M-24,-16H20Q${26},-6 58,-2V10H-26Z`} scale={[side, 1]} x={() => foot().x} y={() => foot().y + 18} fill={c('#7b5544')} stroke={ink} />
      </Node>
    ) as Node;
  };

  const poncho = 'M-40,-838C-92,-830 -130,-800 -140,-750L-156,-410L-122,-446L-98,-384L-62,-436L-30,-372L6,-432L38,-380L68,-438L102,-388L124,-444L156,-410L140,-750C130,-800 92,-830 40,-838Z';
  const left = () => {
    const hide = unwrap(cover);
    const t = Math.max(unwrap(tip), hide);
    const root = {x: -112, y: -770};
    const hand = {x: lerp(-186, -196, t) - 60 * Math.sin(Math.PI * t), y: lerp(-400, -900, t) + 8 * wobble(time(), 9)};
    hand.x = lerp(hand.x, -62, hide);
    hand.y = lerp(hand.y, -894, hide);
    return {root, ...solveLimb(root, hand, 190, 190, lerp(0.35, -1, t))};
  };
  const fingers = 'M-12,-17C6,-26 20,-26 32,-22L78,-31Q90,-28 80,-19L48,-11L92,-10Q102,-4 92,2L48,5L80,16Q86,26 74,26L30,20C12,25 -6,18 -12,14Z';

  return (
    <Node {...props}>
      {!tint && <Flat d={ellipse(0, 6, 170, 18)} fill={'#0a102455'} />}
      <Node x={150} y={-800} rotation={() => sway() * 2 + unwrap(shake) * 5 * Math.sin(time() * 34)}>
        <Node x={56} y={110} rotation={-58}><Bone color={c(C.paper)} opacity={tint ? 0 : 1} /></Node>
        <Node x={104} y={128} rotation={-28}><Bone color={c(C.paper)} opacity={tint ? 0 : 1} /></Node>
        <Ink d={'M-60,-4C-10,20 30,60 60,110C170,120 214,250 182,360C160,440 20,450 -14,370C-44,290 -20,190 22,130C-10,90 -40,60 -70,40Z'} fill={c('#b08a5b')} stroke={ink} />
        {!tint && <Flat d={'M150,180C176,260 170,330 140,380C110,410 40,412 12,372C60,390 110,370 128,320C144,270 146,220 150,180Z'} fill={'#8d6a41'} />}
        {!tint && <Flat d={'M24,130Q46,142 66,118M34,250L78,238L84,282L42,294ZM30,262L42,260M36,284L48,282M70,250L82,248M74,272L86,270'} stroke={C.ink} lineWidth={6} lineCap={'round'} lineJoin={'round'} />}
      </Node>
      {leg(-1)}
      {leg(1)}
      <Node rotation={sway}>
        <Ink d={'M-22,-880V-800H22V-880Z'} fill={skin} stroke={ink} />
        <Ink d={poncho} fill={cloth} stroke={ink} />
        {!tint && (
          <Flat d={poncho} fill={cloth} clip>
            <Flat d={'M70,-860C96,-700 84,-540 92,-360H200V-860Z'} fill={'#34335a'} />
            <Flat d={'M-200,-560H200V-524H-200ZM-200,-496H200V-484H-200Z'} fill={'#9c4552'} />
          </Flat>
        )}
        <Ink d={poncho} stroke={ink} />
        <Limb d={() => line({x: 112, y: -770}, {x: 172, y: -650}, {x: 92, y: -752})} width={40} color={c('#34335a')} />
        <Ink d={ellipse(88, -760, 27, 24)} fill={skin} stroke={ink} w={6} />
        <Node y={-800} rotation={() => 3 * wobble(time() * 0.9, 6)}>
          <Flat d={'M-58,-130C-74,-70 -66,-20 -72,30L-48,-20L-40,-120ZM58,-130C74,-70 66,-20 72,30L48,-20L40,-120Z'} fill={c('#23223c')} />
          <Ink d={'M-54,-130C-60,-80 -38,-6 0,6C38,-6 60,-80 54,-130Z'} fill={skin} stroke={ink} />
          {!tint && <Flat d={'M-54,-130C-55,-110 -54,-98 -52,-88C-20,-100 20,-100 52,-88C54,-98 55,-110 54,-130Z'} fill={'#1c254166'} />}
          {!tint && <Flat d={'M-36,-52Q-22,-40 -20,-18M36,-52Q22,-40 20,-18'} stroke={'#6f8573'} lineWidth={6} lineCap={'round'} />}
          <Flat d={ellipse(-23, -80, 18, 16) + ellipse(23, -80, 18, 16)} fill={c('#1b1a33')} />
          <Flat d={() => ellipse(-23, -80, 8 + 7 * unwrap(eyes)) + ellipse(23, -80, 8 + 7 * unwrap(eyes))} fill={'#ffe27a44'} opacity={() => Math.min(1, unwrap(eyes))} />
          <Flat
            d={() => {
              const wide = Math.max(1, 0.7 + 0.3 * unwrap(eyes));
              const open = Math.min(1, unwrap(eyes)) * (0.85 + 0.15 * Math.sin(time() * 5));
              return ellipse(-23, -80, 8 * wide, 0.1 + 8 * wide * open) + ellipse(23, -80, 8 * wide, 0.1 + 8 * wide * open);
            }}
            fill={'#ffe27a'}
            opacity={() => (unwrap(eyes) > 0.03 ? 1 : 0)}
          />
          <Ink d={ellipse(0, -26, 10, 11)} fill={c('#2b1830')} stroke={ink} w={5} />
          <Node y={-128}>
            <Ink d={'M-196,4L-172,-20L-120,-30H120L172,-20L196,4L176,10L184,26L150,22L140,38L104,27L84,42L52,30L24,42L0,31L-28,42L-54,30L-88,42L-106,27L-142,38L-150,22L-186,26L-176,10Z'} fill={c('#d2ab5c')} stroke={ink} />
            {!tint && <Flat d={'M-170,8C-90,28 90,28 170,8L150,20L104,25L52,28L0,29L-54,28L-106,25L-150,20Z'} fill={'#a37c3a'} />}
            <Ink d={'M-74,-8C-84,-66 -54,-92 -20,-84C-6,-78 8,-78 22,-86C56,-92 84,-64 74,-8Q0,14 -74,-8Z'} fill={c('#d2ab5c')} stroke={ink} />
            {!tint && <Flat d={'M-75,-30Q0,-10 75,-30L74,-9Q0,12 -74,-9Z'} fill={'#5b3346'} />}
          </Node>
        </Node>
        <Limb d={() => line(left().root, left().joint, left().end)} width={40} color={cloth} />
        <Node x={() => left().end.x} y={() => left().end.y} rotation={() => (Math.atan2(left().end.y - left().joint.y, left().end.x - left().joint.x) * 180) / Math.PI} scale={() => 1 + 0.4 * unwrap(cover)}>
          <Ink d={fingers} fill={skin} stroke={ink} w={6} />
        </Node>
      </Node>
    </Node>
  ) as Node;
};

/** The same figure sunk in shadow, for scenes where he should be frightening. */
export const WhistlerInGloom = ({gloom = 0.55, shadow = '#0a0b1c', opacity = 1, x, y, scale, rotation, ...pose}: Omit<WhistlerProps, 'tint'> & {gloom?: number; shadow?: string}): Node => (
  <Node x={x} y={y} scale={scale} rotation={rotation} opacity={opacity}>
    <Whistler {...pose} />
    <Whistler {...pose} tint={shadow} opacity={gloom} />
  </Node>
);

/** The shadow of his arm, reaching in from the upper right. `reach` is 0..1. */
export const ShadowHand = ({reach, color = '#05060f', ...props}: NodeProps & {reach: SignalValue<number>; color?: string}): Node => (
  <Node {...props}>
    <Flat
      rotation={118}
      scale={() => 3.6 - 0.5 * unwrap(reach)}
      d={'M-420,-26L-12,-17C6,-26 20,-26 32,-22L78,-31Q90,-28 80,-19L48,-11L92,-10Q102,-4 92,2L48,5L80,16Q86,26 74,26L30,20C12,25 -6,18 -12,14L-420,30Z'}
      fill={color}
    />
  </Node>
);
