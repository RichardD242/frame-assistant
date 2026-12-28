import {Node, Path, Rect, Txt} from '@motion-canvas/2d';
import {
  all, chain, createRef, createSignal, easeInCubic, easeInOutCubic, easeInOutSine, easeInQuad, easeOutBack, easeOutCubic,
  ThreadGenerator, waitFor,
} from '@motion-canvas/core';
import {
  Arrow, C, Character, CharacterLook, ChessBoard, ChessMove, ChessPiece, drawArrow, dress, ellipse, Flat, FONT, hash, Ink, Label,
  lerp, pop, progress, roundRect, ShadowHand, Sky, SoundWaves, Stage, StageContext, Title, Vignette, Whistler,
  WhistlerInGloom, World, wobble,
} from 'frame-assistant';

const FLOOR = 330;
const BLACK = '#05060f';
const FULL = 'M-900,-1300H900V1300H-900Z';

/** Generic cartoon players, on purpose: a joke about matchups, not portraits. */
const JYNXZI: CharacterLook = {
  name: 'Jynxzi',
  skin: '#e6b08a', skinShade: '#cb9169',
  hair: {style: 'short', color: '#2b2036'},
  coat: {color: '#3f7fae', shade: '#336a93', trim: '#e9f4fb'},
  trousers: '#2b2f45', shoes: '#f1e7d2', accessories: ['headset'], accent: C.coral,
};
const MAGNUS: CharacterLook = {
  name: 'Magnus',
  skin: '#f0c6a4', skinShade: '#d8a883',
  hair: {style: 'short', color: '#9a6a3c'},
  coat: {color: '#56607e', shade: '#48516c', trim: '#e9dfc6'},
  trousers: '#33384f', shoes: '#4b342d', accessories: ['tie'], accent: C.mustard,
};

const VERSUS_JYNXZI = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];
const VERSUS_MAGNUS = [
  'e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'g8f6', 'e4g5', 'h7h6', 'g5f7', 'e8f7',
  'h2h4', 'g7g5', 'h4g5', 'h6g5', 'h1h8', 'b8d7', 'h8f8', 'd7f8', 'a2a3',
];
/** Moves before `from` are already on the board; the rest wait for beats such as `m11`. */
const game = (ctx: StageContext, list: string[], prefix: string, from: number, to: number): ChessMove[] =>
  list.slice(0, to).map((move, i) => ({move, at: i + 1 < from ? -10 + i * 0.1 : ctx.cue(`${prefix}${i + 1}`)}));

function* jolt(world: World, amount: number, seconds = 0.5): ThreadGenerator {
  world.shake(amount);
  yield* world.shake(0, seconds, easeOutCubic);
}

const popIn = (clock: () => number, from: number, to = Infinity) => () =>
  pop(progress(clock(), from, from + 0.25)) * (to === Infinity ? 1 : 1 - progress(clock(), to - 0.15, to));

const hook: Stage = function* ({clock, world, overlay, at, cue, duration}) {
  const eyes = createSignal(0.25);
  world.layer(0, <Sky mood={'blood'} />);
  world.layer(0.7, <Whistler time={clock} tint={BLACK} y={() => 1560 - 80 * progress(clock(), 0, 3)} scale={2.05} eyes={eyes} />);
  world.layer(1.1, <ChessPiece kind={'k'} x={0} y={() => lerp(-1300, 170, easeInQuad(progress(clock(), cue('chess') - 0.3, cue('chess'))))} scale={2.9} />);
  overlay.add([<Vignette />, <Flat d={FULL} fill={'#c9182b'} opacity={() => 0.5 * (1 - progress(clock(), cue('locks'), cue('locks') + 0.4)) * progress(clock(), cue('locks') - 0.04, cue('locks'))} />]);
  yield* all(
    world.moveTo({zoom: 1.12, y: -40}, cue('locks') - 0.1, easeInOutSine),
    (function* () {
      yield* at('locks', -0.02);
      eyes(2);
      yield* all(world.moveTo({zoom: 1.5, y: -260}, 0.18, easeOutCubic), jolt(world, 34));
      yield* at('chess', -0.45);
      yield* world.moveTo({zoom: 1.05, y: -30}, 0.35, easeOutCubic);
      yield* at('chess');
      yield* jolt(world, 26, 0.4);
    })(),
    waitFor(duration - 0.1),
  );
};

