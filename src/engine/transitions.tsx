import {Node, View2D} from '@motion-canvas/2d';
import {createSignal, easeInOutCubic, easeInOutSine, ThreadGenerator, useScene, useTransition} from '@motion-canvas/core';
import {Flat} from '../art/draw';
import {C} from '../art/theme';
import {FRAME, SceneSpec} from '../core/types';

export const transitionSeconds = (spec?: SceneSpec) =>
  !spec?.transition || spec.transition.type === 'cut' ? 0 : spec.transition.duration ?? 0.6;

const BUMP = 150;

/** Scalloped vertical edge at `x`, bulging in the direction of travel. */
function edge(x: number, bulge: number): string {
  const h = FRAME.height / 2 + BUMP;
  let d = '';
  for (let y = -h; y < h; y += BUMP) d += `A${bulge},${BUMP * 0.56} 0 0 1 ${x},${y + BUMP}`;
  return d;
}

/** Brings the scene in over the previous one. Blocks until it has arrived. */
export function* playTransition(view: View2D, spec: SceneSpec): ThreadGenerator {
  const seconds = transitionSeconds(spec);
  if (!seconds) return;
  const size = useScene().getRealSize();
  const scale = size.x / FRAME.width;
  const t = createSignal(0);
  const centred = (ctx: CanvasRenderingContext2D, d: string) => {
    const path = new Path2D();
    path.addPath(new Path2D(d), new DOMMatrix([scale, 0, 0, scale, size.x / 2, size.y / 2]));
    ctx.clip(path);
  };

  let current: (ctx: CanvasRenderingContext2D) => void = () => {};
  let previous: ((ctx: CanvasRenderingContext2D) => void) | undefined;
  let band: Node | null = null;

  switch (spec.transition!.type) {
    case 'fade':
      current = ctx => { ctx.globalAlpha = t(); };
      break;
    case 'slideUp':
      current = ctx => ctx.translate(0, size.y * (1 - t()));
      previous = ctx => ctx.translate(0, -size.y * t() * 0.35);
      break;
    case 'slideLeft':
      current = ctx => ctx.translate(size.x * (1 - t()), 0);
      previous = ctx => ctx.translate(-size.x * t() * 0.35, 0);
      break;
    case 'iris': {
      const r = Math.hypot(FRAME.width, FRAME.height) / 2;
      current = ctx => centred(ctx, `M${-r * t()},0A${r * t()},${r * t()} 0 1 1 ${r * t()},0A${r * t()},${r * t()} 0 1 1 ${-r * t()},0Z`);
      break;
    }
    case 'clouds': {
      // A bank of cloud sweeps across; the new scene follows inside it.
      const top = -(FRAME.height / 2 + BUMP);
      const lead = () => -FRAME.width / 2 - 220 + (FRAME.width + 900) * t();
      current = ctx => centred(ctx, `M-900,${top}L${lead()},${top}${edge(lead(), 90)}L-900,${-top + BUMP}Z`);
      const strip = (width: number, bulge: number) => () => {
        const back = lead() - width;
        return `M${back},${top}${edge(back, bulge * 0.8)}L${lead() + 400},${-top + BUMP}V${top}Z`;
      };
      band = (
        <Node>
          <Flat d={strip(500, 80)} fill={'#d3eaf4'} />
          <Flat d={strip(400, 90)} fill={C.white} />
        </Node>
      ) as Node;
      view.add(band);
      break;
    }
  }

  const end = useTransition(current, previous);
  yield* t(1, seconds, spec.transition!.type === 'clouds' ? easeInOutSine : easeInOutCubic);
  band?.remove();
  end();
}
