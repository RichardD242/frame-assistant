import {Node, Path, Rect, Txt} from '@motion-canvas/2d';
import {
  all, chain, createRef, createSignal, delay, easeInCubic, easeInOutCubic, easeInOutSine, easeOutBack,
  easeOutCubic, easeOutQuad, linear, waitFor,
} from '@motion-canvas/core';
import {
  AIRLINER_EXHAUST, Airliner, Arrow, Bush, C, Character, CloudField, Contrail, ControlTower, drawArrow,
  dress, Drift, ellipse, Flat, Flower, FONT, hash, Hills, House, IceCrystal, Icon, IconName, Ink, Label, Lens,
  lerp, MIKA, pop, progress, Puff, Sky, smooth, Snow, Soot, Stage, Stars, Sun, Thermometer, Title, Town, Tree, Treeline, Tufts,
  Water, WindLines, wobble,
} from 'frame-assistant';

/** Ground level for the presenter, leaving room for captions underneath. */
const FLOOR = 330;

/** A plane that leaves a trail; everything is placed from one x signal. */
const FlyingPlane = ({x, y, scale, spread = 0.55, originX = -900, length = 2400, width = 13}: {
  x: () => number; y: number; scale: number; spread?: number; originX?: number; length?: number; width?: number;
}) => (
  <Node y={y}>
    <Contrail
      headX={() => x() + AIRLINER_EXHAUST.x * scale}
      headY={AIRLINER_EXHAUST.y * scale}
      originX={originX}
      length={length}
      gap={150 * scale}
      width={width}
      spread={spread}
    />
    <Airliner x={x} scale={scale} />
  </Node>
) as Node;

const question: Stage = function* ({clock, world, overlay, voice, lines, at, duration}) {
  const planeX = createSignal(-330);
  const mika = new Character({look: MIKA, clock, voice, x: -720, y: FLOOR, scale: 0.96});
  mika.speaks(0);

  world.layer(0, <Sky mood={'day'} />, <Sun x={455} y={-850} radius={95} time={clock} />);
  world.layer(0.25, <CloudField count={5} top={-60} bottom={90} size={330} seed={4} drift={() => clock() * -9} />);
  world.layer(0.35, <FlyingPlane x={planeX} y={-345} scale={0.6} width={19} />);
  world.layer(0.45, <Hills y={250} color={'#a9d3bd'} rough={70} seed={3} />);
  world.layer(0.62, <Town y={270} count={9} seed={5} span={1500} />, <ControlTower x={345} y={280} scale={0.85} />, <Hills y={275} color={'#8cc78a'} rough={12} seed={8} />);
  world.layer(0.8, <Treeline y={300} count={9} span={1500} seed={2} size={0.5} />, <Hills y={310} color={C.grass} rough={16} seed={2} />);
  world.layer(1, <Hills y={FLOOR + 40} color={C.grassDark} rough={10} seed={5} />, <Bush x={400} y={FLOOR + 30} scale={0.9} />, mika.node);
  world.layer(1.25, <Tufts y={FLOOR + 90} depth={420} count={16} seed={3} />, <Flower x={-430} y={FLOOR + 130} scale={1.3} />, <Flower x={-370} y={FLOOR + 165} scale={1} color={C.mustard} />, <Flower x={455} y={FLOOR + 150} scale={1.2} />);

  overlay.add(<Title y={-625} size={112} clock={clock} words={lines[0].words} text={'Why do\nairplanes leave\n*white trails?*'} />);

  world.frame({y: -190, zoom: 1.06});
  yield planeX(620, duration + 0.6, linear);
  yield* all(
    world.moveTo({y: 0, zoom: 1}, 1.7, easeInOutCubic),
    chain(
      mika.enter('left', -190, 1.7),
      all(mika.pointAt({x: 190, y: -330}, 0.45), mika.express('curious', 0.3)),
    ),
    (function* () {
      yield* at('It', -0.1);
      mika.speaks(1);
      yield* at('Nope');
      yield* all(mika.pose('explain', 0.35), mika.look(0, 0, 0.3), mika.react('surprised', 38));
      yield* mika.express('happy', 0.25);
    })(),
  );
};

