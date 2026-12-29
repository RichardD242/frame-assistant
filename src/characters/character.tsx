import {Line, Node} from '@motion-canvas/2d';
import {
  all, createSignal, easeInOutCubic, easeInOutSine, easeInQuad, easeOutBack, easeOutCubic, easeOutQuad,
  linear, SimpleSignal, ThreadGenerator, tween, Vector2, waitFor,
} from '@motion-canvas/core';
import {ellipse, Flat, Ink} from '../art/draw';
import {C, OUTLINE} from '../art/theme';
import {blinkAt, clamp, footAt, lerp, Point, solveLimb, wobble} from '../core/math';
import {report, screenBox} from '../engine/probe';
import {ACCESSORIES} from './accessories';
import type {CharacterLook} from './looks';
import {EXPRESSIONS, ExpressionName, Face, HandShape, PoseName, Pose, POSES} from './poses';

const UPPER_ARM = 88;
const FOREARM = 86;
const THIGH = 80;
const SHIN = 80;
const HIP = 178;
const SHOULDER = {x: 68, y: -160};
const HEAD_BASE = -192;
/** Distance covered by one planted foot. */
const STRIDE = 120;
const WAVE = {x: 172, y: -238};

const HANDS: Record<HandShape, string> = {
  relaxed: 'M-12,-15C-2,-22 6,-30 16,-28C24,-26 22,-18 18,-15C32,-14 36,-4 34,6C32,18 14,22 -12,16Z',
  point: 'M-12,-16C0,-24 14,-24 24,-17L58,-15C69,-14 69,0 58,1L34,2C36,16 18,24 -12,17Z',
  open: 'M-12,-15C-2,-19 4,-26 8,-34C13,-43 27,-38 23,-26L21,-18L44,-22C55,-23 57,-10 46,-8L51,-7C62,-6 62,7 50,7L45,8C54,11 51,22 41,20L22,20C10,25 -2,20 -12,16Z',
};

export interface CharacterOptions {
  look: CharacterLook;
  /** Scene seconds; drives breathing, blinking and other idle motion. */
  clock: () => number;
  /** 0..1 loudness that opens the mouth. Usually `ctx.voice`. */
  voice?: () => number;
  x?: number;
  /** Ground level under the feet. */
  y?: number;
  scale?: number;
  /** Varies blink and sway timing between characters. */
  seed?: number;
}

interface Arm {
  hand: ReturnType<typeof Vector2.createSignal>;
  bend: SimpleSignal<number>;
  shape: SimpleSignal<HandShape>;
}

/**
 * A jointed vector character, about 620 units tall with its origin on the
 * ground. Actions tween the signals below; idle motion, blinking and speech
 * are added on top from the clock, so they never fight an action.
 */
export class Character {
  public readonly node: Node;

  public readonly x: SimpleSignal<number>;
  public readonly y: SimpleSignal<number>;
  /** Head direction: -1 screen left, 1 screen right. */
  public readonly turn = createSignal(0);
  public readonly headTilt = createSignal(0);
  public readonly lean = createSignal(0);
  public readonly gaze = Vector2.createSignal(0);
  public readonly hop = createSignal(0);
  public readonly squash = createSignal(0);
  /** 0..1 cold shiver. */
  public readonly shiver = createSignal(0);
  /** Set to 0 while somebody else is speaking. */
  public readonly speaks = createSignal(1);
  public readonly face: Record<keyof Face, SimpleSignal<number>>;
  public readonly left: Arm;
  public readonly right: Arm;

  private readonly walking = createSignal(0);
  private readonly stride = createSignal(0);
  private readonly heading = createSignal(1);
  private readonly clock: () => number;
  private readonly voice: () => number;
  private readonly seed: number;
  private readonly scale: number;

