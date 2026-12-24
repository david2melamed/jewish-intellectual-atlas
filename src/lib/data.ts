import { group, rollup } from 'd3';
import type { Atlas, AtlasCore, Center, Commentary, Edge, Era, Migration, Place, Scholar, Work, World } from '../types';
import { normalize } from './text';
import { ERAS } from './time';

async function getJson<T>(name: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${name}.json`);
  if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

/** The basemap, centers and migrations: enough for the whole story. */
export async function loadCore(): Promise<AtlasCore> {
  const [world, { centers, migrations }] = await Promise.all([
    getJson<World>('world-50m'),
    getJson<{ centers: Center[]; migrations: Migration[] }>('centers'),
  ]);
  return { world, centers, migrations };
}

export async function loadAtlas(corePromise: Promise<AtlasCore>): Promise<Atlas> {
  const [{ world, centers, migrations }, scholars, edges, works, commentaries] = await Promise.all([
    corePromise,
    getJson<Scholar[]>('scholars'),
    getJson<Edge[]>('edges'),
    getJson<Work[]>('works'),
    getJson<Record<string, Commentary[]>>('commentaries'),
  ]);

  return assemble({ world, centers, migrations }, scholars, edges, works, commentaries);
}

/** Joins the files into one set of lookups. */
export function assemble({ world, centers, migrations }: AtlasCore, scholars: Scholar[], edges: Edge[], works: Work[], commentaries: Record<string, Commentary[]>): Atlas {
  scholars.sort((a, b) => a.tier - b.tier); // stable: keeps the file's order within a tier
  const scholarById = new Map(scholars.map((s) => [s.id, s]));

  const link = (key: 'from' | 'to', other: 'from' | 'to') => {
    const out = new Map<string, Scholar[]>();
    for (const e of edges) {
      const s = scholarById.get(e[other]);
      if (s) out.set(e[key], [...(out.get(e[key]) ?? []), s]);
    }
    for (const list of out.values()) list.sort((a, b) => a.tier - b.tier || a.flourished - b.flourished);
    return out;
  };

  const places: Place[] = [...group(scholars, (s) => `${s.lat},${s.lon}`)].map(([key, list]) => ({
    key,
    lat: list[0].lat,
    lon: list[0].lon,
    en: list[0].cityEn,
    he: list[0].cityHe,
    scholars: list,
  }));

  const centerById = new Map(centers.map((c) => [c.id, c]));
  const membersByCenter = group(
    scholars.filter((s) => s.centerId),
    (s) => s.centerId!,
  ) as Map<string, Scholar[]>;

  // Every other city is searchable too, and gets the same drawer as a center.
  const worksByPlace = group(works, (w) => `${w.lat},${w.lon}`);
  for (const p of places) {
    // Matched on the scholars' own center, never on the name: Toledo, Ohio is not Toledo, Spain.
    if (p.scholars.every((s) => s.centerId)) continue;
    const counts = rollup(p.scholars, (v) => v.length, (s) => s.era);
    const n = p.scholars.length;
    const id = `city:${p.key}`;
    centerById.set(id, {
      id,
      en: p.en,
      he: p.he,
      lat: p.lat,
      lon: p.lon,
      region: '',
      peakEra: ERAS.reduce<Era>((best, e) => ((counts.get(e.id) ?? 0) > (counts.get(best) ?? 0) ? e.id : best), p.scholars[0].era),
      eraCounts: Object.fromEntries(counts),
      totalScholars: n,
      summary: `${n === 1 ? 'One scholar' : `${n} scholars`} in the atlas ${n === 1 ? 'is' : 'are'} placed here.`,
      topScholarIds: p.scholars.slice(0, 10).map((s) => s.id),
      majorWorks: (worksByPlace.get(p.key) ?? []).slice(0, 5).map((w) => w.title),
    });
    membersByCenter.set(id, p.scholars);
  }

  return {
    world,
    scholars,
    scholarById,
    teachers: link('to', 'from'),
    students: link('from', 'to'),
    places,
    centers,
    centerById,
    membersByCenter,
    migrations,
    works,
    workById: new Map(works.map((w) => [w.id, w])),
    worksByAuthor: group(works.filter((w) => w.authorId), (w) => w.authorId!) as Map<string, Work[]>,
    commentaries,
  };
}

export interface WorkEntry {
  title: string;
  work: Work | null;
}

const topic = (title: string) =>
  normalize(title)
    .replace(/^.*? on /, '')
    .replace(/\b(the|babylonian|bavli)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** A scholar's listed titles, matched to catalogued works, then any remaining works by them. */
export function worksOf(atlas: Atlas, s: Scholar): WorkEntry[] {
  const own = atlas.worksByAuthor.get(s.id) ?? [];
  const used = new Set<string>();
  const entries = s.works.map((title): WorkEntry => {
    const key = normalize(title);
    const work =
      own.find((w) => normalize(w.title) === key) ??
      (/^commentary on /i.test(title) ? own.find((w) => / on /.test(w.title) && topic(w.title) === topic(title)) : undefined) ??
      atlas.works.find((w) => !w.authorId && normalize(w.title) === key) ??
      null;
    if (work) used.add(work.id);
    return { title, work };
  });
  const rest = own.filter((w) => !used.has(w.id)).sort((a, b) => b.commentaryCount - a.commentaryCount);
  return [...entries, ...rest.map((work) => ({ title: work.title, work }))];
}

/** The entry a scholar's city opens: a curated center, or the synthesized city. */
export const placeIdOf = (s: Scholar): string => s.centerId ?? `city:${s.lat},${s.lon}`;

/** The entry for a set of coordinates, where one exists. */
export function placeAt(atlas: Atlas, { lat, lon }: { lat: number; lon: number }): Center | null {
  return atlas.centers.find((c) => c.lat === lat && c.lon === lon) ?? atlas.centerById.get(`city:${lat},${lon}`) ?? null;
}

export function workByTitle(atlas: Atlas, title: string): Work | null {
  const key = normalize(title);
  return atlas.works.find((w) => normalize(w.title) === key) ?? null;
}
