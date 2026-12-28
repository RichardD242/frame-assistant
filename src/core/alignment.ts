/** The punctuation Kokoro keeps as separate sounds; everything else is spoken. */
const BREAK = /[;:,.!?¡¿—…"«»“”(){}[\]]/;

export interface Span {
  start: number;
  end: number;
}

interface Clause<T> {
  items: T[];
}

/**
 * Finds when each written word is spoken, from the length the voice model gave
 * every sound. `sounds` is one character per duration, with spaces between
 * words. Punctuation appears in both the text and the sounds, so clauses are
 * matched first and words within them second. Where the voice ran words
 * together ("of the"), they share that clause's measured time by length.
 */
export function alignWords(words: string[], sounds: string[], seconds: number[]): {spans: Span[]; exact: boolean} {
  const spoken: Clause<Span>[] = [{items: []}];
  let word: Span | null = null;
  let time = 0;
  sounds.forEach((sound, i) => {
    const end = time + seconds[i];
    const isBreak = BREAK.test(sound);
    if (isBreak || /\s/.test(sound) || sound === '$') {
      word = null;
      if (isBreak) spoken.push({items: []});
    } else if (word) word.end = end;
    else {
      word = {start: time, end};
      spoken.at(-1)!.items.push(word);
    }
    time = end;
  });

  const written: Clause<{index: number; length: number}>[] = [{items: []}];
  words.forEach((text, index) => {
    text.split(new RegExp(`(${BREAK.source})`)).forEach(piece => {
      if (BREAK.test(piece)) written.push({items: []});
      else if (/[\p{L}\p{N}]/u.test(piece)) written.at(-1)!.items.push({index, length: piece.length});
    });
  });

  let heard = spoken.filter(c => c.items.length);
  let read = written.filter(c => c.items.length);
  let exact = heard.length === read.length;
  if (!exact) {
    heard = [{items: heard.flatMap(c => c.items)}];
    read = [{items: read.flatMap(c => c.items)}];
  }

  const spans: (Span | undefined)[] = words.map(() => undefined);
  const extend = (index: number, span: Span) => {
    const known = spans[index];
    spans[index] = known ? {start: known.start, end: span.end} : {...span};
  };
  read.forEach(({items}, c) => {
    const times = heard[c]?.items ?? [];
    if (times.length === items.length) return items.forEach((item, i) => extend(item.index, times[i]));
    exact = false;
    if (!times.length) return;
    const [start, end] = [times[0].start, times.at(-1)!.end];
    const total = items.reduce((n, i) => n + i.length + 1, 0);
    let used = 0;
    for (const item of items) {
      const from = start + ((end - start) * used) / total;
      used += item.length + 1;
      extend(item.index, {start: from, end: start + ((end - start) * used) / total});
    }
  });

  // A lone dash is not spoken; it takes the moment the word before it ends.
  let last = 0;
  return {
    exact,
    spans: spans.map(span => {
      const result = span ?? {start: last, end: last};
      last = result.end;
      return result;
    }),
  };
}
