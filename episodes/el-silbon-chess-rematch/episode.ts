import {defineEpisode} from 'frame-assistant/episode';

const knocks = (scene: string, names: string[]) => names.map(at => ({file: 'synth:knock', scene, at, gain: 0.2}));

/** The game is legal and ends in mate: 1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nf6 5.Ng5 h6 6.Nxf7 Kxf7 7.Nf3 Bg4 8.Ne5+ Ke8 9.Bd3 Bxd1 10.Bg6#. */
export default defineEpisode({
  id: 'el-silbon-chess-rematch',
  title: 'What if El Silbón plays chess? (the rematch)',
  description: 'A whistling ghost sits down for a casual game, and plays the Alien Gambit.',
  sources: [
    'https://www.chess.com/blog/ElectroVortex10/alien-gambit',
    'https://es.wikipedia.org/wiki/El_Silb%C3%B3n',
  ],
  narration: {source: 'chatterbox', temperature: 1, topP: 0.98, seed: 1, pause: 0.12},
  sounds: [
    {file: 'synth:whistleFar', scene: 'night', at: 'whistle1', gain: 0.5},
    {file: 'synth:pop', scene: 'seat', at: 0.3, gain: 0.3},
    ...knocks('opening', ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10']),
    ...knocks('gambit', ['m11', 'm12']),
    ...knocks('hunt', ['m13', 'm14', 'm15', 'm16', 'm17', 'm18', 'm19']),
    {file: 'synth:whoosh', scene: 'end', at: 'run', gain: 0.2},
  ],
  scenes: [
    {
      id: 'hook',
      lines: [
        {text: 'Okay, so what happens if a *whistling ghost* sits down to play *chess?*', at: 0.25},
        {text: 'Honestly? Nobody has a good time.'},
      ],
      tail: 0.15,
    },
    {
      id: 'night',
      transition: {type: 'slideLeft', duration: 0.5},
      beats: {whistle1: 5.4},
      lines: [
        {text: 'This is *Ramón.* He’s beaten everybody in the village. Even the *dog.*', say: 'This is Ramon. He’s beaten everybody in the village. Even the dog.', at: 0.5},
        {text: 'Then he hears somebody whistling, but it sounds super far away. So he’s like, *cool, I’m fine.*', pause: 0.6},
        {text: 'Yeah, small problem. With this ghost, far away means *he’s right behind you.*'},
      ],
      tail: 0.15,
    },
    {
      id: 'seat',
      lines: [{text: 'Oh. *Hey, buddy.*', at: 0.9}],
      tail: 0.7,
    },
    {
      id: 'opening',
      transition: {type: 'slideUp', duration: 0.5},
      beats: {m1: 0.6, m2: 1.05, m3: 1.5, m4: 1.95, m5: 2.4, m6: 2.85, m7: 3.3, m8: 3.75, m9: 4.2, m10: 4.65},
      lines: [
        {text: 'So Ramón plays the *Caro-Kann,* which is basically the *beige trousers* of chess.', say: 'So Ramon plays the Karo Con, which is basically the beige trousers of chess.', at: 0.5},
        {text: 'And the ghost just keeps staring at him. Like, hello? *Blink.*'},
      ],
      tail: 0.6,
    },
    {
      id: 'gambit',
      beats: {m11: 1.9, m12: 4.4},
      lines: [
        {text: 'Then he grabs his knight, and just *yeets* it at the king.', at: 0.2},
        {text: 'That’s called the *Alien Gambit.* And yes, that’s a real thing.'},
      ],
      tail: 0.2,
    },
    {
      id: 'hunt',
      beats: {m13: 0.35, m14: 0.8, m15: 1.25, m16: 1.7, m17: 2.5, m18: 3.75, m19: 8.5},
      lines: [
        {text: 'So now the king’s out for a little *jog.*', at: 0.3},
        {text: 'And hey, look at that, *a free queen!* Ramón is so happy right now.', say: 'And hey, look at that, a free queen! Ramon is so happy right now.'},
        {text: 'Oh, buddy. No. That’s *checkmate.*', pause: 0.3},
      ],
      tail: 0.9,
    },
    {
      id: 'everyone',
      transition: {type: 'slideLeft', duration: 0.5},
      lines: [
        {text: 'After that he beats the next guy, and the priest, and for some reason, the priest’s *lawyer.*', at: 0.5},
        {text: 'The computer said his gambit was *bad.* So they had a little chat.'},
        {text: 'And now the computer *loves* it.'},
      ],
      tail: 0.25,
    },
    {
      id: 'end',
      transition: {type: 'slideUp', duration: 0.5},
      beats: {run: 7.45},
      lines: [
        {text: 'So if the guy across from you starts whistling, just *resign.* Say good game, and go home.', at: 0.5},
        {text: 'Actually, you know what? Maybe *move.*'},
      ],
      tail: 2.8,
    },
  ],
});
