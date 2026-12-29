import type {Point} from './math';

/** What the picture contained in one frame, reported by the scene itself. */
export interface FrameProbe {
  frame: number;
  scene: string;
  camera?: {x: number; y: number; zoom: number};
  /** Where each foot touches the ground, in the units the character stands in. */
  feet: {id: string; x: number; y: number; planted: boolean}[];
  /** Head outlines on screen, in pixels from the top left. */
  heads: ({id: string} & Box)[];
  captions: Box[];
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Finding {
  check: 'feet' | 'camera' | 'captions' | 'safe area' | 'flicker' | 'pop' | 'static' | 'loudness';
  frame: number;
  /** Last frame, when the problem lasts. */
  to?: number;
  text: string;
}

/** Limits, chosen so that ordinary cartoon motion passes. */
export const LIMITS = {
  /** Units a planted foot may move between two frames. */
  slide: 1.5,
  /** Pixels, and share of the zoom, the camera may jump between two frames. */
  cameraJump: 130,
  zoomJump: 0.12,
  /** Seconds a head may stay partly outside the safe area. */
  unsafe: 1,
  /** Share of a head a caption may cover. */
  covered: 0.08,
  /** Seconds without visible movement. */
  still: 2.5,
};

/** Joins frames where the same problem repeats, allowing gaps of a frame or two. */
function runs(frames: number[]): {from: number; to: number}[] {
  const found: {from: number; to: number}[] = [];
  for (const f of frames) {
    const last = found.at(-1);
    if (last && f - last.to <= 3) last.to = f;
    else found.push({from: f, to: f});
  }
  return found;
}

const area = (b: Box) => Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top);
const overlap = (a: Box, b: Box): Box => ({
  left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom),
});

/** Checks what the scenes reported: feet, camera, captions and safe areas. */
export function auditProbes(probes: FrameProbe[], frame: {width: number; height: number}, safe: {top: number; bottom: number; left: number; right: number}, fps: number): Finding[] {
  const findings: Finding[] = [];
  const slides = new Map<string, {frame: number; by: number}[]>();
  const covered = new Map<string, number[]>();
  const unsafe = new Map<string, number[]>();
  const note = <T>(map: Map<string, T[]>, key: string, value: T) => map.set(key, [...(map.get(key) ?? []), value]);
  const inside: Box = {left: safe.left, top: safe.top, right: frame.width - safe.right, bottom: frame.height - safe.bottom};

  probes.forEach((now, i) => {
    const before = probes[i - 1];
    if (before && before.scene === now.scene && before.frame === now.frame - 1) {
      for (const foot of now.feet) {
        const was = before.feet.find(f => f.id === foot.id);
        if (!foot.planted || !was?.planted) continue;
        const by = Math.hypot(foot.x - was.x, foot.y - was.y);
        if (by > LIMITS.slide) note(slides, foot.id, {frame: now.frame, by});
      }
      if (now.camera && before.camera) {
        const jump = Math.hypot(now.camera.x - before.camera.x, now.camera.y - before.camera.y);
        const zoom = Math.abs(now.camera.zoom / before.camera.zoom - 1);
        if (jump > LIMITS.cameraJump || zoom > LIMITS.zoomJump) {
          findings.push({check: 'camera', frame: now.frame, text: `the camera jumps ${jump.toFixed(0)}px and ${(zoom * 100).toFixed(0)}% in one frame`});
        }
      }
    }
    for (const head of now.heads) {
      const seen = area(overlap(head, {left: 0, top: 0, right: frame.width, bottom: frame.height}));
      if (seen < area(head) * 0.3) continue;
      if (now.captions.some(c => area(overlap(head, c)) > area(head) * LIMITS.covered)) note(covered, head.id, now.frame);
      const middle: Point = {x: (head.left + head.right) / 2, y: (head.top + head.bottom) / 2};
      if (middle.x < inside.left || middle.x > inside.right || middle.y < inside.top || middle.y > inside.bottom) note(unsafe, head.id, now.frame);
    }
  });

  for (const [id, list] of slides) {
    for (const run of runs(list.map(s => s.frame))) {
      const worst = Math.max(...list.filter(s => s.frame >= run.from && s.frame <= run.to).map(s => s.by));
      findings.push({check: 'feet', frame: run.from, to: run.to, text: `${id} slides up to ${worst.toFixed(1)} units per frame while planted`});
    }
  }
  for (const [id, list] of covered) {
    for (const run of runs(list)) findings.push({check: 'captions', frame: run.from, to: run.to, text: `a caption covers the face of ${id}`});
  }
  for (const [id, list] of unsafe) {
    for (const run of runs(list)) {
      if (run.to - run.from >= LIMITS.unsafe * fps) findings.push({check: 'safe area', frame: run.from, to: run.to, text: `the face of ${id} stays outside the safe area`});
    }
  }
  return findings;
}

