import type {Point} from '../core/math';

/** Face controls. All values rest at 0 except `eyes`, which is 1 when open. */
export interface Face {
  /** 0 closed, 1 normal, 1.3 wide. */
  eyes: number;
  /** -1 low, 1 raised. */
  brows: number;
  /** -1 frown (inner ends down), 1 worried (inner ends up). */
  browTilt: number;
  /** Lifts one brow for curiosity. */
  browSkew: number;
  /** -1 sad, 1 broad smile. */
  smile: number;
  /** 0 closed, 1 fully open. */
  mouth: number;
  /** 0 wide, 1 small and round. */
  round: number;
}

export const EXPRESSIONS = {
  neutral: {eyes: 1, brows: 0, browTilt: 0.1, browSkew: 0, smile: 0.35, mouth: 0, round: 0},
  happy: {eyes: 1, brows: 0.35, browTilt: 0.1, browSkew: 0, smile: 1, mouth: 0.28, round: 0},
  curious: {eyes: 1.08, brows: 0.35, browTilt: 0.1, browSkew: 0.8, smile: 0.25, mouth: 0, round: 0.25},
  surprised: {eyes: 1.28, brows: 1, browTilt: 0.35, browSkew: 0, smile: 0.1, mouth: 0.55, round: 0.9},
  thinking: {eyes: 0.82, brows: -0.1, browTilt: -0.25, browSkew: 0.7, smile: -0.1, mouth: 0, round: 0.35},
  worried: {eyes: 1.05, brows: 0.3, browTilt: 1, browSkew: 0, smile: -0.5, mouth: 0.08, round: 0.2},
  cold: {eyes: 0.72, brows: -0.1, browTilt: 0.9, browSkew: 0, smile: -0.25, mouth: 0.05, round: 0},
  blowing: {eyes: 0.8, brows: 0.5, browTilt: 0.3, browSkew: 0, smile: 0, mouth: 0.22, round: 1},
} satisfies Record<string, Face>;

export type ExpressionName = keyof typeof EXPRESSIONS;
export type HandShape = 'relaxed' | 'point' | 'open';

export interface ArmPose {
  /** Hand position relative to the hips, in rig units, for the right arm. */
  hand: Point;
  /** -1..1; positive bends the elbow down and outward for raised arms. */
  bend: number;
  shape: HandShape;
}

export interface Pose {
  /** Screen-left arm. Written as if it were the right arm, then mirrored. */
  left: ArmPose;
  right: ArmPose;
  /** Degrees; positive leans to screen right. */
  lean?: number;
}

const REST: ArmPose = {hand: {x: 93, y: -4}, bend: -0.6, shape: 'relaxed'};

export const POSES = {
  rest: {left: REST, right: REST},
  explain: {
    left: {hand: {x: 128, y: -96}, bend: 1, shape: 'open'},
    right: {hand: {x: 136, y: -112}, bend: 1, shape: 'open'},
  },
  present: {left: REST, right: {hand: {x: 178, y: -168}, bend: 0.7, shape: 'open'}, lean: 2},
  pointUp: {left: REST, right: {hand: {x: 158, y: -318}, bend: 0.55, shape: 'point'}, lean: -2},
  think: {
    left: {hand: {x: -10, y: -62}, bend: -0.9, shape: 'relaxed'},
    right: {hand: {x: 30, y: -186}, bend: 1, shape: 'relaxed'},
    lean: 2,
  },
  shrug: {
    left: {hand: {x: 158, y: -142}, bend: 1, shape: 'open'},
    right: {hand: {x: 158, y: -142}, bend: 1, shape: 'open'},
  },
  cheer: {
    left: {hand: {x: 142, y: -322}, bend: 0.6, shape: 'open'},
    right: {hand: {x: 142, y: -322}, bend: 0.6, shape: 'open'},
  },
  hug: {
    left: {hand: {x: -34, y: -112}, bend: -1, shape: 'relaxed'},
    right: {hand: {x: -34, y: -86}, bend: -1, shape: 'relaxed'},
  },
} satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;
