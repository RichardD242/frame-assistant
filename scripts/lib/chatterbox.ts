import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {HeardWord, matchTranscript, Transcript} from '../../src/core';
import {decode, onsets, tightenGaps} from './audio';
import {ROOT, UserError} from './episodes';
import type {Speech} from './kokoro';
import {checksum, download, Download, MODELS} from './model';

/** Everything Python lives in this folder; delete it to uninstall. */
const ENV = join(ROOT, '.voice-env');
const UV = join(ENV, 'uv', 'uv.exe');
const PYTHON = join(ENV, 'venv', 'Scripts', 'python.exe');
const INSTALLED = join(ENV, 'installed.txt');
const REQUIREMENTS = join(ROOT, 'voice', 'requirements.txt');

const UV_RELEASE = {
  url: 'https://github.com/astral-sh/uv/releases/download/0.14.0/uv-x86_64-pc-windows-msvc.zip',
  sha256: '4599e5fcab7f4eb1c1524c2ead0a95f825971b5d32015cdc22477193b4b7e27f',
};

const REVISION = '71ccd1d0081b430592cea481f4307e764e07bc64';
const NANO: Download = {
  name: 'Chatterbox Nano voice model',
  folder: 'chatterbox-nano',
  source: `https://huggingface.co/ResembleAI/chatterbox-nano/resolve/${REVISION}`,
  files: [
    {path: 'README.md', size: 10773},
    {path: 'added_tokens.json', size: 418},
    {path: 'conds.pt', size: 169454, sha256: 'b1852099306fd6a7814eb9d0bd10186caba7249596cc23868f78a0eefbfa5033'},
    {path: 'merges.txt', size: 456318},
    {path: 's3gen_meanflow.safetensors', size: 1064875036, sha256: 'd65cb687a2ed581ee6cc297e919ffefa63386944f42364ae13b78a594945514f'},
    {path: 'special_tokens_map.json', size: 470},
    {path: 't3_nano_v1.safetensors', size: 869899204, sha256: '72b110185087d945dbdf54dee4e333848e1811bdd5fd6cb16ceb8da50006f0c9'},
    {path: 'tokenizer_config.json', size: 3878},
    {path: 've.safetensors', size: 5695784, sha256: 'f0921cab452fa278bc25cd23ffd59d36f816d7dc5181dd1bef9751a7fb61f63c'},
    {path: 'vocab.json', size: 999186},
  ],
};
const WHISPER: Download = {
  name: 'speech recognition model',
  folder: 'faster-whisper-small.en',
  source: 'https://huggingface.co/Systran/faster-whisper-small.en/resolve/d1d751a5f8271d482d14ca55d9e2deeebbae577f',
  files: [
    {path: 'README.md', size: 1330},
    {path: 'config.json', size: 2657},
    {path: 'model.bin', size: 483545366, sha256: '62b2a45b05ee59acb4a5341b33ee35e041395d378d418a18acfe4c9e768ee37a'},
    {path: 'tokenizer.json', size: 2128466},
    {path: 'vocabulary.txt', size: 422309},
  ],
};

/** Keeps uv, its Python and its cache inside the project, away from the rest of Windows. */
const UV_ENV = {
  UV_PYTHON_INSTALL_DIR: join(ENV, 'python'),
  UV_CACHE_DIR: join(ENV, 'cache'),
  UV_PYTHON_INSTALL_REGISTRY: '0',
  UV_PYTHON_INSTALL_BIN: '0',
  UV_PYTHON_PREFERENCE: 'only-managed',
  UV_NO_CONFIG: '1',
  VIRTUAL_ENV: join(ENV, 'venv'),
};

function run(program: string, args: string[], env: Record<string, string> = {}, quiet = false): Promise<void> {
  return new Promise((done, fail) => {
    const child = spawn(program, args, {cwd: ROOT, env: {...process.env, PYTHONUTF8: '1', PYTHONNOUSERSITE: '1', ...env}, stdio: ['ignore', 'pipe', 'pipe']});
    let log = '';
    child.stdout.on('data', data => { log += data; if (!quiet) process.stdout.write(`  ${String(data).trim()}\n`); });
    child.stderr.on('data', data => (log += data));
    child.on('error', fail);
    child.on('close', code => (code ? fail(new Error(log.trim().split('\n').slice(-12).join('\n') || `it stopped with code ${code}`)) : done()));
  });
}

const upToDate = () => existsSync(PYTHON) && existsSync(INSTALLED) && readFileSync(INSTALLED, 'utf8') === readFileSync(REQUIREMENTS, 'utf8');

