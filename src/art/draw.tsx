import {initial, Node, Shape, ShapeProps, signal} from '@motion-canvas/2d';
import {getPathProfile} from '@motion-canvas/2d/lib/curves/getPathProfile';
import {BBox, SignalValue, SimpleSignal} from '@motion-canvas/core';
import {C, OUTLINE} from './theme';

export interface VectorProps extends ShapeProps {
  /** SVG path data, drawn around the node's own origin. */
  d?: SignalValue<string>;
}

/**
 * Draws SVG path data with the browser's native path parser. Motion Canvas'
 * own `Path` measures every segment so it can be trimmed; artwork that is
 * redrawn each frame does not need that and renders faster this way.
 */
export class Vector extends Shape {
  @initial('')
  @signal()
  public declare readonly d: SimpleSignal<string, this>;

  private cached: {d: string; path: Path2D} | null = null;

  public constructor(props: VectorProps) {
    super(props);
  }

  protected override getPath(): Path2D {
    const d = this.d();
    if (this.cached?.d !== d) this.cached = {d, path: new Path2D(d)};
    return this.cached!.path;
  }

  protected override getCacheBBox(): BBox {
    const points = getPathProfile(this.d()).segments.flatMap(s => s.points);
    return BBox.fromPoints(...points).expand(this.lineWidth() + 2);
  }
}

/** Foreground shape: flat fill with the house ink outline. */
export const Ink = ({w = OUTLINE, ...props}: VectorProps & {w?: number}): Node => (
  <Vector stroke={C.ink} lineWidth={w} lineJoin={'round'} lineCap={'round'} {...props} />
);

/** Fill only: shading, details and everything in the background. */
export const Flat = (props: VectorProps): Node => <Vector {...props} />;

const n = (v: number) => v.toFixed(1);

export const ellipse = (cx: number, cy: number, rx: number, ry = rx) =>
  `M${n(cx - rx)},${n(cy)}A${n(rx)},${n(ry)} 0 1 1 ${n(cx + rx)},${n(cy)}A${n(rx)},${n(ry)} 0 1 1 ${n(cx - rx)},${n(cy)}Z`;

export const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
  r = Math.min(r, w / 2, h / 2);
  return `M${n(x + r)},${n(y)}H${n(x + w - r)}Q${n(x + w)},${n(y)} ${n(x + w)},${n(y + r)}V${n(y + h - r)}Q${n(x + w)},${n(y + h)} ${n(x + w - r)},${n(y + h)}H${n(x + r)}Q${n(x)},${n(y + h)} ${n(x)},${n(y + h - r)}V${n(y + r)}Q${n(x)},${n(y)} ${n(x + r)},${n(y)}Z`;
};

/** Closed smooth outline through points (Catmull-Rom converted to Beziers). */
export function blob(points: [number, number][]): string {
  const at = (i: number) => points[(i + points.length) % points.length];
  let d = `M${n(points[0][0])},${n(points[0][1])}`;
  points.forEach((p, i) => {
    const [a, , c, e] = [at(i - 1), p, at(i + 1), at(i + 2)];
    d += `C${n(p[0] + (c[0] - a[0]) / 6)},${n(p[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - p[0]) / 6)},${n(c[1] - (e[1] - p[1]) / 6)} ${n(c[0])},${n(c[1])}`;
  });
  return `${d}Z`;
}
