import {Node, Rect} from '@motion-canvas/2d';
import {
  all, chain, createSignal, easeInCubic, easeInOutCubic, easeInOutSine, easeOutBack, easeOutCubic, linear,
  waitFor,
} from '@motion-canvas/core';
import {
  Airliner, Bone, C, Character, CharacterLook, ellipse, Flat, hash, Ink, Label, lerp, pop, progress, roundRect, Sky, Stage,
  StageContext, Title, Vignette, Whistler, WhistlerInGloom, wobble,
} from 'frame-assistant';

const FLOOR = 330;
const BLACK = '#05060f';
const FULL = 'M-900,-1300H900V1300H-900Z';

/** A generic cartoon streamer, on purpose: this is a joke about a meme, not a portrait. */
const STREAMER: CharacterLook = {
  name: 'Clavicular',
  skin: '#f0c6a4', skinShade: '#d8a883',
  hair: {style: 'short', color: '#8a5a34'},
  coat: {color: '#4b5170', shade: '#3e435f', trim: '#c9c3e6'},
  trousers: '#2b2f45', shoes: '#f1e7d2',
  accessories: [], accent: C.coral,
  build: {width: 1.12},
};

const RING = {x: 235, y: -300, r: 150};

/** The streaming room. `power` is how much of the lighting still works. */
function studio({world, clock}: StageContext, power: () => number, wall: Node[] = []) {
  world.layer(0.8,
    <Flat d={FULL} fill={'#1b1836'} />,
    <Flat d={'M-900,-760H900V-744H-900Z'} fill={'#ff5fb0'} opacity={() => 0.15 + 0.85 * power()} />,
    <Flat d={'M-900,-900H900V-600H-900Z'} fill={'#ff5fb0'} opacity={() => 0.13 * power()} />,
    <Ink d={roundRect(-455, -560, 250, 200, 14)} fill={'#2b2752'} />,
    ...[0, 1, 2].map(i => <Ink d={ellipse(-395 + i * 68, -420, 22)} fill={['#f6b73c', '#2a9d8f', '#f0624d'][i]} w={5} />),
    ...wall,
    <Flat d={'M-900,270H900V1300H-900Z'} fill={'#13112a'} />,
  );
  world.layer(0.95,
    <Flat d={`M${RING.x},${RING.y + RING.r}V${FLOOR + 20}M${RING.x - 80},${FLOOR + 40}L${RING.x},${FLOOR - 60}L${RING.x + 80},${FLOOR + 40}`} stroke={BLACK} lineWidth={16} lineCap={'round'} />,
    <Flat d={ellipse(RING.x, RING.y, RING.r + 70)} fill={'#fff1cf'} opacity={() => 0.13 * power() * (0.95 + 0.05 * Math.sin(clock() * 20))} />,
    <Flat d={ellipse(RING.x, RING.y, RING.r)} stroke={C.ink} lineWidth={52} />,
    <Flat d={ellipse(RING.x, RING.y, RING.r)} stroke={'#fff8ea'} lineWidth={36} opacity={() => 0.12 + 0.88 * power()} />,
  );
}

const Live = ({on}: {on: () => number}) => (
  <Node x={-300} y={-690}>
    <Node opacity={on}><Label text={'● LIVE'} color={C.coral} ink={C.white} size={62} /></Node>
    <Node opacity={() => 1 - on()}><Label text={'OFFLINE'} color={'#5a5d78'} ink={C.white} size={62} /></Node>
  </Node>
) as Node;

