import {Node, Rect, Txt} from '@motion-canvas/2d';
import {
  all, chain, createSignal, easeInCubic, easeInOutCubic, easeInOutSine, easeInQuad, easeOutCubic,
  linear, waitFor,
} from '@motion-canvas/core';
import {
  C, Character, CharacterLook, ChessBoard, ChessMove, ChessPiece, Dog, dress, ellipse, Flat, FONT, hash, House, Ink, Label, lerp, Moon, OTIS,
  pop, progress, roundRect, Sky, Stage, StageContext, Title, Vignette, Whistler, WhistlerInGloom, wobble,
} from 'frame-assistant';

const FLOOR = 330;
const BLACK = '#05060f';
const FULL = 'M-900,-1300H900V1300H-900Z';

/** m1..m19 are the beats in episode.ts. White, the ghost, plays the odd ones. */
const GAME = ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'g8f6', 'e4g5', 'h7h6', 'g5f7', 'e8f7', 'g1f3', 'c8g4', 'f3e5', 'f7e8', 'f1d3', 'g4d1', 'd3g6'];
/** The game up to move `to`; moves before `from` are already on the board. */
const game = (ctx: StageContext, from: number, to: number): ChessMove[] =>
  GAME.slice(0, to).map((move, i) => ({move, at: i + 1 < from ? -10 + i * 0.1 : ctx.cue(`m${i + 1}`)}));

const CHAMPION: CharacterLook = dress(OTIS, {
  name: 'Champion', skin: '#c68a63', skinShade: '#a66e4b', accessories: ['glasses', 'moustache'], accent: C.paper,
  coat: {color: '#6f8f7a', shade: '#5a7665', trim: '#e9dfc6'}, build: undefined,
});

/** A dark parlour with one lamp. `lamp` is its brightness. */
function parlour({world, clock}: StageContext, lamp: () => number, outside: Node[] = [], wall: Node[] = []) {
  world.layer(0.8,
    <Flat d={FULL} fill={'#232742'} />,
    ...[-450, -300, -150, 0, 150, 300, 450].map(x => <Flat d={`M${x},-1300V260`} stroke={'#1d2038'} lineWidth={8} />),
    <Rect x={-255} y={-470} width={300} height={360} fill={'#101a38'} clip>
      <Moon x={60} y={-70} radius={52} />
      {outside}
    </Rect>,
    <Flat d={'M-405,-650H-105V-290H-405ZM-255,-650V-290M-405,-470H-105'} stroke={'#4a3340'} lineWidth={20} lineJoin={'round'} />,
    ...wall,
    <Flat d={'M-900,270H900V1300H-900Z'} fill={'#191b30'} />,
  );
  world.layer(0.9,
    <Flat d={'M0,-1300V-745'} stroke={BLACK} lineWidth={8} />,
    <Flat d={'M-60,-650L-430,330H430L60,-650Z'} fill={'#ffd98a'} opacity={() => 0.17 * lamp() * (0.94 + 0.06 * Math.sin(clock() * 23))} />,
    <Ink d={'M-30,-745H30L86,-650H-86Z'} fill={'#5b3346'} />,
    <Flat d={ellipse(0, -648, 60, 14)} fill={'#ffe9b0'} opacity={() => 0.15 + 0.85 * lamp()} />,
  );
}

const Table = () => (
  <Node>
    <Ink d={'M-330,150H330L350,400H-350Z'} fill={'#4b2433'} />
    <Flat d={'M-200,160L-214,396M-70,160L-74,396M70,160L74,396M200,160L214,396'} stroke={'#3a1a28'} lineWidth={12} lineCap={'round'} />
    <Ink d={roundRect(-370, 116, 740, 42, 14)} fill={'#7b4a32'} />
    <Ink d={roundRect(-190, 92, 380, 26, 6)} fill={'#d8cfae'} />
    {(['r', 'n', 'k', 'p'] as const).map((kind, i) => <ChessPiece kind={kind} white={false} scale={0.72} x={-160 + i * 44} y={64} />)}
    {(['p', 'q', 'n', 'r'] as const).map((kind, i) => <ChessPiece kind={kind} scale={0.72} x={34 + i * 44} y={64} />)}
  </Node>
) as Node;

