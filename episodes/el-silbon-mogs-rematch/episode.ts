import {defineEpisode} from 'frame-assistant/episode';

/** A parody. "Mogging" means outclassing somebody's looks. Both streamers are generic cartoons, and nobody is quoted. */
export default defineEpisode({
  id: 'el-silbon-mogs-rematch',
  title: 'El Silbón mogs Clavicular and Marlon (parody)',
  description: 'A cartoon parody: two streamers do a mog check, and a giant ghost with a sack of bones joins in.',
  sources: [
    'https://knowyourmeme.com/memes/people/clavicular',
    'https://slate.com/life/2026/02/clavicular-asu-looksmaxxing-frame-mogged-explained.html',
    'https://es.wikipedia.org/wiki/El_Silb%C3%B3n',
  ],
  narration: {source: 'chatterbox', temperature: 1, topP: 0.98, seed: 2, pause: 0.12},
  sounds: [
    {file: 'synth:pop', scene: 'live', at: 'marlon’s', gain: 0.25},
    {file: 'synth:whistleFar', scene: 'whistle', at: 0.05, gain: 0.5},
    {file: 'synth:jet', scene: 'height', at: 'duck', gain: 0.2},
    {file: 'synth:rattle', scene: 'bones', at: 'sack', gain: 0.25},
    {file: 'synth:boom', scene: 'verdict', at: 'mogged', gain: 0.14},
    {file: 'synth:pop', scene: 'end', at: 'mod', gain: 0.25},
  ],
  scenes: [
    {
      id: 'live',
      lines: [
        {text: 'So Clavicular is live, *measuring his own face.* And honestly? It’s going great.', at: 0.1},
        {text: 'Marlon’s here too, so obviously, they do a *mog check.* It’s super close.'},
      ],
      tail: 0.15,
    },
    {
      id: 'whistle',
      lines: [{text: 'Then somebody starts whistling. Uh, guys? *Behind you.*', at: 0.5}],
      tail: 0.7,
    },
    {
      id: 'height',
      transition: {type: 'slideLeft', duration: 0.3},
      lines: [{text: 'Round one, *height.* They’re pretty tall! But this guy has to *duck for airplanes.*', at: 0.25}],
      tail: 0.7,
    },
    {
      id: 'jaw',
      transition: {type: 'slideLeft', duration: 0.3},
      lines: [{text: 'Round two, *cheekbones.* Yeah, that’s not fair. Bro is *mostly skull.*', at: 0.25}],
      tail: 0.35,
    },
    {
      id: 'gym',
      transition: {type: 'slideLeft', duration: 0.3},
      lines: [{text: 'Round three, *the gym.* Marlon lifts the bar. Nice! And the ghost lifts *Marlon.*', at: 0.25}],
      tail: 0.8,
    },
    {
      id: 'bones',
      transition: {type: 'slideLeft', duration: 0.3},
      lines: [{text: 'Last round, *bones.* Clavicular is named after *one.* This guy brought a *whole sack.*', at: 0.25}],
      tail: 1.1,
    },
    {
      id: 'verdict',
      lines: [{text: 'So yeah, they got *mogged.* Both of them. By a guy whose skincare routine is *dirt.*', at: 0.1}],
      tail: 0.4,
    },
    {
      id: 'end',
      transition: {type: 'slideUp', duration: 0.35},
      lines: [
        {text: 'And now the ghost has his *own stream.* He just whistles. Nine million viewers.', at: 0.3},
        {text: 'Clavicular holds the light. And Marlon? Marlon’s the *mod.*'},
      ],
      tail: 1.3,
    },
  ],
});
