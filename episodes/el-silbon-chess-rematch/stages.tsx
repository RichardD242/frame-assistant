import {Node, Rect, Txt} from '@motion-canvas/2d';
import {
  all, chain, createSignal, delay, easeInCubic, easeInOutCubic, easeInOutSine, easeInQuad, easeOutBack, easeOutCubic,
  linear, SimpleSignal, waitFor,
} from '@motion-canvas/core';
import {
  Actor, blob, C, Character, CharacterLook, ChessBoard, ChessMove, ChessPiece, Dog, dress, ellipse, Flat, FONT, Gesture, Hills, House, Ink,
  Label, lerp, Moon, OTIS, pop, progress, roundRect, Sky, Stage, StageContext, Stars, Whistler, wobble,
} from 'frame-assistant';

const FLOOR = 330;
const FULL = 'M-1300,-1500H1300V1500H-1300Z';
const LIME = '#a5f26b';

/** m1..m19 are the beats in episode.ts. White, the ghost, plays the odd ones. */
const GAME = ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'g8f6', 'e4g5', 'h7h6', 'g5f7', 'e8f7', 'g1f3', 'c8g4', 'f3e5', 'f7e8', 'f1d3', 'g4d1', 'd3g6'];

const RAMON: CharacterLook = dress(OTIS, {
  name: 'Ramón', skin: '#d99a70', skinShade: '#b87750', accessories: ['glasses', 'moustache'], accent: C.paper,
  coat: {color: '#4fa08a', shade: '#3d8472', trim: '#fff1cf'}, trousers: '#5b4a6b', shoes: '#7a4236', build: undefined,
});
const CHEER: Gesture = {
  left: {hand: {x: 128, y: -262, z: 40}, elbow: {x: 1, y: 0.6, z: 0}, shape: 'open'},
  right: {hand: {x: 128, y: -286, z: 40}, elbow: {x: 1, y: 0.6, z: 0}, shape: 'open'},
};

/** Pops something up at one moment and away again at another. */
const between = (clock: () => number, from: number, to = Infinity) => () => pop(progress(clock(), from, from + 0.3)) * (1 - progress(clock(), to, to + 0.15));

/** Ramón's cosy parlour, with one lamp over the table. */
function parlour({world, clock}: StageContext, outside: Node[] = []) {
  world.layer(0.8,
    <Flat d={FULL} fill={'#41518a'} />,
    ...[-660, -440, -220, 0, 220, 440, 660].map(x => <Flat d={`M${x - 55},-1500h110V260h-110Z`} fill={'#4a5b97'} />),
    <Rect x={-255} y={-440} width={290} height={350} fill={'#1d2b5c'} clip>
      <Moon x={70} y={-90} radius={44} />
      {outside}
    </Rect>,
    <Ink d={'M-410,-625H-100V-255H-410ZM-392,-607V-273H-118V-607Z'} fill={'#e9b46a'} />,
    <Flat d={'M-255,-610V-270M-392,-440H-118'} stroke={'#e9b46a'} lineWidth={14} />,
    <Ink d={roundRect(300, -470, 170, 130, 10)} fill={'#e9b46a'} />,
    <Flat d={roundRect(316, -454, 138, 98, 4)} fill={C.paper} />,
    <Txt text={'No. 1'} x={385} y={-402} fontFamily={FONT} fontWeight={800} fontSize={48} fill={C.coral} />,
    <Flat d={'M-1300,250H1300V1500H-1300Z'} fill={'#8a5a4c'} />,
    <Flat d={'M-1300,250H1300V276H-1300Z'} fill={'#6d443c'} />,
    ...[340, 440, 560, 700, 860].map(y => <Flat d={`M-1300,${y}H1300`} stroke={'#7b4e43'} lineWidth={7} />),
  );
  world.layer(0.95,
    <Flat d={'M150,-1500V-705'} stroke={C.ink} lineWidth={8} />,
    <Flat d={'M95,-615L-250,340H610L225,-615Z'} fill={'#ffe2a0'} opacity={() => 0.16 + 0.015 * Math.sin(clock() * 9)} />,
    <Ink d={'M120,-705H180L246,-610H54Z'} fill={C.coral} />,
    <Flat d={ellipse(150, -606, 70, 13)} fill={'#fff1c4'} />,
  );
}

