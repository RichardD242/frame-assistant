import {Node, Rect} from '@motion-canvas/2d';
import {
  all, chain, createSignal, delay, easeInOutCubic, easeInOutSine, easeInQuad, easeOutBack, easeOutCubic, linear, waitFor,
} from '@motion-canvas/core';
import {
  Actor, Airliner, Bone, C, CharacterLook, ellipse, Flat, Gesture, hash, Ink, Label, lerp, MIKA, dress, pop, progress, roundRect, Stage,
  StageContext, Title, Whistler, wobble,
} from 'frame-assistant';

const FLOOR = 330;
const FULL = 'M-1300,-1500H1300V1500H-1300Z';
const LIME = '#a5f26b';
const PINK = '#ff6fb5';

/** Two generic cartoon streamers, on purpose: jokes about a meme, not portraits. */
const CLAV: CharacterLook = dress(MIKA, {
  name: 'Clavicular', skin: '#f0c6a4', skinShade: '#d8a883', hair: {style: 'short', color: '#8a5a34'}, accessories: [], accent: C.coral,
  coat: {color: '#6b74b8', shade: '#565ea0', trim: '#e6e2ff'}, trousers: '#2f3557', shoes: '#f1e7d2',
});
const MARLON: CharacterLook = dress(MIKA, {
  name: 'Marlon', skin: '#b97a52', skinShade: '#99603d', hair: {style: 'short', color: '#2b2036'}, accessories: ['scarf'], accent: C.mustard,
  coat: {color: '#ef6f57', shade: '#d25641', trim: C.paper}, trousers: '#3b3d52', shoes: '#f7f3e8',
});
const FLEX: Gesture = {
  left: {hand: {x: 168, y: -262, z: 10}, elbow: {x: 1, y: 1.4, z: 0}, shape: 'relaxed'},
  right: {hand: {x: 168, y: -262, z: 10}, elbow: {x: 1, y: 1.4, z: 0}, shape: 'relaxed'},
};
const LIFT: Gesture = {
  left: {hand: {x: 104, y: -318, z: 10}, elbow: {x: 1, y: 0.2, z: 0}, shape: 'relaxed'},
  right: {hand: {x: 104, y: -318, z: 10}, elbow: {x: 1, y: 0.2, z: 0}, shape: 'relaxed'},
};

const between = (clock: () => number, from: number, to = Infinity) => () => pop(progress(clock(), from, from + 0.22)) * (1 - progress(clock(), to, to + 0.12));

const actor = ({clock}: StageContext, look: CharacterLook, x: number, more: Partial<ConstructorParameters<typeof Actor>[0]> = {}) => {
  const a = new Actor({look, clock, x, y: FLOOR, seed: look === CLAV ? 2 : 6, ...more});
  a.speaks(0);
  return a;
};

const RING = {x: 330, y: -330, r: 120};

/** The streaming room, bright and pink. */
function studio({world, clock}: StageContext, wall: Node[] = []) {
  world.layer(0.8,
    <Flat d={FULL} fill={'#4b3f8f'} />,
    <Flat d={'M-1300,-800H1300V-560H-1300Z'} fill={PINK} opacity={0.16} />,
    <Flat d={'M-1300,-690H1300V-674H-1300Z'} fill={PINK} opacity={() => 0.85 + 0.15 * Math.sin(clock() * 5)} />,
    <Ink d={roundRect(-455, -560, 230, 170, 14)} fill={'#33296b'} />,
    ...[0, 1, 2].map(i => <Ink d={ellipse(-400 + i * 60, -430, 21)} fill={[C.mustard, C.teal, C.coral][i]} w={5} />),
    ...wall,
    <Flat d={'M-1300,262H1300V1500H-1300Z'} fill={'#33296b'} />,
    <Flat d={ellipse(0, 400, 460, 74)} fill={PINK} opacity={0.35} />,
  );
  world.layer(0.95,
    <Flat d={`M${RING.x},${RING.y + RING.r}V${FLOOR - 10}M${RING.x - 60},${FLOOR + 10}L${RING.x},${FLOOR - 70}L${RING.x + 60},${FLOOR + 10}`} stroke={C.ink} lineWidth={14} lineCap={'round'} />,
    <Flat d={ellipse(RING.x, RING.y, RING.r + 60)} fill={'#fff1cf'} opacity={0.16} />,
    <Flat d={ellipse(RING.x, RING.y, RING.r)} stroke={C.ink} lineWidth={46} />,
    <Flat d={ellipse(RING.x, RING.y, RING.r)} stroke={'#fff8ea'} lineWidth={30} />,
  );
}

