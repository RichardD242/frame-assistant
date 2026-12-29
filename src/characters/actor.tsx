import {Line, Node} from '@motion-canvas/2d';
import {
  all, createSignal, delay, easeInOutCubic, easeInOutSine, easeInQuad, easeOutBack, easeOutCubic, easeOutQuad,
  linear, SimpleSignal, ThreadGenerator, tween, Vector2, waitFor,
} from '@motion-canvas/core';
import {blob, ellipse, Flat, Ink} from '../art/draw';
import {C, OUTLINE} from '../art/theme';
import {contactPoint, FootState, planWalk, SHOE, WalkPlan, walkAt} from '../core/gait';
import {blinkAt, clamp, lerp, Point, progress, smooth, solveLimb, wobble} from '../core/math';
import {MouthPose, MOUTHS} from '../core/mouths';
import {project, solveLimb3, Space, turnOutline} from '../core/space';
import {report, screenBox} from '../engine/probe';
import type {CharacterLook} from './looks';
import {BOB_BACK, BOB_FRONT, BOB_STRANDS, HEAD, SHORT_HAIR, TORSO, Views} from './outlines';
import {EXPRESSIONS, ExpressionName, Face, HandShape} from './poses';

const QUARTER = Math.PI / 2;
const UPPER_ARM = 86;
const FOREARM = 84;
const THIGH = 80;
const SHIN = 80;
const HIP = 178;
const HIP_X = 32;
const SHOULDER = {x: 63, y: -158};
const NECK = -192;
/** Side-on, the feet stand a little apart so that both can be seen. */
const STANCE = 15;

const HANDS: Record<HandShape, string> = {
  relaxed: 'M-12,-15C-2,-22 6,-30 16,-28C24,-26 22,-18 18,-15C32,-14 36,-4 34,6C32,18 14,22 -12,16Z',
  point: 'M-12,-16C0,-24 14,-24 24,-17L58,-15C69,-14 69,0 58,1L34,2C36,16 18,24 -12,17Z',
  open: 'M-12,-15C-2,-19 4,-26 8,-34C13,-43 27,-38 23,-26L21,-18L44,-22C55,-23 57,-10 46,-8L51,-7C62,-6 62,7 50,7L45,8C54,11 51,22 41,20L22,20C10,25 -2,20 -12,16Z',
};

/** Where the body faces, as names or degrees: 0 is the viewer, 90 screen right. */
export type Facing = 'front' | 'right' | 'left' | 'threeQuarterRight' | 'threeQuarterLeft' | number;
const DEGREES = {front: 0, right: 90, left: -90, threeQuarterRight: 45, threeQuarterLeft: -45};
const radians = (facing: Facing) => ((typeof facing === 'number' ? facing : DEGREES[facing]) * Math.PI) / 180;

/** A hand in body space, written for the arm on screen right, and where its elbow points. */
interface Reach {
  hand: Space;
  elbow: Space;
  shape: HandShape;
}

export interface Gesture {
  left: Reach;
  right: Reach;
  lean?: number;
}

const HANG: Reach = {hand: {x: 82, y: 6, z: 14}, elbow: {x: 0.5, y: 0, z: -1}, shape: 'relaxed'};
const OFFER: Reach = {hand: {x: 140, y: -98, z: 104}, elbow: {x: 0.1, y: 1, z: -0.5}, shape: 'open'};

export const GESTURES = {
  rest: {left: HANG, right: HANG},
  explain: {left: {...OFFER, hand: {x: 126, y: -66, z: 92}}, right: {...OFFER, hand: {x: 150, y: -132, z: 104}}, lean: 1.5},
  offer: {left: HANG, right: {hand: {x: 160, y: -150, z: 128}, elbow: {x: 0.1, y: 1, z: -0.4}, shape: 'open'}, lean: 1},
  pointUp: {left: HANG, right: {hand: {x: 112, y: -298, z: 58}, elbow: {x: 1, y: 0.5, z: -0.2}, shape: 'point'}, lean: -2},
  ponder: {
    left: {hand: {x: -14, y: -66, z: 70}, elbow: {x: 0.7, y: 1, z: -0.3}, shape: 'relaxed'},
    right: {hand: {x: 18, y: -178, z: 84}, elbow: {x: 0.6, y: 1, z: 0}, shape: 'relaxed'},
    lean: 1,
  },
} satisfies Record<string, Gesture>;

export type GestureName = keyof typeof GESTURES;

export interface ActorOptions {
  look: CharacterLook;
  /** Scene seconds; drives breathing, blinking and other idle motion. */
  clock: () => number;
  /** Loudness 0..1. Usually `ctx.voice`. */
  voice?: () => number;
  /** Mouth shape for the sound being spoken. Usually `ctx.mouth`. */
  mouth?: () => MouthPose;
  x?: number;
  /** Ground level under the feet. */
  y?: number;
  scale?: number;
  facing?: Facing;
  seed?: number;
}

type Side = 1 | -1;
type Vector = ReturnType<typeof Vector2.createSignal>;

interface Arm {
  /** x and y of the hand; depth is separate because Motion Canvas vectors are flat. */
  hand: Vector;
  depth: SimpleSignal<number>;
  elbow: Vector;
  elbowDepth: SimpleSignal<number>;
  shape: SimpleSignal<HandShape>;
}

interface Foot extends Record<'x' | 'y' | 'pitch' | 'turn', SimpleSignal<number>> {
  contact: SimpleSignal<FootState['contact']>;
}