const Table = (props: {x?: number; pieces?: boolean}) => (
  <Node x={props.x ?? 0} y={-4}>
    <Ink d={'M-290,130H-240L-256,400H-296ZM290,130H240L256,400H296Z'} fill={'#a8643f'} />
    <Ink d={roundRect(-340, 112, 680, 44, 16)} fill={'#c98250'} />
    <Ink d={roundRect(-190, 88, 380, 26, 6)} fill={C.paper} />
    {(['r', 'n', 'k', 'p'] as const).map((kind, i) => <ChessPiece kind={kind} white={false} scale={0.8} x={-160 + i * 46} y={56} />)}
    {(['p', 'q', 'n', 'r'] as const).map((kind, i) => <ChessPiece kind={kind} scale={0.8} x={24 + i * 46} y={56} />)}
  </Node>
) as Node;

const hook: Stage = function* ({clock, world, at, cue, duration}) {
  const x = createSignal(-560);
  const walk = createSignal(1);
  const tip = createSignal(0);
  const eyes = createSignal(1);
  const fall = createSignal(0);
  world.layer(0, <Sky mood={'midnight'} />, <Stars />, <Moon x={270} y={-560} radius={90} />);
  world.layer(0.5, <Hills y={170} rough={70} color={'#2f4a78'} />, <House x={-380} y={215} lit scale={0.9} />, <House x={-190} y={225} lit scale={0.7} />, <House x={400} y={215} lit scale={0.85} />);
  world.layer(1, <Hills y={300} rough={10} color={'#3f6b62'} />, <Whistler time={() => clock() * 2.2} x={x} y={350} scale={0.98} walk={walk} tip={tip} eyes={eyes} />, <Table x={130} />,
    <Node x={() => 130 + 210 * fall()} y={() => 30 - 120 * Math.sin(Math.PI * Math.min(1, fall())) + 260 * fall() ** 2} rotation={() => 250 * fall()} scale={() => 1.9 * between(clock, cue('chess') - 0.1)()}><ChessPiece kind={'k'} white={false} /></Node>);
  world.frame({y: -30, zoom: 1.02});
  yield* all(
    x(-120, 1.5, easeInOutSine),
    delay(1.2, walk(0, 0.4)),
    chain(at('chess', -0.35), all(world.moveTo({x: 0, y: -110, zoom: 1.12}, 0.8, easeInOutCubic), tip(1, 0.4, easeInOutCubic)), waitFor(0.5), tip(0, 0.5)),
    chain(at('nobody', 0.1), all(eyes(1.8, 0.3), fall(1, 0.8, easeInQuad))),
    waitFor(duration - 0.1),
  );
};