/** The arena for the rounds: sun rays behind, one colour per round. */
function arena({world, clock, lines}: StageContext, overlay: Node, color: string, ray: string, title: string, until = Infinity) {
  world.layer(0, <Flat d={FULL} fill={color} />, <Node y={-60} rotation={() => clock() * 9}>
    {Array.from({length: 12}, (_, i) => <Flat d={'M0,0L-190,-1700H190Z'} rotation={i * 30} fill={ray} />)}
  </Node>);
  world.layer(1, <Flat d={'M-1400,318H1400V1500H-1400Z'} fill={C.ink} opacity={0.28} />);
  overlay.add(<Node opacity={() => 1 - progress(clock(), until, until + 0.15)}><Title y={-690} size={title.length > 22 ? 84 : 98} clock={clock} words={lines[0].words} text={title} /></Node>);
}

const LiveTag = () => <Node x={-320} y={-690}><Label text={'● LIVE'} color={C.coral} ink={C.white} size={56} /></Node> as Node;

/** Chat messages that pop in on the right and drift up. */
const Chat = ({clock, items}: {clock: () => number; items: [string, number, number, number][]}) => (
  <Node>{items.map(([text, from, x, y], i) => (
    <Node x={x} y={() => y - 16 * (clock() - from)} scale={between(clock, from, from + 2.4)}><Label text={text} size={44} color={[C.paper, C.mustard, '#bfe6f7', LIME][i % 4]} /></Node>
  ))}</Node>
) as Node;

const live: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const clav = actor(ctx, CLAV, -70, {scale: 1.12, facing: 'threeQuarterRight'});
  const marlon = actor(ctx, MARLON, -900, {scale: 1.12, facing: 'right'});
  studio(ctx);
  const ruler = () => between(clock, cue('measuring') - 0.1, cue('honestly'))();
  world.layer(1, clav.node, marlon.node,
    <Node x={() => clav.x() + 150} y={-215} rotation={() => 4 * Math.sin(clock() * 6)} scale={ruler}>
      <Ink d={roundRect(-22, -140, 44, 280, 8)} fill={C.mustard} />
      <Flat d={[-110, -80, -50, -20, 10, 40, 70, 100].map((y, i) => `M-22,${y}h${i % 2 ? 14 : 24}`).join('')} stroke={C.ink} lineWidth={5} />
    </Node>);
  overlay.add([
    <LiveTag />,
    <Chat clock={clock} items={[['jaw: 11/10', cue('measuring') + 0.35, 300, 120], ['W ruler', cue('great') - 0.5, 290, -40], ['MARLON', cue('marlon’s') + 0.2, 330, 130], ['mog check!!', cue('mog') + 0.1, 0, -520]]} />,
    <Node y={-430} scale={between(clock, cue('super') - 0.05)}><Label text={'50 / 50'} color={LIME} size={92} /></Node>,
  ]);
  yield* all(
    (function* () {
      yield* all(clav.gesture('ponder', 0.3), clav.look(0.7, -0.1, 0.2));
      yield* at('great', -0.15);
      yield* all(clav.turnTo('front', 0.35), clav.express('happy', 0.2), clav.gesture('explain', 0.3));
      yield* at('marlon’s', 0.05);
      yield* all(clav.gesture('rest', 0.3), clav.walkTo(180, {length: 110, beat: 0.18}));
      yield* clav.turnTo('threeQuarterLeft', 0.3);
      yield* at('mog', -0.1);
      yield* all(clav.turnTo('front', 0.35), clav.gesture(FLEX, 0.35), clav.express('neutral', 0.2));
      yield* at('super', -0.1);
      yield* clav.accent();
    })(),
    (function* () {
      yield* at('great', 0.25);
      yield* marlon.walkTo(-190, {length: 130, beat: 0.24});
      yield* all(marlon.turnTo('front', 0.35), marlon.express('happy', 0.2), marlon.gesture(FLEX, 0.35));
    })(),
    waitFor(duration - 0.1),
  );
};