const hook: Stage = function* ({clock, world, overlay, at, duration}) {
  const eyes = createSignal(0);
  world.layer(0, <Sky mood={'blood'} />);
  world.layer(0.7, <Whistler time={clock} tint={BLACK} x={0} y={1560} scale={2.05} eyes={eyes} />);
  world.layer(1.2,
    ...([['r', -420, 1.9], ['n', -215, 2.2], ['b', 215, 2.2], ['r', 420, 1.9]] as const).map(([kind, x, s]) => <ChessPiece kind={kind} white={false} x={x} y={215} scale={s} />),
    <ChessPiece kind={'k'} y={170} scale={2.9} />,
  );
  overlay.add(<Vignette />);
  yield* all(
    world.moveTo({zoom: 1.16, y: -60}, duration - 0.2, easeInOutSine),
    chain(waitFor(0.35), eyes(1, 0.5), at('locks', -0.05), eyes(2, 0.12), eyes(1.6, 0.4)),
    waitFor(duration - 0.1),
  );
};

const night: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const champion = new Character({look: CHAMPION, clock, x: -175, y: FLOOR + 20, seed: 4});
  const passing = createSignal(330);
  const creep = createSignal(0);
  const lamp = createSignal(1);
  const dogX = createSignal(345);
  const bark = createSignal(0);
  const flee = createSignal(0);
  parlour(ctx, lamp,
    [<Whistler time={clock} tint={BLACK} x={passing} y={215} scale={0.34} walk={1} /> as Node],
    [<Whistler time={clock} tint={'#090a18'} x={() => lerp(620, 250, creep())} y={360} scale={() => lerp(0.9, 1.22, creep())} opacity={() => 0.85 * Math.min(1, creep() * 1.6)} eyes={0} /> as Node]);
  world.layer(1, champion.node, <Table />, <Dog time={() => clock() * (1 + flee())} bark={bark} x={dogX} y={() => FLOOR + 110 - 40 * flee() * Math.abs(Math.sin(clock() * 16))} scale={[-0.8, 0.8]} />);
  overlay.add([
    <Vignette />,
    <Node x={-90} y={-330} scale={() => pop(progress(clock(), cue('undefeated') - 0.05, cue('undefeated') + 0.25)) * (1 - progress(clock(), cue('then') - 0.3, cue('then')))}><Label text={'undefeated'} color={C.mustard} size={60} /></Node>,
    <Node x={300} y={90} scale={() => pop(progress(clock(), cue('dog') - 0.05, cue('dog') + 0.25)) * (1 - progress(clock(), cue('then') - 0.3, cue('then')))}><Label text={'0 – 1'} size={54} /></Node>,
  ]);

  yield* all(
    world.moveTo({zoom: 1.1, y: -40}, duration - 0.2, easeInOutSine),
    chain(at('dog', 0.05), bark(1, 0.09), bark(0, 0.15)),
    chain(at('Phew', -0.5), all(flee(1, 0.1), dogX(-900, 1, easeInQuad))),
    chain(at('then', -0.2), passing(-330, 3.4, linear)),
    (function* () {
      yield* all(champion.look(0.4, 0.8, 0.4), champion.express('thinking', 0.2), champion.pose('think', 0.4));
      yield* at('whistle1', 0.15);
      yield* all(champion.look(-0.9, -0.3, 0.4), champion.express('curious', 0.3), champion.pose('rest', 0.4));
      yield* at('Phew', -0.1);
      yield* all(champion.look(0, 0, 0.6), champion.express('happy', 0.4));
    })(),
    chain(waitFor(cue('far')), all(creep(1, duration - cue('far') - 0.2, easeInOutSine), lamp(0.55, 1.6))),
    waitFor(duration - 0.1),
  );
};