const live: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const him = new Character({look: STREAMER, clock, x: -130, y: FLOOR, seed: 2});
  const power = createSignal(1);
  const creep = createSignal(0);
  studio(ctx, power, [<Whistler time={clock} tint={'#07071a'} x={() => lerp(760, 300, creep())} y={390} scale={1.25} eyes={() => Math.max(0, creep() * 4 - 3)} opacity={() => 0.9 * Math.min(1, creep() * 2)} /> as Node]);
  world.layer(1, him.node);
  const quiet = () => 1 - progress(clock(), cue('chat') - 0.1, cue('chat') + 0.25);
  const chat = ['jaw: 11/10', 'W face', 'he’s so back', 'mog check??'];
  overlay.add([
    <Vignette strength={0.7} />,
    <Live on={() => 1} />,
    ...chat.map((text, i) => (
      <Node x={[250, 285, 230, 270][i]} y={() => -30 + i * 88 - 10 * clock()} scale={() => pop(progress(clock(), 0.9 + i * 0.75, 1.2 + i * 0.75)) * quiet()}>
        <Label text={text} size={42} color={[C.paper, C.mustard, '#bfe6f7', C.paper][i]} />
      </Node>
    )),
    <Node x={235} y={180} scale={() => pop(progress(clock(), cue('quiet') + 0.2, cue('quiet') + 0.5))}><Label text={'bro. behind you'} size={46} /></Node>,
  ]);
  him.speaks(0);
  yield* all(
    world.moveTo({zoom: 1.07, y: -20}, duration - 0.2, easeInOutSine),
    chain(at('chat', -0.2), all(creep(1, duration - cue('chat') - 0.1, easeInOutSine), power(0.55, 1.5))),
    (function* () {
      yield* all(him.express('neutral', 0.1), him.pose('think', 0.4), him.look(0.8, -0.5, 0.4));
      yield* at('measuring', -0.1);
      yield* him.look(-0.7, -0.4, 0.4);
      yield* waitFor(0.5);
      yield* him.look(0.8, -0.4, 0.4);
      yield* at('great', -0.1);
      yield* all(him.look(0, 0, 0.3), him.express('happy', 0.2), him.pose('cheer', 0.35));
      yield* at('chat');
      yield* all(him.pose('rest', 0.4), him.express('curious', 0.4), him.look(0.7, 0.3, 0.4));
    })(),
    waitFor(duration - 0.1),
  );
};

const whistle: Stage = function* (ctx) {
  const {clock, world, overlay, at, duration} = ctx;
  const him = new Character({look: STREAMER, clock, x: -150, y: FLOOR, seed: 2});
  const power = createSignal(0.55);
  const dark = createSignal(0);
  const there = createSignal(0);
  const eyes = createSignal(1);
  studio(ctx, power);
  world.layer(0.9, <WhistlerInGloom time={clock} x={190} y={FLOOR + 60} scale={1.18} opacity={there} eyes={eyes} />);
  world.layer(1, him.node);
  overlay.add([<Vignette strength={0.8} />, <Flat d={FULL} fill={BLACK} opacity={dark} />, <Live on={() => 1} />]);
  yield* all(
    world.moveTo({zoom: 1.08, y: -20}, 4.6, easeInOutSine),
    (function* () {
      yield* all(him.express('curious', 0.1), him.look(-0.8, -0.2, 0.4));
      yield* at('So', 0.1);
      yield* all(him.express('worried', 0.3), him.look(0, 0, 0.3));
      yield* at('reveal', -0.25);
      yield* dark(1, 0.08);
      power(0.15);
      there(1);
      yield* waitFor(0.2);
      yield* all(dark(0, 0.08), eyes(1.9, 0.3), world.moveTo({x: 60, y: -170, zoom: 1.02}, 0.7, easeOutCubic));
      yield* all(him.look(0.8, -0.9, 0.35), him.react('surprised', 40), him.shiver(1, 0.2));
    })(),
    waitFor(duration - 0.1),
  );
};