const night: Stage = function* (ctx) {
  const {clock, world, voice, mouth, at, cue, duration} = ctx;
  const ramon = new Actor({look: RAMON, clock, voice, mouth, x: -620, y: FLOOR, scale: 1.12, facing: 'right', seed: 4});
  ramon.speaks(0);
  const passing = createSignal(330);
  const bark = createSignal(0);
  const sneak = createSignal(-1000);
  const sneaking = createSignal(1);
  parlour(ctx, [<Whistler time={() => clock() * 2} tint={'#0d1636'} x={passing} y={215} scale={0.34} walk={1} /> as Node]);
  world.layer(1,
    <Whistler time={() => clock() * 1.6} x={sneak} y={FLOOR + 20} scale={0.9} walk={sneaking} eyes={1.4} opacity={() => (clock() > cue('small') - 0.05 ? 1 : 0)} />,
    ramon.node, <Table x={250} />,
    <Dog time={clock} bark={bark} x={270} y={FLOOR + 48} scale={[-0.85, 0.85]} />,
    <Node x={260} y={-60} scale={between(clock, cue('everybody') - 0.05, cue('whistle1') - 0.4)}><Label text={'village champ'} color={C.mustard} size={54} /></Node>,
    <Node x={300} y={195} scale={between(clock, cue('dog') - 0.05, cue('whistle1') - 0.4)}><Label text={'0 – 1'} size={50} /></Node>,
  );
  world.frame({y: -20, zoom: 1.02});

  yield* all(
    (function* () {
      yield* ramon.walkTo(-215, {length: 88, beat: 0.29});
      yield* at('everybody', -0.1);
      yield* all(ramon.turnTo('threeQuarterRight', 0.5), ramon.express('happy'), ramon.gesture('offer'));
      yield* at('dog', -0.15);
      yield* all(ramon.look(0.8, 0.8), ramon.accent(0.8));
      yield* at('whistle1', 0.2);
      yield* all(ramon.turnTo('front', 0.5), ramon.gesture('ponder', 0.5), ramon.express('curious'));
      yield* ramon.look(-0.8, -0.6);
      yield* at('cool', -0.55);
      ramon.speaks(1);
      yield* all(ramon.look(0, 0), ramon.express('happy'), ramon.gesture('explain', 0.45));
      yield* ramon.accent();
      yield* at('yeah', -0.1);
      ramon.speaks(0);
      yield* all(ramon.turnTo('threeQuarterRight', 0.6), ramon.gesture('rest'), ramon.look(0.4, 0.5));
    })(),
    chain(at('dog', 0.1), bark(1, 0.09), bark(0, 0.15), bark(1, 0.09), bark(0, 0.15)),
    chain(at('whistle1', -0.2), passing(-330, 2.6, linear)),
    chain(at('small'), sneak(-440, Math.max(0.5, cue('behind') - cue('small')), easeInOutSine), sneaking(0, 0.25)),
    chain(at('small'), world.moveTo({x: -170, y: -90, zoom: 1.2}, Math.max(0.5, cue('behind') - cue('small')), easeInOutSine)),
    waitFor(duration - 0.1),
  );
};

const seat: Stage = function* (ctx) {
  const {clock, world, voice, mouth, at, duration} = ctx;
  const ramon = new Actor({look: RAMON, clock, voice, mouth, x: -40, y: FLOOR, scale: 1.12, facing: 'threeQuarterRight', seed: 4});
  ramon.speaks(0);
  const tip = createSignal(0);
  const eyes = createSignal(1);
  parlour(ctx);
  world.layer(1, <Whistler time={clock} x={-290} y={FLOOR + 20} scale={0.9} eyes={eyes} tip={tip} />, ramon.node, <Table x={430} />);
  world.frame({x: -150, y: -330, zoom: 1.42});
  yield* all(
    (function* () {
      yield* waitFor(0.2);
      yield* all(ramon.turnTo('threeQuarterLeft', 0.4), ramon.look(-0.8, -0.8, 0.3));
      yield* ramon.react('surprised', 34);
      ramon.speaks(1);
      yield* at('hey', -0.05);
      yield* all(ramon.accent(0.7), ramon.express('worried', 0.4), ramon.gesture('explain', 0.4));
    })(),
    chain(at('hey', 0.2), all(tip(1, 0.35, easeInOutCubic), eyes(1.6, 0.2))),
    waitFor(duration - 0.1),
  );
};

/** One of the two face cams over the board. `focus` 0..1 brings it to the front. */
interface Cam {
  node: Node;
  focus: SimpleSignal<number>;
}

