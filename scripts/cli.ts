import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {cp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {buildTimeline, Episode, EpisodeError, FPS, FRAME, scriptHash} from '../src/core';
import {ffmpeg, ffprobe, measureLevels, toWav, trim} from './lib/audio';
import {setupChatterbox, speakWithChatterbox} from './lib/chatterbox';
import {episodeDir, listEpisodes, loadEpisode, mixPath, OUTPUT, readTrack, ROOT, trackPath, UserError} from './lib/episodes';
import {checkVoice, speak, unload, VOICES} from './lib/kokoro';
import {narrate, normalise} from './lib/narrate';
import {audit, contactSheet, videoPath} from './lib/inspect';
import {defaultWorkers, render, stills} from './lib/render';

const HELP = `Frame Assistant

  npm run new -- <id> ["Title"]     create an episode from the template
  npm run dev [-- <id>]             open the Motion Canvas editor
  npm run check [-- <id>]           validate and print the timeline
  npm run narrate -- <id>           speak the script, check it, and mix the sound
  npm run voices                    save three readings of the narrator to compare
  npm run voices -- kokoro          list the older Kokoro voices; name some to preview them
  npm run voice:setup               install the narrator (once, about 5 GB on disk)
  npm run still -- <id> <sec...>    save single frames as PNG
  npm run render -- <id>            export output/<id>.mp4  [--workers n]
  npm run verify -- <id>            inspect the exported file
  npm run sheet -- <id>             one picture of the whole video  [--every seconds]
  npm run audit -- <id>             look for sliding feet, flicker, pops, camera jumps and more
`;

const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {workers: {type: 'string'}, every: {type: 'string'}, voice: {type: 'string'}, help: {type: 'boolean'}},
});
const [command, id, ...rest] = positionals;

/** Readings of the built-in narrator, from steady to spirited. */
const DELIVERIES = {
  relaxed: {temperature: 0.7, topP: 0.95, seed: 1},
  lively: {temperature: 0.8, topP: 0.95, seed: 1},
  spirited: {temperature: 1, topP: 0.98, seed: 1},
};
/** Low enough for every voice to reach, since the louder of two always seems better. */
const PREVIEW_LUFS = -20;
const PREVIEW_TEXT = 'Why do airplanes leave white trails? It looks like smoke, right? Nope. It’s something much cooler. Literally. Up here, the air can drop below minus forty degrees. That’s way colder than your freezer!';

/** Changes the voice in episode.ts, so the script stays the one place that decides. */
async function setVoice(name: string, voice: string): Promise<void> {
  checkVoice(voice);
  const file = join(episodeDir(name), 'episode.ts');
  const source = await readFile(file, 'utf8');
  const changed = source.replace(/(source: 'kokoro', voice: ')[a-z_]+(')/, (_, before, after) => before + voice + after);
  if (!changed.includes(`source: 'kokoro', voice: '${voice}'`)) {
    throw new UserError(`To use --voice, episodes/${name}/episode.ts needs: narration: {source: 'kokoro', voice: '${voice}'}`);
  }
  if (changed !== source) await writeFile(file, changed);
}

function workerCount(): number {
  if (values.workers === undefined) return defaultWorkers();
  const n = Number(values.workers);
  if (!Number.isInteger(n) || n < 1 || n > 8) throw new UserError('--workers must be a whole number from 1 to 8');
  return n;
}

