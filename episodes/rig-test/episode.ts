import {defineEpisode} from 'frame-assistant/episode';

/** A test of the turning rig: side, three-quarter and front view in one unbroken shot. */
export default defineEpisode({
  id: 'rig-test',
  title: 'Rig test',
  narration: {source: 'chatterbox', temperature: 1, topP: 0.98, seed: 1},
  scenes: [
    {
      id: 'stroll',
      lines: [{text: "I walk past this tree every day, and I never once asked why its leaves are *green.*", at: 4}],
      tail: 2,
    },
  ],
});