const whistle: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const clav = actor(ctx, CLAV, 190, {scale: 1.12});
  const marlon = actor(ctx, MARLON, -200, {scale: 1.12});
  const rise = createSignal(0);
  const tip = createSignal(0);
  studio(ctx, [<Whistler time={clock} x={0} y={() => lerp(1500, 420, rise())} scale={1.12} eyes={() => 1 + 0.7 * rise()} tip={tip} /> as Node]);
  world.layer(1, clav.node, marlon.node);
  overlay.add([<LiveTag />, <Chat clock={clock} items={[['uhhh', cue('whistling'), 300, 60], ['BEHIND YOU', cue('guys') - 0.1, -270, 110], ['who’s the tall guy', cue('behind') + 0.4, 190, 160]]} />]);
  yield* all(
    all(clav.gesture(FLEX, 0.05), marlon.gesture(FLEX, 0.05)),
    chain(at('somebody', -0.1), all(clav.look(-0.8, -0.3, 0.2), marlon.look(0.8, -0.3, 0.2), clav.express('curious', 0.2), marlon.express('curious', 0.2))),
    chain(at('uh', -0.25), rise(1, 0.7, easeOutBack)),
    chain(at('behind', 0.1), all(clav.turnTo('threeQuarterLeft', 0.25), marlon.turnTo('threeQuarterRight', 0.25), clav.gesture('rest', 0.25), marlon.gesture('rest', 0.25)),
      all(clav.look(-0.4, -1, 0.15), marlon.look(0.4, -1, 0.15), clav.react('surprised', 50), delay(0.08, marlon.react('surprised', 60)))),
    chain(at('you', 0.15), tip(1, 0.3, easeInOutCubic)),
    world.moveTo({zoom: 1.08, y: -30}, duration - 0.2, easeInOutSine),
    waitFor(duration - 0.1),
  );
};

const height: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  arena(ctx, overlay, '#4f8fd0', '#62a0de', 'Round one: *height*');
  const clav = actor(ctx, CLAV, -335, {scale: 0.52});
  const marlon = actor(ctx, MARLON, -175, {scale: 0.52});
  const planeX = createSignal(1000);
  const duck = createSignal(0);
  world.layer(0.9, ...Array.from({length: 7}, (_, i) => <Flat d={`M-540,${FLOOR - i * 150}h${i % 2 ? 60 : 100}`} stroke={C.paper} lineWidth={9} lineCap={'round'} opacity={0.8} />));
  world.layer(1,
    <Whistler time={clock} x={170} y={() => FLOOR + 10 + 230 * duck()} scale={0.95} rotation={() => -5 * duck()} />,
    <Flat d={'M-1400,362H1400V1500H-1400Z'} fill={'#3a6da5'} />,
    clav.node, marlon.node, <Airliner x={planeX} y={-440} scale={[-0.62, 0.62]} />,
    <Node x={-255} y={-60} scale={between(clock, cue('tall') - 0.1)}><Label text={'tall (we checked)'} size={36} /></Node>,
  );
  world.frame({x: -255, y: 130, zoom: 2});
  yield* all(
    all(clav.gesture(FLEX, 0.3), marlon.gesture(FLEX, 0.3), clav.express('happy', 0.2), marlon.express('happy', 0.2)),
    chain(at('but', -0.1), all(world.moveTo({x: 0, y: 0, zoom: 1}, 0.45, easeInOutCubic), ...[clav, marlon].flatMap(a => [a.look(0.7, -1, 0.25), a.express('surprised', 0.25), a.gesture('rest', 0.3)]))),
    chain(at('duck', -0.2), all(planeX(-1300, 1.3, linear), chain(waitFor(0.15), duck(1, 0.22, easeOutCubic), waitFor(0.5), duck(0, 0.3, easeOutBack)))),
    waitFor(duration - 0.1),
  );
};