const height: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const him = new Character({look: STREAMER, clock, x: -290, y: FLOOR, scale: 0.5, seed: 2});
  const planeX = createSignal(1100);
  const duck = createSignal(0);
  const cleared = () => -470;
  world.layer(0, <Sky mood={'blood'} />);
  world.layer(0.9, ...[0, 1, 2, 3, 4, 5, 6].map(i => (
    <Flat d={`M-540,${FLOOR - i * 152}H${i % 2 ? -470 : -440}`} stroke={C.paper} lineWidth={8} lineCap={'round'} opacity={0.6} />
  )));
  world.layer(1,
    <Flat d={'M-1400,325H1400V1500H-1400Z'} fill={'#120c1c'} />,
    <WhistlerInGloom time={clock} gloom={0.4} x={150} y={() => FLOOR + 10 + 210 * duck()} scale={() => [0.98 + 0.05 * duck(), 0.98]} rotation={() => -4 * duck()} />,
    <Flat d={'M-1400,370H1400V1500H-1400Z'} fill={'#120c1c'} />,
    him.node,
    <Airliner x={planeX} y={cleared} scale={[-0.62, 0.62]} />,
  );
  overlay.add([
    <Vignette strength={0.75} />,
    <Title y={-745} size={96} clock={clock} words={ctx.lines[0].words} text={'Round one: *height*'} />,
  ]);
  world.layer(1, <Node x={-290} y={-55} scale={() => 0.7 * pop(progress(clock(), cue('tall') - 0.05, cue('tall') + 0.25))}><Label text={'tall'} color={C.mustard} size={62} /></Node>);
  world.frame({x: -300, y: 160, zoom: 2.1});
  yield* all(
    (function* () {
      yield* all(him.pose('shrug', 0.4), him.express('happy', 0.2));
      yield* at('El', -0.15);
      yield* all(world.moveTo({x: 0, y: 0, zoom: 1}, 0.9, easeInOutCubic), him.look(0.7, -0.9, 0.5), him.pose('rest', 0.4), him.express('surprised', 0.5));
    })(),
    chain(at('duck', 0.05), all(planeX(-1300, 1.9, linear), chain(waitFor(0.25), duck(1, 0.35, easeOutCubic), waitFor(0.75), duck(0, 0.45, easeOutBack)))),
    waitFor(duration - 0.1),
  );
};

const eyes: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const him = new Character({look: STREAMER, clock, x: 0, y: 1180, scale: 2.5, seed: 9});
  const stare = createSignal(0.4);
  /** Bottom panel's share of the screen. */
  const take = createSignal(0);
  const split = () => lerp(-190, -960, take());
  world.drift(0);
  world.layer(1,
    <Rect y={-575} width={1100} height={770} fill={'#3a3568'} clip><Node y={575 - 760}>{him.node}</Node></Rect>,
    <Rect y={() => (split() + 960) / 2} width={1100} height={() => 960 - split()} clip>
      <Sky mood={'blood'} y={() => -(split() + 960) / 2} />
      <Node y={() => -(split() + 960) / 2}>
        <WhistlerInGloom time={clock} gloom={0.35} x={() => 5 * Math.sin(clock() * 31) * Math.max(0, stare() - 1.4)} y={() => lerp(2900, 2420, take())} scale={() => lerp(3.15, 2.9, take())} eyes={stare} />
      </Node>
    </Rect>,
    <Flat y={split} d={'M-600,0H600'} stroke={BLACK} lineWidth={26} />,
    <Flat y={split} d={'M-600,0H600'} stroke={C.paper} lineWidth={12} />,
  );
  const until = () => 1 - progress(clock(), cue('Cheekbones') - 0.3, cue('Cheekbones'));
  overlay.add([
    <Vignette strength={0.6} />,
    <Node x={-250} y={-285} scale={() => pop(progress(clock(), cue('hunter') - 0.05, cue('hunter') + 0.25)) * until()}><Label text={'hunter eyes'} size={60} /></Node>,
    <Node x={-210} y={-105} scale={() => pop(progress(clock(), cue('hunt') - 0.05, cue('hunt') + 0.25)) * until()}><Label text={'hunting eyes'} color={C.coral} ink={C.white} size={60} /></Node>,
    <Node x={0} y={-780} rotation={-4} scale={() => pop(progress(clock(), cue('skull') - 0.05, cue('skull') + 0.25))}><Label text={'face card: haunted'} color={C.mustard} size={72} /></Node>,
  ]);
  him.face.eyes(0.5);
  him.face.browTilt(-0.7);
  him.face.smile(0.1);
  yield* all(
    chain(at('hunt', -0.1), stare(2, 0.15), him.express('worried', 0.3)),
    chain(at('Cheekbones', -0.3), all(take(1, 0.6, easeInOutCubic), stare(1.2, 0.5))),
    chain(at('skull', -0.05), stare(1.9, 0.2)),
    waitFor(duration - 0.1),
  );
};

