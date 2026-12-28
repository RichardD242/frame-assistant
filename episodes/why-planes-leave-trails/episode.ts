import {defineEpisode} from 'frame-assistant/episode';

export default defineEpisode({
  id: 'why-planes-leave-trails',
  title: 'Why do airplanes leave white trails?',
  description: 'Contrails are clouds of ice, made when hot, moist engine exhaust meets freezing air.',
  sources: [
    'https://www.epa.gov/system/files/documents/2025-07/epa-faa-contrails-factsheet-2025-0718.pdf',
    'https://www.faa.gov/sites/faa.gov/files/regulations_policies/policy_guidance/envir_policy/contrails.pdf',
    'https://weather.metoffice.gov.uk/learn-about/weather/types-of-weather/clouds/unusual-cloud-formations/contrails',
  ],
  narration: {source: 'tts', voice: 'Microsoft Zira Desktop', rate: 1},
  sounds: [
    {file: 'synth:jet', scene: 'question', at: 0, gain: 0.5},
    {file: 'synth:whoosh', scene: 'exhaust', at: 0, gain: 0.6},
    {file: 'synth:pop', scene: 'exhaust', at: 'vapor', gain: 0.4},
    {file: 'synth:whoosh', scene: 'freeze', at: 0, gain: 0.4},
    {file: 'synth:sparkle', scene: 'freeze', at: 'ice', gain: 0.55},
    {file: 'synth:wind', scene: 'breath', at: 0, gain: 0.4},
    {file: 'synth:whoosh', scene: 'weather', at: 0, gain: 0.4},
    {file: 'synth:pop', scene: 'weather', at: 'dry', gain: 0.4},
    {file: 'synth:pop', scene: 'weather', at: 'humid', gain: 0.4},
    {file: 'synth:whoosh', scene: 'answer', at: 0, gain: 0.5},
    {file: 'synth:pop', scene: 'answer', at: 'ice', gain: 0.4},
  ],
  scenes: [
    {
      id: 'question',
      lines: [
        {text: 'Why do airplanes leave white trails?', caption: false},
        {text: 'It looks like smoke. But it *isn’t!*', say: "It looks like smoke. But it isn't!"},
      ],
      tail: 0.5,
    },
    {
      id: 'exhaust',
      transition: {type: 'clouds', duration: 0.9},
      lines: [
        {text: 'Burning jet fuel makes hot, invisible *water vapor.*', at: 0.6},
        {text: 'But up here, the air can be colder than *minus forty.*'},
      ],
    },
    {
      id: 'freeze',
      transition: {type: 'iris', duration: 0.7},
      lines: [
        {text: 'The vapor clings to tiny *exhaust particles,*', at: 0.6},
        {text: 'turns into droplets, and freezes into *ice crystals.*'},
        {text: 'Together, they form a *cloud.*'},
      ],
      tail: 0.7,
    },
    {
      id: 'breath',
      transition: {type: 'slideLeft', duration: 0.6},
      lines: [{text: 'It’s a lot like seeing *your breath* on a cold day.', say: "It's a lot like seeing your breath on a cold day.", at: 0.6}],
      tail: 1.3,
    },
    {
      id: 'weather',
      transition: {type: 'slideUp', duration: 0.6},
      captionY: 500,
      lines: [
        {text: 'In *dry air,* the trail quickly fades.', at: 0.6},
        {text: 'In *humid air,* it can spread and last for hours.'},
      ],
    },
    {
      id: 'answer',
      transition: {type: 'clouds', duration: 0.9},
      lines: [
        {text: 'So that white line isn’t smoke.', say: "So that white line isn't smoke.", at: 0.7},
        {text: 'It’s a cloud of ice, *drawn by an airplane.*', say: "It's a cloud of ice, drawn by an airplane."},
      ],
      tail: 2.3,
    },
  ],
});