const mix = (a: string, b: string, t: number) => {
  const channel = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map(i => Math.round(lerp(channel(a, i), channel(b, i), t)).toString(16).padStart(2, '0')).join('')}`;
};
/** A line through a few points that turns with the head. */
const turnLine = ({front, half, side}: Views, turn: number): [number, number][] => {
  const t = clamp(Math.abs(turn) / QUARTER) * 2;
  const way = turn < 0 ? -1 : 1;
  return front.map((p, i) => {
    const [a, b, k] = t < 1 ? [p, [half[i][0] * way, half[i][1]], t] : [[half[i][0] * way, half[i][1]], [side[i][0] * way, side[i][1]], t - 1];
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  });
};
/** Smooth open path through four points. */
const curve = ([a, b, c, d]: [number, number][]) => {
  const at = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`;
  return `M${at(...a)}Q${at(b[0], b[1])} ${at((b[0] + c[0]) / 2, (b[1] + c[1]) / 2)}Q${at(...c)} ${at(...d)}`;
};
const tick = (p: Point) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;

/**
 * A character that can be seen from the front, either side and in between. It is built in simple 3D: joints
 * and features have a depth, and turning the body projects them again, so front,
 * three-quarter and side views and every angle between them are one drawing.
 *
 * `Character` is the older, front-facing rig and stays as it was.
 */
export class Actor {
  public readonly node: Node;

  /** Middle of the body, in the parent's units. */
  public readonly x: SimpleSignal<number>;
  public readonly y: SimpleSignal<number>;
  /** Angles in radians. The head leads a turn, the body follows, the hair settles last. */
  public readonly headTurn: SimpleSignal<number>;
  public readonly bodyTurn: SimpleSignal<number>;
  public readonly hairTurn: SimpleSignal<number>;
  public readonly headTilt = createSignal(0);
  public readonly lean = createSignal(0);
  public readonly gaze = Vector2.createSignal(0);
  public readonly hop = createSignal(0);
  /** 0..1; positive is flatter and wider. */
  public readonly squash = createSignal(0);
  /** Set to 0 while somebody else is speaking. */
  public readonly speaks = createSignal(1);
  public readonly face: Record<keyof Face, SimpleSignal<number>>;

  private readonly arms: Record<Side, Arm>;
  private readonly feet: Record<Side, Foot>;
  private readonly walking = createSignal(0);
  private readonly rise = createSignal(0);
  private readonly phase = createSignal(0);
  /** Which foot took the first step of the current walk. */
  private readonly leader = createSignal<Side>(1);
  private readonly lids = createSignal(1);
  private readonly stress = createSignal(0);
  private readonly scale: number;
  private readonly seed: number;
  private readonly clock: () => number;

  public constructor(private readonly options: ActorOptions) {
    const {look, x = 0, y = 0, scale = 1, facing = 'front', seed = 0} = options;
    const turn = radians(facing);
    this.scale = scale;
    this.seed = seed;
    this.clock = options.clock;
    this.x = createSignal(x);
    this.y = createSignal(y);
    this.headTurn = createSignal(turn);
    this.bodyTurn = createSignal(turn);
    this.hairTurn = createSignal(turn);
    this.face = Object.fromEntries(Object.entries(EXPRESSIONS.neutral).map(([k, v]) => [k, createSignal(v)])) as Record<keyof Face, SimpleSignal<number>>;
    this.arms = {[-1]: this.createArm(-1), 1: this.createArm(1)} as Record<Side, Arm>;
    this.feet = {[-1]: this.createFoot(-1, turn), 1: this.createFoot(1, turn)} as Record<Side, Foot>;

    // The body moves inside the node, because planted feet must not move with it.
    const middle = () => this.x() / scale;
    this.node = (
      <Node y={() => this.y()} scale={scale}>
        <Flat d={() => ellipse(middle(), 6, 100 - this.hop() * 0.3, 13)} fill={'#1c25412b'} />
        <Node y={() => -this.hop()} x={middle} scale={() => [1 + this.squash() * 0.6, 1 - this.squash()]}>
          <Node x={() => -middle()}>
            {this.drawLeg(-1)}
            {this.drawLeg(1)}
          </Node>
          <Node y={() => this.hipY()} rotation={() => this.lean() + this.walking() * Math.sin(this.bodyTurn()) * (4 + 1.5 * Math.sin(this.phase() * Math.PI * 2))}>
            <Node zIndex={-3}>{this.drawHairBack()}</Node>
            {this.drawArm(-1)}
            {this.drawArm(1)}
            {this.drawTorso()}
            <Node zIndex={2}>{this.drawScarf()}</Node>
            <Node zIndex={3}>{this.drawHead(look)}</Node>
          </Node>
        </Node>
      </Node>
    ) as Node;
  }

  // ---- Actions -----------------------------------------------------------

  /** Changes the expression smoothly. */
  public *express(name: ExpressionName, seconds = 0.28): ThreadGenerator {
    const target = EXPRESSIONS[name];
    const keys = Object.keys(target) as (keyof Face)[];
    yield* all(...keys.map(k => this.face[k](target[k], seconds, easeInOutCubic)));
  }

  public *gesture(name: GestureName | Gesture, seconds = 0.45, mirror = false): ThreadGenerator {
    const g: Gesture = typeof name === 'string' ? GESTURES[name] : name;
    const [left, right] = mirror ? [g.right, g.left] : [g.left, g.right];
    yield* all(
      this.reach(-1, left, seconds),
      // The second arm trails a little, so the two never move like one object.
      delay(0.05, this.reach(1, right, seconds)),
      this.lean((g.lean ?? 0) * (mirror ? -1 : 1), seconds, easeInOutCubic),
    );
  }

  /** Moves the eyes, then lets the head tilt after them. */
  public *look(x: number, y: number, seconds = 0.3): ThreadGenerator {
    yield* all(this.gaze([x, y], seconds * 0.5, easeOutCubic), delay(seconds * 0.2, this.headTilt(x * y * 8, seconds * 0.8, easeInOutCubic)));
  }

