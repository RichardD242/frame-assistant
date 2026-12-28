import {defineEpisode} from 'frame-assistant/episode';

const at = (scene: string, sounds: [name: string, at: string | number, gain?: number][]) =>
  sounds.map(([name, when, gain = 0.7]) => ({file: `synth:${name}`, scene, at: when, gain}));

/**
 * A parody. Every move shown is legal chess; the zugzwang is nonsense.
 * Jynxzi: 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6 4.Qxf7#
 * Magnus: 1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nf6 5.Ng5 h6 6.Nxf7 Kxf7 7.h4 g5 8.hxg5 hxg5 9.Rxh8 Nbd7 10.Rxf8+ Nxf8 11.a3
 */
export default defineEpisode({
  id: 'el-silbon-boss-fight',
  title: 'What happens if El Silbón locks in at chess? Boss fight',
  description: 'A cartoon parody: the Whistler against Jynxzi, then Magnus Carlsen.',
  sources: [
    'https://www.chess.com/news/view/jynxzi-wins-pogchamps-6-7',
    'https://www.chess.com/blog/ElectroVortex10/alien-gambit',
    'https://es.wikipedia.org/wiki/El_Silb%C3%B3n',
  ],
  narration: {source: 'kokoro', voice: 'am_fenrir', speed: 1.03, pause: 0.3},
  sounds: [
    ...at('hook', [['rumble', 0, 0.6], ['riser', 0.6, 0.45], ['boom', 'locks', 1], ['knock', 'chess', 1]]),
    ...at('enemy1', [['punch', 0.05, 0.7], ['sting', 'jynxzi', 0.7], ['whoosh', 'headset', 0.5], ['pop', 'headset', 0.5], ['ding', 'maximum', 0.6]]),
    ...at('blind', [['slide', 'covers', 0.5], ['buzzer', 'looking', 0.3], ...['b1', 'b2', 'b3', 'b4', 'b5', 'b6'].map(b => ['knock', b, 0.9] as [string, string, number]), ['punch', 'b7', 1], ['crash', 'b7', 0.6], ['fail', 'four', 0.5]]),
    ...at('enemy2', [['heartbeat', 0.2, 0.8], ['sting', 'magnus', 0.9], ['boom', 'magnus', 0.8], ['ding', 'alive', 0.4], ['buzzer', 'not', 0.3], ['pop', 'fine', 0.6]]),
    ...at('alien', [['riser', 0, 0.4], ['punch', 'm11', 1], ['boom', 'm11', 0.9], ['knock', 'm12', 0.8], ['crickets', 'seen', 0.8]]),
    ...at('rook', [...['m13', 'm14', 'm15', 'm16', 'm17', 'm18'].map(b => ['knock', b, 0.8] as [string, string, number]), ['riser', 'riser', 0.7], ['punch', 'm19', 1], ['boom', 'm19', 1], ['crash', 'm19', 0.7], ['knock', 'm20', 0.8], ['crickets', 'why', 0.7], ['slide', 'nobody', 0.35]]),
    ...at('zugzwang', [['tick', 0.3], ['tick', 0.8], ['tick', 1.3], ['tick', 1.8], ['knock', 'm21', 0.6], ['tick', 2.8], ['riser', 'riser', 0.6], ['sting', 'title', 1], ['boom', 'title', 1]]),
    ...at('frozen', [['heartbeat', 0.1, 0.7], ['buzzer', 'cant', 0.25], ['pop', 'chair', 0.6], ['whoosh', 'ancestors', 0.6]]),
    ...at('math', [['knock', 'math', 0.6], ['pop', 'rook', 0.6], ['pop', 'minus', 0.6], ['pop', 'equals', 0.6], ['boom', 'fear', 1], ['ding', 'flawless', 0.8]]),
    ...at('resigns', [['knock', 'magnus', 0.8], ['ding', 'resigns', 0.5], ['ding', 'board', 0.5], ['crash', 'norway', 0.6], ['fail', 'norway', 0.55]]),
    ...at('end', [['wind', 0, 0.5], ['whistleFar', 'whistle1', 1.3], ['heartbeat', 'whistle1', 0.7], ['riser', 'riser', 0.6], ['boom', 'lunge', 1], ['punch', 'lunge', 0.8]]),
  ],
  scenes: [
    {
      id: 'hook',
      lines: [
        {text: 'What happens if *El Silbón*…', say: 'What happens, if El Seel-bohn...', at: 0.35},
        {text: '*locks in?*', say: 'Locks in?', pause: 0.45, speed: 0.82},
        {text: 'At *chess.*', pause: 0.3, speed: 0.95},
      ],
      tail: 0.5,
    },
    {
      id: 'enemy1',
      lines: [
        {text: 'First enemy…', at: 0.3, speed: 0.95},
        {text: '*JYNXZI!*', say: 'Jinx-zee!', pause: 0.4, speed: 0.8, caption: false},
        {text: 'Headset: on. Confidence? *Maximum!*', pause: 0.4, speed: 1.12},
      ],
      tail: 0.5,
    },
    {
      id: 'blind',
      beats: {b1: 3.5, b2: 3.72, b3: 3.94, b4: 4.16, b5: 4.38, b6: 4.6, b7: 4.92},
      lines: [
        {text: 'El Silbón covers his *eyes.*', say: 'El Seel-bohn covers his eyes.', at: 0.3},
        {text: 'Bro is not even *LOOKING!*', say: 'Bro is not even looking!', pause: 0.25, speed: 1.12},
        {text: '*Checkmate!*', pause: 1.7, speed: 0.85},
        {text: 'Four moves. It took longer to say his *name.*', pause: 0.6},
      ],
      tail: 0.7,
    },
    {
      id: 'enemy2',
      lines: [
        {text: 'Second enemy…', at: 0.4, speed: 0.95},
        {text: 'Oh… *no.*', say: 'Oh, no.', pause: 0.5, speed: 0.8},
        {text: '*Magnus! Carlsen!*', pause: 0.6, speed: 0.82, caption: false},
        {text: 'The greatest player *alive.*', pause: 0.35},
        {text: 'El Silbón is *not* alive.', say: 'El Seel-bohn is not alive.', pause: 0.6, speed: 0.95},
        {text: 'So… that’s *fine!*', say: 'So, that’s fine!', pause: 0.35, speed: 1.08},
      ],
      tail: 0.5,
    },
    {
      id: 'alien',
      beats: {m11: 1.6, m12: 2.4},
      lines: [
        {text: '*ALIEN! GAMBIT!*', say: 'Alien! Gambit!', at: 0.3, speed: 0.85, caption: false},
        {text: 'Magnus has seen *everything.*', pause: 0.8},
        {text: 'He has not seen *this.*', pause: 0.3, speed: 0.92},
      ],
      tail: 0.6,
    },
    {
      id: 'rook',
      beats: {m13: 0.3, m14: 0.55, m15: 0.8, m16: 1.05, m17: 1.35, m18: 1.65, riser: 0.95, m19: 2.75, m20: 4},
      lines: [
        {text: 'And then, he sacrifices…', say: 'And then, he sacrifices...', at: 0.5, speed: 0.98},
        {text: '*THE ROOK!!!*', say: 'The rook!', pause: 0.8, speed: 0.75, caption: false},
        {text: '*Why?*', pause: 0.8, speed: 0.9},
        {text: 'Nobody knows. Not even the *rook.*', pause: 0.4},
      ],
      tail: 0.6,
    },
    {
      id: 'zugzwang',
      beats: {m21: 1.95, riser: 2.12, title: 3.92},
      lines: [
        {text: 'Now. One pawn. *One* square.', at: 0.5, speed: 0.88},
        {text: '*ZUGZWANG!*', say: 'Zoog-zwahng!', pause: 1.7, speed: 0.75, caption: false},
      ],
      tail: 1.1,
    },
    {
      id: 'frozen',
      lines: [
        {text: 'Magnus can’t move.', at: 0.3, speed: 0.95},
        {text: 'His *chair* can’t move!', pause: 0.3, speed: 1.05},
        {text: 'His *ANCESTORS* can’t move!', say: 'His ancestors can’t move!', pause: 0.3, speed: 1.12},
      ],
      tail: 0.6,
    },
    {
      id: 'math',
      lines: [
        {text: 'Let’s check the *math.*', at: 0.3},
        {text: 'Rook, minus rook, equals…', say: 'Rook, minus rook, equals...', pause: 0.35, speed: 0.9},
        {text: '*FEAR.*', say: 'Fear.', pause: 0.6, speed: 0.8},
        {text: 'Flawless.', pause: 0.5, speed: 1},
      ],
      tail: 0.6,
    },
    {
      id: 'resigns',
      lines: [
        {text: 'Magnus *resigns.*', at: 0.3, speed: 0.92},
        {text: 'The *board* resigns!', pause: 0.35, speed: 1.05},
        {text: '*NORWAY* resigns!', say: 'Norway resigns!', pause: 0.35, speed: 1},
      ],
      tail: 1.3,
    },
    {
      id: 'end',
      transition: {type: 'fade', duration: 0.5},
      beats: {whistle1: 2.3, riser: 5.5, lunge: 7.25},
      lines: [
        {text: 'So, if you hear him *whistle…*', say: 'So, if you hear him whistle...', at: 0.6, speed: 0.92},
        {text: 'Just *resign,*', say: 'Just resign,', pause: 2.6, speed: 0.92},
        {text: '*lil bro.*', say: 'Lil bro.', pause: 0.25, speed: 0.82},
      ],
      tail: 1.9,
    },
  ],
});
