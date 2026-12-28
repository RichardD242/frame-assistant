/** Everything that makes one character different from another. */
export interface CharacterLook {
  name: string;
  skin: string;
  skinShade: string;
  hair: {style: 'bob' | 'short' | 'bald'; color: string; bun?: boolean};
  coat: {color: string; shade: string; trim: string};
  trousers: string;
  shoes: string;
  /** Any combination; draw new ones in `accessories.tsx`. */
  accessories: AccessoryName[];
  accent: string;
  /** Overall proportions; 1 is the default build. */
  build?: {width?: number; head?: number};
}

export type AccessoryName = 'scarf' | 'glasses' | 'beanie' | 'pilotCap' | 'moustache' | 'tie' | 'strawHat' | 'headset';

/** Presenter: a curious field scientist in a mustard coat. */
export const MIKA: CharacterLook = {
  name: 'Mika',
  skin: '#e9a97e',
  skinShade: '#d38d64',
  hair: {style: 'bob', color: '#3a2a4d', bun: true},
  coat: {color: '#f6b73c', shade: '#dc982b', trim: '#fff1cf'},
  trousers: '#2f5a78',
  shoes: '#8a4236',
  accessories: ['scarf'],
  accent: '#f0624d',
};

/** Second cast member: a genial airline captain. */
export const OTIS: CharacterLook = {
  name: 'Otis',
  skin: '#8d5a3f',
  skinShade: '#74452f',
  hair: {style: 'short', color: '#d9d5d0'},
  coat: {color: '#33477a', shade: '#263661', trim: '#f6b73c'},
  trousers: '#26304f',
  shoes: '#1c2541',
  accessories: ['pilotCap', 'moustache', 'tie'],
  accent: '#f6b73c',
  build: {width: 1.1},
};

/** Copies a look with changes, e.g. `dress(MIKA, {accessories: ['beanie', 'scarf']})`. */
export const dress = (look: CharacterLook, changes: Partial<CharacterLook>): CharacterLook => ({...look, ...changes});