  /** Underlines a spoken word: a dip, then hands, head and brows lift together. */
  public *accent(strength = 1, seconds = 0.5): ThreadGenerator {
    yield* this.stress(-0.35 * strength, seconds * 0.22, easeInOutSine);
    yield* this.stress(strength, seconds * 0.24, easeOutQuad);
    yield* this.stress(0, seconds * 0.54, easeInOutSine);
  }

  /** Turns on the spot: eyes, head, body, then the hair, while the feet step round. */
  public *turnTo(facing: Facing, seconds = 0.6): ThreadGenerator {
    const target = radians(facing);
    const from = this.bodyTurn();
    const change = target - from;
    if (Math.abs(change) < 0.01) return;
    const way = Math.sign(change) as Side;
    // The foot on the inside of the turn opens first.
    const first = way;
    yield* all(
      this.gaze.x(way * 0.8, seconds * 0.2, easeOutQuad).to(0, seconds * 0.5, easeInOutSine),
      delay(seconds * 0.06, this.lids(0, seconds * 0.12, easeOutQuad).to(0, seconds * 0.1).to(1, seconds * 0.16, easeInOutSine)),
      this.headTurn(target, seconds * 0.72, easeInOutCubic),
      delay(seconds * 0.16, this.bodyTurn(target, seconds * 0.76, easeInOutCubic)),
      delay(seconds * 0.2, this.hairTurn(target, seconds, t => easeOutBack(smooth(t)))),
      this.squash(0.025, seconds * 0.4, easeInOutSine).to(0, seconds * 0.6, easeInOutSine),
      delay(seconds * 0.12, this.placeFoot(first, target, seconds * 0.42)),
      delay(seconds * 0.5, this.placeFoot(-first as Side, target, seconds * 0.42)),
    );
  }

  /** Walks to an x position in whole steps, turning side-on first if needed. */
  public *walkTo(x: number, {length = 104, beat = 0.4}: {length?: number; beat?: number} = {}): ThreadGenerator {
    if (Math.abs(x - this.x()) < 1) return;
    const way: Side = x > this.x() ? 1 : -1;
    if (Math.abs(this.bodyTurn() - way * QUARTER) > 0.05) yield* this.turnTo(way * 90);
    // The rear foot starts, as it would in life.
    const leader: Side = this.stance(1, way * QUARTER) * way < 0 ? 1 : -1;
    this.leader(leader);
    const ahead = (side: Side) => this.stance(side, way * QUARTER) * way;
    const plan: WalkPlan = planWalk(this.x() / this.scale, x / this.scale, {length, beat, stance: {first: ahead(leader), second: ahead(-leader as Side)}});
    // The upper body arrives a moment after the feet and rocks back.
    const settle = delay(plan.duration - beat * 0.5, all(
      this.lean(-3 * way, beat * 0.6, easeOutQuad).to(0, beat * 1.1, easeInOutSine),
      this.headTilt(4 * way, beat * 0.7, easeOutQuad).to(0, beat * 1.1, easeInOutSine),
    ));
    yield* all(settle, tween(plan.duration, value => {
      const now = walkAt(plan, value * plan.duration);
      this.x(now.x * this.scale);
      this.rise(now.rise);
      this.phase(now.phase);
      this.walking(smooth(now.amount));
      for (const [side, state] of [[leader, now.first], [-leader as Side, now.second]] as [Side, FootState][]) {
        const foot = this.feet[side];
        foot.x(state.x);
        foot.y(state.y);
        foot.pitch(state.pitch);
        foot.contact(state.contact);
        foot.turn(way * QUARTER);
      }
    }));
  }

  /** A small jump of surprise or delight, with anticipation and landing. */
  public *react(name: ExpressionName = 'surprised', height = 40): ThreadGenerator {
    yield* this.squash(0.07, 0.12, easeOutQuad);
    yield* all(this.express(name, 0.16), this.squash(-0.05, 0.12, easeOutQuad), this.hop(height, 0.17, easeOutQuad));
    yield* all(this.hop(0, 0.16, easeInQuad), this.squash(0, 0.16, linear));
    yield* this.squash(0.06, 0.07, easeOutQuad);
    yield* this.squash(0, 0.2, easeOutBack);
  }

  // ---- State -------------------------------------------------------------

  private createArm(side: Side): Arm {
    const {hand, elbow, shape} = HANG;
    return {
      hand: Vector2.createSignal([hand.x * side, hand.y]),
      depth: createSignal(hand.z),
      elbow: Vector2.createSignal([elbow.x * side, elbow.y]),
      elbowDepth: createSignal(elbow.z),
      shape: createSignal<HandShape>(shape),
    };
  }

  private createFoot(side: Side, turn: number): Foot {
    return {
      x: createSignal(this.x() / this.scale + this.stance(side, turn)),
      y: createSignal(0),
      pitch: createSignal(0),
      turn: createSignal(this.footTurn(side, turn)),
      contact: createSignal<FootState['contact']>('flat'),
    };
  }

  /** Where a standing foot is, measured from the middle of the body. */
  private stance(side: Side, turn: number): number {
    return side * (HIP_X + 2) * Math.cos(turn) + side * STANCE * Math.abs(Math.sin(turn));
  }

  private footTurn(side: Side, turn: number): number {
    return clamp(turn + side * 0.5 * Math.cos(turn), -QUARTER, QUARTER);
  }

  private *reach(side: Side, {hand, elbow, shape}: Reach, seconds: number): ThreadGenerator {
    const arm = this.arms[side];
    const settle = (t: number) => (t < 0.8 ? 1.03 * easeInOutCubic(t / 0.8) : lerp(1.03, 1, smooth((t - 0.8) / 0.2)));
    yield* all(
      arm.hand([hand.x * side, hand.y], seconds, settle),
      arm.depth(hand.z, seconds, settle),
      arm.elbow([elbow.x * side, elbow.y], seconds, easeInOutCubic),
      arm.elbowDepth(elbow.z, seconds, easeInOutCubic),
      waitFor(seconds * 0.45, (function* () { arm.shape(shape); })()),
    );
  }