const seat: Stage = function* (ctx) {
  const {clock, world, overlay, at, duration} = ctx;
  const champion = new Character({look: CHAMPION, clock, x: -235, y: FLOOR + 20, seed: 4});
  const lamp = createSignal(0);
  const dark = createSignal(1);
  const eyes = createSignal(1);
  parlour(ctx, lamp, [], [<Whistler time={clock} tint={'#090a18'} x={330} y={420} scale={1.5} opacity={0.6} eyes={0} /> as Node]);
  world.layer(0.97, <WhistlerInGloom time={clock} x={215} y={FLOOR + 70} scale={1.08} eyes={eyes} />);
  world.layer(1, champion.node, <Table />);
  overlay.add([<Flat d={FULL} fill={BLACK} opacity={dark} />, <Vignette />]);

  yield* all(
    (function* () {
      yield* waitFor(0.35);
      lamp(0.9);
      yield* all(dark(0, 0.08), champion.look(0.8, -0.7, 0.15), champion.react('surprised', 30), champion.shiver(1, 0.2));
      dark(0.75);
      yield* waitFor(0.07);
      yield* dark(0, 0.1);
      yield* at('Not', 0.15);
      yield* all(world.moveTo({x: 190, y: -470, zoom: 1.75}, 1.2, easeInOutCubic), eyes(1.8, 1.1), lamp(0.6, 1));
    })(),
    waitFor(duration - 0.1),
  );
};

/** The board with the ghost leaning over it. */
function table({world, clock}: StageContext, moves: ChessMove[], options: {eyes: () => number; toppled?: () => number; glow?: string}) {
  world.layer(0, <Sky mood={'blood'} />);
  world.layer(0.6, <Whistler time={clock} tint={BLACK} x={0} y={820} scale={1.72} eyes={options.eyes} />);
  world.layer(1, <Flat d={'M-900,300H900V1400H-900Z'} fill={'#120c1c'} />, <ChessBoard time={clock} moves={moves} y={-60} size={800} toppled={options.toppled} glow={options.glow} />);
}

/** The shadow of his hand, reaching over the board. */
const Hand = ({x, y, opacity, reach}: {x: () => number; y: () => number; opacity: () => number; reach: () => number}) => (
  <Node x={x} y={y} rotation={118} opacity={opacity} scale={() => 3.6 - 0.5 * reach()}>
    <Flat d={'M-420,-26L-12,-17C6,-26 20,-26 32,-22L78,-31Q90,-28 80,-19L48,-11L92,-10Q102,-4 92,2L48,5L80,16Q86,26 74,26L30,20C12,25 -6,18 -12,14L-420,30Z'} fill={BLACK} />
  </Node>
) as Node;

const opening: Stage = function* (ctx) {
  const {world, overlay, at, duration} = ctx;
  const eyes = createSignal(1);
  table(ctx, game(ctx, 1, 10), {eyes});
  overlay.add(<Vignette strength={0.75} />);
  yield* all(
    world.moveTo({zoom: 1.05, y: -20}, duration - 0.2, easeInOutSine),
    chain(at('El', 0.2), all(world.moveTo({y: -300, zoom: 1.35}, 1, easeInOutCubic), eyes(1.8, 0.8))),
    waitFor(duration - 0.1),
  );
};

const gambit: Stage = function* (ctx) {
  const {clock, world, overlay, lines, at, cue, duration} = ctx;
  const reach = createSignal(0);
  const flash = createSignal(0);
  const eyes = createSignal(1.2);
  table(ctx, game(ctx, 11, 12), {eyes, glow: '#8dff6a'});
  overlay.add([
    <Vignette strength={0.8} />,
    <Hand x={() => lerp(700, 330, reach())} y={() => lerp(-900, -420, reach())} reach={reach} opacity={() => 0.72 * Math.min(1, reach() * 2)} />,
    <Flat d={FULL} fill={'#8dff6a'} opacity={flash} />,
    <Title y={470} size={140} clock={clock} words={lines[1].words.slice(1)} text={'*Alien Gambit*'} />,
  ]);
  world.frame({y: -40, zoom: 1.05});
  yield* all(
    chain(waitFor(0.2), reach(1, cue('m11') - 0.25, easeInOutCubic), waitFor(0.35), reach(0, 0.9, easeInCubic)),
    chain(at('m11', 0.2), flash(0.55, 0.05), flash(0, 0.6)),
    chain(at('m11', 0.2), all(eyes(2, 0.15), world.moveTo({x: 40, y: -110, zoom: 1.13}, 0.35, easeOutCubic)), world.moveTo({x: 0, y: -40, zoom: 1.05}, 1.4)),
    waitFor(duration - 0.1),
  );
};