/** Fighting-game introduction: opponent on the left, the ghost on the right. */
function versus(ctx: StageContext, look: CharacterLook, name: string, colour: string, when: number, stats: [string, string, number][], closeUp = Infinity) {
  const {clock, world, overlay} = ctx;
  const arrive = () => easeOutCubic(progress(clock(), 0, 0.4));
  const them = new Character({look, clock, x: 0, y: FLOOR, scale: 1.02, seed: 3});
  world.layer(0,
    <Flat d={FULL} fill={'#2a0d1c'} />,
    <Flat d={'M-900,-1300H190L-190,1300H-900Z'} x={() => -900 * (1 - arrive())} fill={colour} />,
    ...Array.from({length: 14}, (_, i) => (
      <Flat d={'M0,0L340,-7V7Z'} fill={'#ffffff22'} y={-900 + 130 * i} x={() => ((hash(i, 2) * 1700 + clock() * 1500 * (0.6 + hash(i, 5))) % 1700) - 900} />
    )),
  );
  world.layer(0.9, <WhistlerInGloom time={clock} gloom={0.45} x={() => lerp(1000, 245, arrive())} y={FLOOR + 40} scale={1.02} eyes={() => 1 + progress(clock(), when, when + 0.1)} />);
  world.layer(1, <Node x={() => lerp(-900, -255, arrive())}>{them.node}</Node>);
  overlay.add([
    <Vignette strength={0.65} />,
    <Node x={0} y={-90} rotation={-8} scale={popIn(clock, 0.35, closeUp)}>
      <Txt text={'VS'} fontFamily={FONT} fontWeight={800} fontSize={210} fill={C.mustard} stroke={C.ink} lineWidth={48} lineJoin={'round'} strokeFirst />
    </Node>,
    <Node y={-700} rotation={-3} scale={() => pop(progress(clock(), when - 0.04, when + 0.16)) * (1 + 0.02 * Math.sin(clock() * 11))}>
      <Txt text={name} fontFamily={FONT} fontWeight={800} fontSize={name.length > 8 ? 114 : 210} fill={C.white} stroke={C.ink} lineWidth={40} lineJoin={'round'} strokeFirst />
    </Node>,
    ...stats.map(([text, tint, from], i) => (
      <Node x={-250} y={-500 + i * 92} scale={popIn(clock, from)} rotation={i % 2 ? 2 : -2}><Label text={text} size={44} color={tint} /></Node>
    )),
  ]);
  return them;
}

const enemy1: Stage = function* (ctx) {
  const {world, at, cue, duration} = ctx;
  const him = versus(ctx, JYNXZI, 'JYNXZI', '#1f4f78', cue('jynxzi'), [['volume: 200%', C.paper, cue('headset') + 0.1], ['fear: 0', C.mustard, cue('maximum') - 0.05]]);
  yield* all(
    chain(at('jynxzi', -0.02), all(world.moveTo({zoom: 1.12}, 0.12, easeOutCubic), jolt(world, 30)), world.moveTo({zoom: 1.02}, 0.8)),
    (function* () {
      yield* all(him.express('neutral', 0.1), him.look(0.6, -0.3, 0.3));
      yield* at('jynxzi');
      yield* all(him.pose('cheer', 0.25), him.express('happy', 0.2), him.look(0, 0, 0.2));
      yield* at('confidence', -0.1);
      yield* all(him.pose('shrug', 0.3), him.react('happy', 34));
    })(),
    waitFor(duration - 0.1),
  );
};

