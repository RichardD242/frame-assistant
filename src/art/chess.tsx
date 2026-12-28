import {Node, NodeProps} from '@motion-canvas/2d';
import {SignalValue, unwrap} from '@motion-canvas/core';
import {lerp, progress, smooth} from '../core/math';
import {ellipse, Flat, Ink, roundRect} from './draw';
import {C} from './theme';

export type PieceKind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

const BASE = 'M-32,40Q-32,26 -20,24H20Q32,26 32,40Z';
const PIECES: Record<PieceKind, string[]> = {
  p: ['M-14,-6C-12,8 -20,16 -22,26H22C20,16 12,8 14,-6Z', ellipse(0, -16, 16), BASE],
  r: ['M-20,26L-16,-14H16L20,26Z', 'M-26,-38H-14V-30H-6V-38H6V-30H14V-38H26V-14H-26Z', BASE],
  n: ['M-20,26C-22,4 -4,2 -4,-8C-14,-2 -20,4 -28,0C-34,-6 -28,-14 -20,-22C-14,-34 -4,-38 0,-46L8,-36C28,-28 28,0 22,26Z', BASE],
  b: ['M-14,8L-20,26H20L14,8Z', 'M0,-42C24,-22 22,2 12,10H-12C-22,2 -24,-22 0,-42Z', ellipse(0, -44, 6), BASE],
  q: ['M-20,26L-32,-26L-15,-8L-10,-36L0,-10L10,-36L15,-8L32,-26L20,26Z', ellipse(-32, -28, 6) + ellipse(-10, -39, 6) + ellipse(10, -39, 6) + ellipse(32, -28, 6), BASE],
  k: ['M-20,26C-44,-2 -26,-24 0,-12C26,-24 44,-2 20,26Z', 'M-5,-14V-26H-14V-36H-5V-46H5V-36H14V-26H5V-14Z', BASE],
};

/** A chess piece about 90 tall, centred on its square. */
export const ChessPiece = ({kind, white = true, ...props}: NodeProps & {kind: PieceKind; white?: boolean}): Node => (
  <Node {...props}>
    {PIECES[kind].map(d => <Ink d={d} fill={white ? '#f7efdc' : '#4a3f63'} stroke={white ? C.ink : '#120f24'} w={6} />)}
    {kind === 'n' && <Flat d={ellipse(-8, -22, 4)} fill={white ? C.ink : '#f7efdc'} />}
    {kind === 'b' && <Flat d={'M0,-28V-8M-8,-18H8'} stroke={white ? C.ink : '#f7efdc'} lineWidth={5} lineCap={'round'} />}
  </Node>
);

export interface ChessMove {
  /** Squares such as `e2e4`. Castling and promotion are not supported. */
  move: string;
  /** Scene time at which the piece starts to move. */
  at: number;
}

const START = ['rnbqkbnr', 'pppppppp', '', '', '', '', 'PPPPPPPP', 'RNBQKBNR'];

/**
 * A board seen from above, white at the bottom, that plays the listed moves.
 * It moves the pieces it is told to; it does not check the rules.
 */
export const ChessBoard = ({time, moves, size = 860, light = '#8fa8a0', dark = '#3d5a63', glow = '#ffd24a', toppled = 0, ...props}: NodeProps & {
  time: () => number; moves: ChessMove[]; size?: number; light?: string; dark?: string; glow?: string;
  /** 0..1 knocks over the black king. */
  toppled?: SignalValue<number>;
}): Node => {
  const cell = size / 8;
  const seconds = 0.3;
  const point = (square: string) => ({x: (square.charCodeAt(0) - 97 - 3.5) * cell, y: (8 - Number(square[1]) - 3.5) * cell});
  interface Piece {kind: PieceKind; white: boolean; square: string; path: {from: string; to: string; at: number}[]; takenAt: number}
  const pieces: Piece[] = START.flatMap((row, r) => [...row].map((c, f) => ({
    kind: c.toLowerCase() as PieceKind, white: c !== c.toLowerCase(), square: `${'abcdefgh'[f]}${8 - r}`, path: [], takenAt: Infinity,
  })));
  for (const {move, at} of moves) {
    const [from, to] = [move.slice(0, 2), move.slice(2, 4)];
    const piece = pieces.find(p => p.square === from && p.takenAt === Infinity);
    if (!piece) throw new Error(`Chess move ${move}: there is no piece on ${from}`);
    const taken = pieces.find(p => p.square === to && p.takenAt === Infinity);
    if (taken) taken.takenAt = at + seconds * 0.8;
    piece.path.push({from, to, at});
    piece.square = to;
  }
  const last = () => moves.findLast(m => m.at <= time());
  const where = (piece: Piece, home: string) => {
    const step = piece.path.findLast(s => s.at <= time());
    if (!step) return {...point(home), lift: 0};
    const t = smooth(progress(time(), step.at, step.at + seconds));
    const [a, b] = [point(step.from), point(step.to)];
    return {x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), lift: Math.sin(Math.PI * t)};
  };
  const homes = START.flatMap((row, r) => [...row].map((_, f) => `${'abcdefgh'[f]}${8 - r}`));
  const mark = (square: () => string | undefined) => (
    <Flat d={roundRect(-cell / 2, -cell / 2, cell, cell, 0)} fill={glow} opacity={() => (square() ? 0.5 : 0)} x={() => point(square() ?? 'a1').x} y={() => point(square() ?? 'a1').y} />
  );
  const squares = (odd: number) => Array.from({length: 64}, (_, i) => i).filter(i => (Math.floor(i / 8) + i) % 2 === odd)
    .map(i => `M${(i % 8 - 4) * cell},${(Math.floor(i / 8) - 4) * cell}h${cell}v${cell}h${-cell}Z`).join('');
  return (
    <Node {...props}>
      <Ink d={roundRect(-size / 2 - 26, -size / 2 - 26, size + 52, size + 52, 22)} fill={'#2a2036'} />
      <Flat d={squares(0)} fill={light} />
      <Flat d={squares(1)} fill={dark} />
      {mark(() => last()?.move.slice(0, 2))}
      {mark(() => last()?.move.slice(2, 4))}
      {/* The piece that moved last is drawn again on top, so it passes over the others. */}
      {[false, true].flatMap(top => pieces.map((piece, i) => {
        const p = () => where(piece, homes[i]);
        return (
          <Node
            x={() => p().x}
            y={() => p().y - 16 * p().lift}
            scale={() => (cell / 100) * (1 + 0.22 * p().lift)}
            rotation={() => (piece.kind === 'k' && !piece.white ? 86 * unwrap(toppled) : 0)}
            opacity={() => (time() < piece.takenAt && (p().lift > 0) === top ? 1 : 0)}
          >
            <ChessPiece kind={piece.kind} white={piece.white} />
          </Node>
        );
      }))}
    </Node>
  );
};
