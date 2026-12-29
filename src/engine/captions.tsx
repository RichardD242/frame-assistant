import {Node, Txt} from '@motion-canvas/2d';
import {C, FONT} from '../art/theme';
import {phraseVisible, wrapBalanced} from '../core/captions';
import {pop, progress} from '../core/math';
import {report, screenBox} from './probe';
import {CaptionStyle, FRAME, SAFE, TimedPhrase, TimedScene} from '../core/types';

/** Caption centre: just above the area covered by app controls. */
export const DEFAULT_CAPTION_Y = FRAME.height / 2 - SAFE.bottom - 95;
const MAX_WIDTH = FRAME.width - 2 * Math.max(SAFE.left, SAFE.right);
const WEIGHT = 800;

let measuring: CanvasRenderingContext2D | null = null;
/** Width of text in the house font, in pixels. */
export function measure(text: string, size: number): number {
  measuring ??= document.createElement('canvas').getContext('2d')!;
  measuring.font = `${WEIGHT} ${size}px ${FONT}`;
  return measuring.measureText(text).width;
}

/** Draws a scene's captions. Purely a function of the clock. */
export const Captions = ({scene, clock, style = {}}: {scene: TimedScene; clock: () => number; style?: CaptionStyle}): Node => {
  const y = scene.spec.captionY ?? style.y ?? DEFAULT_CAPTION_Y;
  return (
    <Node y={y}>
      {scene.lines.flatMap(line => line.phrases.map(phrase => <Phrase phrase={phrase} clock={clock} style={style} />))}
    </Node>
  ) as Node;
};

const Phrase = ({phrase, clock, style}: {phrase: TimedPhrase; clock: () => number; style: CaptionStyle}): Node => {
  let size = style.size ?? 78;
  const longest = Math.max(...phrase.words.map(w => measure(w.text, size)));
  // A single word wider than the safe area shrinks the phrase to fit.
  if (longest > MAX_WIDTH) size *= MAX_WIDTH / longest;
  const widths = phrase.words.map(w => measure(w.text, size));
  const space = size * 0.27;
  const rows = wrapBalanced(widths, space, MAX_WIDTH);
  const lineHeight = size * 1.04;
  const enter = () => pop(progress(clock(), phrase.start - 0.05, phrase.start + 0.15));
  const half = {
    x: Math.max(...rows.map(row => row.reduce((n, i) => n + widths[i], 0) + space * (row.length - 1))) / 2,
    y: (rows.length * lineHeight) / 2,
  };
  report(() => ({captions: phraseVisible(phrase, clock()) ? [screenBox(node, {left: -half.x, top: -half.y, right: half.x, bottom: half.y})] : []}));

  const node = (
    <Node
      opacity={() => (phraseVisible(phrase, clock()) ? 1 : 0)}
      scale={() => 0.86 + 0.14 * enter()}
      y={() => 16 * (1 - enter())}
    >
      {rows.flatMap((row, r) => {
        const total = row.reduce((n, i) => n + widths[i], 0) + space * (row.length - 1);
        let x = -total / 2;
        return row.map(i => {
          const word = phrase.words[i];
          const centre = x + widths[i] / 2;
          x += widths[i] + space;
          const next = phrase.words[i + 1]?.start ?? phrase.end;
          const spoken = () => clock() >= word.start && clock() < next;
          return (
            <Txt
              text={word.text}
              x={centre}
              y={(r - (rows.length - 1) / 2) * lineHeight}
              fontFamily={FONT}
              fontWeight={WEIGHT}
              fontSize={size}
              fill={word.highlight ? style.highlight ?? '#ffd24a' : style.color ?? C.white}
              stroke={style.outline ?? C.ink}
              lineWidth={style.outlineWidth ?? size * 0.24}
              lineJoin={'round'}
              strokeFirst
              scale={() => (spoken() ? 1 + 0.07 * Math.sin(Math.PI * progress(clock(), word.start, word.start + 0.22)) : 1)}
            />
          );
        });
      })}
    </Node>
  ) as Node;
  return node;
};