  /** Lifts a foot and puts it down where it belongs after a turn. */
  private *placeFoot(side: Side, turn: number, seconds: number): ThreadGenerator {
    const foot = this.feet[side];
    foot.contact(null);
    yield* all(
      foot.x(this.x() / this.scale + this.stance(side, turn), seconds, easeInOutSine),
      foot.turn(this.footTurn(side, turn), seconds, easeInOutSine),
      foot.y(-15, seconds / 2, easeOutQuad).to(0, seconds / 2, easeInQuad),
    );
    foot.contact('flat');
  }

  private breath = () => Math.sin(this.clock() * 2.2 + this.seed);
  private voice = () => clamp((this.options.voice?.() ?? 0) * this.speaks());
  private hipY = () => -HIP + this.walking() * (13 - 11 * this.rise());
  /** -1..1 forward swing of the leg on this side, a moment ago if `late`. */
  private legSwing = (side: Side, late = 0) =>
    this.walking() * -Math.cos(Math.PI * (this.phase() - late)) * (side === this.leader() ? 1 : -1);
  /** The shoulders turn against the hips while walking. */
  private chestTurn = () => this.bodyTurn() - this.legSwing(1) * 0.16;
  /** Hair and scarf ends trail behind turns and bounce with each step. */
  private trail = () => (this.hairTurn() - this.headTurn()) * 34 + this.walking() * Math.sin(this.bodyTurn()) * (-7 + 5 * Math.sin(this.phase() * Math.PI * 2 - 1.1));

  // ---- Legs --------------------------------------------------------------

  private drawLeg(side: Side): Node {
    const {trousers, shoes} = this.options.look;
    const foot = this.feet[side];
    const tip = () => ((foot.pitch() * Math.PI) / 180) * (Math.sin(foot.turn()) < 0 ? -1 : 1);
    const limb = () => {
      const hip = {x: this.x() / this.scale + side * HIP_X * Math.cos(this.bodyTurn()) * 0.8, y: this.hipY() + 4};
      const ankle = {x: foot.x() + SHOE.ankle * Math.sin(tip()), y: foot.y() - SHOE.ankle * Math.cos(tip())};
      const bend = clamp(-Math.sin(this.bodyTurn()) * lerp(0.4, 1.2, this.walking()) - side * 0.12 * Math.cos(this.bodyTurn()), -1, 1);
      return {hip, ...solveLimb(hip, ankle, THIGH, SHIN, bend)};
    };
    const points = () => {
      const {hip, joint, end} = limb();
      return [hip, joint, end].map(p => new Vector2(p.x, p.y));
    };
    const far = () => clamp(side * Math.sin(this.bodyTurn()));
    const shoe = () => {
      const f = Math.sin(foot.turn());
      const [l, r] = [27 + 27 * Math.max(0, -f), 27 + 27 * Math.max(0, f)];
      return `M-21,-14L-21,-1H21L21,-14C27,-2 ${r - 8},-3 ${r},14Q${r + 3},27 ${r - 6},28H${6 - l}Q${-l - 3},27 ${-l},14C${8 - l},-3 -27,-2 -21,-14Z`;
    };
    const sole = () => {
      const f = Math.sin(foot.turn());
      return `M${-26 - 27 * Math.max(0, -f)},22H${26 + 27 * Math.max(0, f)}`;
    };

    report(() => {
      // Measured from the drawn leg, so an overstretched leg counts as a slide.
      const {end} = limb();
      const way = Math.sin(foot.turn()) < 0 ? -1 : 1;
      const contact = foot.contact();
      const at = contactPoint({x: end.x - SHOE.ankle * Math.sin(tip()), y: end.y + SHOE.ankle * Math.cos(tip()), pitch: foot.pitch(), contact}, way);
      return {feet: [{id: `${this.options.look.name} ${side < 0 ? 'left' : 'right'} ${contact ?? 'foot'}`, x: at.x * this.scale, y: at.y * this.scale, planted: contact !== null && this.hop() < 0.5}]};
    });

    return (
      <Node zIndex={() => (far() > 0 ? -1 : 1)}>
        <Line points={points} radius={26} stroke={C.ink} lineWidth={44 + OUTLINE * 2} lineCap={'round'} />
        <Line points={points} radius={26} stroke={() => mix(trousers, C.ink, far() * 0.3)} lineWidth={44} lineCap={'round'} />
        <Node x={() => limb().end.x} y={() => limb().end.y} rotation={() => (tip() * 180) / Math.PI}>
          <Ink d={shoe} fill={() => mix(shoes, C.ink, far() * 0.3)} />
          <Flat d={sole} stroke={'#fff8ea'} lineWidth={6} lineCap={'round'} opacity={() => 0.9 - far() * 0.35} />
        </Node>
      </Node>
    ) as Node;
  }

  // ---- Body --------------------------------------------------------------

  private outline(views: Views, turn: () => number, adjust?: (p: [number, number], i: number) => [number, number]) {
    return () => {
      const points = turnOutline(views.front, views.half, views.side, turn());
      return blob(adjust ? points.map(adjust) : points);
    };
  }