/** A board with the ghost looming over its far edge. */
function duel({world, clock}: StageContext, moves: ChessMove[], options: {eyes?: () => number; cover?: () => number; toppled?: () => number; glow?: string; boardY?: () => number} = {}) {
  world.layer(0, <Sky mood={'blood'} />);
  world.layer(0.6, <WhistlerInGloom time={clock} gloom={0.72} x={0} y={820} scale={1.72} eyes={options.eyes ?? 1} cover={options.cover ?? 0} />);
  world.layer(1, <Flat d={'M-900,300H900V1400H-900Z'} fill={'#120c1c'} />, <ChessBoard time={clock} moves={moves} y={options.boardY ?? -60} size={800} toppled={options.toppled} glow={options.glow} />);
}

const blind: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const cover = createSignal(0);
  const toppled = createSignal(0);
  const flash = createSignal(0);
  duel(ctx, game(ctx, VERSUS_JYNXZI, 'b', 1, 7), {cover, toppled, boardY: () => lerp(1200, -60, easeOutCubic(progress(clock(), cue('b1') - 0.45, cue('b1') - 0.1)))});
  const him = new Character({look: JYNXZI, clock, x: -330, y: 0, scale: 0.62, seed: 3});
  overlay.add([
    <Vignette strength={0.7} />,
    <Flat d={FULL} fill={'#c9182b'} opacity={flash} />,
    <Node x={265} y={-800} rotation={5} scale={popIn(clock, cue('looking') - 0.2, cue('b1') + 0.6)}><Label text={'100% blind'} size={62} color={C.mustard} /></Node>,
    <Node x={260} y={-800} rotation={-5} scale={popIn(clock, cue('four') - 0.05)}><Label text={'4 moves'} size={80} color={C.coral} ink={C.white} /></Node>,
    <Node y={() => lerp(1500, 940, easeOutCubic(progress(clock(), cue('four') - 0.2, cue('four') + 0.25)))}>{him.node}</Node>,
  ]);
  world.frame({y: -560, zoom: 1.5});
  yield* all(
    chain(waitFor(0.5), cover(1, 0.55, easeOutBack)),
    (function* () {
      yield* at('b1', -0.4);
      yield* world.moveTo({y: -30, zoom: 1.03}, 0.35, easeOutCubic);
      for (const beat of ['b1', 'b2', 'b3', 'b4', 'b5', 'b6']) {
        yield* at(beat, 0.02);
        yield* jolt(world, 9, 0.15);
      }
      yield* at('b7', 0.22);
      flash(0.75);
      yield* all(world.moveTo({x: 40, y: -20, zoom: 1.2}, 0.14, easeOutCubic), jolt(world, 40, 0.6), flash(0, 0.5), toppled(1, 0.5, easeInQuad));
      yield* world.moveTo({x: 0, y: -30, zoom: 1.03}, 0.5);
    })(),
    chain(at('four'), all(him.express('surprised', 0.2), him.look(0, -0.8, 0.3), him.pose('shrug', 0.4))),
    waitFor(duration - 0.1),
  );
};

const enemy2: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const him = versus(ctx, MAGNUS, 'MAGNUS CARLSEN', '#3a4468', cue('magnus'), [['rating: yes', C.paper, cue('greatest')], ['alive: ✓', '#8fe0a8', cue('alive')]], cue('not') - 0.1);
  const dark = createSignal(0.94);
  overlay.add([
    <Node x={300} y={-540} rotation={3} scale={popIn(clock, cue('not') - 0.05, cue('so'))}><Label text={'alive: ✗'} size={52} color={C.coral} ink={C.white} /></Node>,
    <Flat d={FULL} fill={BLACK} opacity={dark} />,
  ]);
  yield* all(
    chain(at('no', 0.05), dark(0.86, 0.3)),
    (function* () {
      yield* at('magnus', -0.02);
      dark(0);
      yield* all(world.moveTo({zoom: 1.14}, 0.12, easeOutCubic), jolt(world, 38, 0.7));
      yield* world.moveTo({zoom: 1.02}, 0.8);
      yield* at('not', -0.2);
      yield* world.moveTo({x: 210, y: -420, zoom: 1.55}, 0.3, easeOutCubic);
      yield* at('so', -0.1);
      yield* world.moveTo({x: 0, y: 0, zoom: 1.02}, 0.35, easeOutCubic);
    })(),
    (function* () {
      yield* all(him.express('thinking', 0.1), him.pose('hug', 0.3));
      yield* at('alive');
      yield* all(him.express('happy', 0.2), him.nod(1));
      yield* at('not', 0.2);
      yield* all(him.look(0.8, -0.6, 0.3), him.express('surprised', 0.3));
      yield* at('fine');
      yield* all(him.look(0, 0, 0.2), him.express('worried', 0.2));
    })(),
    waitFor(duration - 0.1),
  );
};