function cam(x: number, name: string, color: string, back: string, who: Node): Cam {
  const focus = createSignal(0);
  return {
    focus,
    node: (
      <Node x={() => x * (1 - focus())} y={() => lerp(-575, -110, focus())} scale={() => lerp(1, 2.05, focus())} zIndex={() => (focus() > 0.01 ? 2 : 0)}>
        <Ink d={roundRect(-203, -148, 406, 296, 30)} fill={back} />
        <Rect width={394} height={284} radius={24} fill={back} clip>
          <Flat d={ellipse(0, 20, 170)} fill={'#ffffff1c'} />
          {who}
        </Rect>
        <Label text={name} color={color} size={34} x={-100} y={132} />
      </Node>
    ) as Node,
  };
}

/** The game as a stream: the board, with both players on camera. */
function stream(ctx: StageContext, from: number, to: number, toppled?: () => number) {
  const {clock, world, voice, mouth, cue, overlay} = ctx;
  const eyes = createSignal(1);
  const tip = createSignal(0);
  const ramon = new Actor({look: RAMON, clock, voice, mouth, x: 0, y: 420, scale: 0.86, facing: 25, seed: 4});
  ramon.speaks(0);
  const moves: ChessMove[] = GAME.slice(0, to).map((move, i) => ({move, at: i + 1 < from ? -10 + i * 0.1 : cue(`m${i + 1}`)}));
  world.layer(0, <Flat d={FULL} fill={'#3a4a86'} />, <Node x={() => (clock() * 14) % 240} y={() => (clock() * 14) % 240}>
    {Array.from({length: 63}, (_, i) => <Flat d={'M-60,-60H60V60H-60Z'} x={((i % 7) - 3.5) * 240 + (Math.floor(i / 7) % 2) * 120} y={(Math.floor(i / 7) - 5) * 240} fill={'#42538f'} />)}
  </Node>);
  const board = (<Node />) as Node;
  board.add(<ChessBoard time={clock} moves={moves} size={736} light={'#f3e3c3'} dark={'#6fa08b'} glow={LIME} toppled={toppled} />);
  world.layer(1, <Node y={-8}>{board}</Node>);
  const his = cam(-212, 'Ramón', C.mustard, '#5e7fc0', ramon.node);
  const ghost = cam(212, 'El Silbón', LIME, '#5a4a86', <Whistler time={clock} x={0} y={585} scale={0.66} eyes={eyes} tip={tip} /> as Node);
  overlay.add([his.node, ghost.node]);
  return {ramon, eyes, tip, his, ghost, board};
}

const opening: Stage = function* (ctx) {
  const {at, duration} = ctx;
  const {ramon, eyes, ghost} = stream(ctx, 1, 10);
  yield* all(
    chain(waitFor(0.5), all(ramon.gesture('ponder', 0.5), ramon.look(0.2, 0.9))),
    chain(at('trousers', -0.1), all(ramon.express('happy'), ramon.look(0, 0), ramon.accent())),
    chain(at('staring', -0.45), all(ghost.focus(1, 0.5, easeInOutCubic), eyes(2, 0.8))),
    // He does blink. Once. Slowly.
    chain(at('blink', 0.35), eyes(0, 0.16), waitFor(0.08), eyes(2, 0.2)),
    waitFor(duration - 0.1),
  );
};

/** A small flying saucer, about 260 wide. */
const Saucer = ({time, ...props}: {time: () => number; x: () => number; y: () => number; rotation: () => number}): Node => (
  <Node {...props}>
    <Ink d={'M-62,-20C-62,-92 62,-92 62,-20Z'} fill={'#bfeaf2'} />
    <Flat d={ellipse(-16, -40, 7, 11) + ellipse(16, -40, 7, 11)} fill={C.ink} />
    <Ink d={blob([[0, -34], [84, -22], [130, 4], [70, 30], [0, 36], [-70, 30], [-130, 4], [-84, -22]])} fill={'#8d86b8'} />
    {[-76, -26, 26, 76].map((x, i) => <Flat d={ellipse(x, 6, 10)} fill={() => (Math.floor(time() * 5) % 2 === i % 2 ? LIME : C.mustard)} />)}
  </Node>
) as Node;

