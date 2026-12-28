import {defineEpisode} from 'frame-assistant/episode';

/** A parody. "Mogging" means outclassing somebody's looks; Clavicular getting mogged is a running internet joke. */
export default defineEpisode({
  id: 'el-silbon-mogs',
  title: 'El Silbón mogs Clavicular',
  description: 'A cartoon parody: a looksmaxxing streamer meets a six-meter ghost with a sack of bones.',
  sources: [
    'https://knowyourmeme.com/memes/chad-judge-clavicular-mogged-by-judge',
    'https://en.wikipedia.org/wiki/Clavicular_(influencer)',
    'https://es.wikipedia.org/wiki/El_Silb%C3%B3n',
  ],
  narration: {source: 'kokoro', voice: 'bm_george', speed: 0.94, pause: 0.4},
  sounds: [
    {file: 'synth:pop', scene: 'live', at: 'live', gain: 0.4},
    {file: 'synth:rumble', scene: 'live', at: 2.5, gain: 0.8},
    {file: 'synth:whistleFar', scene: 'whistle', at: 'whistle1', gain: 1},
    {file: 'synth:boom', scene: 'whistle', at: 'reveal', gain: 1},
    {file: 'synth:boom', scene: 'height', at: 'el', gain: 0.8},
    {file: 'synth:jet', scene: 'height', at: 'duck', gain: 0.7},
    {file: 'synth:rumble', scene: 'height', at: 0, gain: 0.7},
    {file: 'synth:heartbeat', scene: 'eyes', at: 0.3, gain: 0.7},
    {file: 'synth:heartbeat', scene: 'eyes', at: 3.9, gain: 0.7},
    {file: 'synth:pop', scene: 'bones', at: 'one', gain: 0.4},
    {file: 'synth:rattle', scene: 'bones', at: 'sack', gain: 0.8},
    {file: 'synth:rattle', scene: 'bones', at: 'spill', gain: 0.7},
    {file: 'synth:boom', scene: 'verdict', at: 'mogged', gain: 1},
    {file: 'synth:whistleFar', scene: 'end', at: 'whistle1', gain: 1.1},
    {file: 'synth:boom', scene: 'end', at: 'lunge', gain: 0.9},
  ],
  scenes: [
    {
      id: 'live',
      lines: [
        {text: 'Clavicular is *live,* measuring his own face. It’s going *great.*', at: 0.5},
        {text: 'Then, the chat goes *quiet.*', pause: 0.6},
      ],
      tail: 0.8,
    },
    {
      id: 'whistle',
      beats: {whistle1: 0.2, reveal: 5},
      lines: [
        {text: 'A whistle. *Far away.* So, terrible news.', at: 1.6},
        {text: 'Behind you, *king.*', pause: 0.7},
      ],
      tail: 1.3,
    },
    {
      id: 'height',
      transition: {type: 'fade', duration: 0.5},
      lines: [
        {text: 'Round one. *Height.*', at: 0.6},
        {text: 'Clavicular is tall. El Silbón has to *duck for airplanes.*', say: 'Clavicular is tall. El Seel-bohn has to duck for airplanes.'},
      ],
      tail: 1.5,
    },
    {
      id: 'eyes',
      lines: [
        {text: 'Round two. *Hunter eyes.*', at: 0.4},
        {text: 'His *actually hunt.*'},
        {text: 'Cheekbones? Sir, he is *mostly skull.*', pause: 0.6},
      ],
      tail: 0.8,
    },
    {
      id: 'bones',
      transition: {type: 'fade', duration: 0.5},
      beats: {spill: 7.2},
      lines: [
        {text: 'Final round. *Bones.*', at: 0.6},
        {text: 'Clavicular is named after *one.*'},
        {text: 'El Silbón brought a *sack.* Do not ask *whose.*', say: 'El Seel-bohn brought a sack. Do not ask whose.', pause: 0.6},
      ],
      tail: 1.4,
    },
    {
      id: 'verdict',
      lines: [
        {text: '*Mogged.*', at: 0.6, caption: false},
        {text: 'By a man with *zero* skincare.', pause: 0.6},
      ],
      tail: 0.9,
    },
    {
      id: 'end',
      transition: {type: 'fade', duration: 0.6},
      beats: {whistle1: 3.05, lunge: 7.9},
      lines: [
        {text: 'The stream ended. The whistling *didn’t.*', at: 0.6},
        {text: 'He wants a rematch. At *chess.*', pause: 2},
      ],
      tail: 2,
    },
  ],
});
