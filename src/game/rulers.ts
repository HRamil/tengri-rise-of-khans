// The three rulers of each state, one per level (1 → 2 → 3, ordered by power: the 3rd is the strongest).
// Same list as the project doc "tengri-hokmdarlar". Proper names, written the way each language does.
import type { CivId } from './types';
import rulersJson from '../../shared/rulers.json';
import commandersJson from '../../shared/commanders.json';

export type RulerLang = 'az' | 'en' | 'ru' | 'tr';
type Three = [string, string, string];

export const RULERS = rulersJson as unknown as Record<CivId, Record<RulerLang, Three>>;

/** The three rulers of a state in a language (Azerbaijani if the language is missing) */
export function rulersOf(civ: CivId, lang: string): Three {
  const r = RULERS[civ];
  return r[(lang in r ? lang : 'az') as RulerLang];
}

/** Rulers shown with a title (one person at three stages, e.g. Tomris): `titles` in rulers.json */
const TITLES = rulersJson as unknown as Partial<Record<CivId, { titles?: Record<RulerLang, Three> }>>;

/** The title of a ruler level ("Çöl başçısı"), or "" when the state has none */
export function rulerTitle(civ: CivId, i: number, lang: string): string {
  const t = TITLES[civ]?.titles;
  if (!t) return '';
  return t[(lang in t ? lang : 'az') as RulerLang][i] ?? '';
}

/** A ruler index the civ really has (0…2), or undefined */
export function validRuler(r: unknown): number | undefined {
  const n = Number(r);
  return Number.isInteger(n) && n >= 0 && n <= 2 ? n : undefined;
}

/** What each state called its commanders (Paşa, Noyan, Legat…), shown instead of "Sərkərdə" */
export const COMMANDER_TITLES = commandersJson as Record<CivId, Record<RulerLang, string>>;

export function commanderTitle(civ: CivId, lang: string): string {
  const r = COMMANDER_TITLES[civ];
  return r ? r[(lang in r ? lang : 'az') as RulerLang] : '';
}