const exhaust: Stage = function* ({clock, world, overlay, at, cue, duration}) {
  const bank = () => 1.6 * wobble(clock() * 0.9, 2);
  const floatY = () => -170 + 12 * wobble(clock(), 4);
  const engine = {x: AIRLINER_EXHAUST.x * 1.35, y: -170 + AIRLINER_EXHAUST.y * 1.35};

  world.layer(0, <Sky mood={'high'} />, <Stars count={26} time={clock} y={-250} />);
  world.layer(0.15, <CloudField count={6} top={250} bottom={420} size={420} seed={9} drift={() => clock() * -60} color={'#cfeaf5'} shade={'#a8d3e8'} />);
  world.layer(0.3, <Flat d={'M-1400,420H1400V1500H-1400Z'} fill={'#d9eef6'} />, <CloudField count={9} top={420} bottom={470} size={420} seed={12} drift={() => clock() * -130} />);
  world.layer(0.45, <CloudField count={8} top={640} bottom={700} size={520} seed={15} drift={() => clock() * -210} color={'#f3fafd'} shade={'#bcdcec'} />, <CloudField count={6} top={860} bottom={940} size={640} seed={18} drift={() => clock() * -330} color={'#e2f1f8'} shade={'#a9cfe3'} />);
  world.layer(0.6, <WindLines time={clock} count={10} seed={3} speed={1300} />);

  // Exhaust: hot orange near the nozzle, fading to nothing. The vapour itself is invisible.
  const flow = createSignal(0);
  world.layer(
    1,
    <Node x={engine.x} y={() => engine.y + floatY() + 170}>
      {Array.from({length: 22}, (_, i) => {
        const age = () => (clock() * 1.25 + i / 22) % 1;
        return (
          <Flat
            d={() => ellipse(0, 0, 10 + 46 * age())}
            x={() => -14 - 470 * age()}
            y={() => (hash(i, 3) - 0.5) * 90 * age() + 8 * Math.sin(clock() * 9 + i)}
            fill={i % 3 ? '#ffb26b' : '#ff7d5c'}
            opacity={() => flow() * 0.62 * Math.pow(1 - age(), 1.5) * Math.min(1, age() * 12)}
          />
        );
      })}
    </Node>,
    <Airliner scale={1.35} y={floatY} rotation={bank} />,
    <Node x={engine.x} y={() => engine.y + floatY() + 170}>
      {Array.from({length: 7}, (_, i) => {
        const age = () => (clock() * 0.55 + i / 7) % 1;
        return (
          <Water
            x={() => -60 - 420 * age()}
            y={() => (hash(i, 7) - 0.5) * 210 * age() + 12 * wobble(clock() * 2, i)}
            rotation={() => 60 * wobble(clock(), i)}
            scale={() => 0.85 * flow() * Math.min(1, age() * 6, (1 - age()) * 4) * smooth(progress(clock(), cue('water') - 0.3, cue('water') + 0.2))}
          />
        );
      })}
    </Node>,
  );
  world.layer(1.5, <CloudField count={2} span={2600} top={330} bottom={400} size={620} seed={21} drift={() => clock() * -900} />);

  const tag = createRef<Node>();
  const arrow = createRef<Path>();
  const cold = createRef<Node>();
  const degrees = createSignal(20);
  overlay.add([
    <Arrow curve={arrow} from={[-215, 235]} to={[-250, 95]} bow={-0.2} color={C.mustard} />,
    <Node ref={tag} x={-190} y={285} scale={0}><Label text={'hot water vapor'} color={C.mustard} size={54} /></Node>,
    <Node ref={cold} x={760} y={-420}>
      <Thermometer value={degrees} />
      <Node y={-305}><Label text={() => `${degrees() < 0 ? '−' : ''}${Math.abs(Math.round(degrees()))}°C`} color={() => (degrees() < 0 ? '#bfe6f7' : C.paper)} size={64} /></Node>
    </Node>,
  ]);
  arrow().end(0);

  world.frame({x: -40, y: -60, zoom: 0.72});
  yield* all(
    flow(1, 0.8),
    world.moveTo({x: engine.x - 130, y: engine.y + 60, zoom: 1.16}, 2.2, easeInOutCubic),
    (function* () {
      yield* at('vapor', -0.45);
      yield* all(tag().scale(1, 0.35, easeOutBack), delay(0.1, drawArrow(arrow, 0.4)));
      yield* at('But', -0.1);
      yield* all(
        tag().scale(0, 0.25, easeInCubic),
        arrow().start(1, 0.25),
        world.moveTo({x: 130, y: -150, zoom: 0.76}, 1.2),
        delay(0.35, cold().x(335, 0.7, easeOutBack)),
      );
    })(),
    (function* () {
      yield* at('air', 0.1);
      yield* degrees(-40, cue('forty') - cue('air') + 0.1, easeInOutSine);
      yield* cold().scale(1.1, 0.12, easeOutCubic);
      yield* cold().scale(1, 0.2, easeInOutSine);
    })(),
    waitFor(duration - 0.1),
  );
};

