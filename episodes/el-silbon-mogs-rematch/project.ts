import {createEpisodeProject} from 'frame-assistant';
import episode from './episode';
import {stages} from './stages';

export default await createEpisodeProject({
  episode,
  stages,
  audio: import.meta.glob('./audio/mix.wav', {eager: true, query: '?url', import: 'default'}),
  track: import.meta.glob('./audio/track.json', {eager: true, import: 'default'}),
});
