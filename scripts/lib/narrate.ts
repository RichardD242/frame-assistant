import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {
  AudioTrack, buildTimeline, Episode, findCue, FPS, LineAudio, plainText, scriptHash, SynthSound,
} from '../../src/core';
import {decode, loudness, mixInto, peak, RATE, toWav, trim} from './audio';
import {episodeDir, mixPath, trackPath} from './episodes';
import {SYNTH} from './synth';
import {speak} from './tts';

/**
 * Builds `audio/mix.wav`, exactly as long as the video, and `audio/track.json`
 * with the measured timings and mouth movement.
 */
export async function narrate(episode: Episode): Promise<{track: AudioTrack; duration: number; voiced: number}> {
  const dir = episodeDir(episode.id);
  const cache = join(dir, 'audio', 'cache');
  await mkdir(cache, {recursive: true});
  const narration = episode.narration ?? {source: 'none'};
  const all = episode.scenes.flatMap(s => (s.lines ?? []).map((line, i) => ({key: `${s.id}.${i}`, line})));

  const lines: Record<string, LineAudio> = {};
  const clips = new Map<string, Float32Array>();
  for (const {key, line} of all.filter(l => l.line.audio)) {
    const clip = trim(await decode(join(dir, line.audio!))).samples;
    clips.set(key, clip);
    lines[key] = {duration: clip.length / RATE};
  }
  if (narration.source === 'tts') {
    const spoken = all.filter(l => !l.line.audio);
    const results = await speak(spoken.map(l => l.line.say ?? plainText(l.line.text)), cache, narration.voice, narration.rate);
    for (const [i, {key}] of spoken.entries()) {
      const {samples, lead} = trim(await decode(results[i].wav));
      clips.set(key, samples);
      const duration = samples.length / RATE;
      const words = results[i].words.map(w => (w === null ? null : round(Math.max(0, w - lead))));
      // Marks that are missing or run past the clip are worse than estimates.
      const usable = words.every(w => w !== null && w < duration);
      lines[key] = {duration: round(duration), ...(usable && {words: words as number[]})};
    }
  }

  const track: AudioTrack = {scriptHash: scriptHash(episode), lines, envelope: []};
  const timeline = buildTimeline(episode, track);
  const length = Math.ceil(timeline.duration * RATE);

  const voice = new Float32Array(length);
  if (narration.source === 'file') mixInto(voice, await decode(join(dir, narration.file)), narration.offset ?? 0);
  for (const scene of timeline.scenes) {
    for (const line of scene.lines) {
      const clip = clips.get(line.key);
      if (clip) mixInto(voice, clip, scene.start + line.start);
    }
  }
  const voicePeak = peak(voice);
  if (voicePeak > 0) voice.forEach((s, i) => { voice[i] = (s / voicePeak) * 0.85; });
  if (voicePeak > 0) track.envelope = loudness(voice, FPS);

  const mix = voice.slice();
  for (const sound of episode.sounds ?? []) {
    const scene = timeline.scenes.find(s => s.spec.id === sound.scene)!;
    const at = typeof sound.at === 'number' ? sound.at : findCue(scene, sound.at);
    const clip = sound.file.startsWith('synth:') ? SYNTH[sound.file.slice(6) as SynthSound]() : await decode(join(dir, sound.file));
    mixInto(mix, clip, scene.start + at, sound.gain ?? 1);
  }
  const mixPeak = peak(mix);
  if (mixPeak > 0.95) mix.forEach((s, i) => { mix[i] = (s / mixPeak) * 0.95; });

  await writeFile(mixPath(episode.id), toWav(mix));
  await writeFile(trackPath(episode.id), `${JSON.stringify(track)}\n`);
  return {track, duration: timeline.duration, voiced: clips.size};
}

const round = (v: number) => Number(v.toFixed(3));
