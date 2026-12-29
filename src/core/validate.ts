import {Episode, TransitionType} from './types';

export const TRANSITIONS: TransitionType[] = ['cut', 'fade', 'slideUp', 'slideLeft', 'iris', 'clouds'];
export const SYNTH_SOUNDS = ['pop', 'whoosh', 'sparkle', 'wind', 'jet', 'whistle', 'whistleFar', 'crickets', 'boom', 'rattle', 'heartbeat', 'knock', 'rumble',
  'riser', 'sting', 'buzzer', 'slide', 'tick', 'punch', 'ding', 'fail', 'crash',
] as const;
export type SynthSound = (typeof SYNTH_SOUNDS)[number];

/** Lists everything wrong with an episode, not just the first problem. */
export class EpisodeError extends Error {
  public constructor(
    public readonly episodeId: string,
    public readonly problems: string[],
  ) {
    super(`Episode "${episodeId}" has ${problems.length} problem(s):\n${problems.map(p => `  - ${p}`).join('\n')}`);
    this.name = 'EpisodeError';
  }
}

/** Checks shape and ranges. Missing files are checked by the CLI, which has disk access. */
export function validateEpisode(input: unknown): Episode {
  const problems: string[] = [];
  const isObject = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);
  const text = (v: unknown, path: string) => {
    if (typeof v !== 'string' || !v.trim()) problems.push(`${path} must be non-empty text`);
  };
  const number = (v: unknown, path: string, min: number, max: number) => {
    if (v === undefined) return;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
      problems.push(`${path} must be a number from ${min} to ${max}, got ${JSON.stringify(v)}`);
    }
  };
  const known = (v: Record<string, unknown>, path: string, keys: string[]) => {
    for (const key of Object.keys(v)) {
      if (!keys.includes(key)) problems.push(`${path}.${key} is not a known field (expected ${keys.join(', ')})`);
    }
  };

  if (!isObject(input)) throw new EpisodeError('unknown', ['the episode must be an object']);
  const id = typeof input.id === 'string' ? input.id : 'unknown';
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) problems.push('id must be a lowercase slug such as "why-is-the-sky-blue"');
  known(input, 'episode', ['id', 'title', 'description', 'sources', 'narration', 'captions', 'scenes', 'sounds']);
  text(input.title, 'title');

  const narration = input.narration;
  if (narration !== undefined) {
    if (isObject(narration) && narration.source === 'tts') {
      problems.push(`narration.source "tts" (the Windows voice) was replaced: use {source: 'chatterbox'}`);
    } else if (!isObject(narration) || !['none', 'chatterbox', 'kokoro', 'file'].includes(narration.source)) {
      problems.push('narration.source must be "none", "chatterbox", "kokoro" or "file"');
    } else {
      if (narration.source === 'file') {
        audioFile(narration.file, 'narration.file');
        number(narration.offset, 'narration.offset', -600, 600);
      }
      if (narration.source === 'chatterbox') {
        known(narration, 'narration', ['source', 'temperature', 'topP', 'seed', 'pause']);
        // Below this it can get stuck and trail off; above it, words go wrong.
        number(narration.temperature, 'narration.temperature', 0.6, 1.2);
        number(narration.topP, 'narration.topP', 0.95, 1);
        number(narration.seed, 'narration.seed', 0, 1e6);
        number(narration.pause, 'narration.pause', 0.05, 3);
      }
      if (narration.source === 'kokoro') {
        if (narration.voice !== undefined) text(narration.voice, 'narration.voice');
        // Kokoro slurs or drags noticeably beyond this.
        number(narration.speed, 'narration.speed', 0.7, 1.3);
        number(narration.pause, 'narration.pause', 0.05, 3);
      }
    }
  }
  if (isObject(input.captions)) {
    number(input.captions.size, 'captions.size', 30, 160);
    number(input.captions.maxChars, 'captions.maxChars', 8, 80);
    number(input.captions.y, 'captions.y', -960, 960);
  }

  function audioFile(v: unknown, path: string) {
    if (typeof v !== 'string' || !/\.(wav|mp3)$/i.test(v)) problems.push(`${path} must be a .wav or .mp3 path`);
    else if (/^([a-z]:|[\\/])/i.test(v) || v.split(/[\\/]/).includes('..')) {
      problems.push(`${path} must be inside the episode folder, got "${v}"`);
    }
  }

  const ids = new Set<string>();
  if (!Array.isArray(input.scenes) || !input.scenes.length) problems.push('scenes must list at least one scene');
  else {
    input.scenes.forEach((scene: unknown, s: number) => {
      if (!isObject(scene)) return void problems.push(`scenes[${s}] must be an object`);
      const at = `scenes[${s}]${typeof scene.id === 'string' ? ` (${scene.id})` : ''}`;
      known(scene, at, ['id', 'duration', 'tail', 'transition', 'lines', 'beats', 'captionY']);
      text(scene.id, `${at}.id`);
      if (ids.has(scene.id)) problems.push(`${at}.id is used twice`);
      ids.add(scene.id);
      number(scene.duration, `${at}.duration`, 0.5, 120);
      number(scene.tail, `${at}.tail`, 0, 30);
      number(scene.captionY, `${at}.captionY`, -960, 960);
      if (scene.duration === undefined && !scene.lines?.length) problems.push(`${at} needs a duration because it has no lines`);
      if (scene.transition !== undefined) {
        if (!TRANSITIONS.includes(scene.transition?.type)) problems.push(`${at}.transition.type must be one of ${TRANSITIONS.join(', ')}`);
        number(scene.transition?.duration, `${at}.transition.duration`, 0.1, 3);
      }
      for (const [name, beat] of Object.entries(scene.beats ?? {})) {
        if (typeof beat !== 'number') problems.push(`${at}.beats.${name} must be a number of seconds`);
        else number(beat, `${at}.beats.${name}`, 0, 120);
      }
      if (scene.lines !== undefined && !Array.isArray(scene.lines)) problems.push(`${at}.lines must be a list`);
      else (scene.lines ?? []).forEach((line: unknown, l: number) => {
        const path = `${at}.lines[${l}]`;
        if (!isObject(line)) return void problems.push(`${path} must be an object with "text"`);
        known(line, path, ['text', 'say', 'pause', 'speed', 'at', 'duration', 'audio', 'caption', 'phrases']);
        text(line.text, `${path}.text`);
        if (typeof line.text === 'string' && (line.text.split('*').length - 1) % 2) problems.push(`${path}.text has an unmatched * highlight`);
        number(line.pause, `${path}.pause`, 0, 10);
        number(line.speed, `${path}.speed`, 0.7, 1.3);
        if (line.speed !== undefined && isObject(narration) && narration.source === 'chatterbox') problems.push(`${path}.speed only works with Kokoro; Chatterbox takes its pace from the wording`);
        number(line.at, `${path}.at`, 0, 120);
        number(line.duration, `${path}.duration`, 0.1, 60);
        if (line.audio !== undefined) audioFile(line.audio, `${path}.audio`);
        if (Array.isArray(line.phrases)) {
          let last = -1;
          line.phrases.forEach((phrase: any, p: number) => {
            text(phrase?.text, `${path}.phrases[${p}].text`);
            if (typeof phrase?.at !== 'number') problems.push(`${path}.phrases[${p}].at is required`);
            else if (phrase.at <= last) problems.push(`${path}.phrases[${p}].at must be later than the phrase before it`);
            last = phrase?.at ?? last;
          });
        }
      });
    });
  }

  (Array.isArray(input.sounds) ? input.sounds : []).forEach((sound: any, i: number) => {
    const path = `sounds[${i}]`;
    if (typeof sound?.file === 'string' && sound.file.startsWith('synth:')) {
      if (!SYNTH_SOUNDS.includes(sound.file.slice(6))) problems.push(`${path}.file must be a file or one of ${SYNTH_SOUNDS.map(s => `synth:${s}`).join(', ')}`);
    } else audioFile(sound?.file, `${path}.file`);
    if (!ids.has(sound?.scene)) problems.push(`${path}.scene "${sound?.scene}" does not exist`);
    if (typeof sound?.at !== 'string') {
      if (sound?.at === undefined) problems.push(`${path}.at is required`);
      number(sound?.at, `${path}.at`, 0, 120);
    }
    number(sound?.gain, `${path}.gain`, 0, 2);
  });

  if (problems.length) throw new EpisodeError(id, problems);
  return input as unknown as Episode;
}

/** Type-checks and validates an episode definition. */
export const defineEpisode = (episode: Episode): Episode => validateEpisode(episode);
