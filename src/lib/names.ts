import type { LanguageMode } from '../state/types';
import { shortName } from './text';

export interface Shown {
  text: string;
  he: boolean;
  /** Hebrew was asked for, but only the English name is on record. */
  fallback: boolean;
}

/** One name in one language, never both. */
export function nameIn(lang: LanguageMode, en: string, he: string | null | undefined, short = false): Shown {
  if (lang === 'he' && he) return { text: he, he: true, fallback: false };
  return { text: short ? shortName(en) : en, he: false, fallback: lang === 'he' };
}

/** The five starting points offered to a newcomer. */
export const FIGURES = [
  { id: 'rashi', en: 'Rashi', he: 'רש״י' },
  { id: 'rambam', en: 'Rambam', he: 'רמב״ם' },
  { id: 'vilna-gaon', en: 'Vilna Gaon', he: 'הגאון מווילנא' },
  { id: 'baal-shem-tov', en: 'Baal Shem Tov', he: 'הבעל שם טוב' },
  { id: 'rav-kook', en: 'Rav Kook', he: 'הרב קוק' },
] as const;
