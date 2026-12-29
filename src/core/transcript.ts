import type {Span} from './alignment';

export interface HeardWord extends Span {
  text: string;
}

export interface Transcript {
  /** When each script word was heard. Only complete if nothing is missing. */
  spans: Span[];
  /** Script words that were not heard at all. */
  missing: string[];
  /** Words that were heard but are not in the script. */
  extra: string[];
  /** Heard in the right place, but understood as something else. */
  different: {said: string; heard: string}[];
}

const plain = (word: string) => word.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

/** 0 for the same word, 1 for nothing in common. */
export function wordDistance(a: string, b: string): number {
  const row = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let corner = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(above + 1, row[j - 1] + 1, corner + (a[i - 1] === b[j - 1] ? 0 : 1));
      corner = above;
    }
  }
  return row[b.length] / Math.max(1, a.length, b.length);
}

/** Beyond this, two words are different words rather than one misheard. */
const RELATED = 0.7;

/**
 * Matches what was heard to what should have been said, in order, using the
 * fewest changes. A compound such as "airplane" also matches "air plane".
 */
export function matchTranscript(script: string[], heard: HeardWord[]): Transcript {
  const words = script.map((text, index) => ({text, index, plain: plain(text)})).filter(w => w.plain);
  const sounds = heard.map(h => ({...h, plain: plain(h.text)})).filter(h => h.plain);
  type Step = {cost: number; script: number; heard: number};
  const table: Step[][] = [];
  for (let i = 0; i <= words.length; i++) {
    table.push([]);
    for (let j = 0; j <= sounds.length; j++) {
      const options: Step[] = i || j ? [] : [{cost: 0, script: 0, heard: 0}];
      if (i) options.push({cost: table[i - 1][j].cost + 1, script: 1, heard: 0});
      if (j) options.push({cost: table[i][j - 1].cost + 1, script: 0, heard: 1});
      if (i && j) {
        const distance = wordDistance(words[i - 1].plain, sounds[j - 1].plain);
        if (distance <= RELATED) options.push({cost: table[i - 1][j - 1].cost + distance, script: 1, heard: 1});
      }
      if (i && j > 1 && words[i - 1].plain === sounds[j - 2].plain + sounds[j - 1].plain) {
        options.push({cost: table[i - 1][j - 2].cost, script: 1, heard: 2});
      }
      table[i].push(options.reduce((a, b) => (b.cost < a.cost ? b : a)));
    }
  }

  const found: (Span | undefined)[] = script.map(() => undefined);
  const result: Omit<Transcript, 'spans'> = {missing: [], extra: [], different: []};
  for (let i = words.length, j = sounds.length; i || j; ) {
    const step = table[i][j];
    const word = words[i - 1];
    const parts = sounds.slice(j - step.heard, j);
    if (!step.heard) result.missing.unshift(word.text);
    else if (!step.script) result.extra.unshift(parts[0].text);
    else {
      found[word.index] = {start: parts[0].start, end: parts.at(-1)!.end};
      const together = parts.map(p => p.plain).join('');
      if (together !== word.plain) result.different.unshift({said: word.text, heard: parts.map(p => p.text.trim()).join(' ')});
    }
    i -= step.script;
    j -= step.heard;
  }

  // A lone dash is not spoken; it takes the moment the word before it ends.
  let last = 0;
  const spans = found.map(span => {
    const start = Math.max(last, span?.start ?? last);
    last = Math.max(start, span?.end ?? start);
    return {start, end: last};
  });
  return {...result, spans};
}