const freeze: Stage = function* ({clock, world, overlay, at, cue}) {
  const collect = createSignal(0);
  const droplet = createSignal(0);
  const frozen = createSignal(0);
  const flash = createSignal(0);
  const crowd = createSignal(0);

  world.layer(0, <Sky mood={'high'} />);
  world.layer(0.2, <CloudField count={5} top={350} bottom={560} size={460} seed={31} drift={() => clock() * -14} color={'#cfeaf5'} shade={'#a8d3e8'} />, <CloudField count={5} top={700} bottom={840} size={600} seed={35} drift={() => clock() * -22} color={'#e3f3fa'} shade={'#bfe0ee'} />);
  world.layer(0.4, <FlyingPlane x={() => 400 + clock() * 14} y={-140} scale={0.6} width={24} spread={0.8} />);

  // One particle, followed from soot to droplet to crystal.
  const subject = (
    <Node>
      <Flat d={() => ellipse(0, 0, 70 + 85 * droplet())} fill={'#55b6e4'} stroke={C.ink} lineWidth={7} opacity={() => Math.min(1, droplet() * 4) * (1 - frozen())} />
      <Flat d={'M-92,-30C-86,-74 -52,-98 -18,-102C-50,-84 -70,-58 -72,-24Z'} fill={'#ffffffaa'} opacity={() => progress(droplet(), 0.7, 1) * (1 - frozen())} />
      <Node scale={() => pop(frozen())} rotation={() => -40 * (1 - frozen()) + clock() * 4}><IceCrystal size={200} /></Node>
      <Soot size={() => 1.15 - 0.6 * frozen()} rotation={() => 5 * wobble(clock())} opacity={() => 1 - 0.35 * droplet()} />
      {Array.from({length: 12}, (_, i) => {
        const angle = (i / 12) * Math.PI * 2 + hash(i, 5) * 0.4;
        const t = () => smooth(progress(collect(), i * 0.05, 0.42 + i * 0.05));
        const r = () => lerp(215 + 95 * hash(i, 8), 62, t());
        return (
          <Water
            x={() => Math.cos(angle + (1 - t()) * 0.9) * r()}
            y={() => Math.sin(angle + (1 - t()) * 0.9) * r()}
            rotation={() => 50 * wobble(clock() * 1.4, i)}
            scale={() => 0.9 * (1 - progress(droplet(), 0.1, 0.6))}
          />
        );
      })}
    </Node>
  );
  const neighbours = Array.from({length: 16}, (_, i) => {
    const angle = i * 2.4;
    const r = 130 + 74 * Math.sqrt(i) + 30;
    return (
      <Node x={Math.cos(angle) * r * 0.78} y={Math.sin(angle) * r * 0.78}
        scale={() => pop(progress(crowd(), i * 0.04, 0.36 + i * 0.04))} rotation={() => i * 23 + clock() * (i % 2 ? 7 : -7)}>
        <IceCrystal size={34 + 26 * hash(i, 3)} />
      </Node>
    );
  });
  const zoomOut = () => 1 - 0.62 * smooth(crowd());
  const lens = createRef<Node>();
  overlay.add(
    <Node ref={lens} y={-60}>
      <Lens radius={345} fill={'#1d5a94'}>
        <Flat d={ellipse(-60, -80, 330)} fill={'#2b75b2'} />
        <Drift count={9} seed={6} width={640} height={640} time={clock} make={i => <Flat d={ellipse(0, 0, 5 + 5 * hash(i, 2))} fill={'#ffffff44'} />} />
        {neighbours}
        <Node scale={zoomOut}>{subject}</Node>
        <Flat d={ellipse(0, 0, 345)} fill={C.white} opacity={flash} />
      </Lens>
    </Node>,
  );

  // Progress row above the lens.
  const steps: {name: string; icon: IconName; at: number}[] = [
    {name: 'vapor', icon: 'vapor', at: cue('vapor')},
    {name: 'droplet', icon: 'drop', at: cue('droplets')},
    {name: 'ice', icon: 'ice', at: cue('ice')},
  ];
  overlay.add(
    <Node y={-690}>
      <Flat d={'M-290,0H290'} stroke={C.ink} lineWidth={22} lineCap={'round'} />
      <Flat d={() => `M-290,0H${-290 + 580 * smooth(progress(clock(), steps[0].at, steps[2].at + 0.2))}`} stroke={C.mustard} lineWidth={9} lineCap={'round'} />
      {steps.map((step, i) => {
        const on = () => pop(progress(clock(), step.at - 0.05, step.at + 0.3));
        return (
          <Node x={-290 + i * 290}>
            <Ink d={ellipse(0, 0, 68)} fill={() => (on() > 0.3 ? C.paper : '#47709c')} scale={() => 0.86 + 0.18 * on()} />
            <Node scale={() => 0.7 + 0.42 * on()} opacity={() => 0.3 + 0.7 * Math.min(1, on())}><Icon name={step.icon} /></Node>
            <Txt text={step.name} y={108} fontFamily={FONT} fontWeight={800} fontSize={50} fill={C.white} stroke={C.ink} lineWidth={14} lineJoin={'round'} strokeFirst opacity={() => 0.45 + 0.55 * Math.min(1, on())} />
          </Node>
        );
      })}
    </Node>,
  );

  lens().scale(0.8);
  yield* all(
    lens().scale(1, 0.9, easeOutBack),
    lens().y(-90, 7.5, easeInOutSine),
    (function* () {
      yield* at('clings', -0.3);
      yield* collect(1, cue('turns') - cue('clings') + 0.2, linear);
      yield* droplet(1, 0.8, easeOutBack);
    })(),
    (function* () {
      yield* at('ice', -0.12);
      yield* all(
        chain(flash(0.85, 0.06), flash(0, 0.4)),
        frozen(1, 0.4, linear),
        chain(lens().rotation(2.5, 0.06), lens().rotation(-2, 0.08), lens().rotation(0, 0.2)),
      );
      yield* at('Together', -0.05);
      yield* crowd(1, 1.4, linear);
    })(),
  );
};

