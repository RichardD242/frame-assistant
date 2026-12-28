import {Node, Path} from '@motion-canvas/2d';
import {
  all, chain, createRef, createSignal, delay, easeInCubic, easeInOutCubic, easeInOutSine, easeOutBack,
  easeOutCubic, linear, waitFor,
} from '@motion-canvas/core';
import {
  Arrow, Bone, Bush, C, Campfire, Character, CharacterLook, Chili, Dog, drawArrow, dress, ellipse, Flat, hash, Hills,
  House, Ink, Label, lerp, MIKA, Moon, MusicNote, Palm, pop, progress, Sky, SoundWaves, Stage, StageContext, Stars,
  StrawHat, TimedLine, Title, Tufts, Whip, wobble,
} from 'frame-assistant';
import {Whistler} from './whistler';

const FLOOR = 330;
const DARK = '#14304a';
/** Seconds between the notes of `synth:whistle`. */
const NOTE = 0.22;

const ELDER: CharacterLook = {
  name: 'Grandfather',
  skin: '#b57a54', skinShade: '#965f3e',
  hair: {style: 'short', color: '#d9d5d0'},
  coat: {color: '#f1e7d2', shade: '#e3d6ba', trim: C.coral},
  trousers: '#6b5147', shoes: '#4b342d',
  accessories: ['moustache', 'strawHat'],
  accent: C.coral,
};
const SON = dress(ELDER, {
  name: 'Son', hair: {style: 'short', color: '#2b2036'}, accessories: [],
  coat: {color: '#6d6a9c', shade: '#605d8e', trim: '#c9c3e6'},
});
const FATHER = dress(ELDER, {
  name: 'Father', hair: {style: 'short', color: '#4a3530'}, accent: C.teal,
  coat: {color: '#7fae8c', shade: '#628f70', trim: '#fff1cf'},
});

/** The word of a line that contains `text`, for words that are spoken twice. */
const wordIn = (line: TimedLine, text: string) => line.words.find(w => w.text.toLowerCase().includes(text))!.start;

/** Moonlit grassland, back to front. Anything in `far` stands on the horizon. */
function plains({world, clock}: StageContext, {moon = [280, -560], far = []}: {moon?: [number, number]; far?: Node[]} = {}) {
  world.layer(0, <Sky mood={'midnight'} />, <Stars count={80} time={clock} />, <Moon x={moon[0]} y={moon[1]} radius={95} />);
  world.layer(0.35, <Hills y={215} color={'#2f6a76'} rough={26} seed={4} />);
  world.layer(0.45, ...far, <Hills y={262} color={'#245766'} rough={14} seed={6} />);
  world.layer(0.6, ...[-640, -455, 415, 610, 860, -880].map((x, i) => (
    <Palm x={x} y={300} size={0.75 + 0.35 * hash(i, 4)} color={'#1d4a58'} trunk={'#1a3d4c'} sway={() => 2 * wobble(clock() * 0.8, i)} />
  )), <Hills y={296} color={'#1d4a58'} rough={10} seed={9} />);
}
const ground = (y = FLOOR + 30) => [<Hills y={y} color={'#2f6b5e'} rough={10} seed={5} />, <Tufts y={y + 70} depth={420} count={18} seed={3} color={'#20514b'} />];

const hook: Stage = function* (ctx) {
  const {clock, world, overlay, voice, at} = ctx;
  const mika = new Character({look: MIKA, clock, voice, x: -60, y: FLOOR, seed: 1});
  const watcher = createSignal(0);
  const loud = createSignal(1);
  plains(ctx, {far: [<Whistler time={clock} tint={DARK} x={-330} y={262} scale={0.42} opacity={watcher} />]});
  world.layer(1, ...ground(), mika.node);
  overlay.add([
    <SoundWaves time={clock} level={loud} x={560} y={-150} reach={520} />,
    ...[0, 1, 2].map(i => (
      <MusicNote
        x={() => 470 - 210 * i - 40 * clock()}
        y={() => -330 - 90 * (i % 2) + 24 * Math.sin(clock() * 4 + i)}
        rotation={() => 10 * Math.sin(clock() * 5 + i)}
        scale={() => 1.2 * pop(progress(clock(), 0.15 + i * 0.35, 0.45 + i * 0.35)) * (1 - progress(clock(), 2, 2.4))}
      />
    )),
  ]);

  mika.speaks(0);
  yield* all(
    world.moveTo({zoom: 1.1, y: -20}, 7.5, easeInOutSine),
    chain(waitFor(1.9), loud(0, 0.5)),
    (function* () {
      yield* waitFor(0.25);
      yield* all(mika.react('surprised', 36), mika.look(0.9, -0.2, 0.25));
      yield* at('On', -0.1);
      mika.speaks(1);
      yield* all(mika.look(0, 0, 0.3), mika.express('curious', 0.3), mika.pose('explain', 0.4));
      yield* at('good', -0.15);
      yield* all(mika.express('happy', 0.25), mika.pose('shrug', 0.35));
      yield* at('quiet', -0.35);
      yield* all(mika.pose('rest', 0.4), mika.express('worried', 0.3), mika.look(-0.8, -0.1, 0.5), watcher(1, 0.9));
    })(),
  );
};

