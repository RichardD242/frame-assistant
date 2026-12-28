import {defineEpisode} from 'frame-assistant/episode';

/**
 * The script. Times are seconds from the start of each scene and are optional:
 * lines follow one another, and a scene lasts as long as its lines.
 */
export default defineEpisode({
  id: 'template-episode',
  title: 'Template episode',
  // {source: 'none'} is captions only; {source: 'file', file: 'audio/voice.mp3'} is your own recording.
  // Try other voices with: npm run voices
  narration: {source: 'kokoro', voice: 'af_heart'},
  sounds: [{file: 'synth:pop', scene: 'idea', at: 'arrow', gain: 0.4}],
  scenes: [
    {
      id: 'hello',
      // This line is shown by <Title> in stages.tsx, so it needs no caption.
      lines: [{text: 'What is your big question?', caption: false}, {text: 'Put the *surprising part* here.'}],
    },
    {
      id: 'idea',
      transition: {type: 'clouds', duration: 0.9},
      lines: [{text: 'Then show *one idea* at a time.', at: 0.7}],
      // Named moments for stages.tsx. They also appear on the editor timeline.
      beats: {arrow: 1.4},
      tail: 1,
    },
  ],
});