  public constructor(private readonly options: CharacterOptions) {
    const {look, x = 0, y = 0, scale = 1, seed = 0} = options;
    this.x = createSignal(x);
    this.y = createSignal(y);
    this.scale = scale;
    this.seed = seed;
    this.clock = options.clock;
    this.voice = () => clamp((options.voice?.() ?? 0) * this.speaks());
    const neutral = EXPRESSIONS.neutral;
    this.face = Object.fromEntries(
      Object.entries(neutral).map(([key, value]) => [key, createSignal(value)]),
    ) as Record<keyof Face, SimpleSignal<number>>;
    this.left = this.createArm(-1);
    this.right = this.createArm(1);

    const width = look.build?.width ?? 1;
    this.node = (
      <Node
        x={() => this.x() + this.shiver() * 3 * Math.sin(this.clock() * 55)}
        y={() => this.y() - this.hop() * scale}
        scale={() => [scale * width * (1 + this.squash() * 0.6), scale * (1 - this.squash())]}
      >
        <Flat d={() => ellipse(0, 6 + this.hop(), 104 - this.hop() * 0.25, 15)} fill={'#1c254130'} />
        {this.drawLeg(-1)}
        {this.drawLeg(1)}
        <Node y={() => -HIP - this.bob()} rotation={() => this.lean() + this.walking() * this.heading() * 3}>
          <Node y={() => this.breath() * 2}>
            {this.drawHeadBack()}
          </Node>
          {this.drawArm(-1, true)}
          {this.drawArm(1, true)}
          {this.drawTorso()}
          {this.drawArm(-1)}
          {this.drawArm(1)}
          {this.drawChest()}
          {this.drawHead()}
        </Node>
      </Node>
    ) as Node;
  }

  // ---- Actions -----------------------------------------------------------

  /** Changes the facial expression. */
  public *express(name: ExpressionName, seconds = 0.3): ThreadGenerator {
    const target = EXPRESSIONS[name];
    yield* all(
      ...(Object.keys(target) as (keyof Face)[]).map(key => this.face[key](target[key], seconds, easeInOutCubic)),
    );
  }

  /** Moves both arms into a named or custom pose. `mirror` swaps the arms. */
  public *pose(name: PoseName | Pose, seconds = 0.45, mirror = false): ThreadGenerator {
    const pose: Pose = typeof name === 'string' ? POSES[name] : name;
    const [left, right] = mirror ? [pose.right, pose.left] : [pose.left, pose.right];
    yield* all(
      this.moveArm(-1, left.hand, left.bend, left.shape, seconds),
      this.moveArm(1, right.hand, right.bend, right.shape, seconds),
      this.lean((pose.lean ?? 0) * (mirror ? -1 : 1), seconds, easeInOutCubic),
    );
  }

  /** Points at a spot given in the character's parent coordinates and looks at it. */
  public *pointAt(target: Point, seconds = 0.5): ThreadGenerator {
    const side = target.x >= this.x() ? 1 : -1;
    const dx = Math.abs(target.x - this.x()) / this.scale - SHOULDER.x;
    const dy = (target.y - this.y()) / this.scale + HIP - SHOULDER.y;
    const length = Math.hypot(dx, dy) || 1;
    const reach = 158;
    const hand = {x: SHOULDER.x + (dx / length) * reach, y: SHOULDER.y + (dy / length) * reach};
    yield* all(this.moveArm(side, hand, 0.8, 'point', seconds), this.lookAt(target, seconds * 0.7));
  }

  /** Turns head and eyes towards a spot in the parent's coordinates. */
  public *lookAt(target: Point, seconds = 0.35): ThreadGenerator {
    const dx = (target.x - this.x()) / this.scale;
    const dy = (target.y - this.y()) / this.scale + 470;
    const length = Math.hypot(dx, dy) || 1;
    yield* this.look(dx / length, dy / length, seconds);
  }