const commands: Record<string, () => Promise<void>> = {
  async new() {
    if (!id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new UserError('Give the episode a lowercase id, e.g. npm run new -- why-is-the-sky-blue "Why is the sky blue?"');
    const target = episodeDir(id);
    if (existsSync(target)) throw new UserError(`episodes/${id} already exists`);
    await cp(join(ROOT, 'templates', 'episode'), target, {recursive: true});
    const title = rest.join(' ') || id.replaceAll('-', ' ').replace(/^./, c => c.toUpperCase());
    const file = join(target, 'episode.ts');
    const source = await readFile(file, 'utf8');
    await writeFile(file, source.replace("'template-episode'", () => `'${id}'`).replace("'Template episode'", () => JSON.stringify(title)));
    console.log(`Created episodes/${id}\n  episode.ts   script, timing, sounds\n  stages.tsx   what happens on screen\nNext: npm run dev -- ${id}`);
  },

  async dev() {
    if (id) await loadEpisode(id);
    const vite = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
    const child = spawn(process.execPath, [vite], {cwd: ROOT, stdio: 'inherit', env: {...process.env, ...(id && {EPISODE: id})}});
    await new Promise<void>(done => child.on('close', () => done()));
  },

  async check() {
    for (const name of id ? [id] : listEpisodes()) printTimeline(await loadEpisode(name));
  },

  async 'voice:setup'() {
    await setupChatterbox();
    console.log('The narrator is installed. Narration now works offline.');
  },

  async voices() {
    if (id === 'kokoro') {
      console.log(VOICES.map(v => `  ${v.id.padEnd(12)} ${v.accent.padEnd(9)} ${v.gender.padEnd(7)} grade ${v.grade}`).join('\n'));
      return;
    }
    const chosen = [id, ...rest].filter(Boolean);
    chosen.forEach(checkVoice);
    const directory = join(OUTPUT, 'voices');
    const cache = join(directory, 'cache');
    await mkdir(cache, {recursive: true});
    const save = async (name: string, speech: Float32Array) => {
      const {samples} = trim(speech);
      await normalise(samples, join(cache, 'voice.wav'), PREVIEW_LUFS);
      const file = join(directory, `${name}.wav`);
      await writeFile(file, toWav(samples));
      return file;
    };
    for (const voice of chosen) console.log(`  ${await save(voice, (await speak(PREVIEW_TEXT, voice, 1, cache)).samples)}`);
    await unload();
    if (chosen.length) return;
    const takes = await speakWithChatterbox(Object.values(DELIVERIES).map(d => ({...d, text: PREVIEW_TEXT})), cache);
    for (const [i, [name, d]] of Object.entries(DELIVERIES).entries()) {
      console.log(`\n  ${await save(`chatterbox-${name}`, takes[i].samples)}\n    narration: {source: 'chatterbox', temperature: ${d.temperature}, topP: ${d.topP}, seed: ${d.seed}}`);
    }
  },

  async narrate() {
    if (values.voice) {
      await loadEpisode(id);
      await setVoice(id, values.voice);
    }
    const episode = await loadEpisode(id);
    const {duration, voiced, approximate, notes} = await narrate(episode);
    console.log(`Mixed ${duration.toFixed(2)}s of audio (${voiced} voiced lines) into ${mixPath(episode.id)}`);
    if (approximate.length) console.log(`Some word times are shared within a clause: ${approximate.join(', ')}`);
    notes.forEach(note => console.log(`  ${note}`));
    printTimeline(episode);
  },

  async still() {
    const episode = await loadEpisode(id);
    const times = rest.map(Number);
    if (!times.length || times.some(t => !Number.isFinite(t) || t < 0)) throw new UserError('Give one or more times in seconds, e.g. npm run still -- my-episode 1.5 4');
    const {files, warnings} = await stills(episode, times, workerCount());
    warnings.forEach(w => console.warn(`warning: ${w}`));
    console.log(files.join('\n'));
  },

  async render() {
    const episode = await loadEpisode(id);
    const wantsAudio = (episode.narration ?? {source: 'none'}).source !== 'none' || Boolean(episode.sounds?.length) || episode.scenes.some(s => s.lines?.some(l => l.audio));
    if (wantsAudio) {
      console.log('Building the audio mix...');
      (await narrate(episode)).notes.forEach(note => console.log(`  ${note}`));
    }
    const workers = workerCount();
    const started = Date.now();
    console.log(`Rendering with ${workers} worker(s)...`);
    const {file, warnings} = await render(episode, workers, (done, total) => {
      if (process.stdout.isTTY) process.stdout.write(`\r  ${done}/${total} frames`);
    });
    console.log(`\nRendered in ${Math.round((Date.now() - started) / 1000)}s: ${file}`);
    warnings.forEach(w => console.warn(`warning: ${w}`));
    await verify(episode);
  },

  async verify() {
    await verify(await loadEpisode(id));
  },

  async sheet() {
    const episode = await loadEpisode(id);
    const every = Number(values.every ?? 2);
    if (!(every >= 0.1 && every <= 30)) throw new UserError('--every must be between 0.1 and 30 seconds');
    console.log(await contactSheet(videoPath(episode.id), join(OUTPUT, 'sheets', `${episode.id}.jpg`), every));
  },

  async audit() {
    const {findings, notes} = await audit(await loadEpisode(id));
    notes.forEach(note => console.log(`  ${note}`));
    const time = (frame: number) => `${(frame / FPS).toFixed(2)}s`;
    for (const f of findings) console.log(`  ${f.check.toUpperCase().padEnd(10)} ${time(f.frame)}${f.to ? `-${time(f.to)}` : ''}  ${f.text}`);
    if (findings.length) throw new UserError(`${findings.length} thing(s) to look at. Some may be intended, so look at the frames before changing them.`);
    console.log('  Nothing suspicious found. The audit cannot judge taste, so still look at the contact sheet.');
  },
};

function printTimeline(episode: Episode): void {
  const track = readTrack(episode);
  const timeline = buildTimeline(episode, track);
  const source = track ? 'measured audio' : existsSync(trackPath(episode.id)) ? `estimates; the audio is for an older script (${scriptHash(episode)})` : 'estimates';
  console.log(`\n${episode.title}  ${timeline.duration.toFixed(2)}s  (timed from ${source})`);
  for (const scene of timeline.scenes) {
    console.log(`\n  ${scene.start.toFixed(2).padStart(6)}s  ${scene.spec.id}  ${scene.duration.toFixed(2)}s`);
    for (const line of scene.lines) {
      for (const phrase of line.phrases.length ? line.phrases : [{start: line.start, end: line.end, words: line.words}]) {
        console.log(`          ${phrase.start.toFixed(2)}-${phrase.end.toFixed(2)}  ${phrase.words.map(w => (w.highlight ? `*${w.text}*` : w.text)).join(' ')}${line.phrases.length ? '' : '  [no caption]'}`);
      }
    }
  }
}

/** Checks the real file, decoding every frame to prove it plays. */
async function verify(episode: Episode): Promise<void> {
  const file = join(OUTPUT, `${episode.id}.mp4`);
  if (!existsSync(file)) throw new UserError(`${file} does not exist. Run: npm run render -- ${episode.id}`);
  const {streams, format} = await ffprobe(file);
  const video = streams.find((s: any) => s.codec_type === 'video');
  const audio = streams.find((s: any) => s.codec_type === 'audio');
  const expected = Math.round(buildTimeline(episode, readTrack(episode)).duration * FPS);
  const problems: string[] = [];
  const expect = (ok: boolean, message: string) => { if (!ok) problems.push(message); };
  expect(video?.width === FRAME.width && video?.height === FRAME.height, `size is ${video?.width}x${video?.height}`);
  expect(video?.r_frame_rate === `${FPS}/1`, `frame rate is ${video?.r_frame_rate}`);
  expect(Number(video?.nb_read_packets) === expected, `has ${video?.nb_read_packets} frames, expected ${expected}`);
  expect(video?.pix_fmt === 'yuv420p', `pixel format is ${video?.pix_fmt}`);
  expect(!existsSync(mixPath(episode.id)) || Boolean(audio), 'the audio track is missing');
  const levels = audio ? await measureLevels(file) : null;
  if (levels) {
    expect(levels.lufs > -30, `the audio is nearly silent (${levels.lufs} LUFS)`);
    expect(levels.peak <= -0.1, `the audio clips (peak ${levels.peak} dB)`);
  }
  if (audio) expect(Math.abs(Number(audio.duration) - expected / FPS) < 0.15, `audio lasts ${audio.duration}s, video ${expected / FPS}s`);
  await ffmpeg(['-xerror', '-i', file, '-f', 'null', '-']).catch(error => problems.push(`does not decode cleanly: ${error.message}`));
  console.log(`${video?.width}x${video?.height}  ${video?.r_frame_rate} fps  ${video?.nb_read_packets} frames  ${Number(format.duration).toFixed(2)}s  ${video?.codec_name}${audio ? ` + ${audio.codec_name}` : ', silent'}  ${(format.size / 1e6).toFixed(1)} MB`);
  if (levels) console.log(`Audio ${levels.lufs} LUFS, peak ${levels.peak} dB`);
  if (problems.length) throw new UserError(`The video has problems:\n${problems.map(p => `  - ${p}`).join('\n')}`);
  console.log('Verified: size, frame rate, frame count, pixel format, audio length and levels, full decode.');
}

try {
  if (!command || values.help || !commands[command]) {
    console.log(HELP);
    if (command && !commands[command]) process.exitCode = 1;
  } else await commands[command]();
} catch (error) {
  if (error instanceof UserError || error instanceof EpisodeError) console.error(`\n${error.message}`);
  else console.error(error);
  process.exitCode = 1;
}