  private drawTorso(): Node {
    const {coat, skinShade} = this.options.look;
    const turn = this.bodyTurn;
    const s = () => Math.sin(turn());
    const body = this.outline(TORSO, turn, ([x, y], i) => {
      const hem = i >= 6 && i <= 10 ? 1 : 0;
      const chest = i <= 3 || i >= 13 ? this.breath() * 1.4 : 0;
      return [x + hem * this.walking() * s() * -6 * Math.sin(this.phase() * Math.PI * 2) + Math.sign(x) * chest * 0.6, y - chest];
    });
    /** Something sewn to the front of the coat. */
    const on = (x: number, z: number) => ({
      x: () => project({x, y: 0, z}, turn()).x,
      wide: () => clamp((project({x: x * 1.1, y: 0, z}, turn()).near / Math.max(z, 40)) * 1.05, 0, 1),
    });
    const seam = on(0, 57);
    const button = on(13, 55);
    const pockets = [on(-46, 16), on(46, 16)];
    return (
      <Node>
        <Ink d={'M-22,-222V-170H22V-222Z'} x={() => 5 * s()} fill={skinShade} />
        <Ink d={body} fill={coat.color} />
        <Flat d={body} fill={coat.color} clip>
          <Flat d={'M46,-200C62,-120 56,-20 48,60H140V-200Z'} x={() => -30 * Math.abs(s())} fill={coat.shade} />
          <Flat d={'M-120,22H120V60H-120Z'} fill={coat.trim} />
          <Flat d={'M0,-180V60'} x={seam.x} stroke={C.ink} lineWidth={5} />
          {[-100, -56, -12].map(y => <Flat d={ellipse(0, y, 5.5)} x={button.x} scale={() => [Math.max(0.01, button.wide()), 1]} fill={C.ink} />)}
          {pockets.map(p => (
            <Node x={p.x} scale={() => [Math.max(0.01, p.wide()), 1]}>
              <Flat d={'M-18,-34H18V-10Q18,-2 10,-2H-10Q-18,-2 -18,-10Z'} stroke={C.ink} lineWidth={5} lineJoin={'round'} />
            </Node>
          ))}
        </Flat>
        <Ink d={body} />
      </Node>
    ) as Node;
  }

  private drawArm(side: Side): Node {
    const {coat, skin} = this.options.look;
    const arm = this.arms[side];
    const limb = () => {
      const turn = this.chestTurn();
      const w = this.walking();
      const root = {x: side * SHOULDER.x, y: SHOULDER.y - this.breath() * 1.4, z: 0};
      const talk = this.voice() * 6 * Math.sin(this.clock() * 5.2 + side);
      const posed = {
        x: arm.hand.x() + 2.5 * wobble(this.clock(), side + this.seed),
        y: arm.hand.y() + talk - this.stress() * (side === 1 ? 26 : 15) * progress(-arm.hand.y(), 20, 60) + 2.5 * wobble(this.clock() * 0.8, side + 7),
        // Reaching straight at the viewer hides the arm, so depth is played down from the front.
        z: arm.depth() * lerp(0.3, 1, Math.abs(Math.sin(turn))),
      };
      // Walking: the arm swings from the shoulder, the forearm a moment later.
      const upper = -this.legSwing(side, 0.05) * 0.5 - 0.04;
      const lower = upper + 0.42 - this.legSwing(side, 0.22) * 0.3;
      const swung = {
        x: side * (SHOULDER.x + 5),
        y: root.y + UPPER_ARM * Math.cos(upper) + FOREARM * Math.cos(lower),
        z: UPPER_ARM * Math.sin(upper) + FOREARM * Math.sin(lower),
      };
      const hand = {x: lerp(posed.x, swung.x, w), y: lerp(posed.y, swung.y, w), z: lerp(posed.z, swung.z, w)};
      const {joint, end} = solveLimb3(root, hand, UPPER_ARM, FOREARM, {x: arm.elbow.x() * (1 - w), y: arm.elbow.y() * (1 - w), z: lerp(arm.elbowDepth(), -1, w)});
      return [root, joint, end].map(p => project(p, turn));
    };
    const points = () => limb().map(p => new Vector2(p.x, p.y));
    const angle = () => {
      const [, joint, end] = limb();
      return Math.atan2(end.y - joint.y, end.x - joint.x);
    };
    /** Thumbs point forwards on a hanging arm and up on a raised one. */
    const flip = () => {
      const hanging = Math.sin(angle());
      const forwards = clamp(Math.sin(this.bodyTurn()) * 3 - side * Math.cos(this.bodyTurn()), -1, 1);
      const raised = Math.cos(angle()) >= 0 ? 1 : -1;
      const t = smooth(progress(hanging, 0.62, 0.82));
      const v = lerp(raised, forwards, t);
      return Math.abs(v) < 0.25 ? (v < 0 ? -0.25 : 0.25) : v;
    };
    const far = () => clamp(side * Math.sin(this.bodyTurn()));
    const colour = () => mix(coat.color, coat.shade, clamp(far() * 1.2));
    return (
      <Node zIndex={() => (far() > 0.42 ? -2 : 1)}>
        <Node x={() => limb()[2].x} y={() => limb()[2].y} rotation={() => (angle() * 180) / Math.PI}>
          <Ink d={() => HANDS[arm.shape()]} x={14} scale={() => [1.08, 1.08 * flip()]} fill={skin} w={6} />
        </Node>
        <Line points={points} radius={34} stroke={C.ink} lineWidth={40 + OUTLINE * 2} lineCap={'round'} />
        <Line points={points} radius={34} stroke={colour} lineWidth={40} lineCap={'round'} />
        <Node x={() => limb()[2].x} y={() => limb()[2].y} rotation={() => (angle() * 180) / Math.PI}>
          <Flat d={'M2,-20V20'} stroke={coat.trim} lineWidth={12} />
        </Node>
        {/* Seen from the front, sleeve and shoulder are one piece. */}
        <Flat d={() => ellipse(limb()[0].x - side * 13, SHOULDER.y + 5, 18, 16)} fill={coat.color} opacity={() => 1 - progress(Math.abs(Math.sin(this.bodyTurn())), 0.25, 0.6)} />
      </Node>
    ) as Node;
  }