const alien: Stage = function* (ctx) {
  const {clock, world, overlay, lines, at, cue, duration} = ctx;
  const reach = createSignal(0);
  const flash = createSignal(0);
  const eyes = createSignal(1.2);
  duel(ctx, game(ctx, VERSUS_MAGNUS, 'm', 11, 12), {eyes, glow: '#8dff6a'});
  const him = new Character({look: MAGNUS, clock, x: -330, y: 0, scale: 0.62, seed: 3});
  overlay.add([
    <Vignette strength={0.75} />,
    <ShadowHand reach={reach} x={() => lerp(700, 330, reach())} y={() => lerp(-900, -420, reach())} opacity={() => 0.72 * Math.min(1, reach() * 2)} />,
    <Flat d={FULL} fill={'#8dff6a'} opacity={flash} />,
    <Node y={440} rotation={-4} scale={() => 1 - progress(clock(), cue('everything') - 1.2, cue('everything') - 1)}><Title size={165} clock={clock} words={lines[0].words} text={'*ALIEN\nGAMBIT*'} /></Node>,
    <Node y={() => lerp(1500, 940, easeOutBack(progress(clock(), cue('everything') - 0.9, cue('everything') - 0.45)))}>{him.node}</Node>,
  ]);
  world.frame({y: -40, zoom: 1.03});
  yield* all(
    chain(waitFor(0.4), reach(1, cue('m11') - 0.45, easeInOutCubic), waitFor(0.3), reach(0, 0.6, easeInCubic)),
    (function* () {
      yield* at('m11', 0.2);
      flash(0.7);
      eyes(2);
      yield* all(flash(0, 0.5), jolt(world, 36, 0.6), world.moveTo({x: 40, y: -20, zoom: 1.2}, 0.14, easeOutCubic));
      yield* world.moveTo({x: 0, y: -40, zoom: 1.03}, 0.5);
    })(),
    (function* () {
      yield* at('everything');
      yield* all(him.express('happy', 0.2), him.pose('shrug', 0.3));
      yield* at('this', -0.15);
      yield* all(him.pose('rest', 0.2), him.look(0, -0.9, 0.2), him.react('surprised', 30));
    })(),
    waitFor(duration - 0.1),
  );
};