const breath: Stage = function* ({clock, world, voice, at, cue}) {
  const mika = new Character({
    look: dress(MIKA, {accessories: ['scarf', 'beanie'], hair: {style: 'bob', color: MIKA.hair.color}}),
    clock, voice, x: -130, y: FLOOR, scale: 1.12, seed: 3,
  });
  mika.shiver(0.8);
  const puffs = [createSignal(0), createSignal(0)];

  world.layer(0, <Sky mood={'night'} />, <Stars count={70} time={clock} />, <Flat d={ellipse(300, -610, 74)} fill={'#fdf3cf'} />, <Flat d={ellipse(328, -628, 64)} fill={'#25315f'} />);
  world.layer(0.3, <Hills y={170} color={'#55649c'} rough={120} seed={6} />, <Treeline y={200} kind={'pine'} snow count={11} seed={4} size={0.62} color={'#34508a'} />);
  world.layer(0.55, <Hills y={250} color={'#a9bfe0'} rough={24} seed={3} />, <House x={345} y={285} lit snow width={190} scale={1.15} />, <Tree kind={'pine'} snow x={180} y={290} size={0.95} />, <Tree kind={'pine'} snow x={-440} y={290} size={1.25} />);
  world.layer(1, <Hills y={FLOOR + 20} color={C.frost} rough={14} seed={5} />, mika.node);
  world.layer(1.15, <Hills y={FLOOR + 230} color={'#cbe6f3'} rough={26} seed={12} />, <Hills y={FLOOR + 400} color={'#b7d9ec'} rough={30} seed={15} />);
  world.layer(1, <Node x={-60} y={-160}>
    {puffs.map((age, i) => <Puff age={age} seed={i * 13 + 2} size={74} reach={430} rise={110} color={'#f4fbff'} />)}
  </Node>);
  world.layer(1.3, <Snow time={clock} count={55} seed={4} />);

  yield* all(
    mika.pose('hug', 0.05),
    mika.express('cold', 0.05),
    world.moveTo({y: -30, zoom: 1.12}, 3.4, easeInOutSine),
    (function* () {
      yield* at('your', -0.25);
      yield* all(mika.look(0.75, -0.1, 0.25), mika.shiver(0, 0.3));
      yield* mika.express('blowing', 0.15);
      yield* all(puffs[0](1, 1.7, linear), delay(0.35, puffs[1](1, 1.6, linear)), delay(1, mika.express('happy', 0.3)), delay(1, mika.look(0.2, 0, 0.4)));
    })(),
    waitFor(cue('day')),
  );
};