const who: Stage = function* (ctx) {
  const {clock, world, overlay, lines, at, cue, duration} = ctx;
  const shake = createSignal(0);
  const walk = createSignal(1);
  const x = createSignal(330);
  plains(ctx, {moon: [-270, -390]});
  world.layer(0.9, <Palm x={-400} y={FLOOR + 10} size={1.5} color={'#1a4650'} trunk={'#274a52'} sway={() => 2 * wobble(clock())} />);
  world.layer(1, ...ground(), <Whistler time={clock} x={x} y={FLOOR - 6} scale={0.86} walk={walk} shake={shake} />);

  const ruler = createRef<Path>();
  overlay.add([
    <Title y={-725} size={122} clock={clock} words={lines[0].words.slice(2)} text={'El Silbón\n*the Whistler*'} />,
    <Arrow curve={ruler} from={[-200, 330]} to={[-200, -480]} color={C.mustard} />,
    <Node x={-215} y={-60} scale={() => pop(progress(clock(), cue('trees') - 0.1, cue('trees') + 0.25))}>
      <Label text={'up to 6 meters!'} size={58} color={C.mustard} />
    </Node>,
  ]);
  ruler().end(0);

  world.frame({x: 150, y: 130, zoom: 1.9});
  yield* all(
    x(110, 2.6, easeOutCubic),
    chain(waitFor(2), walk(0, 0.6)),
    world.moveTo({x: 0, y: 0, zoom: 1}, cue('whistler') + 0.05, easeInOutCubic),
    chain(at('tall', -0.1), drawArrow(ruler, 0.7)),
    (function* () {
      yield* at('sack', -0.1);
      yield* all(shake(1, 0.15), world.moveTo({x: 60, y: -8, zoom: 1.1}, 1));
      yield* at('bones', 0.6);
      yield* shake(0, 0.3);
    })(),
    waitFor(duration - 0.1),
  );
};