  private drawScarf(): Node {
    const {accent, accessories} = this.options.look;
    if (!accessories.includes('scarf')) return <Node /> as Node;
    const s = () => Math.sin(this.bodyTurn());
    const wide = () => lerp(60, 47, Math.abs(s()));
    const end = () => project({x: -24, y: 0, z: 40}, this.bodyTurn()).x;
    const sway = () => -this.trail() * 0.7 + 2 * wobble(this.clock() * 1.2, this.seed);
    const dark = mix(accent, C.ink, 0.22);
    return (
      <Node>
        <Node x={end} y={-164} rotation={sway}>
          <Ink d={'M-17,-8L-21,86L-13,80L-6,88L1,81L9,88L18,80L15,-8Z'} fill={accent} />
          <Flat d={'M-19,56H16M-19,40H16'} stroke={'#fff1cf'} lineWidth={6} />
          <Ink d={ellipse(-1, -2, 20, 15)} fill={accent} w={6} />
        </Node>
        <Ink d={() => `M${-wide()},-186Q${-wide() - 9},-168 ${-wide() + 5},-157Q0,-138 ${wide() - 5},-157Q${wide() + 9},-168 ${wide()},-186Q0,-196 ${-wide()},-186Z`} x={() => 5 * s()} fill={accent} />
        <Flat d={() => `M${-wide() + 8},-166Q0,-150 ${wide() - 8},-166`} x={() => 5 * s()} stroke={dark} lineWidth={5} lineCap={'round'} />
      </Node>
    ) as Node;
  }

  // ---- Head --------------------------------------------------------------

  private headPlace() {
    return {
      x: () => 7 * Math.sin(this.bodyTurn()),
      y: () => NECK - this.breath() * 2 + this.gaze.y() * 4 - this.voice() * 3 - this.stress() * 6 + this.walking() * 4 * Math.sin(this.phase() * Math.PI * 2 + 0.6),
      rotation: () => this.headTilt() + this.stress() * 2.5 - this.lean() * 0.5 - this.walking() * Math.sin(this.bodyTurn()) * 3 + 1.1 * wobble(this.clock() * 0.9, this.seed) + this.voice() * 2.4 * Math.sin(this.clock() * 3.1),
    };
  }

  private drawHairBack(): Node {
    const {hair} = this.options.look;
    if (hair.style !== 'bob') return <Node /> as Node;
    const turn = this.hairTurn;
    const back = this.outline(BOB_BACK, turn, ([x, y], i) => [x + (i >= 4 && i <= 8 ? this.trail() * 0.5 : 0), y]);
    return (
      <Node {...this.headPlace()}>
        {hair.bun && <Ink d={ellipse(0, 0, 38, 36)} x={() => project({x: 8, y: 0, z: -72}, turn()).x} y={() => lerp(-240, -212, Math.abs(Math.sin(turn())))} fill={hair.color} />}
        {hair.bun && <Flat d={'M-14,-8C-10,-24 14,-26 18,-6C20,8 0,14 -4,2'} x={() => project({x: 8, y: 0, z: -72}, turn()).x} y={() => lerp(-244, -214, Math.abs(Math.sin(turn())))} stroke={mix(hair.color, C.white, 0.2)} lineWidth={5} lineCap={'round'} />}
        {hair.bun && <Ink d={ellipse(0, 0, 24, 9)} x={() => project({x: 7, y: 0, z: -56}, turn()).x} y={() => lerp(-218, -196, Math.abs(Math.sin(turn())))} rotation={() => -42 * Math.sin(turn())} fill={this.options.look.accent} w={6} />}
        <Ink d={back} fill={hair.color} />
      </Node>
    ) as Node;
  }

  /** Speech and expression combined. */
  private lips() {
    const f = this.face;
    const said = this.options.mouth?.() ?? MOUTHS.rest;
    const talk = this.speaks() * clamp(Math.max(said.open * 6, this.voice() * 3));
    // Loud syllables open further; the shape itself comes from the sound.
    const energy = 0.62 + 0.38 * this.voice();
    return {
      open: Math.max(f.mouth() * (1 - talk), said.open * energy * this.speaks()),
      width: lerp(0.5, said.width, talk),
      round: lerp(f.round(), said.round, talk),
      teeth: lerp(f.round() < 0.5 ? 1 : 0, said.teeth, talk),
      tongue: lerp(0.4, said.tongue, talk),
      smile: f.smile() * (1 - 0.45 * talk),
    };
  }

  private drawHead(look: CharacterLook): Node {
    const {skin, skinShade, hair} = look;
    const turn = this.headTurn;
    const s = () => Math.sin(turn());
    const skull = this.outline(HEAD, turn, ([x, y], i) => {
      const jaw = i >= 8 && i <= 12 ? 1 - Math.abs(i - 10) * 0.25 : 0;
      return [x, y + jaw * this.lips().open * 9];
    });
    const fringe = this.outline(BOB_FRONT, turn, ([x, y], i) => {
      const loose = turn() >= 0 ? (i >= 9 && i <= 13 ? 1 : 0) : i >= 3 && i <= 7 ? 1 : 0;
      return [x + loose * this.trail() * 0.55, y];
    });
    const head = (
      <Node {...this.headPlace()}>
        <Ink d={skull} fill={skin} />
        <Flat d={skull} fill={skin} clip>
          <Flat d={'M40,10C96,-30 92,-150 60,-214H150V10Z'} x={() => -10 * Math.abs(s())} fill={`${skinShade}5c`} />
          {hair.style === 'bob' && <Flat d={fringe} x={4} y={13} fill={`${skinShade}80`} />}
          {([-1, 1] as Side[]).map(side => (
            <Node x={() => project({x: side * 62, y: 0, z: 50}, turn()).x} y={() => -57 - this.face.smile() * 3} scale={() => [Math.max(0.01, this.facingUs(side)), 1]} opacity={() => (this.facingUs(side) > 0.04 ? 1 : 0)}>
              <Flat d={ellipse(0, 0, 19, 12)} fill={'#f0624d45'} />
            </Node>
          ))}
          {this.drawEye(-1)}
          {this.drawEye(1)}
        </Flat>
        <Ink d={skull} />
        {this.drawEar(-1)}
        {this.drawEar(1)}
        {this.drawNose()}
        {this.drawMouth()}
        {hair.style === 'bob' && <Ink d={fringe} fill={hair.color} />}
        {hair.style === 'bob' && BOB_STRANDS.map(strand => (
          <Flat d={() => curve(turnLine(strand, turn()))} stroke={mix(hair.color, C.white, 0.2)} lineWidth={5} lineCap={'round'} />
        ))}
        {hair.style === 'bob' && <Flat x={() => 16 * s()} d={'M-46,-203C-30,-213 -10,-217 10,-216'} stroke={'#ffffff38'} lineWidth={10} lineCap={'round'} />}
        {hair.style === 'short' && <Ink d={this.outline(SHORT_HAIR, turn)} fill={hair.color} />}
        {look.accessories.includes('moustache') && this.drawMoustache()}
        {look.accessories.includes('glasses') && this.drawGlasses()}
        {this.drawBrow(-1)}
        {this.drawBrow(1)}
      </Node>
    ) as Node;
    report(() => ({heads: [{id: look.name, ...screenBox(head, {left: -92, top: -205, right: 92, bottom: 0})}]}));
    return head;
  }

