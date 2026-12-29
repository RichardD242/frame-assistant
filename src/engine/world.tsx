import {Node, View2D} from '@motion-canvas/2d';
import {all, createSignal, easeInOutCubic, ThreadGenerator, TimingFunction} from '@motion-canvas/core';
import {layerTransform, Point, wobble} from '../core/math';
import {report} from './probe';

export interface CameraMove extends Partial<Point> {
  zoom?: number;
}

/**
 * A stack of parallax layers seen by one camera. Add layers back to front;
 * distant layers (low depth) move and zoom less than the subject at depth 1.
 */
export class World {
  public readonly x = createSignal(0);
  public readonly y = createSignal(0);
  public readonly zoom = createSignal(1);
  /** Pixels of slow handheld drift. */
  public readonly drift = createSignal(5);
  /** Pixels of fast, violent shaking. Tween it back to 0. */
  public readonly shake = createSignal(0);
  private readonly root: Node;

  public constructor(parent: Node | View2D, private readonly clock: () => number) {
    this.root = (<Node />) as Node;
    parent.add(this.root);
    report(() => ({camera: {x: this.x(), y: this.y(), zoom: this.zoom()}}));
  }

  public layer(depth: number, ...children: Node[]): Node {
    const place = () =>
      layerTransform(
        {
          x: this.x() + this.drift() * wobble(this.clock() * 0.55, 1) + this.shake() * Math.sin(this.clock() * 97),
          y: this.y() + this.drift() * wobble(this.clock() * 0.45, 5) + this.shake() * Math.cos(this.clock() * 83),
          zoom: this.zoom(),
        },
        depth,
      );
    const node = (
      <Node x={() => place().x} y={() => place().y} scale={() => place().scale}>
        {children}
      </Node>
    ) as Node;
    this.root.add(node);
    return node;
  }

  /** Cuts the camera to a framing without animating. */
  public frame({x, y, zoom}: CameraMove): void {
    if (x !== undefined) this.x(x);
    if (y !== undefined) this.y(y);
    if (zoom !== undefined) this.zoom(zoom);
  }

  /** Moves the camera; x and y are the point at depth 1 that ends up centred. */
  public *moveTo({x, y, zoom}: CameraMove, seconds: number, easing: TimingFunction = easeInOutCubic): ThreadGenerator {
    yield* all(
      this.x(x ?? this.x(), seconds, easing),
      this.y(y ?? this.y(), seconds, easing),
      this.zoom(zoom ?? this.zoom(), seconds, easing),
    );
  }
}