const origin: Stage = function* (ctx) {
  const {clock, world, overlay, at, cue, duration} = ctx;
  const father = new Character({look: FATHER, clock, x: -110, y: FLOOR, scale: 0.92, seed: 4});
  const son = new Character({look: SON, clock, x: 215, y: FLOOR, scale: 0.92, seed: 7});
  const elder = new Character({look: ELDER, clock, x: -720, y: FLOOR, scale: 0.92, seed: 2});
  const flash = createSignal(0);
  const curse = createSignal(0);
  const hatY = createSignal(FLOOR - 520);
  const hatTilt = createSignal(0);
  const hat = createSignal(0);

  world.layer(0, <Sky mood={'sunset'} />);
  world.layer(0.35, <Hills y={215} color={'#a45f6b'} rough={26} seed={4} />);
  world.layer(0.6, ...[-470, 470, 700].map((x, i) => <Palm x={x} y={300} size={0.95} color={'#5e3f5f'} trunk={'#5e3f5f'} sway={() => 2 * wobble(clock(), i)} />), <Hills y={290} color={'#7a4a63'} rough={10} seed={9} />);
  // The curse stains the sky, and his shadow grows into what he will become.
  world.layer(0, <Flat d={'M-700,-1100H700V1100H-700Z'} fill={'#1b1740'} opacity={() => 0.72 * curse()} />);
  world.layer(0.8, <Whistler time={clock} tint={'#1a1535'} x={230} y={FLOOR + 10} scale={() => [0.92, 0.3 + 0.68 * curse()]} opacity={() => Math.min(1, curse() * 1.5)} />);
  world.layer(1,
    <Hills y={FLOOR + 30} color={'#6b4a4e'} rough={10} seed={5} />, <Tufts y={FLOOR + 100} depth={400} count={16} seed={3} color={'#52373f'} />,
    father.node, son.node, elder.node,
    <Node x={-80} y={hatY} rotation={hatTilt} opacity={hat}><StrawHat band={C.teal} scale={0.92} /></Node>,
    <Node x={400} y={FLOOR + 14} scale={() => pop(progress(clock(), cue('carry') - 0.3, cue('carry') + 0.05))}>
      <Ink d={'M-26,-120C-90,-80 -100,0 -60,6H60C100,0 90,-80 26,-120L44,-150H-44Z'} fill={'#b08a5b'} />
      <Flat d={'M-28,-120H28'} stroke={C.ink} lineWidth={10} lineCap={'round'} />
    </Node>,
    ...[0, 1, 2, 3].map(i => {
      const t = () => progress(clock(), cue('bones') - 0.25 + i * 0.13, cue('bones') + 0.25 + i * 0.13);
      return <Bone x={400 + (i % 2 ? 14 : -14)} y={() => lerp(-330, FLOOR - 150, t() * t())} rotation={() => i * 50 + 260 * t()} scale={0.8} opacity={() => (t() > 0 && t() < 1 ? 1 : 0)} />;
    }),
  );
  overlay.add(<Flat d={'M-700,-1100H700V1100H-700Z'} fill={C.paper} opacity={flash} />);

  world.frame({x: 40, zoom: 1.12});
  yield* all(
    father.express('worried', 0.05), son.express('neutral', 0.05),
    world.moveTo({x: 40, zoom: 1.02}, 3, easeInOutSine),
    (function* () {
      yield* at('spoiled', -0.2);
      yield* all(son.pose('hug', 0.35), son.express('thinking', 0.3), son.look(0.7, -0.4, 0.3), father.look(0.8, 0, 0.3), father.pose('explain', 0.35));
      yield* at('killed', -0.05);
      yield* flash(1, 0.06);
      father.node.opacity(0);
      hat(1);
      yield* all(
        flash(0, 0.5),
        hatY(FLOOR + 24, 0.9, easeInCubic),
        chain(hatTilt(-16, 0.3), hatTilt(14, 0.35), hatTilt(0, 0.25)),
        son.pose('rest', 0.4), son.express('surprised', 0.2), son.look(-0.6, 0.5, 0.4),
      );
    })(),
    (function* () {
      yield* at('So', -0.75);
      yield* elder.walkTo(-265, 0.95);
      yield* at('cursed', -0.2);
      yield* all(elder.express('worried', 0.2), elder.pointAt({x: 215, y: -150}, 0.35), son.express('worried', 0.25), son.look(-0.8, 0, 0.3), curse(0.35, 0.6));
      yield* at('carry', -0.05);
      yield* son.look(0.7, 0.5, 0.3);
      yield* at('forever', -0.4);
      yield* all(curse(1, 1.3, easeInOutCubic), son.look(0, 0, 0.5), world.moveTo({x: 60, y: -50, zoom: 0.98}, 1.3));
    })(),
    waitFor(duration - 0.1),
  );
};

