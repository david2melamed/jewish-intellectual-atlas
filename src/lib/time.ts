import type { TimeSelection } from '../state/types';
import type { Commentary, Era, Migration, Scholar } from '../types';

/** Bounds of the year slider. Works may be older; their true dates are always shown in text. */
export const YEAR_MIN = -100;
export const YEAR_MAX = 2026;

/** Conventional spans, used for the timeline only. Scholars carry their own era. */
export const ERAS: { id: Era; from: number; to: number }[] = [
  { id: 'Tannaim', from: 0, to: 220 },
  { id: 'Amoraim', from: 220, to: 500 },
  { id: 'Geonim', from: 500, to: 1038 },
  { id: 'Rishonim', from: 1038, to: 1500 },
  { id: 'Acharonim', from: 1500, to: 1900 },
  { id: 'Modern', from: 1900, to: 2027 },
];

export const eraAt = (year: number): Era =>
  (ERAS.find((e) => year >= e.from && year < e.to) ?? ERAS[0]).id;

/** Whether a scholar belongs to the era, or was alive in the year. Missing dates are estimated around `flourished`. */
export function scholarInTime(s: Scholar, t: TimeSelection): boolean {
  if (t.kind === 'all') return true;
  if (t.kind === 'era') return s.era === t.era;
  const from = s.born ?? Math.min(s.flourished, s.died ?? Infinity) - 35;
  const to = s.died ?? Math.min(Math.max(s.flourished, s.born ?? -Infinity) + 40, YEAR_MAX);
  return from <= t.year && t.year <= to;
}

/** Commentaries of the era, or everything written by the year. */
export const commentaryInTime = (c: Commentary, t: TimeSelection): boolean =>
  t.kind === 'all' || (t.kind === 'era' ? c.era === t.era : c.year <= t.year);

export const migrationInTime = (m: Migration, t: TimeSelection): boolean =>
  t.kind === 'all' || (t.kind === 'era' ? m.era === t.era : m.year <= t.year);

export const formatYear = (y: number): string => (y < 0 ? `${-y} BCE` : `${y} CE`);

const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

/** "18th century", or "16th–17th century" for a date within ten years of the turn. */
export function centuryOf(year: number): string {
  const c = (y: number) => Math.floor((y - 1) / 100) + 1;
  const [a, b] = [c(year - 10), c(year + 10)];
  if (year < 1) return formatYear(year);
  return a === b || a < 1 ? `${ordinal(c(year))} century` : `${ordinal(a)}–${ordinal(b)} century`;
}

/** The hundred years a date falls in, named by its first year: 1585 → 1500. */
export const centuryStart = (year: number) => Math.floor(year / 100) * 100;
export const centuryLabel = (start: number): string =>
  start >= 100 ? `${start}s` : start === 0 ? '1st century CE' : `${ordinal(-start / 100)} century BCE`;

export interface Bin {
  start: number;
  n: number;
}
/** Counts per century, with the empty centuries in between. */
export function centuryBins(years: number[]): Bin[] {
  if (!years.length) return [];
  const counts = new Map<number, number>();
  for (const y of years) counts.set(centuryStart(y), (counts.get(centuryStart(y)) ?? 0) + 1);
  let [lo, hi] = [Math.min(...counts.keys()), Math.max(...counts.keys())];
  // A short history still gets a few centuries around it, so its rise and end can be seen.
  while (hi - lo < 500) {
    if (hi < 2000) hi += 100;
    if (hi - lo < 500) lo -= 100;
  }
  return Array.from({ length: (hi - lo) / 100 + 1 }, (_, i) => ({ start: lo + i * 100, n: counts.get(lo + i * 100) ?? 0 }));
}

/** Roughly when one scholar was learning from another. */
export function learningYear(teacher: Scholar, student: Scholar): number {
  const from = Math.max(teacher.born !== null ? teacher.born + 20 : teacher.flourished - 20, student.born !== null ? student.born + 15 : student.flourished - 25);
  const until = Math.min(teacher.died ?? teacher.flourished + 30, student.died ?? student.flourished + 30, from + 25);
  return Math.round(until < from ? until : (from + until) / 2);
}

export function lifespan(s: Scholar, suffix = true): string {
  const { born: b, died: d } = s;
  const one = (y: number) => (suffix || y < 0 ? formatYear(y) : String(y));
  if (b !== null && d !== null) return b < 0 && d >= 0 ? `${one(b)} – ${formatYear(d)}` : b < 0 ? `${-b}–${-d} BCE` : `${b}–${one(d)}`;
  if (b !== null) return `b. ${one(b)}`;
  if (d !== null) return `d. ${one(d)}`;
  return `fl. c. ${one(s.flourished)}`;
}
