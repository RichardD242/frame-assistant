import {TimedPhrase, TimedWord} from './types';

export interface CaptionWord {
  text: string;
  highlight: boolean;
}

/** Splits text into words, reading `*asterisks*` as highlights (may span words). */
export function parseWords(text: string): CaptionWord[] {
  const words: CaptionWord[] = [];
  let highlight = false;
  for (const raw of text.trim().split(/\s+/)) {
    if (!raw) continue;
    let word = '';
    let marked = highlight;
    for (const char of raw) {
      if (char === '*') {
        highlight = !highlight;
        marked ||= highlight;
      } else word += char;
    }
    if (word) words.push({text: word, highlight: marked});
  }
  return words;
}

export const plainText = (text: string) => parseWords(text).map(w => w.text).join(' ');

/**
 * Groups words into short phrases. Breaks after punctuation first, then cuts
 * clauses that are still too long into even pieces, keeping highlights whole.
 */
export function splitPhrases<T extends {text: string; highlight?: boolean}>(words: T[], maxChars: number): T[][] {
  const clauses: T[][] = [[]];
  words.forEach((word, i) => {
    const clause = clauses.at(-1)!;
    clause.push(word);
    const last = i === words.length - 1;
    const strong = /[.!?…]$/.test(word.text);
    const weak = /[,;:]$/.test(word.text) && lengthOf(clause) >= maxChars * 0.4;
    if (!last && (strong || weak)) clauses.push([]);
  });
  return clauses.filter(c => c.length).flatMap(clause => splitEvenly(clause, maxChars));
}

const lengthOf = (words: {text: string}[]) => words.reduce((n, w) => n + w.text.length + 1, -1);

function splitEvenly<T extends {text: string; highlight?: boolean}>(words: T[], maxChars: number): T[][] {
  const ideal = lengthOf(words) / Math.ceil(lengthOf(words) / maxChars);
  // best[i]: cheapest way to split the first i words.
  const best: {cost: number; from: number}[] = [{cost: 0, from: 0}];
  for (let end = 1; end <= words.length; end++) {
    best[end] = {cost: Infinity, from: end - 1};
    for (let from = 0; from < end; from++) {
      const size = lengthOf(words.slice(from, end));
      if (size > maxChars && end - from > 1) continue;
      const cutsHighlight = from > 0 && words[from - 1].highlight && words[from].highlight;
      const cost = best[from].cost + (size - ideal) ** 2 + 20 + (cutsHighlight ? 400 : 0);
      if (cost < best[end].cost) best[end] = {cost, from};
    }
  }
  const phrases: T[][] = [];
  for (let end = words.length; end > 0; end = best[end].from) phrases.unshift(words.slice(best[end].from, end));
  return phrases;
}

/**
 * Wraps words into the fewest rows that fit, then balances them so no row is
 * much longer than another. Returns word indices per row.
 */
export function wrapBalanced(widths: number[], space: number, maxWidth: number): number[][] {
  const fill = (limit: number) => {
    const rows: number[][] = [];
    let used = Infinity;
    widths.forEach((width, i) => {
      if (used + space + width > limit) {
        rows.push([i]);
        used = width;
      } else {
        rows.at(-1)!.push(i);
        used += space + width;
      }
    });
    return rows;
  };
  if (!widths.length) return [];
  const rows = fill(maxWidth).length;
  let low = Math.max(...widths);
  let high = Math.max(maxWidth, low);
  while (high - low > 1) {
    const mid = (low + high) / 2;
    if (fill(mid).length <= rows) high = mid;
    else low = mid;
  }
  return fill(high);
}

/** Spreads words over a duration by length, with a pause after punctuation. */
export function estimateWordTimes(words: {text: string}[], start: number, duration: number): number[] {
  const weight = (text: string) =>
    text.length + 2 + (/[.!?…]$/.test(text) ? 5 : /[,;:]$/.test(text) ? 3 : 0);
  // The pause after the final word is not part of the line.
  const total = words.reduce((n, w, i) => n + (i === words.length - 1 ? w.text.length + 2 : weight(w.text)), 0);
  let used = 0;
  return words.map(w => {
    const at = start + (duration * used) / total;
    used += weight(w.text);
    return at;
  });
}

/** Phrases never share a frame: each one disappears as the next appears. */
export const phraseVisible = (phrase: {start: number; end: number}, time: number) => time >= phrase.start && time < phrase.end;

export function toPhrases(words: TimedWord[], end: number, maxChars: number): TimedPhrase[] {
  const groups = splitPhrases(words, maxChars);
  return groups.map((group, i) => ({
    start: group[0].start,
    end: groups[i + 1]?.[0].start ?? end,
    words: group,
  }));
}
