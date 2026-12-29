import {existsSync} from 'node:fs';
import {mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import puppeteer from 'puppeteer-core';
import {auditPixels, auditProbes, buildTimeline, Episode, Finding, FPS, FRAME, FrameProbe, SAFE} from '../../src/core';
import {ffmpeg, ffprobe, measureLevels} from './audio';
import {OUTPUT, readTrack, UserError} from './episodes';
import {findBrowser} from './render';

export const videoPath = (id: string) => join(OUTPUT, `${id}.mp4`);
export const probePath = (id: string) => join(OUTPUT, 'audit', `${id}.json`);

/** Tiles pictures of a finished video, each marked with its time. */
export async function contactSheet(video: string, target: string, every: number, columns = 6): Promise<string> {
  if (!existsSync(video)) throw new UserError(`${video} does not exist. Render it first.`);
  const {format} = await ffprobe(video);
  const folder = await mkdtemp(join(tmpdir(), 'frame-assistant-'));
  try {
    // Middle of each interval, so the first tile is not an empty opening frame.
    await ffmpeg(['-ss', String(Math.min(every, Number(format.duration)) / 2), '-i', video, '-vf', `select=not(mod(n\\,${Math.round(every * FPS)})),scale=270:-2`, '-vsync', '0', '-q:v', '3', join(folder, '%04d.jpg')]);
    const images = (await readdir(folder)).sort();
    const tiles = images.map((name, i) => `<figure><img src="${pathToFileURL(join(folder, name)).href}"><figcaption>${(every / 2 + i * every).toFixed(1)}s</figcaption></figure>`);
    const page = join(folder, 'sheet.html');
    await writeFile(page, `<!doctype html><meta charset="utf-8"><style>
      body{margin:0;padding:8px;background:#fff;display:grid;grid-template-columns:repeat(${columns},270px);gap:8px;width:max-content}
      figure{margin:0;position:relative}img{display:block;width:270px}
      figcaption{position:absolute;left:0;top:0;background:#000c;color:#fff;font:700 18px sans-serif;padding:3px 8px}</style>${tiles.join('')}`);
    const browser = await puppeteer.launch({executablePath: findBrowser(), headless: true, defaultViewport: {width: columns * 278 + 8, height: 800}});
    try {
      const tab = await browser.newPage();
      await tab.goto(pathToFileURL(page).href, {waitUntil: 'load'});
      await mkdir(dirname(target), {recursive: true});
      await tab.screenshot({path: target as `${string}.jpg`, type: 'jpeg', quality: 88, fullPage: true});
    } finally {
      await browser.close();
    }
    return target;
  } finally {
    await rm(folder, {recursive: true, force: true});
  }
}

const COLUMNS = 18;
const ROWS = 32;

export interface Audit {
  findings: Finding[];
  /** What was measured, including what could not be checked. */
  notes: string[];
}

export async function audit(episode: Episode): Promise<Audit> {
  const video = videoPath(episode.id);
  if (!existsSync(video)) throw new UserError(`${video} does not exist. Run: npm run render -- ${episode.id}`);
  const timeline = buildTimeline(episode, readTrack(episode));
  const notes: string[] = [];
  const findings: Finding[] = [];

  let probes: FrameProbe[] = [];
  if (existsSync(probePath(episode.id))) {
    const saved = JSON.parse(await readFile(probePath(episode.id), 'utf8')) as {probes: FrameProbe[]};
    probes = saved.probes;
    findings.push(...auditProbes(probes, FRAME, SAFE, FPS));
    const feet = new Set(probes.flatMap(p => p.feet.map(f => f.id)));
    notes.push(`Scene reports: ${probes.length} frames, ${feet.size} feet, ${new Set(probes.flatMap(p => p.heads.map(h => h.id))).size} faces`);
    if (!feet.size) notes.push('No character reported its feet, so sliding was not checked');
  } else notes.push('No scene report was saved with this video, so feet, camera, captions and safe areas were not checked. Render it again.');

  const raw = await ffmpeg(['-i', video, '-vf', `scale=${COLUMNS}:${ROWS}:flags=area,format=gray`, '-f', 'rawvideo', '-']);
  const size = COLUMNS * ROWS;
  const frames = Array.from({length: Math.floor(raw.length / size)}, (_, i) => new Uint8Array(raw.subarray(i * size, (i + 1) * size)));
  const cell = {width: FRAME.width / COLUMNS, height: FRAME.height / ROWS};
  const ignore = (frame: number, column: number, row: number) => {
    // Captions appear at once by design, so their surroundings are skipped.
    for (let f = frame - 3; f <= frame + 3; f++) {
      for (const c of probes[f]?.captions ?? []) {
        if ((column + 1) * cell.width > c.left - 30 && column * cell.width < c.right + 30 && (row + 1) * cell.height > c.top - 30 && row * cell.height < c.bottom + 30) return true;
      }
    }
    return false;
  };
  findings.push(...auditPixels({columns: COLUMNS, rows: ROWS, frames}, {fps: FPS, cuts: timeline.scenes.map(s => Math.round(s.start * FPS)), ignore}));
  notes.push(`Picture: ${frames.length} frames compared`);

  const {streams} = await ffprobe(video);
  if (streams.some((s: any) => s.codec_type === 'audio')) {
    const {lufs, peak} = await measureLevels(video);
    notes.push(`Sound: ${lufs} LUFS, true peak ${peak} dBTP`);
    if (peak > -1) findings.push({check: 'loudness', frame: 0, text: `the true peak is ${peak} dBTP; keep it at -1 or lower`});
    if (lufs < -20 || lufs > -12) findings.push({check: 'loudness', frame: 0, text: `${lufs} LUFS is far from the usual -14 to -16`});
  } else notes.push('Sound: none');
  return {findings: findings.sort((a, b) => a.frame - b.frame), notes};
}