const hunt: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const eyes = createSignal(1.2);
  const toppled = createSignal(0);
  const red = createSignal(0);
  table(ctx, game(ctx, 13, 19), {eyes, toppled, glow: '#8dff6a'});
  world.layer(1, <Node x={-50} y={165} rotation={() => -5 + 4 * Math.sin(clock() * 7)} scale={() => pop(progress(clock(), cue('free') - 0.05, cue('free') + 0.25)) * (1 - progress(clock(), cue('m18') + 0.1, cue('m18') + 0.3))}><Label text={'free queen!'} color={C.mustard} size={62} /></Node>);
  overlay.add([<Vignette strength={0.8} />, <Flat d={FULL} fill={'#c9182b'} opacity={red} />]);
  world.frame({y: -40, zoom: 1.05});
  yield* all(
    chain(at('Oh', -0.2), all(eyes(2, 0.6), world.moveTo({x: 40, y: -50, zoom: 1.06}, 1.1))),
    chain(at('m19', 0.25), red(0.5, 0.06), red(0.12, 0.7)),
    chain(at('Checkmate', 0.1), toppled(1, 0.55, easeInQuad)),
    waitFor(duration - 0.1),
  );
};

const everyone: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const rise = createSignal(0);
  const eyes = createSignal(1.2);
  const players: [string, Partial<CharacterLook>][] = [
    ['next guy', {skin: '#e9b48e', skinShade: '#cf9670', hair: {style: 'short', color: '#7a4a2e'}, coat: {color: '#5c86a8', shade: '#4c7190', trim: C.paper}, accessories: []}],
    ['the priest', {skin: '#8d5a3f', skinShade: '#74452f', hair: {style: 'bald', color: '#2b2036'}, coat: {color: '#34344c', shade: '#292940', trim: C.paper}, accessories: ['glasses']}],
    ['his lawyer', {skin: '#f0c6a4', skinShade: '#d8a883', hair: {style: 'short', color: '#2b2036'}, coat: {color: '#7a6a9c', shade: '#675886', trim: C.paper}, accessories: ['tie', 'moustache'], accent: C.coral}],
  ];
  world.layer(0, <Sky mood={'blood'} />);
  world.layer(0.5, <Whistler time={clock} tint={BLACK} x={0} y={() => lerp(900, 640, rise())} scale={1.45} eyes={eyes} />);
  world.layer(1, <Flat d={'M-900,300H900V1300H-900Z'} fill={'#120c1c'} />);
  players.forEach(([name, look], i) => {
    const x = -300 + i * 300;
    const player = new Character({look: dress(CHAMPION, look), clock, x, y: FLOOR + 20, scale: 0.72, seed: i});
    const alive = () => 1 - progress(clock(), cue(`l${i + 1}`), cue(`l${i + 1}`) + 0.12);
    player.face.smile(-0.5);
    player.gaze([0, -1]);
    player.shiver(0.7);
    world.layer(1,
      <Flat d={`M${x - 30},-900L${x - 125},${FLOOR + 30}H${x + 125}L${x + 30},-900Z`} fill={'#ffd98a'} opacity={() => 0.2 * alive()} />,
      <Node opacity={alive}>{player.node}<Label text={name} size={46} x={x} y={-215} /></Node>,
      <Node x={x} y={FLOOR - 10} rotation={84} opacity={() => 0.75 * (1 - alive())}><ChessPiece kind={'k'} white={false} scale={1.5} /></Node>,
    );
  });
  const screen = () => progress(clock(), cue('spoken') - 0.35, cue('spoken') - 0.25);
  overlay.add([
    <Vignette strength={0.8} />,
    <Node y={-60} scale={() => pop(progress(clock(), cue('computer') - 0.1, cue('computer') + 0.3))}>
      <Ink d={roundRect(-330, -230, 660, 430, 30)} fill={'#3b3d52'} />
      <Ink d={'M-390,205H390L430,262H-430Z'} fill={'#5a5d78'} />
      <Flat d={roundRect(-300, -200, 600, 370, 14)} fill={() => (screen() > 0.5 ? BLACK : '#12303a')} />
      <Node opacity={() => 1 - screen()}>
        <Txt text={'ALIEN GAMBIT'} y={-100} fontFamily={FONT} fontWeight={800} fontSize={66} fill={'#8dff6a'} />
        <Txt text={'?!'} y={0} fontFamily={FONT} fontWeight={800} fontSize={130} fill={C.mustard} />
        <Txt text={'UNSOUND'} y={108} fontFamily={FONT} fontWeight={800} fontSize={72} fill={C.coral} opacity={() => progress(clock(), cue('unsound') - 0.05, cue('unsound') + 0.05)} />
      </Node>
      <Rect y={-15} width={600} height={370} radius={14} clip opacity={() => progress(clock(), cue('spoken') - 0.05, cue('spoken') + 0.15)}>
        <Whistler time={clock} tint={'#141a2c'} y={2600} scale={2.95} eyes={1.5} />
      </Rect>
    </Node>,
  ]);
  yield* all(
    rise(1, 6, easeInOutSine),
    chain(at('l3'), eyes(2, 0.3)),
    world.moveTo({zoom: 1.08, y: -20}, 6.5, easeInOutSine),
    waitFor(duration - 0.1),
  );
};

