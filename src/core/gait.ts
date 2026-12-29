import {clamp, lerp, progress, smooth} from './math';

/** Where a shoe's heel, ball and ankle are, relative to the middle of its sole. */
export const SHOE = {heel: -24, ball: 28, ankle: 24} as const;

/** One shoe: the middle of the sole when flat, plus how far it is tipped. */
export interface FootState {
  x: number;
  /** Negative is up. */
  y: number;
  /** Degrees; positive tips the toes down and lifts the heel. */
  pitch: number;
  /** On the ground: `heel`, `ball` or the whole `flat` sole carries the weight. */
  contact: 'heel' | 'flat' | 'ball' | null;
}

export interface WalkPlan {
  from: number;
  to: number;
  direction: 1 | -1;
  /** Ground covered by one step. */
  step: number;
  steps: number;
  /** Seconds per step. */
  beat: number;
  duration: number;
  /** How far ahead of the body each foot stands before and after the walk. */
  stance: {first: number; second: number};
}

export interface WalkState {
  /** Middle of the body. */
  x: number;
  /** Rise of the hips above their lowest point, 0..1. */
  rise: number;
  /** Steps taken so far; whole numbers are landings. */
  phase: number;
  /** 0..1, how much the body is walking rather than standing. */
  amount: number;
  /** `first` takes the first step. */
  first: FootState;
  second: FootState;
}

/**
 * Plans whole steps from one place to another, so both feet end side by side.
 * `length` is the preferred step in the same units as the distance.
 */
export function planWalk(from: number, to: number, {length = 104, beat = 0.4, stance = {first: 0, second: 0}}: {length?: number; beat?: number; stance?: WalkPlan['stance']} = {}): WalkPlan {
  const distance = Math.abs(to - from);
  // The last step only closes the feet, so it covers no ground.
  const strides = Math.max(1, Math.round(distance / length));
  const steps = strides + 1;
  return {from, to, direction: to >= from ? 1 : -1, step: distance / strides, steps, beat, duration: steps * beat, stance};
}

/** When each foot lands, in seconds from the start of the walk. */
export const footfalls = (plan: WalkPlan): number[] => Array.from({length: plan.steps}, (_, i) => (i + 1) * plan.beat);

/**
 * The walk at one moment. Each foot is pinned to a spot on the ground for as
 * long as it carries weight, rolling from heel to sole to ball over that spot,
 * and the body travels between the pinned feet. Nothing can slide because no
 * position is derived from speed.
 */
export function walkAt(plan: WalkPlan, time: number): WalkState {
  const {direction, step, steps, beat} = plan;
  const t = clamp(time, 0, plan.duration);
  const index = Math.min(steps - 1, Math.floor(t / beat));
  const u = clamp(t / beat - index);
  /** Distance from the start at which step number k lands. */
  const spot = (k: number) => (k <= 0 ? 0 : Math.min(k, steps - 1) * step);
  const middle = (k: number) => (spot(k) + spot(k - 1)) / 2;

  // The body: smooth curves through the midpoints, at rest at both ends.
  const pace = (k: number) => (k <= 0 || k >= steps ? 0 : step);
  const [a, b, va, vb] = [middle(index), middle(index + 1), pace(index), pace(index + 1)];
  const [u2, u3] = [u * u, u * u * u];
  const along = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * va + (3 * u2 - 2 * u3) * b + (u3 - u2) * vb;

  const amount = Math.min(progress(t, 0, beat * 0.8), progress(plan.duration - t, 0, beat * 0.9));

  /** Foot 0 makes steps 1, 3, 5...; foot 1 makes steps 2, 4, 6... */
  const foot = (which: 0 | 1): FootState => {
    const swinging = index % 2 === which;
    // Landing number of the last step this foot finished before this one.
    const last = swinging ? index - 1 : index;
    // Only standing feet are staggered; in between, all steps are equally long.
    const own = which ? plan.stance.second : plan.stance.first;
    const landing = (k: number) => spot(k) + (k < 1 || k >= steps - 1 ? own : 0);
    const at = landing(last);
    const place = (x: number, y: number, pitch: number, contact: FootState['contact']): FootState => ({x: plan.from + direction * x, y, pitch, contact});
    const closing = index === steps - 1;
    if (swinging) {
      const next = landing(index + 1);
      // The first step starts from a flat foot; later ones are already peeling.
      const lift = index ? 0.12 : 0.3;
      if (u < lift) return tipped(at, index ? lerp(24, 38, u / lift) : 38 * smooth(u / lift), 'ball', place);
      const s = progress(u, lift, 1);
      const travel = next - at;
      const start = tipped(at, 38, 'ball', place);
      const land = closing ? 0 : -16;
      const end = tipped(next, land, closing ? 'flat' : 'heel', place);
      const e = smooth(s) * 0.75 + s * 0.25;
      const pitch = s < 0.45 ? lerp(38, 6, smooth(s / 0.45)) : lerp(6, land, smooth((s - 0.45) / 0.55));
      const high = 15 + Math.min(12, travel * 0.06);
      return {x: lerp(start.x, end.x, e), y: lerp(start.y, end.y, e) - high * Math.sin(Math.PI * s), pitch, contact: null};
    }
    // Carrying weight: roll off the heel, stand, then peel the heel up.
    if (last >= 1 && u < 0.24) return tipped(at, lerp(-16, 0, smooth(u / 0.24)), 'heel', place);
    if (!closing && u > 0.62) return tipped(at, 24 * smooth((u - 0.62) / 0.38), 'ball', place);
    return place(at, 0, 0, 'flat');
  };

  return {
    x: plan.from + direction * along,
    rise: 0.5 - 0.5 * Math.cos(2 * Math.PI * (u - 0.12)),
    phase: index + u,
    amount,
    first: foot(0),
    second: foot(1),
  };
}

/** A shoe tipped around its heel or ball, which stays where it was. */
function tipped(x: number, pitch: number, contact: 'heel' | 'flat' | 'ball', place: (x: number, y: number, pitch: number, contact: FootState['contact']) => FootState): FootState {
  if (contact === 'flat') return place(x, 0, 0, 'flat');
  const pivot = SHOE[contact];
  const r = (pitch * Math.PI) / 180;
  // Turning the sole's middle around the pivot, which lies on the ground.
  return place(x + pivot - pivot * Math.cos(r), -pivot * Math.sin(r), pitch, contact);
}

/** Position of the heel or ball for a foot, to prove that it stays put. */
export function contactPoint(foot: FootState, direction: 1 | -1): {x: number; y: number} {
  const pivot = foot.contact === 'heel' || foot.contact === 'ball' ? SHOE[foot.contact] : 0;
  const r = (foot.pitch * Math.PI) / 180;
  return {x: foot.x + direction * pivot * Math.cos(r), y: foot.y + pivot * Math.sin(r)};
}