  /** Looks in a direction; (0, 0) faces the viewer. Eyes lead, the head follows. */
  public *look(x: number, y: number, seconds = 0.35): ThreadGenerator {
    yield* all(
      this.gaze([x, y], seconds * 0.6, easeOutCubic),
      this.turn(x * 0.8, seconds, easeInOutCubic),
      this.headTilt(x * y * 9, seconds, easeInOutCubic),
    );
  }

  public *lookAround(seconds = 2): ThreadGenerator {
    yield* this.look(-0.9, -0.1, seconds * 0.2);
    yield* waitFor(seconds * 0.2);
    yield* this.look(0.9, -0.15, seconds * 0.25);
    yield* waitFor(seconds * 0.15);
    yield* this.look(0, 0, seconds * 0.2);
  }

  /** Walks to an x position. Leave `seconds` out for a natural pace. */
  public *walkTo(x: number, seconds?: number): ThreadGenerator {
    const from = this.x();
    const distance = Math.abs(x - from) / this.scale;
    if (distance < 1) return;
    const direction = Math.sign(x - from);
    const time = seconds ?? Math.max(0.5, distance / 330);
    this.heading(direction);
    // Finish on a whole number of half cycles so the feet land level.
    const cycles = Math.max(1, Math.round((distance / (2 * STRIDE)) * 2)) / 2;
    const startStride = 0.25;
    yield* all(
      this.turn(direction * 0.75, 0.2, easeOutQuad),
      this.gaze([direction * 0.7, 0], 0.2, easeOutQuad),
      tween(time, value => {
        const eased = lerp(value, easeInOutSine(value), 0.45);
        this.x(lerp(from, x, eased));
        this.stride(startStride + cycles * eased);
        this.walking(Math.min(1, value * 7, (1 - value) * 7));
      }),
    );
    yield* all(this.turn(0, 0.25, easeInOutCubic), this.gaze(0, 0.25, easeInOutCubic));
  }

  /** Walks in from outside the frame. */
  public *enter(side: 'left' | 'right', x: number, seconds?: number): ThreadGenerator {
    this.x(side === 'left' ? -720 : 720);
    yield* this.walkTo(x, seconds);
  }

  public *exit(side: 'left' | 'right', seconds?: number): ThreadGenerator {
    yield* this.walkTo(side === 'left' ? -720 : 720, seconds);
  }

  /** A small jump of surprise or delight, with anticipation and landing. */
  public *react(name: ExpressionName = 'surprised', height = 46): ThreadGenerator {
    yield* this.squash(0.07, 0.12, easeOutQuad);
    yield* all(
      this.express(name, 0.18),
      this.squash(-0.05, 0.12, easeOutQuad),
      this.hop(height, 0.17, easeOutQuad),
    );
    yield* all(this.hop(0, 0.16, easeInQuad), this.squash(0, 0.16, linear));
    yield* this.squash(0.06, 0.07, easeOutQuad);
    yield* this.squash(0, 0.2, easeOutBack);
  }

  public *wave(times = 2, side: 1 | -1 = 1): ThreadGenerator {
    const arm = side === 1 ? this.right : this.left;
    yield* this.moveArm(side, WAVE, 0.8, 'open', 0.35);
    for (let i = 0; i < times; i++) {
      yield* arm.hand([side * (WAVE.x + 26), WAVE.y + 6], 0.16, easeInOutSine);
      yield* arm.hand([side * (WAVE.x - 14), WAVE.y - 4], 0.16, easeInOutSine);
    }
  }

  public *nod(times = 1): ThreadGenerator {
    for (let i = 0; i < times; i++) {
      yield* this.gaze.y(0.6, 0.14, easeInOutSine);
      yield* this.gaze.y(0, 0.18, easeInOutSine);
    }
  }

  // ---- Rig ---------------------------------------------------------------

  private createArm(side: 1 | -1): Arm {
    const {hand, bend, shape} = POSES.rest.right;
    return {
      hand: Vector2.createSignal([hand.x * side, hand.y]),
      bend: createSignal(bend),
      shape: createSignal<HandShape>(shape),
    };
  }