const bones: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const him = new Character({look: STREAMER, clock, x: -270, y: FLOOR, scale: 0.86, seed: 2});
  const shake = createSignal(0);
  world.layer(0, <Sky mood={'blood'} />);
  world.layer(0.6, <Whistler time={clock} tint={'#14081a'} x={-120} y={420} scale={1.5} eyes={0} />);
  world.layer(1,
    <Flat d={'M-900,325H900V1300H-900Z'} fill={'#120c1c'} />,
    <WhistlerInGloom time={clock} gloom={0.35} x={160} y={FLOOR + 14} scale={0.98} shake={shake} eyes={() => 1 + shake()} />,
    him.node,
    <Node x={-270} y={() => -330 + 8 * wobble(clock() * 2)} rotation={() => 8 * Math.sin(clock() * 3)} scale={() => 0.95 * pop(progress(clock(), cue('one') - 0.05, cue('one') + 0.25))}><Bone /></Node>,
  );
  const falling = Array.from({length: 34}, (_, i) => {
    const start = cue('spill') + 1.1 * hash(i, 2);
    const t = () => progress(clock(), start, start + 0.7);
    const rest = 610 - 170 * hash(i, 5) * (1 - Math.abs(hash(i, 3) - 0.5) * 1.6);
    return <Node x={(hash(i, 3) - 0.5) * 1000} y={() => lerp(-1100, rest + 90, t() * t())} rotation={() => i * 47 + 200 * t()} scale={0.95 + 0.4 * hash(i, 7)} opacity={() => (t() > 0 ? 1 : 0)}><Bone /></Node>;
  });
  world.layer(1.1, ...falling);
  overlay.add([
    <Vignette strength={0.7} />,
    <Title y={-745} size={96} clock={clock} words={ctx.lines[0].words} text={'Final round: *bones*'} />,
    <Node x={-290} y={-460} scale={() => pop(progress(clock(), cue('one') + 0.1, cue('one') + 0.4))}><Label text={'1'} color={C.paper} size={80} /></Node>,
    <Node x={330} y={40} scale={() => pop(progress(clock(), cue('sack') - 0.05, cue('sack') + 0.25))}><Label text={'206'} color={C.coral} ink={C.white} size={96} /></Node>,
  ]);
  yield* all(
    (function* () {
      yield* all(him.express('curious', 0.2), him.look(0.7, -0.6, 0.4));
      yield* at('one', -0.3);
      yield* all(him.express('happy', 0.3), him.look(0, -0.9, 0.3), him.pose('present', 0.4));
      yield* at('sack', -0.2);
      yield* all(him.look(0.8, -0.3, 0.3), him.express('surprised', 0.3), him.pose('rest', 0.4), shake(1, 0.2));
      yield* at('whose', -0.1);
      yield* all(him.look(0, 0, 0.3), him.express('worried', 0.3), him.shiver(0.8, 0.3));
    })(),
    waitFor(duration - 0.1),
  );
};

