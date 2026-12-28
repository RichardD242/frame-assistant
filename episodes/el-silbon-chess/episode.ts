import {defineEpisode} from 'frame-assistant/episode';

const knocks = (scene: string, names: string[]) => names.map(at => ({file: 'synth:knock', scene, at, gain: 0.8}));

/** The game is legal and ends in mate: 1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nf6 5.Ng5 h6 6.Nxf7 Kxf7 7.Nf3 Bg4 8.Ne5+ Ke8 9.Bd3 Bxd1 10.Bg6#. */
export default defineEpisode({
  id: 'el-silbon-chess',
  title: 'What happens if El Silbón locks in and plays chess?',
  description: 'The Whistler sits down at a chessboard, and beats everyone with the Alien Gambit.',
  sources: [
    'https://www.chess.com/blog/ElectroVortex10/alien-gambit',
    'https://es.wikipedia.org/wiki/El_Silb%C3%B3n',
  ],
  narration: {source: 'kokoro', voice: 'bm_george', speed: 0.97, pause: 0.4},
  sounds: [
    {file: 'synth:rumble', scene: 'hook', at: 0, gain: 0.8},
    {file: 'synth:boom', scene: 'hook', at: 'locks', gain: 0.8},
    {file: 'synth:crickets', scene: 'night', at: 0, gain: 0.35},
    {file: 'synth:whistleFar', scene: 'night', at: 'whistle1', gain: 1},
    {file: 'synth:heartbeat', scene: 'night', at: 'phew', gain: 0.6},
    {file: 'synth:boom', scene: 'seat', at: 0.35, gain: 1},
    {file: 'synth:rumble', scene: 'seat', at: 0.3, gain: 0.7},
    ...knocks('opening', ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10']),
    ...knocks('gambit', ['m12']),
    {file: 'synth:boom', scene: 'gambit', at: 'm11', gain: 1},
    {file: 'synth:rumble', scene: 'gambit', at: 'm11', gain: 0.8},
    {file: 'synth:heartbeat', scene: 'hunt', at: 0, gain: 0.7},
    {file: 'synth:heartbeat', scene: 'hunt', at: 3.6, gain: 0.8},
    ...knocks('hunt', ['m13', 'm14', 'm15', 'm16', 'm17', 'm18', 'm19']),
    {file: 'synth:boom', scene: 'hunt', at: 'm19', gain: 1},
    {file: 'synth:pop', scene: 'hunt', at: 'free', gain: 0.5},
    {file: 'synth:boom', scene: 'everyone', at: 'spoken', gain: 0.9},
    {file: 'synth:whoosh', scene: 'end', at: 'move', gain: 0.7},
    ...knocks('everyone', ['l1', 'l2', 'l3']),
    {file: 'synth:whistle', scene: 'everyone', at: 'l3', gain: 0.35},
    {file: 'synth:whistleFar', scene: 'end', at: 'whistle1', gain: 1.1},
    {file: 'synth:boom', scene: 'end', at: 'lunge', gain: 1},
  ],
  scenes: [
    {
      id: 'hook',
      lines: [
        {text: 'What happens if *El Silbón* *locks in,* and plays *chess?*', say: 'What happens if El Seel-bohn locks in, and plays chess?', at: 0.6},
        {text: 'Short answer? *Nothing good.*'},
      ],
      tail: 0.6,
    },
    {
      id: 'night',
      transition: {type: 'fade', duration: 0.6},
      beats: {whistle1: 8.4},
      lines: [
        {text: 'This is Ramón. He’s *undefeated.* He has beaten the whole village. And a *dog.*', at: 0.6},
        {text: 'Then, he hears a whistle. Far, far away.', pause: 0.5},
        {text: '*Phew.*', pause: 1.7},
      ],
      tail: 0.5,
    },
    {
      id: 'seat',
      lines: [{text: '*Not* phew.', at: 1.3}],
      tail: 0.9,
    },
    {
      id: 'opening',
      transition: {type: 'fade', duration: 0.5},
      beats: {m1: 0.7, m2: 1.2, m3: 1.7, m4: 2.2, m5: 2.7, m6: 3.2, m7: 3.7, m8: 4.2, m9: 4.7, m10: 5.2},
      lines: [
        {text: 'Ramón plays the *Caro-Kann.* Solid. Sensible. The *beige trousers* of chess.', at: 0.6},
        {text: 'El Silbón has not blinked since *eighteen fifty.*', say: 'El Seel-bohn has not blinked since eighteen fifty.'},
      ],
      tail: 0.4,
    },
    {
      id: 'gambit',
      beats: {m11: 1.4, m12: 4.7},
      lines: [
        {text: 'So he yeets his knight *straight at the king.*', at: 0.3},
        {text: 'The *Alien Gambit.*', pause: 0.6, caption: false},
      ],
      tail: 1.2,
    },
    {
      id: 'hunt',
      beats: {m13: 0.6, m14: 1.1, m15: 1.6, m16: 2.1, m17: 4.4, m18: 6.7, m19: 9.3},
      lines: [
        {text: 'The king is now out for a *jog.*', at: 0.4},
        {text: 'El Silbón leaves his queen lying there. *Free queen!* Ramón takes it.', say: 'El Seel-bohn leaves his queen lying there. Free queen! Ramón takes it.'},
        {text: 'Oh, *Ramón.*', pause: 0.6},
        {text: '*Checkmate.*', pause: 0.9},
      ],
      tail: 1.2,
    },
    {
      id: 'everyone',
      transition: {type: 'fade', duration: 0.5},
      beats: {l1: 2.2, l2: 3.3, l3: 4.45},
      lines: [
        {text: 'Then he beats the next guy. And the priest. And the priest’s *lawyer.*', at: 0.6},
        {text: 'The computer says this gambit is *unsound.*', pause: 0.6},
        {text: 'The computer has been *spoken to.*', pause: 0.6},
      ],
      tail: 0.8,
    },
    {
      id: 'end',
      transition: {type: 'fade', duration: 0.6},
      beats: {whistle1: 4.1, lunge: 8.7},
      lines: [
        {text: 'So if your opponent starts whistling, very, very softly…', at: 0.6},
        {text: '*Resign.*', pause: 1.3},
        {text: 'And maybe *move house.*'},
      ],
      tail: 2,
    },
  ],
});
