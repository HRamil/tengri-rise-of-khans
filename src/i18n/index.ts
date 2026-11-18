/**
 * Translations. Azerbaijani is the source language: every UI text is written in
 * Azerbaijani with {placeholders} and looked up in the other languages' tables.
 * A missing translation falls back to Azerbaijani, so nothing ever shows empty.
 */
import { useSyncExternalStore } from 'react';

import { EN } from './en';
import { RU } from './ru';
import { TR } from './tr';

export type Lang = 'az' | 'en' | 'ru' | 'tr';

export const LANGS: { id: Lang; name: string; flag: string }[] = [
  { id: 'az', name: 'Azərbaycanca', flag: '🇦🇿' },
  { id: 'tr', name: 'Türkçe', flag: '🇹🇷' },
  { id: 'en', name: 'English', flag: '🇬🇧' },
  { id: 'ru', name: 'Русский', flag: '🇷🇺' },
];

const DICTS: Record<Exclude<Lang, 'az'>, Record<string, string>> = { en: EN, ru: RU, tr: TR };

let lang: Lang = 'az';
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return lang;
}

/** Change the language now (call saveLang to keep it) */
export function setLang(l: Lang) {
  if (l === lang) return;
  lang = l;
  listeners.forEach((f) => f());
}

/** Re-render when the language changes */
export function useLang(): Lang {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => lang,
    () => lang,
  );
}

/** Language of the phone, if we speak it */
export function deviceLang(): Lang {
  try {
    const loc = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
    const code = loc.slice(0, 2);
    if (code === 'ru' || code === 'en' || code === 'tr' || code === 'az') return code;
  } catch {
    // no Intl: stay with Azerbaijani
  }
  return 'az';
}

export type Params = Record<string, string | number | undefined>;

/** Hooks for params like "@tech:farming" — filled in by ./data to avoid an import cycle */
let resolveRef: (v: string) => string = (v) => v;
export function setRefResolver(f: (v: string) => string) {
  resolveRef = f;
}

/** Translate an Azerbaijani text (template) and fill in {params} */
export function t(az: string, params?: Params): string {
  let out = lang === 'az' ? az : (DICTS[lang][az] ?? az);
  if (params) {
    const fill = (str: string) =>
      str.replace(/\{(\w+)\}/g, (m, k: string) => {
        const v = params[k];
        if (v === undefined) return m;
        const sv = String(v);
        // "@t:text" = a nested template, translated too
        if (sv.startsWith('@t:')) return t(sv.slice(3));
        return sv.startsWith('@') ? resolveRef(sv) : sv;
      });
    // twice: a nested template can bring its own {placeholders}
    out = fill(fill(out));
  }
  return out;
}

/** "1-ci", "2-ci"... in Azerbaijani; plain numbers elsewhere are handled by the templates */
export function ordinalAz(n: number): string {
  const last = n % 10;
  const tens = n % 100;
  if (n === 0) return '0-cı';
  if ([1, 2, 5, 7, 8].includes(last) || tens === 20 || tens === 50 || tens === 70 || tens === 80) return `${n}-ci`;
  if ([3, 4].includes(last) || tens === 100) return `${n}-cü`;
  if (last === 6) return `${n}-cı`;
  if (last === 9 || tens === 10 || tens === 30) return `${n}-cu`;
  if (tens === 40 || tens === 60 || tens === 90) return `${n}-cı`;
  return `${n}-ci`;
}
