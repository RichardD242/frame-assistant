import {Node, NodeProps} from '@motion-canvas/2d';
import {ellipse, Flat, Ink, roundRect} from './draw';
import {C} from './theme';

/** Exhaust end of the near engine, in the airliner's own coordinates. */
export const AIRLINER_EXHAUST = {x: -78, y: 96};

const FUSELAGE = 'M-300,-8C-300,-42 -250,-54 -200,-56L186,-56C262,-56 322,-22 322,8C322,36 262,52 186,52L-150,52C-220,52 -290,24 -300,-8Z';

/** Side view, nose to the right, about 650 wide. */
export const Airliner = ({accent = C.coral, accentDark = C.coralDark, ...props}: NodeProps & {accent?: string; accentDark?: string}): Node => (
  <Node {...props}>
    <Ink d={'M40,-40L-34,-128Q-40,-136 -52,-136H-76Q-84,-136 -80,-126L-54,-40Z'} fill={C.steelDark} />
    <Ink d={'M-296,-24L-334,-168Q-336,-184 -320,-184H-272Q-258,-184 -250,-172L-168,-50Z'} fill={accent} />
    <Flat d={'M-318,-108L-334,-168Q-336,-184 -320,-184H-296L-272,-108Z'} fill={accentDark} />
    <Ink d={FUSELAGE} fill={C.paper} />
    <Flat d={FUSELAGE} fill={C.paper} clip>
      <Flat d={'M-320,14C-100,34 160,34 340,2V70H-320Z'} fill={accent} />
      <Flat d={'M-320,34C-100,50 160,50 340,24V70H-320Z'} fill={accentDark} />
      <Flat d={'M-320,-60H340V-46C180,-50 -120,-50 -320,-30Z'} fill={C.white} />
    </Flat>
    <Ink d={FUSELAGE} />
    {Array.from({length: 11}, (_, i) => (
      <Flat d={roundRect(-190 + i * 35, -32, 17, 25, 8)} fill={C.window} />
    ))}
    <Ink d={'M222,-36H256Q276,-30 290,-12H222Z'} fill={C.window} w={5} />
    <Flat d={'M230,-31H250L238,-17H230Z'} fill={'#8fb7de'} />
    <Ink d={'M-216,-10L-322,-44Q-340,-48 -338,-34L-332,-18L-236,14Z'} fill={C.steel} />
    <JetEngine x={-10} y={96} />
    <Ink d={'M66,18L-104,150Q-116,160 -132,160H-150Q-160,160 -154,148L-66,18Z'} fill={C.steel} />
    <Flat d={'M-22,24L-140,152H-150L-60,24Z'} fill={C.steelDark} />
  </Node>
);

export const JetEngine = (props: NodeProps): Node => (
  <Node {...props}>
    <Ink d={'M-50,-14L-74,-7V9L-50,16Z'} fill={C.steelDark} w={6} />
    <Ink d={'M-56,-25C-30,-38 30,-40 54,-33V33C30,40 -30,37 -56,25Z'} fill={C.paper} />
    <Flat d={'M-52,8C-30,14 30,16 50,12V30C30,36 -30,33 -52,22Z'} fill={'#d9dfe6'} />
    <Flat d={'M22,-35L36,-35V35L22,35Z'} fill={C.coral} />
    <Ink d={ellipse(55, 0, 11, 34)} fill={C.ink} w={6} />
    <Flat d={ellipse(56, 0, 4, 9)} fill={C.steel} />
  </Node>
);

export const Car = ({color = C.teal, travel = 0, ...props}: NodeProps & {color?: string; travel?: number | (() => number)}): Node => {
  const turn = () => ((typeof travel === 'function' ? travel() : travel) / 26) * (180 / Math.PI);
  return (
    <Node {...props}>
      <Ink d={'M-62,-58L-38,-100Q-34,-106 -24,-106H28Q38,-106 44,-98L72,-58Z'} fill={'#bfe3ee'} />
      <Ink d={'M4,-106V-58'} />
      <Ink d={'M-112,-26V-44Q-110,-60 -90,-60H76Q112,-56 116,-26Z'} fill={color} />
      <Flat d={ellipse(106, -42, 7, 9)} fill={'#ffe08a'} />
      {[-62, 64].map(x => (
        <Node x={x} y={-24} rotation={turn}>
          <Ink d={ellipse(0, 0, 24)} fill={C.ink} />
          <Flat d={ellipse(0, 0, 11)} fill={C.steel} />
          <Flat d={roundRect(-2, -11, 4, 22, 2)} fill={C.ink} />
        </Node>
      ))}
    </Node>
  );
};
