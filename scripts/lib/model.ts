import {createHash} from 'node:crypto';
import {createReadStream, createWriteStream, existsSync, statSync} from 'node:fs';
import {mkdir, rename, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {Readable, Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {ROOT, UserError} from './episodes';

/**
 * Kokoro 82M v1.0, pinned to one revision. This is the publisher's
 * "timestamped" export: the same voice model, which also reports how long it
 * spent on each sound. Full precision, because file size matters less than
 * voice quality here.
 */
export const REVISION = 'dd4401a9add81ac692d20e240d22ec9dda82cc29';

export const MODELS = join(ROOT, 'models');
export const MODEL_NAME = 'kokoro-82m-v1.0';

/** A set of files from one pinned revision, kept in `models/<folder>`. */
export interface Download {
  name: string;
  folder: string;
  /** Address of the revision; file paths are added to it. */
  source: string;
  files: {path: string; size: number; sha256?: string}[];
}

const KOKORO: Download = {
  name: 'Kokoro voice model',
  folder: MODEL_NAME,
  source: `https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped/resolve/${REVISION}`,
  files: [
    {path: 'config.json', size: 44},
    {path: 'tokenizer.json', size: 3497},
    {path: 'tokenizer_config.json', size: 113},
    {path: 'onnx/model.onnx', size: 325532171, sha256: '651ea8291843a92276a4a003581a215cb07d15e47dde6fcfb1b768f9a1682054'},
  ],
};

export const ensureModel = () => download(KOKORO);

/** Downloads files once. Does nothing, and stays offline, after that. */
export async function download({name, folder, source, files}: Download): Promise<void> {
  const target = (path: string) => join(MODELS, folder, path);
  const missing = files.filter(f => !existsSync(target(f.path)) || statSync(target(f.path)).size !== f.size);
  if (!missing.length) return;
  console.log(`Downloading the ${name} (${Math.round(missing.reduce((n, f) => n + f.size, 0) / 1e6)} MB). This happens once.`);
  for (const file of missing) {
    const partial = `${target(file.path)}.partial`;
    await mkdir(join(target(file.path), '..'), {recursive: true});
    try {
      const response = await fetch(`${source}/${file.path}`);
      if (!response.ok || !response.body) throw new Error(`the server answered ${response.status}`);
      let done = 0;
      const progress = new Transform({
        transform(chunk, _, next) {
          done += chunk.length;
          if (process.stdout.isTTY && file.size > 1e6) process.stdout.write(`\r  ${Math.round((done / file.size) * 100)}%`);
          next(null, chunk);
        },
      });
      await pipeline(Readable.fromWeb(response.body as any), progress, createWriteStream(partial));
      if (statSync(partial).size !== file.size) throw new Error('the download was incomplete');
      if (file.sha256 && (await checksum(partial)) !== file.sha256) throw new Error('the file did not match its checksum');
      await rename(partial, target(file.path));
    } catch (error) {
      await rm(partial, {force: true});
      const cause = (error as {cause?: Error}).cause?.message;
      throw new UserError(`Could not download the ${name} (${file.path}): ${(error as Error).message}${cause ? `, ${cause}` : ''}.\nCheck the connection and run "npm run voice:setup" again. It is only needed once.`);
    }
  }
  console.log(`\nThe ${name} is ready.`);
}

export async function checksum(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}
