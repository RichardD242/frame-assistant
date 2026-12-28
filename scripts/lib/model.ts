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
const SOURCE = `https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped/resolve/${REVISION}`;

export const MODELS = join(ROOT, 'models');
export const MODEL_NAME = 'kokoro-82m-v1.0';
const FILES: {path: string; size: number; sha256?: string}[] = [
  {path: 'config.json', size: 44},
  {path: 'tokenizer.json', size: 3497},
  {path: 'tokenizer_config.json', size: 113},
  {path: 'onnx/model.onnx', size: 325532171, sha256: '651ea8291843a92276a4a003581a215cb07d15e47dde6fcfb1b768f9a1682054'},
];

const target = (path: string) => join(MODELS, MODEL_NAME, path);
const missing = () => FILES.filter(f => !existsSync(target(f.path)) || statSync(target(f.path)).size !== f.size);

/** Downloads the voice model once. Does nothing, and stays offline, after that. */
export async function ensureModel(): Promise<void> {
  const files = missing();
  if (!files.length) return;
  console.log('Downloading the Kokoro voice model (326 MB). This happens once.');
  for (const file of files) {
    const partial = `${target(file.path)}.partial`;
    await mkdir(join(target(file.path), '..'), {recursive: true});
    try {
      const response = await fetch(`${SOURCE}/${file.path}`);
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
      throw new UserError(`Could not download the voice model (${file.path}): ${(error as Error).message}${cause ? `, ${cause}` : ''}.\nCheck the connection and run "npm run voice:setup" again. It is only needed once.`);
    }
  }
  console.log('\nVoice model ready. Narration now works offline.');
}

async function checksum(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}