  private *moveArm(side: 1 | -1, hand: Point, bend: number, shape: HandShape, seconds: number): ThreadGenerator {
    const arm = side === 1 ? this.right : this.left;
    yield* all(
      arm.hand([hand.x * side, hand.y], seconds, easeInOutCubic),
      arm.bend(bend, seconds, easeInOutCubic),
      waitFor(seconds * 0.45, (function* () { arm.shape(shape); })()),
    );
  }

  private breath() {
    return Math.sin(this.clock() * 2.2 + this.seed);
  }

  private bob() {
    return this.walking() * 9 * Math.abs(Math.sin(this.stride() * Math.PI * 2)) - this.walking() * 8;
  }

  private drawLeg(side: 1 | -1): Node {
    const {trousers, shoes} = this.options.look;
    const foot = () => {
      const w = this.walking();
      const step = footAt(this.stride() + (side === 1 ? 0.5 : 0), STRIDE, 34);
      return {x: lerp(side * 36, side * 12 + step.x * this.heading(), w), y: lerp(0, step.y, w)};
    };
    const points = () => {
      const f = foot();
      const hip = {x: side * lerp(33, 20, this.walking()), y: -HIP - this.bob() + 6};
      const {joint, end} = solveLimb(hip, {x: f.x, y: f.y - 24}, THIGH, SHIN, -this.heading() * this.walking());
      return [hip, joint, end].map(p => new Vector2(p.x, p.y));
    };
    const pointing = () => lerp(side * 0.5, this.heading(), this.walking());
    report(() => {
      const phase = this.stride() + (side === 1 ? 0.5 : 0);
      const planted = this.hop() < 0.5 && (this.walking() === 0 || phase - Math.floor(phase) < 0.5);
      return {feet: [{id: `${this.options.look.name} ${side < 0 ? 'left' : 'right'} foot`, x: this.x() + foot().x * this.scale, y: foot().y * this.scale, planted}]};
    });
    return (
      <Node>
        <Line points={points} radius={26} stroke={C.ink} lineWidth={46 + OUTLINE * 2} lineCap={'round'} />
        <Line points={points} radius={26} stroke={trousers} lineWidth={46} lineCap={'round'} />
        <Node x={() => foot().x} y={() => foot().y} rotation={() => (foot().y / 34) * -16 * this.heading()} scale={() => [pointing() < 0 ? -1 : 1, 1]}>
          <Ink d={() => {
            const toe = 26 + 26 * Math.abs(pointing());
            return `M-29,-34H25L27,-20Q${toe},-18 ${toe + 4},-2V4H-30Z`;
          }} fill={shoes} />
          <Flat d={() => `M-27,-3H${26 + 26 * Math.abs(pointing())}V2H-27Z`} fill={'#1c254155'} />
        </Node>
      </Node>
    ) as Node;
  }

  private drawTorso(): Node {
    const {coat, skinShade} = this.options.look;
    const body = () => {
      const b = this.breath() * 1.6;
      return `M-32,${-188 - b}C-66,${-184 - b} -${84 + b},-168 -84,-138L-88,34Q-88,44 -76,45H76Q88,44 88,34L84,-138C${84 + b},-168 66,${-184 - b} 32,${-188 - b}Z`;
    };
    return (
      <Node>
        <Ink d={'M-22,-214V-170H22V-214Z'} fill={skinShade} />
        <Ink d={body} fill={coat.color} />
        <Flat d={body} fill={coat.color} clip>
          <Flat d={'M46,-200C64,-120 58,-20 50,60H110V-200Z'} fill={coat.shade} />
          <Flat d={'M-100,26H100V60H-100Z'} fill={coat.trim} />
        </Flat>
        <Flat d={'M0,-160V44'} stroke={C.ink} lineWidth={5} />
        {[-96, -50, -4].map(y => <Flat d={ellipse(12, y, 5)} fill={C.ink} />)}
        <Flat d={'M-62,-28H-26V-4Q-26,4 -34,4H-54Q-62,4 -62,-4ZM30,-28H62V-4Q62,4 54,4H38Q30,4 30,-4Z'} stroke={C.ink} lineWidth={5} lineJoin={'round'} />
        <Ink d={body} />
      </Node>
    ) as Node;
  }