  /** How wide a feature on this side of the face looks: 1 facing us, 0 turned away. */
  private facingUs(side: Side): number {
    const turn = this.headTurn();
    const away = side * Math.sin(turn);
    return away <= 0 ? lerp(1, 0.72, -away) : clamp((Math.cos(turn) - 0.28) / 0.72);
  }

  private drawEar(side: Side): Node {
    const {skin, skinShade} = this.options.look;
    const place = () => project({x: side * 90, y: 0, z: -8}, this.headTurn());
    // The ear on the far side is hidden by the head.
    const shown = () => (place().near > -28 ? 1 : 0);
    const wide = () => lerp(0.7, 1, Math.abs(Math.sin(this.headTurn())));
    return (
      <Node x={() => place().x} y={-88} scale={() => [wide() * (Math.sin(this.headTurn()) < 0 ? -1 : 1), 1]} opacity={shown}>
        <Ink d={'M9,-14C6,-27 -16,-28 -19,-9C-21,6 -10,22 2,20C10,18 10,8 9,-14Z'} fill={skin} w={6} />
        <Flat d={'M-10,-8C-8,-15 2,-15 2,-6C2,1 -5,1 -4,8'} stroke={mix(skinShade, C.ink, 0.25)} lineWidth={4} lineCap={'round'} />
      </Node>
    ) as Node;
  }

  private eyeX = (side: Side) => project({x: side * 42, y: 0, z: 48}, this.headTurn()).x;

  private drawEye(side: Side): Node {
    const open = () => this.face.eyes() * Math.min(this.lids(), blinkAt(this.clock(), this.seed));
    const tall = () => Math.max(1, 26 * open());
    const white = () => ellipse(0, 0, 21, tall());
    const shown = () => (open() > 0.16 ? 1 : 0);
    // Eyes make tiny jumps even when their owner looks at one thing.
    const dart = () => 0.09 * Math.sign(wobble(Math.floor(this.clock() * 1.1) * 1.7, this.seed + 3));
    return (
      <Node x={() => this.eyeX(side)} y={() => -98 + this.gaze.y() * 5} scale={() => [Math.max(0.01, this.facingUs(side)), 1]} opacity={() => (this.facingUs(side) > 0.22 ? 1 : 0)}>
        <Flat d={white} fill={C.white} opacity={shown} clip>
          <Node x={() => clamp(this.gaze.x() + dart() + Math.sin(this.headTurn()) * 0.35, -1, 1) * 9} y={() => this.gaze.y() * 11 + 1}>
            <Flat d={ellipse(0, 0, 13.5)} fill={C.ink} />
            <Flat d={ellipse(4.5, -5, 4.6)} fill={C.white} />
          </Node>
        </Flat>
        <Flat d={white} stroke={C.ink} lineWidth={4.5} opacity={shown} />
        <Flat d={() => `M-19,${(-tall() * 0.4).toFixed(1)}Q0,${(-tall() * 1.6).toFixed(1)} 19,${(-tall() * 0.4).toFixed(1)}`} stroke={C.ink} lineWidth={8} lineCap={'round'} opacity={shown} />
        <Flat d={() => `M-21,0Q0,${this.face.smile() > 0.7 ? -12 : 10} 21,0`} stroke={C.ink} lineWidth={7} lineCap={'round'} opacity={() => 1 - shown()} />
      </Node>
    ) as Node;
  }

  private drawBrow(side: Side): Node {
    const f = this.face;
    const lift = () => f.brows() * 13 + (side === 1 ? f.browSkew() * 13 : f.browSkew() * -3) + this.voice() * 4 + this.stress() * 7;
    return (
      <Node x={() => this.eyeX(side) * 1.02} y={() => -141 - lift() + this.gaze.y() * 4} scale={() => [Math.max(0.01, this.facingUs(side)), 1]} opacity={() => (this.facingUs(side) > 0.22 ? 1 : 0)}>
        <Flat rotation={() => side * f.browTilt() * 15} d={'M-21,4Q0,-8 21,4'} stroke={C.ink} lineWidth={9} lineCap={'round'} />
      </Node>
    ) as Node;
  }