const rook: Stage = function* (ctx) {
  const {clock, world, overlay, lines, at, cue, duration} = ctx;
  const flash = createSignal(0);
  const eyes = createSignal(1.2);
  const fly = () => progress(clock(), cue('m19') + 0.05, cue('m19') + 0.95);
  const alone = () => progress(clock(), cue('why') - 0.12, cue('why'));
  duel(ctx, game(ctx, VERSUS_MAGNUS, 'm', 13, 20), {eyes, glow: '#ff8a5c'});
  overlay.add([
    <Vignette strength={0.75} />,
    <Flat d={FULL} fill={C.paper} opacity={flash} />,
    <ChessPiece kind={'r'} x={() => lerp(700, -760, fly())} y={() => 200 - 900 * Math.sin(Math.PI * fly() * 0.8)} rotation={() => -900 * fly()} scale={() => 3 + 7 * Math.sin(Math.PI * fly())} opacity={() => (fly() > 0 && fly() < 1 ? 1 : 0)} />,
    <Node y={430} rotation={-5} scale={() => 1 - progress(clock(), cue('why') - 0.3, cue('why') - 0.12)}><Title size={215} clock={clock} words={lines[1].words} text={'*THE\nROOK!!!*'} /></Node>,
    // The rook, alone with its thoughts.
    <Node opacity={alone}>
      <Flat d={FULL} fill={BLACK} />
      <Flat d={'M-60,-1300L-270,300H270L60,-1300Z'} fill={'#ffd98a2a'} />
      <Flat d={ellipse(0, 300, 270, 48)} fill={'#ffd98a30'} />
      <Node y={120} rotation={() => 4 * wobble(clock() * 1.6)}>
        <ChessPiece kind={'r'} scale={4.4} />
        {[-1, 1].map(side => (
          <Node x={side * 34} y={-12}>
            <Flat d={ellipse(0, 0, 25, 30)} fill={C.white} stroke={C.ink} lineWidth={7} />
            <Flat d={ellipse(0, 0, 11)} fill={C.ink} x={() => 9 * Math.sin(clock() * 3)} y={-6} />
          </Node>
        ))}
        <Flat d={'M-20,52Q0,36 20,52'} stroke={C.ink} lineWidth={8} lineCap={'round'} />
      </Node>
      <Node y={-330} scale={() => pop(progress(clock(), cue('nobody') - 0.05, cue('nobody') + 0.2)) * (1 + 0.06 * Math.sin(clock() * 7))}>
        <Txt text={'???'} fontFamily={FONT} fontWeight={800} fontSize={200} fill={C.mustard} stroke={C.ink} lineWidth={40} lineJoin={'round'} strokeFirst />
      </Node>
    </Node>,
  ]);
  world.frame({y: -40, zoom: 1.03});
  yield* all(
    (function* () {
      yield* at('m17');
      yield* world.moveTo({x: 120, y: -190, zoom: 1.25}, cue('m19') - cue('m17') - 0.05, easeInOutSine);
      eyes(2);
      yield* at('m19', 0.02);
      flash(0.8);
      yield* all(flash(0, 0.35), jolt(world, 55, 1), world.moveTo({x: 0, y: -40, zoom: 1.03}, 0.5, easeOutCubic));
    })(),
    waitFor(duration - 0.1),
  );
};

const zugzwang: Stage = function* (ctx) {
  const {clock, world, overlay, lines, at, cue, duration} = ctx;
  const eyes = createSignal(1);
  const red = createSignal(0);
  duel(ctx, game(ctx, VERSUS_MAGNUS, 'm', 21, 21), {eyes, glow: '#ff5fb0'});
  const spots = Array.from({length: 11}, (_, i) => ({
    curve: createRef<Path>(),
    from: [-330 + 660 * hash(i, 11), -380 + 640 * hash(i, 12)] as [number, number],
    to: [-330 + 660 * hash(i, 13), -380 + 640 * hash(i, 14)] as [number, number],
    color: [C.coral, C.mustard, '#8dff6a', '#7cc9e8'][i % 4],
  }));
  world.layer(1, ...spots.map((s, i) => <Arrow curve={s.curve} from={s.from} to={s.to} bow={0.5 * (hash(i, 15) - 0.5)} color={s.color} />));
  spots.forEach(s => s.curve().end(0));
  overlay.add([
    <Vignette strength={0.75} />,
    <Flat d={FULL} fill={'#c9182b'} opacity={red} />,
    <Node y={450} rotation={-3} scale={() => 1 + 0.035 * Math.sin(clock() * 14)}><Title size={178} clock={clock} words={lines[1].words} text={'*ZUGZWANG*'} /></Node>,
    <Node x={-190} y={-640} rotation={-6} scale={popIn(clock, cue('title') + 0.45)}><Label text={'every move: bad'} size={56} /></Node>,
    <Node x={215} y={-545} rotation={5} scale={popIn(clock, cue('title') + 0.75)}><Label text={'source: trust me'} size={50} color={C.mustard} /></Node>,
  ]);
  world.frame({x: -330, y: 180, zoom: 1.9});
  yield* all(
    world.moveTo({x: -350, y: 200, zoom: 2.4}, 3, easeInOutSine),
    (function* () {
      yield* at('title', -0.02);
      eyes(2);
      red(0.7);
      world.frame({x: 0, y: -40, zoom: 1.1});
      yield* all(red(0.12, 0.5), jolt(world, 60, 1.1), world.moveTo({zoom: 1.02}, 0.6), ...spots.map((s, i) => chain(waitFor(i * 0.07), drawArrow(s.curve, 0.3))));
    })(),
    waitFor(duration - 0.1),
  );
};