const rule: Stage = function* (ctx) {
  const {clock, world, overlay, voice, lines, at, cue, duration} = ctx;
  const mika = new Character({look: MIKA, clock, voice, x: -230, y: FLOOR, scale: 0.92, seed: 5});
  const distant = createSignal(0);
  const giantX = createSignal(980);
  const near = wordIn(lines[2], 'close');
  const faint = wordIn(lines[3], 'far');
  const here = wordIn(lines[3], 'very');
  plains(ctx, {moon: [235, -430], far: [<Whistler time={clock} x={300} y={250} scale={() => 0.24 * pop(distant())} />]});
  world.layer(0.95, <Whistler time={clock} x={giantX} y={FLOOR + 16} scale={0.98} walk={() => progress(giantX(), 190, 500)} />);
  world.layer(1, ...ground(), mika.node);

  const within = (from: number, to: number) => pop(progress(clock(), from, from + 0.3)) * (1 - progress(clock(), to - 0.2, to));
  const names = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];
  const end = lines[2].start - 0.1;
  const badge = (text: string, color: string, x: number, y: number, from: number, to: number, size = 64) => (
    <Node x={x} y={y} scale={() => within(from, to)}><Label text={text} color={color} size={size} /></Node>
  );
  overlay.add([
    ...names.map((name, i) => {
      const from = cue('scale') + i * NOTE - 0.04;
      return (
        <Node x={-330 + i * 110} y={() => -330 - i * 58 + 8 * Math.sin(clock() * 4 + i)} scale={() => within(from, end)}>
          <MusicNote scale={0.95} color={i % 2 ? C.coral : C.mustard} />
          <Label text={name} size={40} y={52} />
        </Node>
      );
    }),
    <SoundWaves time={clock} level={() => progress(clock(), near - 0.2, near + 0.1) * (1 - progress(clock(), lines[2].end + 0.2, lines[2].end + 0.5))} x={330} y={-190} reach={430} />,
    <MusicNote x={20} y={-330} scale={() => 2.1 * within(near - 0.1, cue('faint') - 0.1)} rotation={() => 8 * Math.sin(clock() * 6)} />,
    badge('sounds close', C.mustard, -40, -690, near - 0.1, cue('faint') - 0.1),
    badge('he’s far', C.paper, 290, -70, wordIn(lines[2], 'far') - 0.1, cue('faint') - 0.1, 54),
    <MusicNote x={-20} y={-430} scale={() => 0.6 * within(cue('faint'), here)} rotation={() => 8 * Math.sin(clock() * 6)} color={'#bfe6f7'} />,
    badge('sounds far', '#bfe6f7', -40, -690, faint - 0.1, duration + 5),
    badge('he’s close!', C.coral, -215, -430, here + 0.15, duration + 5, 66),
  ]);

  yield* all(
    (function* () {
      yield* all(mika.express('curious', 0.2), mika.pose('present', 0.4));
      yield* at('scale');
      yield* all(mika.look(0.6, -0.7, 0.8), mika.express('happy', 0.3), mika.pose('rest', 0.4));
      yield* at('But', -0.1);
      yield* all(mika.look(0, 0, 0.3), mika.express('thinking', 0.3), mika.pose('pointUp', 0.4));
      yield* at(near, -0.1);
      yield* all(mika.pose('rest', 0.3), mika.react('surprised', 26), mika.look(0.9, 0, 0.3));
      yield* at(wordIn(lines[2], 'far'));
      yield* all(mika.express('happy', 0.3), mika.pose('shrug', 0.35), distant(1, 0.4, linear));
      yield* at('faint');
      yield* all(distant(0, 0.4, linear), mika.pose('rest', 0.35), mika.express('curious', 0.3), mika.look(-0.8, -0.2, 0.4));
      yield* at(here, -0.35);
      yield* all(
        giantX(190, 0.95, easeOutCubic),
        world.moveTo({x: 0, y: -20, zoom: 0.98}, 0.8),
        delay(0.45, all(mika.look(0.8, -0.7, 0.3), mika.react('surprised', 34), mika.shiver(1, 0.3))),
      );
    })(),
    waitFor(duration - 0.1),
  );
};

const protect: Stage = function* (ctx) {
  const {clock, world, overlay, voice, at, cue, duration} = ctx;
  const mika = new Character({look: MIKA, clock, voice, x: -330, y: FLOOR, scale: 0.92, seed: 6});
  const bark = createSignal(0);
  const dogX = createSignal(-760);
  const x = createSignal(250);
  const lean = createSignal(0);
  plains(ctx, {moon: [-330, -420]});
  world.layer(0.95, <Whistler time={clock} x={x} y={FLOOR + 10} scale={0.76} rotation={lean} walk={() => progress(clock(), cue('chili'), cue('chili') + 0.3)} shake={() => progress(clock(), cue('dog'), cue('dog') + 0.2)} />);
  world.layer(1, ...ground(), mika.node, <Dog time={clock} bark={bark} x={dogX} y={FLOOR + 30} scale={0.95} />);

  const items: [string, Node][] = [
    ['dog', <Dog time={clock} scale={0.55} x={-10} y={64} /> as Node],
    ['whip', <Whip scale={0.95} /> as Node],
    ['chili', <Chili scale={0.95} /> as Node],
  ];
  overlay.add(items.map(([word, picture], i) => (
    <Node x={-280 + i * 280} y={-690} scale={() => pop(progress(clock(), cue(word) - 0.08, cue(word) + 0.25))}>
      <Ink d={ellipse(0, 0, 116)} fill={[C.mustard, '#bfe6f7', C.paper][i]} />
      {picture}
    </Node>
  )));

  yield* all(
    (function* () {
      yield* all(mika.express('worried', 0.1), mika.look(0.8, -0.4, 0.3));
      yield* at('three', -0.1);
      yield* all(mika.look(0, 0, 0.3), mika.express('curious', 0.3), mika.pose('pointUp', 0.4));
      yield* at('dog', -0.1);
      yield* all(mika.express('happy', 0.3), mika.pose('rest', 0.35));
      yield* at('chili');
      yield* mika.pose('cheer', 0.35);
    })(),
    chain(at('A', -0.35), dogX(-70, 0.7, easeOutCubic)),
    (function* () {
      yield* at('dog', -0.05);
      for (let i = 0; i < 5; i++) {
        yield* bark(1, 0.09);
        yield* bark(0, 0.13);
        yield* waitFor(0.18);
      }
    })(),
    (function* () {
      yield* at('dog', 0.05);
      yield* all(x(300, 0.35, easeOutBack), lean(5, 0.3));
      yield* at('whip', 0.05);
      yield* all(x(350, 0.35, easeOutBack), lean(9, 0.3));
      yield* at('chili', 0.15);
      yield* all(x(1000, 1.1, easeInCubic), lean(14, 0.4));
    })(),
    waitFor(duration - 0.1),
  );
};