const weather: Stage = function* ({clock, world, overlay, at, cue, duration}) {
  /** Where the two skies meet, and the height of each panel. */
  const SPLIT = -70;
  const [TOP, BOTTOM] = [960 + SPLIT, 960 - SPLIT];
  const dryX = createSignal(-760);
  const wetX = createSignal(-760);
  const spread = createSignal(0.3);
  const thickness = createSignal(15);

  const Panel = ({y, height, children}: {y: number; height: number; children?: Node[]}) => (
    <Rect y={y} width={1100} height={height} clip>{children}</Rect>
  ) as Node;
  const badge = (icon: IconName, text: string, color: string, y: number, when: number) => (
    <Node y={y} scale={() => pop(progress(clock(), when - 0.15, when + 0.2))}><Label text={text} size={68} color={color} /></Node>
  );

  world.drift(0);
  world.layer(
    1,
    <Panel y={SPLIT - TOP / 2} height={TOP}>
      <Rect width={1100} height={TOP} fill={'#f3b56f'} />
      <Flat d={ellipse(0, 0, 90)} x={330} y={-150} fill={'#fff0bd'} />
      <Hills y={300} color={'#d98f56'} rough={50} seed={4} />
      <Hills y={365} color={'#bd7347'} rough={30} seed={9} />
      <FlyingPlane x={dryX} y={90} scale={0.62} spread={0} length={620} width={27} />
    </Panel>,
    <Panel y={SPLIT + BOTTOM / 2} height={BOTTOM}>
      <Rect width={1100} height={BOTTOM} fill={'#3f86b5'} />
      <CloudField count={6} top={-300} bottom={-200} size={330} seed={14} drift={() => clock() * -12} color={'#7fb4d3'} shade={'#6aa3c6'} />
      <Drift count={16} seed={9} width={1100} height={700} time={clock} y={0} make={() => <Icon name={'drop'} scale={0.3} opacity={0.55} />} />
      <Contrail headX={() => wetX() - 48} headY={-150} originX={-900} length={2600} gap={95} width={thickness} spread={spread} />
      <Airliner x={wetX} y={-210} scale={0.62} />
      <Hills y={430} color={'#2d6a7d'} rough={30} seed={7} />
    </Panel>,
    <Flat y={SPLIT} d={'M-600,0H600'} stroke={C.ink} lineWidth={26} />,
    <Flat y={SPLIT} d={'M-600,0H600'} stroke={C.paper} lineWidth={12} />,
  );
  overlay.add([
    badge('cross', 'DRY AIR', C.paper, -680, cue('dry')),
    badge('drop', 'HUMID AIR', '#bfe6f7', 40, cue('humid')),
  ]);

  yield* all(
    dryX(330, duration - 0.3, easeOutQuad),
    (function* () {
      yield* at('humid', -0.5);
      yield* all(
        wetX(620, duration - cue('humid') + 0.4, easeOutCubic),
        delay(0.9, spread(1, 2.2, easeInOutSine)),
        delay(0.9, thickness(25, 2.2, easeInOutSine)),
      );
    })(),
  );
};

