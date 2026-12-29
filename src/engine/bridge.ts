import {LogLevel, Plugin, Renderer, RendererResult, Vector2} from '@motion-canvas/core';
import type {FrameProbe} from '../core/audit';
import {FPS, FRAME, Timeline} from '../core/types';
import {readProbes} from './probe';

export interface RenderBridge {
  duration: number;
  /** Progress of the running render, in frames. */
  frame: number;
  messages: {level: string; text: string}[];
  /** What the scenes reported about each rendered frame. */
  probes: FrameProbe[];
  /** Renders frames [from, to) to `output/<name>.mp4`, without audio. */
  render(name: string, from: number, to: number): Promise<boolean>;
  /** Writes one PNG to `output/still/<episode>/`. */
  still(frame: number): Promise<void>;
}

declare global {
  interface Window {
    frameAssistant?: RenderBridge;
  }
}

/**
 * Lets the command line drive Motion Canvas' own renderer and FFmpeg exporter
 * inside the editor page, instead of clicking through the interface.
 */
export function rendererBridge(timeline: Timeline): Plugin {
  const messages: RenderBridge['messages'] = [];
  return {
    name: 'frame-assistant/bridge',
    project(project) {
      project.logger.onLogged.subscribe(entry => {
        if (entry.level === LogLevel.Error || entry.level === LogLevel.Warn) {
          messages.push({level: entry.level, text: [entry.message, entry.remarks].filter(Boolean).join(' ')});
        }
      });
      // Every episode is vertical and 30fps, whatever the editor remembered.
      // Setting a value saves the .meta file, so leave correct ones alone.
      const {shared, preview, rendering} = project.meta;
      const size = new Vector2(FRAME.width, FRAME.height);
      if (!shared.size.get().equals(size)) shared.size.set(size);
      if (preview.fps.get() !== FPS) preview.fps.set(FPS);
      if (rendering.fps.get() !== FPS) rendering.fps.set(FPS);
    },
    renderer(renderer: Renderer) {
      const settings = {
        fps: FPS,
        size: new Vector2(FRAME.width, FRAME.height),
        resolutionScale: 1,
        colorSpace: 'srgb' as const,
        background: null,
      };
      let recording = false;
      const bridge: RenderBridge = {
        duration: timeline.duration,
        frame: 0,
        messages,
        probes: [],
        async render(name, from, to) {
          recording = true;
          let result = RendererResult.Error as RendererResult;
          const done = renderer.onFinished.subscribe(value => { result = value; });
          await renderer.render({
            ...settings,
            name,
            // Half a frame early, because Motion Canvas rounds seconds up.
            range: [Math.max(0, (from - 0.5) / FPS), (to - 1.5) / FPS],
            exporter: {name: '@motion-canvas/ffmpeg', options: {fastStart: true, includeAudio: false}},
          } as unknown as Parameters<Renderer['render']>[0]);
          done();
          recording = false;
          return result === RendererResult.Success;
        },
        still: frame => renderer.renderFrame({...settings, name: ''} as Parameters<Renderer['renderFrame']>[0], (frame - 0.5) / FPS),
      };
      renderer.onFrameChanged.subscribe(frame => {
        bridge.frame = frame;
        const scene = timeline.scenes.findLast(s => Math.round(s.start * FPS) <= frame);
        if (recording && scene) bridge.probes.push(readProbes(scene.spec.id, frame));
      });
      window.frameAssistant = bridge;
    },
  };
}
