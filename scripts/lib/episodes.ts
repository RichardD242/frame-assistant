import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {AudioTrack, Episode, EpisodeError, scriptHash, validateEpisode} from '../../src/core';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const OUTPUT = join(ROOT, 'output');
export const episodeDir = (id: string) => join(ROOT, 'episodes', id);
export const mixPath = (id: string) => join(episodeDir(id), 'audio', 'mix.wav');
export const trackPath = (id: string) => join(episodeDir(id), 'audio', 'track.json');

/** A problem the user can fix; printed without a stack trace. */
export class UserError extends Error {}

export const listEpisodes = () =>
  existsSync(join(ROOT, 'episodes'))
    ? readdirSync(join(ROOT, 'episodes')).filter(id => existsSync(join(episodeDir(id), 'episode.ts')))
    : [];

/** Loads and validates an episode, including the files it refers to. */
export async function loadEpisode(id: string | undefined): Promise<Episode> {
  const available = `Available: ${listEpisodes().join(', ') || 'none'}`;
  if (!id) throw new UserError(`Say which episode. ${available}`);
  const file = join(episodeDir(id), 'episode.ts');
  if (!existsSync(file)) throw new UserError(`No episode called "${id}". ${available}`);
  const episode = validateEpisode((await import(pathToFileURL(file).href)).default);
  const problems: string[] = [];
  if (episode.id !== id) problems.push(`id is "${episode.id}" but the folder is "${id}"`);
  for (const name of ['stages.tsx', 'project.ts']) {
    if (!existsSync(join(episodeDir(id), name))) problems.push(`${name} is missing`);
  }
  const files = [
    episode.narration?.source === 'file' ? episode.narration.file : null,
    ...episode.scenes.flatMap(s => (s.lines ?? []).map(l => l.audio)),
    ...(episode.sounds ?? []).map(s => (s.file.startsWith('synth:') ? null : s.file)),
  ];
  for (const path of files) {
    if (path && !existsSync(join(episodeDir(id), path))) problems.push(`audio file not found: episodes/${id}/${path}`);
  }
  if (problems.length) throw new EpisodeError(id, problems);
  return episode;
}

/** The measured audio for an episode, or null if missing or out of date. */
export function readTrack(episode: Episode): AudioTrack | null {
  if (!existsSync(trackPath(episode.id))) return null;
  const track = JSON.parse(readFileSync(trackPath(episode.id), 'utf8')) as AudioTrack;
  return track.scriptHash === scriptHash(episode) ? track : null;
}