const gambit: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const {ramon, eyes, board} = stream(ctx, 11, 12);
  const jolt = createSignal(0);
  const fly = createSignal(0);
  board.position(() => [9 * jolt() * Math.sin(clock() * 70), 7 * jolt() * Math.cos(clock() * 61)]);
  const saucerX = () => lerp(-760, 138, fly());
  const saucerY = () => lerp(-420, -90, Math.sin((Math.min(1, fly()) * Math.PI) / 2)) + 10 * wobble(clock() * 2);
  overlay.add([
    <Node x={140} y={-110} rotation={-8} scale={between(clock, cue('yeets') + 0.15, cue('alien') - 0.5)}><Label text={'YEET!'} color={C.coral} ink={C.paper} size={92} /></Node>,
    <Flat d={() => `M${saucerX() - 40},${saucerY() + 20}L${saucerX() - 95},330H${saucerX() + 95}L${saucerX() + 40},${saucerY() + 20}Z`} fill={LIME} opacity={() => 0.42 * progress(fly(), 0.95, 1) * (0.85 + 0.15 * Math.sin(clock() * 18))} />,
    <Saucer time={clock} x={saucerX} y={saucerY} rotation={() => 6 * wobble(clock() * 1.7, 2) - 14 * (1 - fly())} />,
  ]);
  yield* all(
    chain(at('grabs', -0.1), eyes(1.8, 0.3)),
    chain(at('yeets', 0.2), all(jolt(1, 0.04).to(0, 0.5, easeOutCubic), ramon.react('surprised', 40), chain(world.moveTo({zoom: 1.04}, 0.15), world.moveTo({zoom: 1}, 0.5)))),
    chain(at('alien', -0.6), fly(1, 0.7, easeOutBack)),
    chain(at('yes', -0.1), all(ramon.express('worried'), ramon.look(0.1, 0.8))),
    waitFor(duration - 0.1),
  );
};

const hunt: Stage = function* (ctx) {
  const {clock, overlay, at, cue, duration} = ctx;
  const toppled = createSignal(0);
  const {ramon, eyes, tip, his, ghost} = stream(ctx, 13, 19, toppled);
  overlay.add([
    <Node x={150} y={-150} rotation={() => 5 * Math.sin(clock() * 12)} scale={between(clock, cue('jog') - 0.1, cue('hey') - 0.1)}><Label text={'jog jog jog'} size={56} /></Node>,
    <Node x={-46} y={205} rotation={() => 4 * Math.sin(clock() * 7)} scale={between(clock, cue('look') - 0.05, cue('m18') + 0.35)}><Label text={'free queen!'} color={C.mustard} size={72} /></Node>,
    <Node y={-20} rotation={-5} scale={between(clock, cue('checkmate') + 0.1)}><Label text={'checkmate'} color={C.coral} ink={C.paper} size={104} /></Node>,
  ]);
  ramon.face.smile(-0.3);
  yield* all(
    (function* () {
      yield* at('look', -0.1);
      yield* all(ramon.look(0.2, 0.9), ramon.express('curious'));
      yield* at('free', -0.05);
      ramon.speaks(1);
      yield* at('queen', 0.4);
      ramon.speaks(0);
      yield* all(ramon.turnTo('front', 0.4), ramon.express('happy'), ramon.look(0, 0), ramon.gesture(CHEER, 0.35));
      yield* ramon.react('happy', 34);
      yield* ramon.react('happy', 34);
      yield* at('buddy', 0.1);
      yield* all(ramon.gesture('rest', 0.4), ramon.express('curious'));
      yield* at('checkmate', 0.1);
      yield* all(ramon.express('worried', 0.2), ramon.look(0, 0.8));
    })(),
    chain(at('queen', 0.35), his.focus(1, 0.4, easeInOutCubic), at('oh', -0.35), his.focus(0, 0.3, easeInOutCubic)),
    chain(at('oh', -0.1), all(ghost.focus(1, 0.35, easeInOutCubic), eyes(1.9, 0.4)), at('that’s', -0.4), ghost.focus(0, 0.3, easeInOutCubic)),
    chain(at('checkmate', 0.15), all(toppled(1, 0.5, easeInQuad), tip(1, 0.5, easeInOutCubic))),
    waitFor(duration - 0.1),
  );
};

