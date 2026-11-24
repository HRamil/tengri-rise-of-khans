// The three rulers of each state, one per level (1 → 2 → 3, the 3rd is the best known).
// Same list as the project doc "tengri-hokmdarlar". Proper names, written the way each language does.
import type { CivId } from './types';
import rulersJson from '../../shared/rulers.json';

export type RulerLang = 'az' | 'en' | 'ru' | 'tr';
type Three = [string, string, string];

export const RULERS = rulersJson as Record<CivId, Record<RulerLang, Three>>;

/** The three rulers of a state in a language (Azerbaijani if the language is missing) */
export function rulersOf(civ: CivId, lang: string): Three {
  const r = RULERS[civ];
  return r[(lang in r ? lang : 'az') as RulerLang];
}

/** A ruler index the civ really has (0…2), or undefined */
export function validRuler(r: unknown): number | undefined {
  const n = Number(r);
  return Number.isInteger(n) && n >= 0 && n <= 2 ? n : undefined;
}