  /** Scarves and ties sit over the shoulders but under the chin. */
  private drawChest(): Node {
    const look = this.options.look;
    const sway = () => 3 * wobble(this.clock() * 1.2, this.seed) + this.walking() * 14 * this.heading();
    return (
      <Node>
        {look.accessories.filter(a => ACCESSORIES[a].slot === 'chest').map(a => ACCESSORIES[a].draw(look, this.turn, sway))}
      </Node>
    ) as Node;
  }

  /**
   * Arms are drawn in front of the coat, except that the far arm passes behind
   * it while walking. `behind` selects which of the two copies this is.
   */
  private drawArm(side: 1 | -1, behind = false): Node {
    const {coat, skin} = this.options.look;
    const arm = side === 1 ? this.right : this.left;
    const far = () => this.walking() > 0.4 && this.heading() === side;
    const limb = () => {
      // Walking turns the shoulders side-on, so the arms swing past the body.
      const narrow = 1 - this.walking() * 0.6;
      const swing = this.walking() * 74 * Math.cos(this.stride() * Math.PI * 2) * -side * this.heading();
      const talk = this.voice() * 7 * Math.sin(this.clock() * 5.2 + side);
      const root = {x: side * SHOULDER.x * narrow, y: SHOULDER.y - this.breath() * 1.5};
      const hand = {
        x: arm.hand.x() * (1 - this.walking() * 0.95) + swing + 3 * wobble(this.clock(), side + this.seed),
        y: arm.hand.y() - this.walking() * 26 - Math.abs(swing) * 0.25 + talk + 3 * wobble(this.clock() * 0.8, side + 7),
      };
      return {root, ...solveLimb(root, hand, UPPER_ARM, FOREARM, arm.bend() * side)};
    };
    const points = () => {
      const {root, joint, end} = limb();
      return [root, joint, end].map(p => new Vector2(p.x, p.y));
    };
    const angle = () => {
      const {joint, end} = limb();
      return (Math.atan2(end.y - joint.y, end.x - joint.x) * 180) / Math.PI;
    };
    return (
      <Node opacity={() => (far() === behind ? 1 : 0)}>
        <Node x={() => limb().end.x} y={() => limb().end.y} rotation={angle}>
          <Ink d={() => HANDS[arm.shape()]} x={16} scale={[1.12, 1.12 * side]} fill={skin} w={6} />
        </Node>
        <Line points={points} radius={34} stroke={C.ink} lineWidth={42 + OUTLINE * 2} lineCap={'round'} />
        <Line points={points} radius={34} stroke={coat.color} lineWidth={42} lineCap={'round'} />
        <Node x={() => limb().end.x} y={() => limb().end.y} rotation={angle}>
          <Flat d={'M2,-21V21'} stroke={coat.trim} lineWidth={13} />
        </Node>
        {/* Hides the outline where the sleeve meets the shoulder. */}
        <Flat d={() => ellipse(side * (SHOULDER.x * (1 - this.walking() * 0.6) - 14), SHOULDER.y + 6, 19, 17)} fill={side === 1 ? coat.shade : coat.color} />
      </Node>
    ) as Node;
  }

  private headTransform() {
    return {
      y: () => HEAD_BASE - this.breath() * 2.5 + this.gaze.y() * 5 - this.voice() * 3,
      rotation: () => this.headTilt() - this.lean() * 0.5 + 1.2 * wobble(this.clock() * 0.9, this.seed) + this.voice() * 2.2 * Math.sin(this.clock() * 3.1),
    };
  }