const frozen: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  // Everybody uses a stopped clock: nothing here is able to move.
  const still = () => 0.2;
  const him = new Character({look: MAGNUS, clock: still, x: 0, y: FLOOR, scale: 1, seed: 3});
  him.face.eyes(1.28);
  him.face.browTilt(1);
  him.face.smile(-0.5);
  world.drift(0);
  world.layer(0, <Flat d={FULL} fill={'#1c2c4a'} />, <Flat d={ellipse(0, -60, 560, 760)} fill={'#2b4470'} />);
  const ancestors = ([['beanie', '#8c5f7f', -350, 0.62], ['strawHat', '#6f8f7a', 350, 0.62], ['pilotCap', '#a85c4f', -190, 0.5], ['headset', '#5c86a8', 190, 0.5]] as const).map(([hat, coat, x, scale], i) => {
    const who = new Character({look: dress(MAGNUS, {accessories: [hat, 'moustache'], hair: {style: 'short', color: '#d9d5d0'}, coat: {color: coat, shade: coat, trim: C.paper}}), clock: still, x, y: i < 2 ? -40 : -250, scale, seed: i});
    who.face.eyes(1.28);
    return <Node opacity={() => 0.8 * progress(clock(), cue('ancestors') - 0.05 + i * 0.08, cue('ancestors') + 0.1 + i * 0.08)}>{who.node}</Node>;
  });
  world.layer(0.8, ...ancestors);
  world.layer(1,
    <Flat d={'M-900,325H900V1300H-900Z'} fill={'#14213a'} />,
    <Ink d={roundRect(-135, -250, 270, 520, 46)} fill={'#7b4a32'} />, <Ink d={'M-125,250V345M125,250V345'} w={22} />,
    him.node,
  );
  const cube = 'M-430,-560H430V400H-430Z';
  overlay.add([
    <Flat d={cube} fill={'#bfe6f7'} opacity={0.17} />,
    <Flat d={cube} stroke={'#dff3fb'} lineWidth={12} opacity={0.7} />,
    <Flat d={'M-390,-520L-300,-520L-390,-380ZM-270,-520L-240,-520L-390,-290V-335ZM390,360L300,360L390,220Z'} fill={'#ffffff66'} />,
    <Vignette strength={0.6} />,
    <Node x={-215} y={-660} rotation={-4} scale={popIn(clock, cue('move'))}><Label text={'Magnus: stuck'} size={52} /></Node>,
    <Node x={215} y={-660} rotation={3} scale={popIn(clock, cue('chair'))}><Label text={'chair: stuck'} size={52} color={C.mustard} /></Node>,
    <Node y={-775} rotation={-1} scale={popIn(clock, cue('ancestors') + 0.3)}><Label text={'ancestors: also stuck'} size={58} color={C.coral} ink={C.white} /></Node>,
  ]);
  world.frame({y: -260, zoom: 2});
  yield* all(
    chain(at('chair', -0.25), world.moveTo({y: 0, zoom: 1.35}, 0.2, easeOutCubic)),
    chain(at('ancestors', -0.15), all(world.moveTo({y: -60, zoom: 1}, 0.2, easeOutCubic), jolt(world, 26, 0.5))),
    waitFor(duration - 0.1),
  );
};

