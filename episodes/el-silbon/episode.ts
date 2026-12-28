import {defineEpisode} from 'frame-assistant/episode';

/** `say` spells the name so that the English voice comes close to "seel-BOHN". */
export default defineEpisode({
  id: 'el-silbon',
  title: 'El Silbón, the Whistler',
  description: 'The ghost of the Venezuelan and Colombian plains whose whistle sounds far away when he is near.',
  sources: [
    'https://es.wikipedia.org/wiki/El_Silb%C3%B3n',
    'https://www.culturagenial.com/es/el-silbon/',
    'https://globalvoices.org/2012/08/31/venezuela-preserving-the-oral-traditions-of-the-plains/',
    'https://digitalcommons.unf.edu/pandion_unf/vol5/iss1/6',
  ],
  narration: {source: 'kokoro', voice: 'af_heart', speed: 1, pause: 0.3},
  sounds: [
    {file: 'synth:crickets', scene: 'hook', at: 0, gain: 0.5},
    {file: 'synth:whistle', scene: 'hook', at: 0.15, gain: 0.7},
    {file: 'synth:boom', scene: 'who', at: 0.5, gain: 0.6},
    {file: 'synth:rattle', scene: 'who', at: 'bones', gain: 0.5},
    {file: 'synth:wind', scene: 'who', at: 0, gain: 0.4},
    {file: 'synth:boom', scene: 'origin', at: 'killed', gain: 0.8},
    {file: 'synth:rattle', scene: 'origin', at: 'bones', gain: 0.5},
    {file: 'synth:whistle', scene: 'rule', at: 'scale', gain: 0.6},
    {file: 'synth:whistleFar', scene: 'rule', at: 'faint', gain: 0.9},
    {file: 'synth:boom', scene: 'rule', at: 'very', gain: 0.8},
    {file: 'synth:pop', scene: 'protect', at: 'dog', gain: 0.4},
    {file: 'synth:pop', scene: 'protect', at: 'whip', gain: 0.4},
    {file: 'synth:pop', scene: 'protect', at: 'chili', gain: 0.4},
    {file: 'synth:whoosh', scene: 'protect', at: 'chili', gain: 0.5},
    {file: 'synth:crickets', scene: 'warning', at: 0, gain: 0.4},
    {file: 'synth:whistleFar', scene: 'end', at: 'faint', gain: 1.1},
    {file: 'synth:boom', scene: 'end', at: 'reveal', gain: 0.9},
  ],
  scenes: [
    {
      id: 'hook',
      lines: [
        {text: 'On the plains of *Venezuela,* a loud whistle at night is *good news.*', at: 2.2},
        {text: 'It’s the *quiet one* you should fear.'},
      ],
      tail: 0.6,
    },
    {
      id: 'who',
      transition: {type: 'fade', duration: 0.6},
      lines: [
        {text: 'This is El Silbón, the Whistler.', say: 'This is El Seel-bohn, the Whistler.', caption: false, at: 0.7},
        {text: 'A ghost as *tall as the trees,* with a wide hat, and a sack full of *bones.*'},
      ],
      tail: 0.9,
    },
    {
      id: 'origin',
      transition: {type: 'iris', duration: 0.7},
      lines: [
        {text: 'Legend says he was a spoiled young man who *killed his own father.*', at: 0.7},
        {text: 'So his grandfather *cursed* him, to carry the bones *forever.*', pause: 0.6},
      ],
      tail: 1.1,
    },
    {
      id: 'rule',
      transition: {type: 'fade', duration: 0.6},
      beats: {scale: 3, faint: 8.75},
      lines: [
        {text: 'His whistle climbs like a *musical scale.*', at: 0.6},
        {text: 'But it lies.', pause: 2.5},
        {text: 'If it sounds *close,* he is *far away.*', pause: 0.4},
        {text: 'And if it sounds *far away,* he is *very close.*', pause: 1.4},
      ],
      tail: 1,
    },
    {
      id: 'protect',
      transition: {type: 'slideLeft', duration: 0.6},
      lines: [
        {text: 'People say three things scare him off.', at: 0.6},
        {text: 'A barking *dog,* a *whip,* and hot *chili.*'},
      ],
      tail: 1.1,
    },
    {
      id: 'warning',
      transition: {type: 'fade', duration: 0.6},
      lines: [
        {text: 'Maybe the story was really a *warning.*', at: 0.6},
        {text: 'Don’t get drunk and wander the plains at night.'},
      ],
      tail: 0.7,
    },
    {
      id: 'end',
      transition: {type: 'slideUp', duration: 0.6},
      beats: {faint: 2.4, reveal: 5.6},
      lines: [
        {text: 'Luckily, it’s only a *legend.*', at: 0.6},
        {text: '*Right?*', pause: 2.6},
      ],
      tail: 3,
    },
  ],
});