const everyone: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const eyes = createSignal(1);
  const lean = createSignal(0);
  const players: [string, string, Partial<CharacterLook>][] = [
    ['next guy', 'guy', {skin: '#e9b48e', skinShade: '#cf9670', hair: {style: 'short', color: '#7a4a2e'}, coat: {color: '#ef8a5b', shade: '#d6713f', trim: C.paper}, accessories: []}],
    ['the priest', 'priest', {skin: '#8d5a3f', skinShade: '#74452f', hair: {style: 'bald', color: '#2b2036'}, coat: {color: '#34344c', shade: '#292940', trim: C.paper}, accessories: ['glasses']}],
    ['his lawyer', 'lawyer', {skin: '#f0c6a4', skinShade: '#d8a883', hair: {style: 'short', color: '#2b2036'}, coat: {color: '#7a6a9c', shade: '#675886', trim: C.paper}, accessories: ['tie', 'moustache'], accent: C.coral}],
  ];
  world.layer(0, <Sky mood={'sunset'} />);
  world.layer(0.5, <Hills y={170} rough={70} color={'#8f5d7e'} />, <House x={-400} y={215} lit scale={0.9} />, <House x={410} y={215} lit scale={0.85} />);
  world.layer(0.8, <Whistler time={clock} x={0} y={() => lerp(560, 640, lean())} scale={() => lerp(1.15, 1.3, lean())} eyes={eyes} />);
  world.layer(1, <Hills y={300} rough={8} color={'#5e7f5a'} />);
  players.forEach(([name, word, look], i) => {
    const player = new Character({look: dress(RAMON, {...look, name}), clock, x: 0, y: 0, scale: 0.72, seed: i});
    const over = () => easeInQuad(progress(clock(), cue(word) + 0.12, cue(word) + 0.45));
    player.gaze([0, -0.7]);
    world.layer(1,
      <Node x={() => -290 + i * 290 + 60 * over()} y={FLOOR - 14} rotation={() => 88 * over()} opacity={() => 1 - progress(clock(), cue(word) + 0.62, cue(word) + 0.77)}>{player.node}</Node>,
      <Node x={-290 + i * 290} y={-225} scale={between(clock, cue(word) - 0.15, cue(word) + 0.5)}><Label text={name} size={46} /></Node>,
    );
  });
  const loves = () => progress(clock(), cue('now') - 0.05, cue('now') + 0.05);
  overlay.add(
    <Node y={() => lerp(1300, 40, easeOutBack(progress(clock(), cue('computer') + 0.05, cue('computer') + 0.4)))} rotation={() => 2.5 * lean() * (1 - loves()) * Math.sin(clock() * 38)}>
      <Ink d={roundRect(-330, -230, 660, 430, 30)} fill={'#565a7a'} />
      <Ink d={'M-390,205H390L430,262H-430Z'} fill={'#7b80a6'} />
      <Flat d={roundRect(-300, -200, 600, 370, 14)} fill={() => (loves() > 0.5 ? '#2f7a5c' : '#22345e')} />
      <Txt text={'ALIEN GAMBIT'} y={-120} fontFamily={FONT} fontWeight={800} fontSize={66} fill={C.paper} />
      <Node opacity={() => 1 - loves()}>
        <Txt text={'??'} y={-5} fontFamily={FONT} fontWeight={800} fontSize={130} fill={C.coral} />
        <Txt text={'very bad'} y={108} fontFamily={FONT} fontWeight={800} fontSize={64} fill={C.coral} opacity={() => progress(clock(), cue('bad') - 0.05, cue('bad') + 0.05)} />
      </Node>
      <Node opacity={loves} scale={() => 1 + 0.05 * Math.sin(clock() * 8)}>
        <Txt text={'!!'} y={-5} fontFamily={FONT} fontWeight={800} fontSize={130} fill={LIME} />
        <Txt text={'best move ever'} y={108} fontFamily={FONT} fontWeight={800} fontSize={64} fill={LIME} />
      </Node>
    </Node>,
  );
  yield* all(
    world.moveTo({zoom: 1.06, y: -20}, 5, easeInOutSine),
    chain(at('chat', -0.5), all(lean(1, 0.4, easeInOutCubic), eyes(2, 0.4)), at('now'), all(lean(0.3, 0.5), eyes(1, 0.4))),
    waitFor(duration - 0.1),
  );
};

