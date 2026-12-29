import {Node, NodeProps} from '@motion-canvas/2d';
import {all, chain, delay, easeInOutCubic, waitFor} from '@motion-canvas/core';
import {Actor, Bush, C, CloudField, Flower, Hills, MIKA, Sky, Stage, Sun, Treeline, Tufts, blob, Flat, Ink, wobble} from 'frame-assistant';

const LEAVES = blob([[0, -900], [130, -870], [230, -760], [262, -620], [220, -490], [110, -430], [-10, -396], [-130, -428], [-228, -500], [-262, -630], [-220, -770], [-120, -880]]);

/** A big old tree whose crown sways a little. */
const OldTree = ({time, ...props}: NodeProps & {time: () => number}): Node => (
  <Node {...props}>
    <Ink d={'M-46,0C-30,-60 -30,-220 -38,-330L-96,-450L-60,-460L-6,-380L40,-470L78,-456L34,-320C26,-200 32,-60 52,0C30,-10 -24,-10 -46,0Z'} fill={'#8a5a44'} />
    <Flat d={'M18,-330C14,-200 16,-80 30,-12L50,-2C32,-60 26,-200 34,-320Z'} fill={'#6f4535'} />
    <Node rotation={() => 1.1 * wobble(time() * 0.9, 4)}>
      <Ink d={LEAVES} fill={'#5fae62'} />
      <Flat d={LEAVES} fill={'#5fae62'} clip>
        <Flat d={'M300,-900C240,-560 60,-470 -280,-500V-380H300Z'} fill={'#478f56'} />
        {[[-120, -760], [-30, -820], [-160, -640], [60, -720], [-40, -660], [150, -640], [30, -560]].map(([x, y]) => (
          <Flat d={`M${x - 26},${y}Q${x},${y - 22} ${x + 26},${y}`} stroke={'#8bcb7a'} lineWidth={9} lineCap={'round'} />
        ))}
      </Flat>
      <Ink d={LEAVES} />
    </Node>
  </Node>
) as Node;

const stroll: Stage = function* ({clock, world, voice, mouth, at}) {
  const mika = new Actor({look: MIKA, clock, voice, mouth, x: -650, y: 305, scale: 1.45, facing: 'right'});

  world.layer(0, <Sky mood={'day'} />, <Sun x={-330} y={-640} time={clock} />);
  world.layer(0.25, <CloudField count={5} top={-560} bottom={-60} drift={() => clock() * -8} />);
  world.layer(0.6, <Hills y={185} rough={60} />, <Treeline y={225} seed={7} size={0.5} count={9} />);
  world.layer(1, <Hills y={280} rough={8} color={C.grassDark} />, <OldTree x={325} y={296} time={clock} />, <Flat d={'M-1300,300C-600,286 500,290 1300,306V372C500,386 -500,380 -1300,366Z'} fill={'#d9bd86'} />, <Flat d={'M-1300,358C-500,372 500,378 1300,364V372C500,386 -500,380 -1300,366Z'} fill={'#c2a26a'} />, <Bush x={-430} y={306} />, mika.node);
  world.layer(1.2, <Tufts y={520} depth={420} />, <Flower x={-330} y={640} scale={1.5} />, <Flower x={-250} y={730} scale={1.7} color={C.mustard} />, <Flower x={300} y={690} scale={1.6} color={C.mustard} />, <Flower x={385} y={780} scale={1.8} />);
  world.frame({y: -30, zoom: 1.04});

  yield* mika.walkTo(-110, {length: 92, beat: 0.42});
  // She notices the tree: eyes first, then the head tips back.
  yield* all(mika.gaze([0.7, -0.8], 0.18), delay(0.1, mika.headTilt(-9, 0.45, easeInOutCubic)), delay(0.15, mika.express('curious')));
  yield* waitFor(0.5);
  yield* all(mika.look(0, 0, 0.35), mika.express('neutral'));
  yield* all(
    // Side-on for the first words, then three-quarter, then to the viewer.
    chain(at('tree', -0.25), all(mika.look(0.6, -0.5), mika.gesture('offer'))),
    chain(at('every'), mika.turnTo('threeQuarterRight', 0.6)),
    chain(at('once', -0.1), all(mika.turnTo('front', 0.6), mika.look(0, 0), mika.gesture('explain'))),
    chain(at('asked'), mika.express('curious')),
    chain(at('leaves', -0.12), mika.accent(0.8)),
    chain(at('green', -0.12), all(mika.accent(1.1), mika.express('happy'))),
    chain(at('green', 0.45), mika.gesture('rest', 0.55)),
  );
};

export const stages: Record<string, Stage> = {stroll};