const jaw: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  arena(ctx, overlay, '#ef8a5b', '#f49a6c', 'Round two: *cheekbones*');
  const clav = actor(ctx, CLAV, 0, {scale: 1.4, y: 660, facing: 'threeQuarterRight'});
  const marlon = actor(ctx, MARLON, 0, {scale: 1.4, y: 660, facing: 'threeQuarterLeft'});
  const eyes = createSignal(1);
  const slam = createSignal(0);
  const frame = (who: Node, x: number, fill: string) => (
    <Node x={x} y={-370}><Ink d={roundRect(-222, -200, 444, 400, 30)} fill={fill} /><Rect width={428} height={384} radius={24} fill={fill} clip>{who}</Rect></Node>
  ) as Node;
  world.drift(0);
  world.layer(1, frame(clav.node, -240, '#7f8ae0'), frame(marlon.node, 240, '#f6b73c'),
    <Node y={() => lerp(1500, 125, slam())}>
      <Ink d={roundRect(-462, -270, 924, 540, 34)} fill={'#7a62b8'} />
      <Rect width={906} height={522} radius={28} fill={'#7a62b8'} clip><Whistler time={clock} y={2020} scale={2.2} eyes={eyes} x={() => 5 * Math.sin(clock() * 33) * Math.max(0, eyes() - 1.5)} /></Rect>
    </Node>);
  overlay.add([
    <Node x={-240} y={-205} scale={between(clock, 0.7)}><Label text={'8/10'} size={62} /></Node>,
    <Node x={240} y={-205} scale={between(clock, 0.9)}><Label text={'8/10'} size={62} /></Node>,
    <Node x={215} y={330} rotation={-5} scale={between(clock, cue('skull') - 0.1)}><Label text={'100% bone'} color={LIME} size={80} /></Node>,
  ]);
  yield* all(
    ...[clav, marlon].map(a => chain(all(a.look(0, 0, 0.1), a.gesture('ponder', 0.3)), at('fair', -0.2), a.look(0, 1, 0.2), a.express('worried', 0.2))),
    chain(at('yeah', -0.25), slam(1, 0.35, easeOutBack)),
    chain(at('skull', -0.1), all(eyes(2, 0.15), world.moveTo({zoom: 1.06}, 0.15)), world.moveTo({zoom: 1}, 0.3)),
    waitFor(duration - 0.1),
  );
};

const Bar = (props: {x: () => number; y: () => number; rotation?: () => number}): Node => (
  <Node {...props}>
    <Flat d={'M-215,0H215'} stroke={C.ink} lineWidth={22} lineCap={'round'} />
    <Flat d={'M-215,0H215'} stroke={'#c9cfda'} lineWidth={10} lineCap={'round'} />
    {[-1, 1].map(s => <Ink d={roundRect(s * 178 - 15, -72, 30, 144, 10) + roundRect(s * 144 - 12, -50, 24, 100, 9)} fill={C.coral} />)}
  </Node>
) as Node;

