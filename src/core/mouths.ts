import {clamp, lerp} from './math';

/** What a mouth looks like; every value runs from 0 to 1. */
export interface MouthPose {
  open: number;
  /** 0 narrow, 0.5 relaxed, 1 stretched. */
  width: number;
  /** 1 pushes the lips forward into a circle. */
  round: number;
  /** Upper teeth showing. */
  teeth: number;
  tongue: number;
}

export const MOUTHS = {
  rest: {open: 0, width: 0.5, round: 0, teeth: 0, tongue: 0},
  /** m, b, p */
  closed: {open: 0, width: 0.36, round: 0.1, teeth: 0, tongue: 0},
  /** f, v: teeth on the lower lip */
  bite: {open: 0.14, width: 0.5, round: 0, teeth: 1, tongue: 0},
  /** s, z, sh, ch, j */
  hiss: {open: 0.2, width: 0.62, round: 0, teeth: 1, tongue: 0},
  /** l, th, t, d, n */
  tip: {open: 0.36, width: 0.52, round: 0, teeth: 0.7, tongue: 1},
  /** father, cat, I */
  wide: {open: 1, width: 0.62, round: 0, teeth: 0.7, tongue: 0.5},
  /** bed, about */
  mid: {open: 0.6, width: 0.58, round: 0, teeth: 0.7, tongue: 0.4},
  /** see, sit */
  smile: {open: 0.34, width: 0.9, round: 0, teeth: 1, tongue: 0.2},
  /** go, saw */
  oval: {open: 0.78, width: 0.24, round: 0.8, teeth: 0, tongue: 0.3},
  /** too, w, r */
  kiss: {open: 0.34, width: 0, round: 1, teeth: 0, tongue: 0},
} satisfies Record<string, MouthPose>;

export type MouthName = keyof typeof MOUTHS;

export interface MouthKey {
  at: number;
  shape: MouthName;
}

const SOUNDS: [RegExp, MouthName[], number][] = [
  [/^(aɪ|aj)/, ['wide', 'smile'], 1.7],
  [/^(aʊ|aw)/, ['wide', 'kiss'], 1.7],
  [/^(eɪ|ej)/, ['mid', 'smile'], 1.6],
  [/^(oʊ|əʊ|ow)/, ['oval', 'kiss'], 1.6],
  [/^(ɔɪ|ɔj)/, ['oval', 'smile'], 1.7],
  [/^(tʃ|dʒ)/, ['hiss'], 0.8],
  [/^[mbp]/, ['closed'], 0.75],
  [/^[fv]/, ['bite'], 0.75],
  [/^[szʃʒ]/, ['hiss'], 0.8],
  [/^[lθðtdnɾ]/, ['tip'], 0.55],
  [/^[ɑaæɐ]/, ['wide'], 1.2],
  [/^[ɛəʌɜɚe]/, ['mid'], 1],
  [/^[iɪj]/, ['smile'], 1],
  [/^[oɔɒ]/, ['oval'], 1.2],
  [/^[uʊwɹr]/, ['kiss'], 0.9],
  // k, g, h and ng happen behind the teeth and do not change the lips.
  [/^[kɡgŋhʔ]/, [], 0.4],
];

/** Splits a word's IPA pronunciation into mouth shapes and relative lengths. */
export function shapesOf(ipa: string): {shape: MouthName; weight: number}[] {
  const found: {shape: MouthName; weight: number}[] = [];
  let rest = ipa.replace(/[ˈˌ.\s\u0361]/g, '');
  while (rest) {
    const match = SOUNDS.map(([pattern, shapes, weight]) => ({hit: pattern.exec(rest)?.[0], shapes, weight})).find(m => m.hit);
    if (!match) {
      // A length mark holds the sound before it; anything unknown is skipped.
      if (rest[0] === 'ː' && found.length) found.at(-1)!.weight *= 1.4;
      rest = rest.slice(1);
      continue;
    }
    rest = rest.slice(match.hit!.length);
    if (!match.shapes.length) {
      if (found.length) found.at(-1)!.weight += match.weight;
      continue;
    }
    match.shapes.forEach((shape, i) => {
      const weight = match.weight / match.shapes.length;
      const last = found.at(-1);
      if (last?.shape === shape && i === 0) last.weight += weight;
      else found.push({shape, weight});
    });
  }
  return found;
}

/** Shapes shorter than this flicker instead of reading as speech. */
const SHORTEST = 0.062;
/** Longest a single unit of sound is held before the lips relax. */
const UNIT = 0.17;

/**
 * Mouth shapes for one line. When each word starts is measured; how its sounds
 * share the time inside the word is an estimate from its pronunciation.
 */
export function mouthKeys(sounds: string[], starts: number[], end: number): MouthKey[] {
  const keys: MouthKey[] = [];
  sounds.forEach((ipa, i) => {
    const start = starts[i];
    if (start === undefined) return;
    const next = starts[i + 1] ?? end;
    let shapes = shapesOf(ipa);
    const total = () => shapes.reduce((n, s) => n + s.weight, 0);
    const length = Math.min(next - start, total() * UNIT);
    // Quick words keep the shapes a viewer notices: lips meeting, then vowels.
    const rank: Record<string, number> = {closed: 5, bite: 4, wide: 3, oval: 3, mid: 2, smile: 2, kiss: 2, hiss: 1, tip: 0};
    while (shapes.length > 1 && length / shapes.length < SHORTEST) {
      const least = shapes.reduce((best, s, k) => (rank[s.shape] < rank[shapes[best].shape] ? k : best), 0);
      shapes = shapes.filter((_, k) => k !== least);
    }
    const sum = total();
    // Give every shape its minimum, then share the rest by weight.
    const spare = Math.max(0, length - shapes.length * SHORTEST);
    let at = start;
    for (const {shape, weight} of shapes) {
      keys.push({at, shape});
      at += Math.min(SHORTEST, length / shapes.length) + (spare * weight) / sum;
    }
    if (next - at > 0.07) keys.push({at, shape: 'rest'});
  });
  if (keys.length && keys.at(-1)!.shape !== 'rest') keys.push({at: end, shape: 'rest'});
  return keys;
}

/** Seconds the lips take to change shape, starting just before the sound. */
const GLIDE = 0.07;

/** The mouth at one moment: shapes blend quickly instead of switching. */
export function mouthAt(keys: MouthKey[], time: number): MouthPose {
  const i = keys.findLastIndex(k => k.at - GLIDE * 0.6 <= time);
  if (i < 0) return MOUTHS.rest;
  const to = MOUTHS[keys[i].shape];
  const from = i ? MOUTHS[keys[i - 1].shape] : MOUTHS.rest;
  const t = clamp((time - (keys[i].at - GLIDE * 0.6)) / GLIDE);
  const blend = (key: keyof MouthPose) => lerp(from[key], to[key], t);
  return {open: blend('open'), width: blend('width'), round: blend('round'), teeth: blend('teeth'), tongue: blend('tongue')};
}

/** For recordings without known words: loudness opens one simple mouth. */
export const mouthFromLoudness = (level: number): MouthPose => ({
  open: clamp(level), width: 0.5 - 0.12 * clamp(level), round: 0, teeth: 0.7, tongue: 0.4,
});