const math: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const chalk = (text: string, x: number, y: number, size: number, rotation = 0, fill = '#d5e8dc66') =>
    <Txt text={text} x={x} y={y} rotation={rotation} fontFamily={FONT} fontWeight={800} fontSize={size} fill={fill} />;
  world.layer(1,
    <Flat d={FULL} fill={'#2a2036'} />,
    <Ink d={roundRect(-500, -820, 1000, 1180, 26)} fill={'#7b4a32'} />,
    <Flat d={roundRect(-465, -785, 930, 1110, 10)} fill={'#1f4a40'} />,
    chalk('aura² + bones = 1850', -120, -700, 62, -3), chalk('√Magnus = resign', 170, -590, 56, 4), chalk('e4 ≈ goodbye', -240, -500, 50, -5),
    chalk('∑ whistle → 0', 220, 40, 50, 3), chalk('♟ × ♟ ≠ ♟', -240, 40, 56, -3),
    <Flat d={'M-420,-420Q-200,-450 420,-425M-420,-32Q0,-50 420,-30'} stroke={'#d5e8dc55'} lineWidth={6} lineCap={'round'} />,
  );
  // The spoken words are "Rook, minus rook, equals": the second rook follows "minus".
  const second = ctx.lines[1].words[2].start;
  world.layer(1,
    <Node x={-350} y={-200} scale={popIn(clock, cue('rook') - 0.05)}><ChessPiece kind={'r'} scale={1.9} /></Node>,
    <Node x={-215} y={-200} scale={popIn(clock, cue('minus') - 0.05)}>{chalk('−', 0, 0, 170, 0, C.white)}</Node>,
    <Node x={-80} y={-200} scale={popIn(clock, second - 0.05)}><ChessPiece kind={'r'} scale={1.9} /></Node>,
    <Node x={65} y={-200} scale={popIn(clock, cue('equals') - 0.05)}>{chalk('=', 0, 0, 170, 0, C.white)}</Node>,
    <Node x={270} y={-205} scale={() => 1.0 * popIn(clock, cue('fear') - 0.05)()}>
      <Rect width={300} height={300} radius={150} clip fill={'#7d2432'}><Whistler time={clock} tint={BLACK} y={1740} scale={1.98} eyes={2} /></Rect>
      <Flat d={ellipse(0, 0, 150)} stroke={C.ink} lineWidth={10} />
    </Node>,
  );
  overlay.add([
    <Vignette strength={0.55} />,
    <Node x={210} y={-20} rotation={-12} scale={popIn(clock, cue('flawless') - 0.03)}><Label text={'A+ peer reviewed'} size={70} color={C.coral} ink={C.white} /></Node>,
  ]);
  world.frame({zoom: 1.05, y: -20});
  yield* all(
    chain(at('rook', -0.3), world.moveTo({x: -60, y: -190, zoom: 1.14}, 1.6, easeInOutSine)),
    chain(at('fear', -0.04), all(world.moveTo({x: 190, y: -200, zoom: 1.5}, 0.14, easeOutCubic), jolt(world, 40, 0.5))),
    chain(at('flawless', -0.2), world.moveTo({x: 0, y: -20, zoom: 1.05}, 0.25, easeOutCubic)),
    waitFor(duration - 0.1),
  );
};

