import {phonemize} from 'phonemizer';

/**
 * Pronunciation of every whitespace-separated word, in IPA. Words are looked up
 * one by one so that each result belongs to exactly one measured word.
 */
export async function pronounce(text: string): Promise<string[]> {
  const sounds: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) sounds.push((await phonemize(word, 'en-us')).join(' ').trim());
  return sounds;
}
