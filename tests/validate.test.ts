import {describe, expect, it} from 'vitest';
import {EpisodeError, validateEpisode} from '../src/core';

const good = {id: 'demo', title: 'Demo', scenes: [{id: 'a', lines: [{text: 'Hello'}]}]};
const problems = (input: unknown): string[] => {
  try {
    validateEpisode(input);
    return [];
  } catch (error) {
    return (error as EpisodeError).problems;
  }
};

describe('validateEpisode', () => {
  it('accepts a minimal episode', () => expect(problems(good)).toEqual([]));

  it.each([
    ['a non-object', null, /must be an object/],
    ['a bad id', {...good, id: 'Bad Id'}, /slug/],
    ['no scenes', {...good, scenes: []}, /at least one scene/],
    ['a misspelt field', {...good, scenes: [{id: 'a', durration: 2, duration: 2}]}, /durration is not a known field/],
    ['a silent scene with no duration', {...good, scenes: [{id: 'a'}]}, /needs a duration/],
    ['a repeated scene id', {...good, scenes: [good.scenes[0], good.scenes[0]]}, /used twice/],
    ['an unknown transition', {...good, scenes: [{id: 'a', duration: 1, transition: {type: 'spin'}}]}, /transition.type/],
    ['an unmatched highlight', {...good, scenes: [{id: 'a', lines: [{text: 'one *two'}]}]}, /unmatched/],
    ['a negative time', {...good, scenes: [{id: 'a', lines: [{text: 'x', at: -1}]}]}, /at must be a number/],
    ['phrases out of order', {...good, scenes: [{id: 'a', lines: [{text: 'x y', phrases: [{text: 'x', at: 1}, {text: 'y', at: 0.5}]}]}]}, /later than/],
    ['an absolute audio path', {...good, narration: {source: 'file', file: 'C:\\voice.wav'}}, /inside the episode folder/],
    ['the removed Windows voice', {...good, narration: {source: 'tts'}}, /was replaced.*chatterbox/],
    ['a Chatterbox temperature that garbles words', {...good, narration: {source: 'chatterbox', temperature: 3}}, /temperature must be a number from 0.6/],
    ['a Kokoro voice given to Chatterbox', {...good, narration: {source: 'chatterbox', voice: 'af_heart'}}, /voice is not a known field/],
    ['a line speed with Chatterbox', {...good, narration: {source: 'chatterbox'}, scenes: [{id: 'a', lines: [{text: 'Hi', speed: 1.1}]}]}, /speed only works with Kokoro/],
    ['an extreme speed for one line', {...good, scenes: [{id: 'a', lines: [{text: 'Hi', speed: 3}]}]}, /lines\[0\].speed must be a number from 0.7/],
    ['an extreme speaking speed', {...good, narration: {source: 'kokoro', speed: 2}}, /speed must be a number from 0.7/],
    ['an unsupported audio type', {...good, narration: {source: 'file', file: 'voice.ogg'}}, /\.wav or \.mp3/],
    ['an unknown synth sound', {...good, sounds: [{file: 'synth:moo', scene: 'a', at: 0}]}, /synth:pop/],
    ['a sound in a missing scene', {...good, sounds: [{file: 'synth:pop', scene: 'z', at: 0}]}, /"z" does not exist/],
  ])('rejects %s', (_, input, message) => expect(problems(input).join('\n')).toMatch(message));

  it('reports every problem at once', () => expect(problems({id: 'X', scenes: []}).length).toBeGreaterThanOrEqual(3));
});
