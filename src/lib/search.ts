import type { Atlas } from '../types';
import { normalize } from './text';
import { lifespan } from './time';

export interface SearchHit {
  kind: 'scholar' | 'city' | 'work';
  id: string;
  en: string;
  he: string;
  note: string;
  /** Hebrew continuation of the note: a work's author. */
  noteHe?: string;
}

interface Entry {
  hit: SearchHit;
  names: string[];
  /** Lower is more prominent; breaks ties between equally good matches. */
  weight: number;
}

export function buildIndex(atlas: Atlas): Entry[] {
  const entries: Entry[] = [];
  const add = (hit: SearchHit, names: string[], weight: number) =>
    entries.push({ hit, names: names.map(normalize).filter(Boolean), weight });

  for (const s of atlas.scholars)
    add({ kind: 'scholar', id: s.id, en: s.en, he: s.he, note: `${lifespan(s)} · ${s.cityEn}` }, [s.en, s.he, ...s.aliases], s.tier);
  for (const c of atlas.centerById.values())
    add(
      { kind: 'city', id: c.id, en: c.en, he: c.he, note: `${c.totalScholars} scholar${c.totalScholars === 1 ? '' : 's'}` },
      [c.en, c.he],
      c.id.startsWith('city:') ? 3 : 0.5,
    );
  for (const w of atlas.works)
    add(
      { kind: 'work', id: w.id, en: w.title, he: w.heTitle, note: w.authorEn || w.category, noteHe: w.authorHe },
      [w.title, w.heTitle],
      w.featured ? 0 : w.commentaryCount > 5 ? 1.5 : w.commentaryCount ? 2.5 : 3.5,
    );
  return entries;
}

/** 0 exact, 1 prefix, 2 word prefix, 3 all words present, 4 substring; -1 no match. */
function score(name: string, q: string, words: string[]): number {
  if (name === q) return 0;
  if (name.startsWith(q)) return name[q.length] === ' ' ? 0.5 : 1;
  const padded = ` ${name}`;
  if (padded.includes(` ${q}`)) return 2;
  if (words.length > 1 && words.every((w) => padded.includes(` ${w}`))) return 3;
  return q.length > 2 && name.includes(q) ? 4 : -1;
}

export function search(index: Entry[], query: string, limit = 10): SearchHit[] {
  const q = normalize(query);
  if (!q) return [];
  const words = q.split(' ');
  const found: { hit: SearchHit; rank: number }[] = [];
  for (const e of index) {
    let best = Infinity;
    e.names.forEach((n, i) => {
      const sc = score(n, q, words);
      if (sc >= 0) best = Math.min(best, sc + (i > 1 ? 0.3 : 0)); // aliases rank just below names
    });
    if (best < Infinity) found.push({ hit: e.hit, rank: best * 1.5 + e.weight });
  }
  return found
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((f) => f.hit);
}