/** Installs Python, Chatterbox and the models once. Offline, and instant, after that. */
export async function setupChatterbox(): Promise<void> {
  if (!upToDate()) {
    if (process.platform !== 'win32') throw new UserError('Automatic setup of Chatterbox only supports Windows so far.');
    try {
      if (!existsSync(UV)) {
        console.log('Downloading uv, which installs a private copy of Python...');
        const zip = join(ENV, 'uv.zip');
        await mkdir(join(ENV, 'uv'), {recursive: true});
        const response = await fetch(UV_RELEASE.url);
        if (!response.ok) throw new Error(`the server answered ${response.status}`);
        await writeFile(zip, Buffer.from(await response.arrayBuffer()));
        if ((await checksum(zip)) !== UV_RELEASE.sha256) throw new Error('uv did not match its checksum');
        await run(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', zip, '-C', join(ENV, 'uv')]);
        await rm(zip);
      }
      console.log('Installing Python 3.11 and Chatterbox in .voice-env. This takes a few minutes, once.');
      await run(UV, ['venv', '--quiet', '--allow-existing', '--python', '3.11', join(ENV, 'venv')], UV_ENV);
      await run(UV, ['pip', 'sync', '--quiet', REQUIREMENTS], UV_ENV);
      await writeFile(INSTALLED, readFileSync(REQUIREMENTS));
    } catch (error) {
      throw new UserError(`Could not install Chatterbox: ${(error as Error).message}\nCheck the connection and run "npm run voice:setup" again.`);
    }
  }
  await download(NANO);
  await download(WHISPER);
}

/** How the built-in narrator reads. Chatterbox Nano has no speed or emotion control. */
export interface Delivery {
  temperature: number;
  topP: number;
  seed: number;
}

export interface Take extends Speech {
  check: Transcript;
  /** Written by the worker: which engine spoke, and the watermark it found. */
  made: {engine: string; watermark: number};
}

/** Longest silence left inside a passage, in seconds. */
const LONGEST_GAP = 0.4;
/** A line is spoken again, with another seed, if words were lost or added. */
const MAX_TAKES = 4;

/**
 * Speaks passages with Chatterbox Nano, then listens back to each one to time
 * its words and check them. Reuses takes from `cache`.
 */
export async function speakWithChatterbox(passages: (Delivery & {text: string})[], cache: string): Promise<Take[]> {
  if (!passages.length) return [];
  await setupChatterbox();
  await mkdir(cache, {recursive: true});
  const fileFor = ({text, temperature, topP, seed}: (typeof passages)[number], take: number) => {
    const key = createHash('sha256').update(JSON.stringify([REVISION, temperature, topP, seed, take, text])).digest('hex').slice(0, 20);
    return join(cache, `${key}.wav`);
  };
  const best: (Take | undefined)[] = passages.map(() => undefined);
  const faults = (t: Take) => t.check.missing.length + t.check.extra.length;

  for (let take = 0; take < MAX_TAKES; take++) {
    const wanted = passages.map((passage, i) => ({...passage, i, wav: fileFor(passage, take)})).filter(({i}) => !best[i] || faults(best[i]) > 0);
    if (!wanted.length) break;
    if (take) console.log(`Speaking ${wanted.length} passage(s) again, because the words did not match the script.`);
    await worker('speak', cache, {
      model: join(MODELS, NANO.folder),
      lines: wanted.filter(w => !existsSync(w.wav.replace(/wav$/, 'made.json')))
        .map(({text, wav, temperature, topP, seed}) => ({text, out: wav, temperature, topP, seed: seed + take * 1000})),
    }, 'lines');
    await worker('listen', cache, {
      model: join(MODELS, WHISPER.folder),
      files: wanted.map(w => w.wav).filter(wav => !existsSync(wav.replace(/wav$/, 'heard.json'))),
    }, 'files');
    for (const {text, i, wav} of wanted) {
      const recording = await decode(wav);
      const timed = onsets(recording, JSON.parse(await readFile(wav.replace(/wav$/, 'heard.json'), 'utf8')) as HeardWord[]);
      const {samples, words: heard} = tightenGaps(recording, timed, LONGEST_GAP);
      const check = matchTranscript(text.split(/\s+/).filter(Boolean), heard);
      const made = JSON.parse(await readFile(wav.replace(/wav$/, 'made.json'), 'utf8'));
      const result: Take = {samples, words: check.spans, exact: !check.missing.length, check, made};
      if (!best[i] || faults(result) < faults(best[i])) best[i] = result;
    }
  }
  const failed = best.flatMap((t, i) => (faults(t!) ? [`"${passages[i].text}"\n    not heard: ${t!.check.missing.join(' ') || 'nothing'}; extra: ${t!.check.extra.join(' ') || 'nothing'}`] : []));
  if (failed.length) {
    throw new UserError(`After ${MAX_TAKES} takes, the speech still does not match the script:\n  ${failed.join('\n  ')}\nReword the line, spell the word as it sounds in "say", or change narration.seed.`);
  }
  return best as Take[];
}

async function worker(name: 'speak' | 'listen', cache: string, job: Record<string, any>, list: string): Promise<void> {
  if (!job[list].length) return;
  if (name === 'speak') console.log(`Chatterbox Nano is speaking ${job[list].length} passage(s)...`);
  const file = join(cache, `${name}.job.json`);
  await writeFile(file, JSON.stringify(job));
  try {
    await run(PYTHON, [join(ROOT, 'voice', `${name}.py`), file]);
  } catch (error) {
    throw new UserError(`${name === 'speak' ? 'Chatterbox Nano could not speak' : 'The speech could not be checked'}:\n${(error as Error).message}`);
  } finally {
    await rm(file, {force: true});
  }
}