const answer: Stage = function* ({clock, world, overlay, voice, at, cue, duration}) {
  const planeX = createSignal(-760);
  const mika = new Character({look: MIKA, clock, voice, x: -150, y: FLOOR, scale: 1.06, seed: 2});

  world.layer(0, <Sky mood={'sunset'} />, <Sun x={-250} y={60} radius={120} color={'#ffe7a3'} time={clock} />);
  world.layer(0.25, <CloudField count={5} top={-260} bottom={60} size={360} seed={17} drift={() => clock() * -10} color={'#ffe3cf'} shade={'#f6b49a'} />);
  world.layer(0.35, <FlyingPlane x={planeX} y={-470} scale={0.6} width={17} spread={0.7} />);
  world.layer(0.45, <Hills y={230} color={'#c98a86'} rough={80} seed={3} />);
  world.layer(0.62, <Town y={272} count={9} seed={5} span={1500} lit />, <ControlTower x={345} y={280} scale={0.85} />, <Hills y={275} color={'#8d7a86'} rough={12} seed={8} />);
  world.layer(1, <Hills y={FLOOR + 30} color={'#4d6f74'} rough={12} seed={5} />, <Bush x={390} y={FLOOR + 34} color={'#3d6168'} />, mika.node);
  world.layer(1.25, <Tufts y={FLOOR + 90} depth={420} count={16} seed={3} color={'#3a5a61'} />);

  const tag = createRef<Node>();
  const arrow = createRef<Path>();
  overlay.add([
    <Arrow curve={arrow} from={[-60, -640]} to={[-190, -490]} bow={-0.25} color={C.mustard} />,
    <Node ref={tag} x={60} y={-690} scale={0}><Label text={'a cloud of ice!'} size={66} color={C.paper} /></Node>,
  ]);
  arrow().end(0);

  world.frame({zoom: 1.12, y: 20});
  yield planeX(560, duration + 0.2, easeOutCubic);
  yield* all(
    world.moveTo({zoom: 1, y: -10}, 3.2, easeInOutCubic),
    (function* () {
      yield* all(mika.express('happy', 0.2), mika.pose('explain', 0.5));
      yield* at('isn’t', -0.1);
      yield* mika.pose('shrug', 0.35);
      yield* at('cloud', -0.4);
      yield* all(mika.pose('rest', 0.35), mika.pointAt({x: 250, y: -470}, 0.45));
      yield* at('drawn', 0.1);
      yield* all(mika.look(0, 0, 0.35), mika.express('happy', 0.2));
      yield* waitFor(0.45);
      yield* mika.react('happy', 34);
      yield* mika.wave(2);
    })(),
    (function* () {
      yield* at('ice', -0.15);
      yield* tag().scale(1, 0.4, easeOutBack);
      yield* drawArrow(arrow, 0.45);
    })(),
  );
};

export const stages: Record<string, Stage> = {question, exhaust, freeze, breath, weather, answer};
