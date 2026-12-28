import ffmpegModule from '@motion-canvas/ffmpeg';
import motionCanvasModule from '@motion-canvas/vite-plugin';
import {existsSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

// Both plugins are CommonJS, so their default export arrives wrapped in ESM.
const unwrap = <T>(module: T): T => (module as {default?: T}).default ?? module;
const motionCanvas = unwrap(motionCanvasModule);
const ffmpeg = unwrap(ffmpegModule);

const only = process.env.EPISODE;
const projects = readdirSync('./episodes')
  .filter(id => (!only || id === only) && existsSync(`./episodes/${id}/project.ts`))
  .map(id => `./episodes/${id}/project.ts`);
if (!projects.length) throw new Error(only ? `No episode called "${only}" in episodes/` : 'There are no episodes yet. Run: npm run new -- my-episode');

const src = (path: string) => fileURLToPath(new URL(`./src/${path}`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      {find: /^frame-assistant\/episode$/, replacement: src('core/index.ts')},
      {find: /^frame-assistant$/, replacement: src('index.ts')},
    ],
  },
  plugins: [motionCanvas({project: projects, output: './output', buildForEditor: true}), ffmpeg()],
});