  private drawHeadBack(): Node {
    const {hair, build} = this.options.look;
    if (hair.style !== 'bob') return <Node /> as Node;
    return (
      <Node {...this.headTransform()} scale={build?.head ?? 1}>
        {hair.bun && <Ink d={() => ellipse(-this.turn() * 26 + 8, -238, 38, 36)} fill={hair.color} />}
        <Ink x={() => -this.turn() * 9} d={'M-112,-120C-122,-242 122,-242 112,-120C116,-62 116,-26 100,2C72,20 -72,20 -100,2C-116,-26 -116,-62 -112,-120Z'} fill={hair.color} />
      </Node>
    ) as Node;
  }

  private drawHead(): Node {
    const look = this.options.look;
    const {skin, skinShade, hair, accessories} = look;
    const turn = this.turn;
    const skull = 'M-94,-112C-94,-182 -52,-214 0,-214C52,-214 94,-182 94,-112C94,-42 54,0 0,0C-54,0 -94,-42 -94,-112Z';
    const hatted = accessories.some(a => a !== 'headset' && ACCESSORIES[a].slot === 'hat');
    const slot = (name: 'face' | 'hat') =>
      accessories.filter(a => ACCESSORIES[a].slot === name).map(a => ACCESSORIES[a].draw(look, turn, () => 0));
    const head = (
      <Node {...this.headTransform()} scale={look.build?.head ?? 1}>
        {[-1, 1].map(side => (
          <Ink d={ellipse(0, 0, 17, 21)} x={() => side * 95 - turn() * 12} y={-90} fill={skinShade} w={6} />
        ))}
        <Ink d={skull} fill={skin} />
        <Flat d={skull} fill={skin} clip>
          <Flat d={'M40,10C96,-30 92,-150 60,-214H140V10Z'} fill={`${skinShade}66`} x={() => -turn() * 26} />
          {[-1, 1].map(side => (
            <Flat d={ellipse(0, 0, 19, 12)} fill={'#f0624d4d'} x={() => side * 60 + turn() * 26} y={() => -58 - this.face.smile() * 3} />
          ))}
        </Flat>
        {this.drawMouth()}
        <Flat d={() => `M${-6 + turn() * 4},-76Q${6 + turn() * 16},-66 ${-5 + turn() * 2},-62`} x={() => turn() * 28} stroke={C.ink} lineWidth={5} lineCap={'round'} lineJoin={'round'} />
        {this.drawEye(-1)}
        {this.drawEye(1)}
        {slot('face')}
        {hair.style === 'bob' && (
          <Ink x={() => turn() * 5} d={'M-101,-96C-112,-196 -60,-228 0,-228C64,-228 112,-196 101,-92C90,-112 82,-136 70,-158C36,-136 -20,-134 -58,-152C-72,-134 -92,-122 -101,-96Z'} fill={hair.color} />
        )}
        {hair.style === 'bob' && <Flat x={() => turn() * 12} d={'M-62,-184C-40,-206 -8,-212 16,-208'} stroke={'#ffffff30'} lineWidth={11} lineCap={'round'} />}
        {hair.style === 'short' && !hatted && (
          <Ink d={'M-99,-112C-108,-190 -60,-228 0,-228C60,-228 108,-190 99,-112C88,-136 84,-154 76,-164C30,-176 -30,-176 -76,-164C-84,-154 -88,-136 -99,-112Z'} fill={hair.color} />
        )}
        {hair.style === 'short' && hatted && (
          <Ink d={'M-98,-104L-98,-172H-82L-84,-128ZM98,-104L98,-172H82L84,-128Z'} fill={hair.color} w={5} />
        )}
        {this.drawBrow(-1)}
        {this.drawBrow(1)}
        {slot('hat')}
      </Node>
    ) as Node;
    report(() => ({heads: [{id: look.name, ...screenBox(head, {left: -92, top: -205, right: 92, bottom: 0})}]}));
    return head;
  }

