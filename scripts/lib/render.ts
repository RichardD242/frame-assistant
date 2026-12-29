import {existsSync} from 'node:fs';
import {mkdir, rm, writeFile} from 'node:fs/promises';
import {cpus, freemem} from 'node:os';
import {join} from 'node:path';
import puppeteer, {Browser, Page} from 'puppeteer-core';
import {createServer, ViteDevServer} from 'vite';
import {Episode, FPS} from '../../src/core';
import type {} from '../../src/engine/bridge';
import {ffmpeg} from './audio';
import {mixPath, OUTPUT, ROOT, UserError} from './episodes';

/** Finds Chrome or Edge; Edge ships with Windows. Override with CHROME_PATH. */
export function findBrowser(): string {
  const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean) as string[];
  const candidates = [
    process.env.CHROME_PATH,
    ...roots.map(r => join(r, 'Google/Chrome/Application/chrome.exe')),
    ...roots.map(r => join(r, 'Microsoft/Edge/Application/msedge.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  const found = candidates.find(path => path && existsSync(path));
  if (!found) throw new UserError('Rendering needs Chrome or Edge. Install one, or set CHROME_PATH to its executable.');
  return found;
}

export interface Session {
  page: Page;
  server: ViteDevServer;
}

/**
 * Opens the episode in the real Motion Canvas editor. Every worker gets its own
 * dev server because the FFmpeg exporter handles one video per server.
 */
async function openSession(episode: Episode, browser: Browser, port: number): Promise<Session> {
  process.env.EPISODE = episode.id;
  const server = await createServer({
    root: ROOT,
    configFile: join(ROOT, 'vite.config.ts'),
    logLevel: 'error',
    // Edits made during a render must not reload the page half way through.
    server: {port, strictPort: false, hmr: {overlay: false}, watch: null},
  });
  await server.listen();
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push((error as Error).message));
  await page.goto(server.resolvedUrls!.local[0]);
  try {
    await page.waitForFunction(() => window.frameAssistant, {timeout: 90_000});
  } catch {
    await server.close();
    throw new UserError(`The episode did not load in the editor:\n${errors.join('\n') || 'no error was reported'}`);
  }
  return {page, server};
}

export async function withSessions<T>(episode: Episode, count: number, work: (sessions: Session[]) => Promise<T>): Promise<T> {
  const browser = await puppeteer.launch({
    executablePath: findBrowser(),
    headless: true,
    defaultViewport: {width: 1280, height: 800},
    protocolTimeout: 3_600_000,
    args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb', '--mute-audio'],
  });
  const sessions: Session[] = [];
  try {
    // One at a time: the first load fills Vite's dependency cache for the rest.
    for (let i = 0; i < count; i++) sessions.push(await openSession(episode, browser, 9100 + i * 10));
    return await work(sessions);
  } finally {
    await browser.close();
    await Promise.all(sessions.map(s => s.server.close()));
  }
}

/** Leaves room for FFmpeg and the desktop: each worker is a browser tab plus an encoder. */
export const defaultWorkers = () =>
  Math.max(1, Math.min(3, Math.floor(cpus().length / 3), Math.floor(freemem() / 1.2e9)));

export async function render(episode: Episode, workers: number, onProgress: (done: number, total: number) => void): Promise<{file: string; warnings: string[]}> {
  await mkdir(OUTPUT, {recursive: true});
  const file = join(OUTPUT, `${episode.id}.mp4`);
  const parts: string[] = [];
  const list = join(OUTPUT, `.${episode.id}.txt`);
  try {
    return await withSessions(episode, workers, async sessions => {
      const duration = await sessions[0].page.evaluate(() => window.frameAssistant!.duration);
      const total = Math.round(duration * FPS);
      const cut = (i: number) => Math.round((total * i) / sessions.length);
      const names = sessions.map((_, i) => `.${episode.id}.part${i}`);
      parts.push(...names.map(n => join(OUTPUT, `${n}.mp4`)));

      const poll = setInterval(async () => {
        const frames = await Promise.all(sessions.map((s, i) => s.page.evaluate(() => window.frameAssistant!.frame).then(f => Math.max(0, f - cut(i))).catch(() => 0)));
        onProgress(Math.min(total, frames.reduce((a, b) => a + b, 0)), total);
      }, 1000);
      let results: boolean[];
      try {
        results = await Promise.all(sessions.map(({page}, i) =>
          page.evaluate((name, from, to) => window.frameAssistant!.render(name, from, to), names[i], cut(i), cut(i + 1))));
      } finally {
        clearInterval(poll);
      }
      const messages = (await Promise.all(sessions.map(s => s.page.evaluate(() => window.frameAssistant!.messages)))).flat();
      const errors = messages.filter(m => m.level === 'error').map(m => m.text);
      if (errors.length || results.includes(false)) throw new UserError(`Rendering failed:\n${[...new Set(errors)].join('\n') || 'the exporter reported an error'}`);

      await writeFile(list, parts.map(p => `file '${p.replaceAll('\\', '/').replaceAll("'", "'\\''")}'`).join('\n'));
      // Kept next to the video for `npm run audit`.
      // A worker first reports its starting frame before the scene has caught up, so the last report counts.
      const reported = (await Promise.all(sessions.map(s => s.page.evaluate(() => window.frameAssistant!.probes)))).flat();
      const probes = [...new Map(reported.map(p => [p.frame, p])).values()];
      await mkdir(join(OUTPUT, 'audit'), {recursive: true});
      await writeFile(join(OUTPUT, 'audit', `${episode.id}.json`), JSON.stringify({probes: probes.sort((a, b) => a.frame - b.frame)}));

      const audio = existsSync(mixPath(episode.id));
      await ffmpeg([
        '-y', '-f', 'concat', '-safe', '0', '-i', list,
        ...(audio ? ['-i', mixPath(episode.id), '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '160k'] : []),
        '-c:v', 'copy', '-metadata', `title=${episode.title}`, '-movflags', '+faststart', file,
      ]);
      return {file, warnings: [...new Set(messages.filter(m => m.level === 'warn').map(m => m.text))]};
    });
  } finally {
    await Promise.all([list, ...parts].map(p => rm(p, {force: true})));
  }
}

/** Saves PNGs at the given times, sharing the work between sessions. */
export async function stills(episode: Episode, times: number[], workers: number): Promise<{files: string[]; warnings: string[]}> {
  return withSessions(episode, Math.min(workers, times.length), async sessions => {
    const frames = times.map(t => Math.max(0, Math.round(t * FPS)));
    const files = frames.map(f => join(OUTPUT, 'still', episode.id, `${String(f).padStart(6, '0')}.png`));
    await Promise.all(files.map(f => rm(f, {force: true})));
    await Promise.all(sessions.map(async ({page}, w) => {
      for (let i = w; i < frames.length; i += sessions.length) {
        await page.evaluate(f => window.frameAssistant!.still(f), frames[i]);
      }
    }));
    // Images are still being written when the page reports back.
    for (let i = 0; i < 100 && !files.every(f => existsSync(f)); i++) await new Promise(done => setTimeout(done, 200));
    await new Promise(done => setTimeout(done, 300));
    const messages = (await Promise.all(sessions.map(s => s.page.evaluate(() => window.frameAssistant!.messages)))).flat();
    const errors = messages.filter(m => m.level === 'error');
    if (errors.length) throw new UserError(`Could not render stills:\n${[...new Set(errors.map(e => e.text))].join('\n')}`);
    const missing = files.filter(f => !existsSync(f));
    if (missing.length) throw new UserError(`These stills were not written:\n${missing.join('\n')}`);
    return {
      files,
      warnings: [...new Set(messages.map(m => m.text))],
    };
  });
}