  /** Only a line from the front; side-on, the outline of the head has the nose. */
  private drawNose(): Node {
    const s = () => Math.sin(this.headTurn());
    const way = () => (this.headTurn() < 0 ? -1 : 1);
    return (
      <Flat
        x={() => 50 * s()}
        y={-70}
        scale={() => [way(), 1]}
        d={() => { const a = Math.abs(s()); return `M${-5 - a * 2},${-8 - a * 10}Q${8 + a * 18},${3 + a * 2} ${-5 - a * 3},${8 + a}`; }}
        stroke={C.ink}
        lineWidth={5.5}
        lineCap={'round'}
        lineJoin={'round'}
        opacity={() => 1 - progress(Math.abs(this.headTurn()), 0.95, 1.2)}
      />
    ) as Node;
  }

  /** A point on the lips: p runs from -1 to 1 across the mouth. */
  private across = (p: number, half: number) => {
    const turn = this.headTurn();
    const s = Math.sin(turn);
    const side = smooth(progress(Math.abs(turn), Math.PI / 4, QUARTER));
    const centre = lerp(48, 86, side);
    const drop = lerp(12, 40, side) * (half / 34);
    return half * p * Math.cos(turn) + s * (centre - drop * Math.abs(p) ** 1.3);
  };

  /** Side-on, only the near half of the mouth is in view and it opens at the lips. */
  private steps = () => {
    const turn = this.headTurn();
    const hidden = smooth(progress(Math.abs(turn), 0.95, 1.4));
    const [from, to] = turn >= 0 ? [-1, 1 - hidden] : [hidden - 1, 1];
    return Array.from({length: 13}, (_, i) => lerp(from, to, i / 12));
  };

  private drawMoustache(): Node {
    const lift = () => this.lips().smile * 4 + this.lips().open * 4;
    const shape = () => {
      const edge = (y: (a: number) => number) => this.steps().map(p => ({x: this.across(p, 48) + 3 * Math.sin(this.headTurn()), y: y(Math.abs(p)) - lift() * Math.abs(p)}));
      const top = edge(a => lerp(-13, 10, a ** 2) + 7 * Math.exp(-((a / 0.16) ** 2)));
      const bottom = edge(a => 11 - 7 * (1 - a) ** 4);
      return `M${[...top, ...bottom.reverse()].map(tick).join('L')}Z`;
    };
    return <Flat y={() => -58 + this.gaze.y() * 3} d={shape} fill={this.options.look.hair.color} stroke={C.ink} lineWidth={6} lineJoin={'round'} /> as Node;
  }

  private drawGlasses(): Node {
    const {accent} = this.options.look;
    const s = () => Math.sin(this.headTurn());
    const wide = (side: Side) => 33 * this.facingUs(side);
    /** The arm that runs to the ear nearest the viewer. */
    const arm = () => {
      const near: Side = s() > 0 ? -1 : 1;
      const ear = project({x: near * 90, y: 0, z: -8}, this.headTurn()).x;
      return `M${this.eyeX(near) + near * wide(near)},-4L${ear + near * -6},-2`;
    };
    const rims = () => {
      const rim = ([-1, 1] as Side[]).filter(side => wide(side) > 4).map(side => ellipse(this.eyeX(side), 0, wide(side), 34)).join('');
      const [from, to] = [this.eyeX(-1) + wide(-1), this.eyeX(1) - wide(1)];
      return to - from > 3 ? `${rim}M${from},-4Q${(from + to) / 2},-11 ${to},-4` : rim;
    };
    return (
      <Node y={() => -98 + this.gaze.y() * 3}>
        <Flat d={arm} stroke={C.ink} lineWidth={13} opacity={() => progress(Math.abs(s()), 0.15, 0.4)} />
        <Flat d={arm} stroke={accent} lineWidth={7} opacity={() => progress(Math.abs(s()), 0.15, 0.4)} />
        <Flat d={rims} fill={'#ffffff1f'} stroke={C.ink} lineWidth={13} />
        <Flat d={rims} stroke={accent} lineWidth={7} />
      </Node>
    ) as Node;
  }

  private drawMouth(): Node {
    const shape = () => {
      const {open, width, round, smile, teeth, tongue} = this.lips();
      const half = lerp(13, 37, width) + smile * 6 * (1 - round);
      const corner = -smile * 9 * (1 - round);
      const top = smile * 7 * (1 - round) - open * 9 * round;
      return {open, half, corner, top, bottom: top + open * 37 + 2, teeth, tongue};
    };
    const {across, steps} = this;
    const upper = () => {
      const {half, corner, top} = shape();
      return steps().map(p => ({x: across(p, half), y: lerp(corner, top, 1 - p * p)}));
    };
    const lower = () => {
      const {half, corner, bottom} = shape();
      return steps().map(p => ({x: across(p, half), y: lerp(corner, bottom, (1 - p * p) ** 0.62)}));
    };
    const outline = () => `M${[...upper(), ...lower().reverse()].map(tick).join('L')}Z`;
    const isOpen = () => (shape().open > 0.055 ? 1 : 0);
    const middle = () => across(0, shape().half);
    return (
      <Node y={() => -40 + this.gaze.y() * 3}>
        <Flat d={outline} fill={'#6d2438'} opacity={isOpen} clip>
          <Flat d={() => ellipse(middle(), shape().bottom + 3 - shape().tongue * 5, 21, 6 + shape().open * 9)} fill={'#ee7f78'} opacity={() => progress(shape().tongue, 0.05, 0.25)} />
          <Flat d={() => { const {top, corner, open} = shape(); return `M-140,${Math.min(top, corner) - 12}H140V${top + 2 + Math.min(8, open * 26)}H-140Z`; }} fill={C.white} opacity={() => progress(shape().teeth, 0.2, 0.5)} />
        </Flat>
        <Flat d={outline} stroke={C.ink} lineWidth={5.5} lineJoin={'round'} opacity={isOpen} />
        <Flat d={() => `M${upper().map(tick).join('L')}`} stroke={C.ink} lineWidth={7} lineCap={'round'} lineJoin={'round'} opacity={() => 1 - isOpen()} />
      </Node>
    ) as Node;
  }
}