/** The video shrunk to a grid of average brightness (0..255), frame by frame. */
export interface Grid {
  columns: number;
  rows: number;
  frames: Uint8Array[];
}

export interface PixelOptions {
  fps: number;
  /** First frame of every scene; changes there are intended. */
  cuts: number[];
  /** Cells to leave out, such as captions, which appear at once by design. */
  ignore?: (frame: number, column: number, row: number) => boolean;
}

/** Looks for things that flash, appear or vanish in one frame, and for pictures that stand still. */
export function auditPixels(grid: Grid, {fps, cuts, ignore = () => false}: PixelOptions): Finding[] {
  const {columns, rows, frames} = grid;
  const flicker = new Map<number, string[]>();
  const pops = new Map<number, string[]>();
  const motion: number[] = [0];
  const nearCut = (f: number) => cuts.some(c => Math.abs(f - c) <= 2);

  /** Something fast that crosses an area also changes the areas around it, just before or after. */
  const passing = (f: number, column: number, row: number) => {
    for (let r = Math.max(0, row - 2); r <= Math.min(rows - 1, row + 2); r++) {
      for (let c = Math.max(0, column - 2); c <= Math.min(columns - 1, column + 2); c++) {
        const cell = r * columns + c;
        for (const k of [f - 2, f - 1, f + 2, f + 3]) if (Math.abs((frames[k]?.[cell] ?? 0) - (frames[k - 1]?.[cell] ?? 0)) > 9) return true;
      }
    }
    return false;
  };

  for (let f = 1; f < frames.length; f++) {
    let moved = 0;
    for (let cell = 0; cell < columns * rows; cell++) {
      const column = cell % columns;
      const row = Math.floor(cell / columns);
      const step = frames[f][cell] - frames[f - 1][cell];
      if (ignore(f, column, row) || ignore(f - 1, column, row)) continue;
      moved = Math.max(moved, Math.abs(step));
      if (Math.abs(step) < 26 || f < 4 || f + 3 >= frames.length || nearCut(f) || nearCut(f + 1)) continue;
      const calm = (a: number, b: number) => {
        for (let k = a; k < b; k++) if (Math.abs(frames[k + 1][cell] - frames[k][cell]) > 3) return false;
        return true;
      };
      if (!calm(f - 4, f - 1) || passing(f, column, row)) continue;
      const back = frames[f + 1][cell] - frames[f][cell];
      const where = `column ${column + 1}, row ${row + 1}`;
      if (Math.abs(step + back) < Math.abs(step) * 0.3 && calm(f + 1, f + 3)) flicker.set(f, [...(flicker.get(f) ?? []), where]);
      else if (calm(f, f + 3)) pops.set(f, [...(pops.get(f) ?? []), where]);
    }
    motion.push(moved);
  }

  const describe = (cells: string[]) => `${cells.length} of ${columns * rows} areas, first at ${cells[0]}`;
  const findings: Finding[] = [
    ...[...flicker].map(([frame, cells]): Finding => ({check: 'flicker', frame, text: `something flashes for one frame in ${describe(cells)}`})),
    ...[...pops].map(([frame, cells]): Finding => ({check: 'pop', frame, text: `something appears or vanishes at once in ${describe(cells)}`})),
  ];
  let from = 0;
  for (let f = 1; f <= motion.length; f++) {
    if (f < motion.length && motion[f] < 1.5) continue;
    if (f - 1 - from >= LIMITS.still * fps) findings.push({check: 'static', frame: from, to: f - 1, text: `nothing moves for ${((f - 1 - from) / fps).toFixed(1)}s`});
    from = f;
  }
  return findings;
}