const gym: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  arena(ctx, overlay, '#3fa58c', '#4fb59b', 'Round three: *the gym*', ctx.lines[0].words.at(-2)!.start - 0.35);
  const marlon = actor(ctx, MARLON, 0, {scale: 0.7, y: 0});
  const clav = actor(ctx, CLAV, -370, {scale: 0.62, facing: 'threeQuarterRight'});
  const bar = createSignal(0);
  /** The second "lifts", when it is the ghost's turn. */
  const second = ctx.lines[0].words.at(-2)!.start;
  const ghostX = createSignal(1000);
  const walk = createSignal(1);
  const tip = createSignal(0);
  const up = createSignal(0);
  // His raised hand: the lifted streamer hangs on to it, bar and all.
  const mx = () => lerp(-90, -38, up());
  const my = () => lerp(FLOOR, -300, up());
  world.layer(1, clav.node,
    <Whistler time={() => clock() * 2.4} x={ghostX} y={FLOOR + 20} scale={0.72} walk={walk} tip={tip} eyes={1.3} />,
    <Node x={mx} y={my} rotation={() => 9 * up() * Math.sin(clock() * 7)}>
      {marlon.node}
      <Bar x={() => 0} y={() => lerp(-20, -352, bar())} rotation={() => 2 * Math.sin(clock() * 14) * bar()} />
    </Node>);
  overlay.add([
    <Node x={-90} y={-290} rotation={-5} scale={between(clock, cue('nice') - 0.1, cue('ghost') - 0.3)}><Label text={'60 kg!'} color={C.mustard} size={72} /></Node>,
    <Node x={215} y={-20} rotation={5} scale={between(clock, second + 0.7)}><Label text={'1 Marlon'} color={LIME} size={76} /></Node>,
  ]);
  yield* all(
    chain(at('marlon', 0), all(marlon.gesture(LIFT, 0.4), delay(0.05, bar(1, 0.38, easeOutBack)), marlon.express('happy', 0.2))),
    chain(at('nice', -0.05), clav.react('happy', 36)),
    chain(at('and', -0.35), all(ghostX(105, 0.65, easeOutCubic), delay(0.5, walk(0, 0.15)))),
    chain(at(second, -0.35), tip(1, 0.25, easeInOutCubic), all(up(1, 0.45, easeOutBack), marlon.express('surprised', 0.15), clav.express('surprised', 0.15), clav.look(0.5, -1, 0.2))),
    waitFor(duration - 0.1),
  );
};

const bones: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  arena(ctx, overlay, '#7a62b8', '#8870c6', 'Last round: *bones*');
  const clav = actor(ctx, CLAV, -320, {scale: 0.8});
  const marlon = actor(ctx, MARLON, -90, {scale: 0.62, facing: 'threeQuarterLeft'});
  const shake = createSignal(0);
  const pour = cue('brought') + 0.05;
  world.layer(1,
    <Whistler time={clock} x={190} y={FLOOR + 14} scale={0.95} shake={shake} eyes={() => 1 + shake()} />,
    marlon.node, clav.node,
    <Node x={-320} y={() => -270 + 8 * wobble(clock() * 2)} rotation={() => 10 * Math.sin(clock() * 4)} scale={between(clock, cue('one') - 0.1)}><Bone /></Node>);
  world.layer(1.1, ...Array.from({length: 46}, (_, i) => {
    const from = pour + 0.8 * hash(i, 2);
    const t = () => progress(clock(), from, from + 0.45);
    return <Node x={(hash(i, 3) - 0.5) * 1040} y={() => lerp(-1150, 700 - 210 * hash(i, 5), easeInQuad(t()))} rotation={() => i * 47 + 220 * t()} scale={0.95 + 0.45 * hash(i, 7)} opacity={() => (t() > 0 ? 1 : 0)}><Bone /></Node>;
  }));
  overlay.add([
    <Node x={-320} y={-390} scale={between(clock, cue('one'))}><Label text={'x 1'} size={66} /></Node>,
    <Node x={260} y={60} rotation={-4} scale={between(clock, cue('sack'))}><Label text={'x 206'} color={LIME} size={92} /></Node>,
  ]);
  yield* all(
    chain(at('one', -0.25), all(clav.look(0, -1, 0.2), clav.express('happy', 0.2), clav.gesture('pointUp', 0.3))),
    chain(at('sack', -0.1), all(shake(1, 0.1), clav.gesture('rest', 0.2), clav.turnTo('threeQuarterRight', 0.3), marlon.turnTo('threeQuarterRight', 0.3)), all(clav.react('surprised', 34), marlon.react('surprised', 40))),
    waitFor(duration - 0.1),
  );
};