  private drawEye(side: 1 | -1): Node {
    const open = () => this.face.eyes() * blinkAt(this.clock(), this.seed);
    const white = () => ellipse(0, 0, 21, Math.max(1, 26 * open()));
    const shown = () => (open() > 0.16 ? 1 : 0);
    return (
      <Node x={() => side * (41 - Math.abs(this.turn()) * 4) + this.turn() * 24} y={() => -98 + this.gaze.y() * 5}>
        <Flat d={white} fill={C.white} opacity={shown} clip>
          <Node x={() => this.gaze.x() * 9} y={() => this.gaze.y() * 11 + 1}>
            <Flat d={ellipse(0, 0, 13.5)} fill={C.ink} />
            <Flat d={ellipse(4.5, -5, 4.6)} fill={C.white} />
          </Node>
        </Flat>
        <Flat d={white} stroke={C.ink} lineWidth={5} opacity={shown} />
        <Flat d={() => `M-21,0Q0,${this.face.smile() > 0.7 ? -12 : 10} 21,0`} stroke={C.ink} lineWidth={7} lineCap={'round'} opacity={() => 1 - shown()} />
      </Node>
    ) as Node;
  }

  private drawBrow(side: 1 | -1): Node {
    const f = this.face;
    const lift = () => f.brows() * 13 + (side === 1 ? f.browSkew() * 13 : f.browSkew() * -3) + this.voice() * 4;
    return (
      <Flat
        x={() => side * 42 + this.turn() * 25}
        y={() => -141 - lift() + this.gaze.y() * 4}
        rotation={() => side * f.browTilt() * 15}
        d={'M-21,4Q0,-8 21,4'}
        stroke={this.options.look.hair.color === '#d9d5d0' ? '#c7c2bc' : C.ink}
        lineWidth={9}
        lineCap={'round'}
      />
    ) as Node;
  }

  private drawMouth(): Node {
    const f = this.face;
    const shape = () => {
      const open = clamp(Math.max(f.mouth(), this.voice() * 0.95));
      const width = lerp(29 + f.smile() * 8, 13, f.round() * clamp(open * 3 + 0.4)) - this.voice() * 5;
      const corner = -f.smile() * 9;
      return {open, width, corner};
    };
    const outline = () => {
      const {open, width, corner} = shape();
      const top = f.smile() * 7 * (1 - f.round()) - open * 10 * f.round();
      return `M${-width},${corner}Q0,${top} ${width},${corner}Q${width * 0.85},${corner + open * 30} 0,${top / 2 + open * 40 + 2}Q${-width * 0.85},${corner + open * 30} ${-width},${corner}Z`;
    };
    const isOpen = () => (shape().open > 0.06 ? 1 : 0);
    return (
      <Node x={() => this.turn() * 25} y={() => -40 + this.gaze.y() * 3}>
        <Flat d={outline} fill={'#6d2438'} opacity={isOpen} clip>
          <Flat d={() => ellipse(0, 14 + shape().open * 24, 20, 13)} fill={'#ee7f78'} />
          <Flat d={() => `M-40,-30H40V${-1 + f.smile() * 3}H-40Z`} fill={C.white} opacity={() => (f.round() < 0.5 ? 1 : 0)} />
        </Flat>
        <Flat d={outline} stroke={C.ink} lineWidth={6} lineJoin={'round'} opacity={isOpen} />
        <Flat
          d={() => `M${-shape().width},${shape().corner}Q0,${f.smile() * 13} ${shape().width},${shape().corner}`}
          stroke={C.ink}
          lineWidth={7}
          lineCap={'round'}
          opacity={() => 1 - isOpen()}
        />
      </Node>
    ) as Node;
  }
}
