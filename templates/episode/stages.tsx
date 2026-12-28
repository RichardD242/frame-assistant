import {all, chain, createRef, easeOutBack} from '@motion-canvas/core';
import {Node, Path} from '@motion-canvas/2d';
import {
  Arrow, Bush, C, Character, CloudField, drawArrow, Hills, House, Label, OTIS, Sky, Stage, Sun, Title, Town, Treeline, Tufts,
} from 'frame-assistant';

const hello: Stage = function* ({clock, world, overlay, voice, lines, at}) {
  const host = new Character({look: OTIS, clock, voice, y: 330, x: 0});

  // Back to front; a lower depth is further away.
  world.layer(0, <Sky mood={'day'} />, <Sun x={-400} y={-780} time={clock} />);
  world.layer(0.25, <CloudField count={5} top={-250} bottom={60} drift={() => clock() * -10} />);
  world.layer(0.6, <Town y={280} seed={11} span={1400} />, <Treeline y={300} seed={7} size={0.5} count={9} />);
  world.layer(1, <Hills y={330} rough={12} color={C.grassDark} />, <Bush x={-390} y={345} />, host.node);
  world.layer(1.25, <Tufts y={440} depth={420} />);
  overlay.add(<Title y={-600} text={'What is your\n*big question?*'} clock={clock} words={lines[0].words} />);

  yield* all(
    world.moveTo({zoom: 1.08, y: -20}, 3),
    chain(host.enter('right', 60, 1.4), host.pose('explain')),
    chain(at('surprising'), host.react('surprised'), host.express('happy')),
  );
};

const idea: Stage = function* ({clock, world, overlay, voice, at}) {
  const host = new Character({look: OTIS, clock, voice, y: 330, x: -190});
  const label = createRef<Node>();
  const arrow = createRef<Path>();

  world.layer(0, <Sky mood={'sunset'} />);
  world.layer(0.4, <Hills y={250} color={'#c98a86'} rough={70} />);
  world.layer(1, <Hills y={330} rough={12} color={'#4d6f74'} />, <House x={210} y={345} outlined />, host.node);
  world.layer(1.25, <Tufts y={440} depth={420} color={'#3a5a61'} />);
  overlay.add([
    <Arrow curve={arrow} from={[210, -400]} to={[215, 40]} bow={0.2} color={C.mustard} />,
    <Node ref={label} x={210} y={-460} scale={0}><Label text={'one idea'} size={64} /></Node>,
  ]);
  arrow().end(0);

  yield* at('arrow');
  yield* all(
    label().scale(1, 0.35, easeOutBack),
    drawArrow(arrow),
    host.pointAt({x: 210, y: 0}),
    host.express('happy'),
  );
};

export const stages: Record<string, Stage> = {hello, idea};