const verdict: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  arena(ctx, new Node({}), '#f0624d', '#f4755f', '');
  const clav = actor(ctx, CLAV, -270, {scale: 0.7});
  const marlon = actor(ctx, MARLON, 270, {scale: 0.7});
  const tip = createSignal(0);
  const flat = createSignal(0);
  world.layer(1, <Whistler time={clock} x={0} y={FLOOR + 160} scale={1.12} eyes={1.6} tip={tip} />,
    <Node y={FLOOR} scale={() => [1 + 0.25 * flat(), 1 - 0.42 * flat()]}><Node y={-FLOOR}>{clav.node}{marlon.node}</Node></Node>);
  overlay.add([
    <Node y={-235} rotation={-6} scale={() => pop(progress(clock(), cue('mogged') - 0.05, cue('mogged') + 0.2)) * (1 + 0.03 * Math.sin(clock() * 11))}><Label text={'MOGGED'} color={C.mustard} size={190} /></Node>,
    <Node y={40} scale={between(clock, cue('dirt') - 0.75)}><Label text={'step 1: dirt'} size={56} /></Node>,
    <Node y={135} rotation={3} scale={between(clock, cue('dirt') + 0.05)}><Label text={'step 2: also dirt'} size={56} /></Node>,
  ]);
  yield* all(
    chain(at('mogged'), all(flat(1, 0.06), world.moveTo({zoom: 1.08}, 0.06)), all(flat(0, 0.35, easeOutBack), world.moveTo({zoom: 1}, 0.35), clav.express('worried', 0.2), marlon.express('worried', 0.2))),
    chain(at('both', -0.05), all(clav.turnTo('threeQuarterRight', 0.3), marlon.turnTo('threeQuarterLeft', 0.3))),
    chain(at('guy', -0.1), all(clav.look(0.5, -1, 0.2), marlon.look(-0.5, -1, 0.2), tip(1, 0.35, easeInOutCubic))),
    waitFor(duration - 0.1),
  );
};

const end: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  studio(ctx);
  const clav = actor(ctx, CLAV, 560, {scale: 0.72, facing: 'left'});
  const marlon = actor(ctx, MARLON, -900, {scale: 0.72, facing: 'right'});
  const eyes = createSignal(1);
  world.layer(1,
    <Whistler time={clock} x={0} y={FLOOR + 30} scale={0.98} eyes={eyes} />,
    clav.node, marlon.node,
    <Node x={() => marlon.x() + 6} y={-215} scale={between(clock, cue('mod') - 0.1)}><Ink d={'M0,-46L38,-30Q36,24 0,46Q-36,24 -38,-30Z'} fill={LIME} /><Flat d={'M-15,0L-4,13L17,-14'} stroke={C.ink} lineWidth={10} lineCap={'round'} lineJoin={'round'} /></Node>);
  overlay.add([
    <LiveTag />,
    <Node x={215} y={-690} scale={between(clock, cue('nine') - 0.1)}><Label text={'9,000,000 watching'} color={C.mustard} size={48} /></Node>,
    <Chat clock={clock} items={[['12/10', cue('own'), -300, -60], ['W whistle', cue('whistles') + 0.1, 300, 60], ['spooky ASMR', cue('nine') + 0.3, -270, 40], ['nice hat king', cue('viewers') + 0.2, 280, -190]]} />,
    <Node x={0} y={-150} rotation={-4} scale={between(clock, cue('mod') + 0.55)}><Label text={'you’re next'} color={LIME} size={72} /></Node>,
  ]);
  yield* all(
    world.moveTo({zoom: 1.06, y: -30}, duration - 0.2, easeInOutSine),
    chain(at('viewers', -0.5), clav.walkTo(300, {length: 110, beat: 0.22}), all(clav.gesture('pointUp', 0.3, true), clav.turnTo('threeQuarterLeft', 0.3))),
    chain(at('holds', -0.2), marlon.walkTo(-290, {length: 130, beat: 0.24}), all(marlon.turnTo('front', 0.3), marlon.express('happy', 0.2))),
    chain(at('mod', -0.1), marlon.react('happy', 36)),
    chain(at('mod', 0.55), eyes(2, 0.2)),
    waitFor(duration - 0.1),
  );
};

export const stages: Record<string, Stage> = {live, whistle, height, jaw, gym, bones, verdict, end};
