/** The house palette: deep ink, sky teals, one warm accent family. */
export const C = {
  ink: '#1c2541',
  paper: '#fff8ea',
  white: '#ffffff',
  coral: '#f0624d',
  coralDark: '#c9483a',
  mustard: '#f6b73c',
  mustardDark: '#d9932a',
  teal: '#2a9d8f',
  tealDark: '#1f7a72',
  sky: '#7cc9e8',
  skyLight: '#cdeef6',
  skyDeep: '#2b6ea6',
  high: '#1d4e89',
  night: '#1e2a52',
  nightLight: '#4a5a94',
  frost: '#dff3fb',
  ice: '#9fdcf2',
  grass: '#79b86a',
  grassDark: '#4f9460',
  pine: '#2f6f63',
  trailShade: '#c3dcec',
  steel: '#b9c6d6',
  steelDark: '#8797ad',
  window: '#35538a',
} as const;

/** Outline weight for foreground subjects. Backgrounds have no outline. */
export const OUTLINE = 7;
/** Quoted, because CSS ignores bare font names that contain a digit. */
export const FONT = '"Baloo 2"';