const warning: Stage = function* (ctx) {
  const {clock, world, voice, at, cue, duration} = ctx;
  const elder = new Character({look: ELDER, clock, x: -265, y: FLOOR, scale: 0.95, seed: 2});
  const mika = new Character({look: MIKA, clock, voice, x: 265, y: FLOOR, scale: 0.92, seed: 8});
  const smoke = createSignal(0);
  plains(ctx, {moon: [-330, -700]});
  world.layer(0.3, <Whistler time={clock} tint={'#8fb3bf'} x={20} y={210} scale={0.86} opacity={() => 0.38 * smoke()} />);
  world.layer(0.75, <House x={-420} y={312} lit width={230} floors={1} scale={1.2} wall={'#a08c84'} roof={'#6d4a3e'} />);
  world.layer(1, ...ground(), elder.node, mika.node, <Campfire time={clock} x={0} y={FLOOR + 24} />);

  yield* all(
    world.moveTo({zoom: 1.07, y: -20}, duration - 0.3, easeInOutSine),
    smoke(1, cue('warning') + 0.3, easeInOutSine),
    (function* () {
      yield* all(elder.express('thinking', 0.1), elder.look(0.6, 0, 0.3), elder.pose('explain', 0.5), mika.express('curious', 0.2), mika.look(-0.6, 0, 0.3));
      yield* at('warning', -0.2);
      yield* all(elder.pose('pointUp', 0.4), elder.nod(2), mika.look(0, 0, 0.4));
      yield* at('Don’t', -0.1);
      yield* all(mika.express('thinking', 0.3), mika.pose('explain', 0.4));
      yield* at('plains');
      yield* all(mika.pose('rest', 0.35), mika.express('worried', 0.3), elder.express('happy', 0.3));
    })(),
    waitFor(duration - 0.1),
  );
};

const end: Stage = function* (ctx) {
  const {clock, world, voice, at, duration} = ctx;
  const mika = new Character({look: MIKA, clock, voice, x: 0, y: FLOOR, scale: 1, seed: 1});
  const tip = createSignal(0);
  plains(ctx, {moon: [330, -640]});
  // Until the camera pulls back, his legs pass for two bare trunks.
  const disguise = createSignal(1);
  const giant = {time: clock, y: FLOOR + 24, scale: 2.7, stance: 0.66, tip};
  world.layer(0.97, <Whistler {...giant} />, <Whistler {...giant} tint={'#1a3d4c'} opacity={disguise} />);
  world.layer(1, ...ground(), <Bush x={-265} y={FLOOR + 44} color={'#285d55'} />, <Bush x={275} y={FLOOR + 48} color={'#285d55'} scale={[-1.05, 1]} />, mika.node);

  world.frame({y: 40, zoom: 1.5});
  yield* all(
    (function* () {
      yield* all(mika.express('happy', 0.2), mika.pose('shrug', 0.4));
      yield* at('faint', 0.2);
      yield* all(mika.pose('rest', 0.4), mika.look(-0.9, 0, 0.35), mika.express('curious', 0.3));
      yield* waitFor(0.6);
      yield* mika.look(0.9, 0, 0.5);
      yield* at('Right', -0.35);
      yield* all(mika.look(0, 0, 0.3), mika.express('worried', 0.3));
      yield* at('reveal');
      yield* all(
        world.moveTo({y: -1000, zoom: 0.55}, 1.4, easeInOutCubic),
        disguise(0, 0.9, easeInOutSine),
        delay(0.3, mika.look(0, -1, 0.4)),
        delay(0.5, all(mika.react('surprised', 40), mika.shiver(1, 0.3))),
        delay(1.1, tip(1, 0.7, easeInOutCubic)),
      );
    })(),
    waitFor(duration - 0.1),
  );
};

export const stages: Record<string, Stage> = {hook, who, origin, rule, protect, warning, end};
