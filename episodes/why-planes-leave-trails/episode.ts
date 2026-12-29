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
  narration: {source: 'chatterbox', temperature: 1, topP: 0.98, seed: 1, pause: 0.22},
  // One quiet effect, for the moment the droplet turns to ice.
  sounds: [{file: 'synth:sparkle', scene: 'freeze', at: 'ice', gain: 0.1}],
  scenes: [
    {
      id: 'question',
      lines: [
        {text: 'Why do airplanes leave white trails?', caption: false},
        {text: 'It looks like smoke, right? *Nope.*'},
        {text: 'It’s something much cooler. *Literally.*'},
      ],
      tail: 0.35,
    },
    {
      id: 'exhaust',
      transition: {type: 'clouds', duration: 0.9},
      lines: [
        {text: 'Burning jet fuel actually makes *water vapor.* Hot, and invisible.', at: 0.45},
        {text: 'But up here, the air can drop below *minus forty degrees.*'},
        {text: 'That’s way colder than *your freezer!*'},
      ],
      tail: 0.35,
    },
    {
      id: 'freeze',
      transition: {type: 'iris', duration: 0.7},
      lines: [
        {text: 'So the vapor clings to tiny *specks of soot,*', at: 0.4},
        {text: 'turns into droplets, and bam! It freezes into *ice crystals.*'},
        {text: 'Put enough of them together, and you’ve got *a cloud.*'},
      ],
      tail: 0.5,
    },
    {
      id: 'breath',
      transition: {type: 'slideLeft', duration: 0.6},
      lines: [{text: 'You’ve done this too! It’s just like *your breath* on a cold day.', at: 0.4}],
      tail: 0.7,
    },
    {
      id: 'weather',
      transition: {type: 'slideUp', duration: 0.6},
      captionY: 500,
      lines: [
        {text: 'In *dry air,* the trail disappears pretty fast.', at: 0.4},
        {text: 'But in *humid air,* it can spread out and hang around for *hours.*'},
      ],
      tail: 0.4,
    },
    {
      id: 'answer',
      transition: {type: 'clouds', duration: 0.9},
      lines: [
        {text: 'So no, it isn’t smoke.', at: 0.5},
        {text: 'It’s a cloud of ice, *drawn by an airplane.*'},
        {text: 'Not bad, for *exhaust.*'},
      ],
      tail: 1.5,
    },
  ],
});