const end: Stage = function* (ctx) {
  const {clock, world, voice, mouth, at, cue, duration} = ctx;
  const ramon = new Actor({look: RAMON, clock, voice, mouth, x: -270, y: FLOOR, scale: 0.92, facing: 'front', seed: 4});
  ramon.speaks(0);
  const run = createSignal(0);
  const ghostX = createSignal(-1000);
  const walk = createSignal(1);
  const tip = createSignal(0);
  const hop = () => run() > 0 && run() < 1 ? Math.abs(Math.sin(clock() * 14)) : 0;
  world.layer(0, <Sky mood={'midnight'} />, <Stars />, <Moon x={-260} y={-560} radius={90} />);
  world.layer(0.5, <Hills y={170} rough={70} color={'#2f4a78'} />);
  world.layer(1, <Hills y={296} rough={8} color={'#3f6b62'} />, <Flat d={'M-1300,304C-600,290 500,294 1300,310V376C500,390 -500,384 -1300,370Z'} fill={'#c9ab7c'} />);
  world.layer(1,
    <Node x={() => 300 + 900 * run()} y={() => 310 - 46 * hop()} rotation={() => 8 * hop() * Math.sin(clock() * 14)}>
      <Flat d={() => `M-70,-6V${20 + 46 * hop()}M70,-6V${66 - 46 * hop()}`} stroke={C.ink} lineWidth={16} lineCap={'round'} opacity={() => (run() > 0 ? 1 : 0)} />
      <House lit width={210} scale={1.55} outlined />
    </Node>,
    <Whistler time={() => clock() * 2.2} x={ghostX} y={FLOOR + 20} scale={0.84} walk={walk} tip={tip} eyes={1.2} />,
    ramon.node,
    <Node x={-150} y={-640} rotation={-4} scale={between(clock, cue('move') + 2.1)}><Label text={'rematch?'} color={LIME} size={84} /></Node>,
  );
  world.frame({y: -30, zoom: 1.02});
  yield* all(
    (function* () {
      yield* at('resign', -0.2);
      yield* all(ramon.gesture('explain', 0.4), ramon.accent());
      yield* at('game', -0.2);
      yield* all(ramon.gesture('offer', 0.35, true), ramon.express('happy'));
      yield* waitFor(0.15);
      yield* ramon.gesture('rest', 0.3);
      yield* ramon.walkTo(-20, {length: 84, beat: 0.27});
      yield* at('move', 0.2);
      yield* ramon.react('surprised', 40);
      yield* all(ramon.turnTo('front', 0.45), ramon.express('worried'), ramon.gesture('explain', 0.45));
      yield* at('move', 2.2);
      yield* all(ramon.turnTo('threeQuarterLeft', 0.4), ramon.gesture('rest', 0.35), ramon.look(-0.6, -1));
      yield* ramon.express('surprised', 0.2);
    })(),
    chain(at('move', 0.05), run(1, 1.3, easeInCubic)),
    chain(at('move', 0.6), ghostX(-250, 1.3, easeInOutSine), walk(0, 0.25), tip(1, 0.35, easeInOutCubic)),
    waitFor(duration - 0.1),
  );
};

export const stages: Record<string, Stage> = {hook, night, seat, opening, gambit, hunt, everyone, end};
