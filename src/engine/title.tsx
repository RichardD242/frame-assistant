import {Node, NodeProps, Txt} from '@motion-canvas/2d';
import {C, FONT} from '../art/theme';
import {parseWords} from '../core/captions';
import {pop, progress} from '../core/math';
import {measure} from './captions';

export interface TitleProps extends NodeProps {
  /** Rows separated by line breaks; `*asterisks*` highlight. */
  text: string;
  size?: number;
  clock: () => number;
  /** When each word lands, in scene seconds; usually `ctx.lines[0].words`. */
  words: {start: number}[];
}

/** Large on-screen text whose words land one at a time with the voice. */
export const Title = ({text, size = 120, clock, words, ...props}: TitleProps): Node => {
  const space = size * 0.26;
  const rows = text.split('\n').map(parseWords);
  let index = 0;
  return (
    <Node {...props}>
      {rows.flatMap((row, r) => {
        const widths = row.map(w => measure(w.text, size));
        let x = -(widths.reduce((a, b) => a + b, 0) + space * (row.length - 1)) / 2;
        return row.map((word, i) => {
          const centre = x + widths[i] / 2;
          x += widths[i] + space;
          const start = words[Math.min(index++, words.length - 1)]?.start ?? 0;
          const t = () => pop(progress(clock(), start - 0.08, start + 0.24));
          return (
            <Txt
              text={word.text}
              x={centre}
              y={() => (r - (rows.length - 1) / 2) * size * 0.98 + 40 * (1 - t())}
              scale={() => 0.4 + 0.6 * t()}
              opacity={() => (t() > 0.02 ? 1 : 0)}
              fontFamily={FONT}
              fontWeight={800}
              fontSize={size}
              fill={word.highlight ? '#ffd24a' : C.white}
              stroke={C.ink}
              lineWidth={size * 0.23}
              lineJoin={'round'}
              strokeFirst
            />
          );
        });
      })}
    </Node>
  ) as Node;
};