const verdict: Stage = function* (ctx) {
  const {clock, world, overlay, lines, at, cue, duration} = ctx;
  const him = new Character({look: STREAMER, clock, x: 0, y: FLOOR, scale: 0.6, seed: 2});
  const flash = createSignal(0);
  const squash = createSignal(0);
  world.layer(0, <Sky mood={'blood'} />);
  world.layer(0.5, ...[-1, 1].map(side => <Whistler time={() => clock() + side} tint={'#14081a'} x={side * 380} y={560} scale={1.5} eyes={1} />));
  world.layer(0.9, <WhistlerInGloom time={clock} gloom={0.45} x={0} y={FLOOR + 470} scale={1.62} eyes={1.8} />);
  world.layer(1, <Flat d={'M-900,325H900V1300H-900Z'} fill={'#120c1c'} />, <Node y={() => 0} scale={() => [1 + 0.25 * squash(), 1 - 0.2 * squash()]}>{him.node}</Node>);
  overlay.add([
    <Vignette strength={0.7} />,
    <Flat d={FULL} fill={'#c9182b'} opacity={flash} />,
    <Node rotation={-5} y={-190} scale={() => 1 + 0.03 * Math.sin(clock() * 9)}><Title size={250} clock={clock} words={lines[0].words} text={'*MOGGED*'} /></Node>,
    <Node x={0} y={-385} rotation={3} scale={() => pop(progress(clock(), cue('zero') - 0.05, cue('zero') + 0.25))}><Label text={'skincare routine: dirt'} color={C.paper} size={56} /></Node>,
  ]);
  him.gaze([0, -1]);
  yield* all(
    chain(at('mogged'), all(flash(0.7, 0.06), squash(1, 0.08)), all(flash(0, 0.6), squash(0, 0.4, easeOutBack))),
    chain(at('mogged'), all(him.express('surprised', 0.1), him.pose('hug', 0.3)), waitFor(0.6), him.express('worried', 0.3)),
    world.moveTo({zoom: 1.07}, duration - 0.2, easeInOutSine),
    waitFor(duration - 0.1),
  );
};

const end: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const power = createSignal(0.12);
  const stare = createSignal(0);
  const near = createSignal(0);
  const dark = createSignal(0);
  studio(ctx, power, [<Whistler time={clock} tint={'#090818'} x={-190} y={420} scale={1.35} eyes={0} opacity={() => progress(clock(), 2.2, 3.6)} /> as Node]);
  // Only his eyes show at first, in the ring light where the streamer's face should be.
  world.layer(0.96, <Rect x={() => lerp(RING.x, 0, near())} y={() => lerp(RING.y, 0, near())} width={() => lerp(RING.r * 2 - 30, 2400, near())} height={() => lerp(RING.r * 2 - 30, 2400, near())} radius={() => lerp(RING.r, 0, near())} clip opacity={() => Math.min(1, stare() * 3)}>
    <Flat d={FULL} fill={'#0b0a1e'} />
    <Whistler time={clock} tint={BLACK} y={() => lerp(1720, 3900, near())} scale={() => lerp(1.95, 5, near())} eyes={stare} />
  </Rect>);
  world.layer(1, <Node x={-150} y={FLOOR} opacity={() => 1 - near()}>
    <Ink d={'M-70,-30H70V-60H-70ZM-14,-30V20H14V-30Z'} fill={'#3b3d52'} />
    <Ink d={roundRect(-75, -300, 150, 230, 40)} fill={'#c9434f'} />
  </Node>);
  overlay.add([
    <Vignette />,
    <Live on={() => 1 - progress(clock(), cue('ended') - 0.1, cue('ended'))} />,
    <Node x={-150} y={-160} rotation={() => 3 * Math.sin(clock() * 6)} scale={() => pop(progress(clock(), cue('chess') - 0.05, cue('chess') + 0.25)) * (1 - near())}><Label text={'1. e4, coward'} color={C.mustard} size={64} /></Node>,
    <Flat d={FULL} fill={'#000000'} opacity={dark} />,
  ]);
  yield* all(
    world.moveTo({zoom: 1.1, x: 30, y: -50}, 6, easeInOutSine),
    chain(at('whistle1', 0.5), stare(1, 0.5), at('chess'), stare(1.7, 0.3)),
    chain(at('lunge'), all(near(1, 0.45, easeInCubic), stare(2, 0.4)), waitFor(0.6), dark(1, 0.05)),
    waitFor(duration - 0.1),
  );
};

export const stages: Record<string, Stage> = {live, whistle, height, eyes, bones, verdict, end};