const resigns: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const him = new Character({look: MAGNUS, clock, x: -235, y: FLOOR, scale: 0.98, seed: 3});
  const flag = createSignal(0);
  const fall = () => easeInQuad(progress(clock(), cue('board') + 0.05, cue('board') + 0.55));
  world.layer(0, <Sky mood={'blood'} />);
  world.layer(0.7, <Whistler time={clock} tint={BLACK} x={170} y={FLOOR + 260} scale={1.5} eyes={1.6} />);
  world.layer(1,
    <Flat d={'M-900,325H900V1300H-900Z'} fill={'#120c1c'} />,
    him.node,
    <Node x={() => -78} y={-50} rotation={() => 12 * Math.sin(clock() * 7)} scale={flag}>
      <Flat d={'M0,40V-250'} stroke={C.ink} lineWidth={18} lineCap={'round'} />
      <Ink d={'M6,-250C60,-280 100,-220 170,-246V-130C100,-104 60,-164 6,-134Z'} fill={C.white} />
    </Node>,
    // Even the board gives up and lies down.
    <Node x={250} y={() => lerp(110, 290, fall())} scale={() => [1, lerp(1, 0.2, fall())]} rotation={() => 14 * Math.sin(Math.PI * fall())}><ChessBoard time={clock} moves={[]} size={330} /></Node>,
  );
  const message = (text: string, y: number, from: number, color: string = C.paper, ink: string = C.ink) => (
    <Node x={() => lerp(-900, 0, easeOutBack(progress(clock(), from - 0.05, from + 0.3)))} y={y}><Label text={text} size={62} color={color} ink={ink} /></Node>
  );
  overlay.add([
    <Vignette strength={0.7} />,
    message('Magnus resigned', -730, cue('resigns')),
    message('the board resigned', -615, cue('board'), C.mustard),
    message('Norway has left the game', -500, cue('norway'), C.coral, C.white),
  ]);
  yield* all(
    (function* () {
      yield* all(him.express('worried', 0.1), him.look(0.4, 0.4, 0.3), him.pose('present', 0.3), flag(1, 0.4, easeOutBack));
      yield* at('board', 0.4);
      yield* all(him.look(0.9, 0.5, 0.3), him.express('surprised', 0.2));
      yield* at('norway', 0.2);
      yield* him.look(0, 0, 0.3);
    })(),
    chain(at('board', 0.5), jolt(world, 22, 0.35)),
    chain(at('norway'), jolt(world, 40, 0.8)),
    waitFor(duration - 0.1),
  );
};

const end: Stage = function* (ctx) {
  const {clock, world, overlay, lines, at, cue, duration} = ctx;
  const near = createSignal(0);
  const dark = createSignal(0);
  const whistling = () => progress(clock(), cue('whistle1'), cue('whistle1') + 0.3) * (1 - progress(clock(), cue('whistle1') + 2.2, cue('whistle1') + 2.6));
  world.layer(0, <Flat d={FULL} fill={'#080914'} />);
  world.layer(0.5, <SoundWaves time={clock} level={() => 0.45 * whistling()} x={0} y={-180} reach={620} count={5} direction={1} />, <SoundWaves time={clock} level={() => 0.45 * whistling()} x={0} y={-180} reach={620} count={5} direction={-1} />);
  // He is already in every shadow.
  world.layer(0.7, ...Array.from({length: 9}, (_, i) => {
    const from = cue('whistle1') + 0.5 + i * 0.26;
    const scale = 0.55 + 0.5 * hash(i, 21);
    return <Whistler time={() => clock() + i * 2} tint={'#0e1024'} x={-440 + ((i * 397) % 900)} y={-250 + i * 105 + 300 * scale} scale={scale} eyes={() => 2 * progress(clock(), from, from + 0.12)} opacity={() => progress(clock(), from - 0.5, from) * (1 - near())} />;
  }));
  world.layer(1, <Whistler time={clock} tint={BLACK} y={() => lerp(700, 4300, near())} scale={() => lerp(1, 5.6, near())} eyes={() => 2 * near()} opacity={() => Math.min(1, near() * 5)} />);
  overlay.add([
    <Vignette />,
    <Node y={-640} rotation={-3} scale={() => (1 - near()) * (1 + 0.02 * Math.sin(clock() * 8))}><Title size={150} clock={clock} words={[...lines[1].words.slice(1), ...lines[2].words]} text={'RESIGN,\n*lil bro*'} /></Node>,
    <Flat d={FULL} fill={'#000000'} opacity={dark} />,
  ]);
  yield* all(
    world.moveTo({zoom: 1.15}, 7, easeInOutSine),
    (function* () {
      yield* at('lunge');
      yield* all(near(1, 0.3, easeInCubic), chain(waitFor(0.2), jolt(world, 70, 0.9)));
      dark(1);
    })(),
    waitFor(duration - 0.1),
  );
};

export const stages: Record<string, Stage> = {hook, enemy1, blind, enemy2, alien, rook, zugzwang, frozen, math, resigns, end};
