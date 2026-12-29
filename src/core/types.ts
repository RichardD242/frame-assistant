/**
 * The episode format: plain data that describes *what* happens and *when*.
 * How it looks lives in the episode's `stages.tsx`.
 */
export interface Episode {
  /** Lowercase slug; must match the folder name in `episodes/`. */
  id: string;
  title: string;
  description?: string;
  /** References for the facts in the script. */
  sources?: string[];
  narration?: Narration;
  captions?: CaptionStyle;
  scenes: SceneSpec[];
  /** User-supplied files or the built-in synthesised effects. */
  sounds?: SoundCue[];
}

export type Narration =
  /** Captions only, silent apart from any `sounds`. */
  | {source: 'none'}
  /**
   * Spoken on this computer by Chatterbox Nano, in its built-in voice. Higher
   * `temperature` (0.8) is livelier, lower is steadier; `topP` (0.95) limits
   * unlikely sounds; another `seed` (1) gives another reading of the same words.
   */
  | {source: 'chatterbox'; temperature?: number; topP?: number; seed?: number; pause?: number}
  /** The smaller Kokoro voices. `npm run voices -- kokoro` lists them. */
  | {source: 'kokoro'; voice?: string; speed?: number; pause?: number}
  /** One recording for the whole episode. Set `at` on each line to match it. */
  | {source: 'file'; file: string; offset?: number};

/** Kokoro's highest-rated voice: warm, relaxed American English. */
export const DEFAULT_VOICE = 'af_heart';

export interface SceneSpec {
  id: string;
  /** Seconds. Omit to fit the scene to its lines plus `tail`. */
  duration?: number;
  /** Seconds held after the last line when `duration` is omitted. Default 0.6. */
  tail?: number;
  /** How this scene arrives. */
  transition?: {type: TransitionType; duration?: number};
  lines?: LineSpec[];
  /**
   * Named moments, in seconds from the start of the scene, read with
   * `ctx.cue(name)`. A beat overrides the estimated time of a spoken word.
   */
  beats?: Record<string, number>;
  /** Vertical centre of the captions, in pixels from the frame centre. */
  captionY?: number;
}

export type TransitionType = 'cut' | 'fade' | 'slideUp' | 'slideLeft' | 'iris' | 'clouds';

export interface LineSpec {
  /** Caption text. Wrap words in *asterisks* to highlight them. */
  text: string;
  /** What the voice says, if it differs from `text`. */
  say?: string;
  /** Silence before this line, in seconds, instead of the episode's usual pause. */
  pause?: number;
  /** Speaking speed for this line only (Kokoro). It is then spoken on its own, for emphasis. */
  speed?: number;
  /** Start, in scene seconds. Omit to follow the previous line. */
  at?: number;
  /** Seconds. Omit to use the recorded length, or an estimate if silent. */
  duration?: number;
  /** Recording for just this line, relative to the episode folder. */
  audio?: string;
  /** Set to false when the words are already on screen, e.g. a title. */
  caption?: boolean;
  /** Start of each phrase in scene seconds; overrides automatic splitting times. */
  phrases?: {text: string; at: number}[];
}

export interface CaptionStyle {
  size?: number;
  color?: string;
  highlight?: string;
  outline?: string;
  outlineWidth?: number;
  /** Longest phrase shown at once, in characters. */
  maxChars?: number;
  /** Vertical centre in pixels from the frame centre. */
  y?: number;
}

export interface SoundCue {
  /** A path relative to the episode folder, or `synth:<name>`. */
  file: string;
  /** Scene the cue belongs to. */
  scene: string;
  /** Seconds from the start of the scene, or a cue name (beat or word). */
  at: number | string;
  /** Linear volume, 0..2. */
  gain?: number;
}

/** Measured from the real audio by `npm run narrate`. */
export interface AudioTrack {
  /** Fingerprint of the script this audio was made from. */
  scriptHash: string;
  lines: Record<string, LineAudio>;
  /** Loudness 0..1 at 30 samples per second, over the whole episode. */
  envelope: number[];
}

export interface LineAudio {
  duration: number;
  /** Start of each spoken word in seconds, measured from the audio, or shared out within a clause where that fails. */
  words?: number[];
  /** Pronunciation of each word in IPA, for mouth shapes. */
  sounds?: string[];
}

export interface TimedWord {
  text: string;
  highlight: boolean;
  start: number;
}

export interface TimedPhrase {
  start: number;
  end: number;
  words: TimedWord[];
}

export interface TimedLine {
  /** `<sceneId>.<index>` */
  key: string;
  start: number;
  end: number;
  spec: LineSpec;
  words: TimedWord[];
  phrases: TimedPhrase[];
}

export interface TimedScene {
  spec: SceneSpec;
  start: number;
  duration: number;
  lines: TimedLine[];
}

export interface Timeline {
  duration: number;
  scenes: TimedScene[];
}

export const FPS = 30;
export const FRAME = {width: 1080, height: 1920} as const;
/**
 * Area not covered by app UI. A conservative blend of published guidance for
 * TikTok, Shorts and Reels; the platforms move their buttons, so re-check.
 */
export const SAFE = {top: 220, bottom: 380, left: 90, right: 130} as const;