const end: Stage = function* (ctx) {
  const {clock, world, overlay, at, duration} = ctx;
  const eyes = createSignal(0);
  const toppled = createSignal(0);
  const near = createSignal(0);
  const dark = createSignal(0);
  const houseX = createSignal(-900);
  world.layer(0, <Flat d={FULL} fill={'#0a0b18'} />);
  // Shadows that may or may not be him.
  world.layer(0.5, ...[0, 1, 2].map(i => (
    <Whistler time={() => clock() + i * 3} tint={'#10122a'} x={[-380, 400, 20][i] } y={300 + 40 * i} scale={0.9 + 0.12 * hash(i, 3)} eyes={0} opacity={() => progress(clock(), 1 + i * 1.3, 2.6 + i * 1.3) * (1 - near())} />
  )));
  world.layer(1, <Whistler time={clock} tint={BLACK} x={0} y={() => lerp(330, 3900, near())} scale={() => lerp(0.95, 5, near())} eyes={eyes} opacity={() => Math.min(1, eyes() * 3)} />);
  world.layer(1,
    <Flat d={'M-90,-1300L-330,330H330L90,-1300Z'} fill={'#ffd98a'} opacity={() => 0.13 * (1 - near()) * (0.9 + 0.1 * Math.sin(clock() * 19))} />,
    <Flat d={ellipse(0, 336, 330, 60)} fill={'#ffd98a26'} opacity={() => 1 - near()} />,
    <Node x={() => 60 * toppled()} y={() => 180 + 120 * toppled() + 4 * wobble(clock())} rotation={() => 86 * toppled()} opacity={() => 1 - near()}><ChessPiece kind={'k'} white={false} scale={3} /></Node>,
    <House lit x={houseX} y={() => FLOOR + 40 - 34 * Math.abs(Math.sin(clock() * 13))} rotation={() => 7 * Math.sin(clock() * 13)} width={210} outlined />,
  );
  overlay.add([<Vignette />, <Flat d={FULL} fill={'#000000'} opacity={dark} />]);
  yield* all(
    world.moveTo({zoom: 1.08}, 6, easeInOutSine),
    chain(at('whistle1', 0.4), eyes(1, 0.5)),
    chain(at('Resign', 0.05), toppled(1, 0.5, easeInQuad)),
    chain(at('move', -0.1), houseX(900, 1.1, linear)),
    chain(at('lunge'), all(near(1, 0.45, easeInCubic), eyes(2, 0.4)), waitFor(0.65), dark(1, 0.05)),
    waitFor(duration - 0.1),
  );
};

export const stages: Record<string, Stage> = {hook, night, seat, opening, gambit, hunt, everyone, end};
