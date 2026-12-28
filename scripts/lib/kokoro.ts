import {env} from '@huggingface/transformers';
import {KokoroTTS} from 'kokoro-js';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {alignWords, Span} from '../../src/core';
import {decode, toWav} from './audio';
import {UserError} from './episodes';
import {ensureModel, MODEL_NAME, MODELS, REVISION} from './model';

const KOKORO_RATE = 24000;
/** The model builds audio from whole units of 600 samples, at least one per sound. */
const UNIT = 600 / KOKORO_RATE;
/** The model reads at most 510 sounds at once. */
const MAX_SOUNDS = 510;

export interface Speech {
  /** 48kHz mono. */
  samples: Float32Array;
  /** When each whitespace-separated word is spoken, in seconds. */
  words: Span[];
  /** False if some words had to share a clause's measured time. */
  exact: boolean;
}

export interface VoiceInfo {
  id: string;
  accent: string;
  gender: string;
  /** Kokoro's own published grade, A to F. */
  grade: string;
}

/** English voices shipped with kokoro-js. Does not load the model. */
export const VOICES: VoiceInfo[] = Object.entries(
  new KokoroTTS(null as never, null as never).voices as unknown as Record<string, {language: string; gender: string; overallGrade: string}>,
).map(([id, v]) => ({id, accent: v.language === 'en-gb' ? 'British' : 'American', gender: v.gender.toLowerCase(), grade: v.overallGrade}));

export function checkVoice(id: string): void {
  if (!VOICES.some(v => v.id === id)) {
    throw new UserError(`There is no voice called "${id}". Available: ${VOICES.map(v => v.id).join(', ')}`);
  }
}

let loaded: Promise<KokoroTTS> | null = null;

function load(): Promise<KokoroTTS> {
  loaded ??= (async () => {
    await ensureModel();
    env.localModelPath = MODELS;
    env.allowLocalModels = true;
    // Speech is made on this computer or not at all.
    env.allowRemoteModels = false;
    try {
      return await KokoroTTS.from_pretrained(MODEL_NAME, {dtype: 'fp32', device: 'cpu'});
    } catch (error) {
      throw new UserError(`The Kokoro voice model could not start: ${(error as Error).message}\nIf the files may be damaged, delete the models folder and run "npm run voice:setup".`);
    }
  })();
  return loaded;
}

/** Frees the model's memory, so that rendering has room. */
export async function unload(): Promise<void> {
  if (loaded) await (await loaded).model.dispose();
  loaded = null;
}

/**
 * Speaks a passage, or reuses it from `cache` if the same words were spoken by
 * the same voice before. Pass whole sentences: the intonation depends on them.
 */
export async function speak(text: string, voice: string, speed: number, cache: string): Promise<Speech> {
  checkVoice(voice);
  const key = createHash('sha256').update(JSON.stringify([REVISION, voice, speed, text])).digest('hex').slice(0, 20);
  const wav = join(cache, `${key}.wav`);
  const timing = join(cache, `${key}.json`);
  if (!existsSync(wav) || !existsSync(timing)) {
    const {samples, sounds, seconds} = await synthesise(text, voice, speed);
    await mkdir(cache, {recursive: true});
    await writeFile(wav, toWav(samples, KOKORO_RATE));
    await writeFile(timing, JSON.stringify({text, voice, speed, sounds, seconds}));
  }
  const {sounds, seconds} = JSON.parse(await readFile(timing, 'utf8'));
  const {spans, exact} = alignWords(text.split(/\s+/).filter(Boolean), sounds, seconds);
  return {samples: await decode(wav), words: spans, exact};
}

async function synthesise(text: string, voice: string, speed: number) {
  const tts = await load();
  const model = tts.model as any;
  let sounds: string[] = [];
  let seconds: number[] = [];
  // kokoro-js returns only the audio, so keep the timings as they pass by.
  tts.model = (async (inputs: any) => {
    const output = await model(inputs);
    const ids = Array.from(inputs.input_ids.data as BigInt64Array, Number);
    sounds = (tts.tokenizer as any).model.convert_ids_to_tokens(ids);
    seconds = Array.from(output.durations?.data ?? [], v => Math.max(1, Math.round(Number(v))) * UNIT);
    return output;
  }) as never;
  try {
    const audio = await tts.generate(text, {voice: voice as never, speed});
    const samples = audio.audio as Float32Array;
    if (sounds.length >= MAX_SOUNDS) throw new UserError(`This passage is too long to speak in one go, so it would be cut off. Split it into shorter lines: "${text.slice(0, 60)}..."`);
    const spoken = seconds.reduce((a, b) => a + b, 0);
    if (seconds.length !== sounds.length || Math.abs(spoken - samples.length / KOKORO_RATE) > UNIT) {
      throw new Error(`the timings (${spoken.toFixed(2)}s) do not match the audio (${(samples.length / KOKORO_RATE).toFixed(2)}s)`);
    }
    if (!samples.every(Number.isFinite)) throw new Error('the model produced invalid audio');
    return {samples, sounds, seconds};
  } catch (error) {
    if (error instanceof UserError) throw error;
    throw new UserError(`Kokoro could not speak "${text.slice(0, 60)}...": ${(error as Error).message}`);
  } finally {
    tts.model = model;
  }
}
