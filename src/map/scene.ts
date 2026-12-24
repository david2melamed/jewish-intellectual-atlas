import type { Atlas, AtlasCore, Center, Commentary, Era, Migration, Scholar } from '../types';
import type { BeatIndex, CommentaryFilter, Entity, Generation, LanguageMode, OverlayLens, Selection, TimeSelection } from '../state/types';
import { CENTER_HEADLINES, MOVE_NAMES } from '../lib/curated';
import { nameIn, type Shown } from '../lib/names';
import { plural } from '../lib/text';
import { centuryStart, commentaryInTime, lifespan, migrationInTime, scholarInTime } from '../lib/time';
import { placeIdOf } from '../lib/data';
import { visibleRange } from '../story/beats';
import { STORY_ARCS, STORY_ARCS_REDUCED, type ZoomTier } from './budgets';
import { arcPoints, project, type Pt } from './geo';

/** Everything that decides what the map shows, apart from the camera. */
export interface SceneInput {
  core: AtlasCore;
  /** Null until the scholars and works have arrived. */
  atlas: Atlas | null;
  story: { beat: BeatIndex; revealed: number } | null;
  reduced: boolean;
  entity: Entity | null;
  lens: OverlayLens;
  time: TimeSelection;
  generation: Generation;
  language: LanguageMode;
  filter: CommentaryFilter;
}

/** Where a click leads: another entry, or a city within the current book. */
export type Target = Selection | { kind: 'city'; id: string };
export const keyOf = (t: Target) => `${t.kind}:${t.id}`;

export interface Mark {
  id: string;
  target: Target;
  /** Position on the sheet, plus an offset in screen pixels. */
  at: Pt;
  off: Pt;
  r: number;
  style: 'center' | 'city' | 'person' | 'teacher' | 'student' | 'selected' | 'book' | 'node';
  era?: Era;
  alpha: number;
  tip: string;
  /** Zoom level at which it appears. */
  from: number;
}

export interface Label {
  id: string;
  at: Pt;
  off: Pt;
  /** Clearance from the marker's center. */
  r: number;
  name: Shown;
  /** Digits after the name, such as a count. */
  tail?: string;
  kind: 'selected' | 'book' | 'place' | 'minor' | 'person' | 'move';
  from: number;
  /** Only shown together with its marker, which the dot budget may leave out. */
  needsMark?: boolean;
  /** May stand apart from its marker, on a leader line. */
  far?: boolean;
  /** For a migration's caption: the sheet points of its line. */
  along?: Pt[];
}

export interface Arc {
  id: string;
  pts: Pt[];
  /** Screen offset and clearance at each end. */
  a: { off: Pt; r: number };
  b: { off: Pt; r: number };
  kind: 'lineage' | 'migration' | 'commentary';
  active: boolean;
  /** 1 to 3: how many steps from the selection. */
  gen: number;
  width: number;
  target: Target;
  tip: string;
}

export interface Scene {
  marks: Mark[];
  arcs: Arc[];
  /** Most important first. */
  labels: Label[];
}

const ZERO: Pt = [0, 0];
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const FAINT = 0.34;
export const cityKey = (o: { lat: number; lon: number }) => `${o.lat},${o.lon}`;
const at = (o: { lat: number; lon: number }) => project(o.lon, o.lat);

/** Dots run from 5 to 9 pixels across, by number of scholars. */
export const centerRadius = (n: number) => 2.4 + 2.1 * Math.min(1, n / 400) ** 0.4;

/* ---- lineage ---------------------------------------------------------- */

export const MAX_DEPTH = 3;
type Side = 'up' | 'down';
export interface Chain {
  kin: Map<Scholar, { gen: number; side: Side }>;
  links: { teacher: Scholar; student: Scholar; gen: number; side: Side }[];
  /** The furthest generation on record, up to MAX_DEPTH. */
  depth: number;
}
const chainMemo = new WeakMap<Scholar, Chain>();
/** Teachers and their teachers, students and their students: a breadth-first walk each way. */
export function chainOf(atlas: Atlas, s: Scholar): Chain {
  const known = chainMemo.get(s);
  if (known) return known;
  const chain: Chain = { kin: new Map(), links: [], depth: 0 };
  const drawn = new Set<string>();
  for (const [side, next] of [['up', atlas.teachers], ['down', atlas.students]] as const) {
    let row = [s];
    for (let gen = 1; gen <= MAX_DEPTH && row.length; gen++) {
      const further: Scholar[] = [];
      for (const from of row)
        for (const to of next.get(from.id) ?? []) {
          if (to === s) continue;
          const [teacher, student] = side === 'up' ? [to, from] : [from, to];
          const id = `${teacher.id}>${student.id}`;
          if (!drawn.has(id)) chain.links.push({ teacher, student, gen, side });
          drawn.add(id);
          if (chain.kin.has(to)) continue;
          chain.kin.set(to, { gen, side });
          chain.depth = Math.max(chain.depth, gen);
          further.push(to);
        }
      row = further;
    }
  }
  chainMemo.set(s, chain);
  return chain;
}

/* ---- shared pieces ---------------------------------------------------- */

const personTip = (s: Scholar, lang: LanguageMode) => `${nameIn(lang, s.en, s.he, true).text} · ${lifespan(s)}`;

/** Scholars counted at a center for the chosen time. */
export function centerCount({ atlas, time }: SceneInput, c: Center): number {
  if (time.kind === 'era') return c.eraCounts[time.era] ?? 0;
  if (time.kind === 'year' && atlas) return (atlas.membersByCenter.get(c.id) ?? []).filter((s) => scholarInTime(s, time)).length;
  return c.totalScholars;
}

/** Which names come first: size, with a head start for places that shaped the tradition beyond their numbers. */
const renown = (c: Center, n: number) => n + (CENTER_HEADLINES[c.id] ? 60 : 0);

export const moveKey = (m: Migration) => `${m.fromCenterId}>${m.toCenterId}:${m.year}`;

function moveArc(input: SceneInput, byId: Map<string, Center>, m: Migration, target: string, active = true): Arc {
  const a = byId.get(m.fromCenterId)!;
  const b = byId.get(m.toCenterId)!;
  const name = (c: Center) => nameIn(input.language, c.en, c.he, true).text;
  return {
    id: moveKey(m),
    pts: arcPoints([a.lon, a.lat], [b.lon, b.lat], 0.14),
    a: { off: ZERO, r: 6 },
    b: { off: ZERO, r: 7 },
    kind: 'migration',
    active,
    gen: 1,
    width: 1.25,
    target: { kind: 'center', id: target },
    tip: `${name(a)} → ${name(b)} · ${m.year}`,
  };
}

/** The year and a few words, beside a migration's line. Captions exist in English only. */
const caption = (arc: Arc, m: Migration, lang: LanguageMode): Label => ({
  id: `move:${arc.id}`,
  at: arc.pts[20],
  off: ZERO,
  r: 5,
  name: { text: lang === 'he' ? String(m.year) : `${m.year} · ${MOVE_NAMES[arc.id] ?? m.era}`, he: false, fallback: false },
  kind: 'move',
  from: 0,
  along: arc.pts,
});

function centerMark(input: SceneInput, c: Center, over: Partial<Mark> = {}): Mark {
  const n = centerCount(input, c);
  return {
    id: `center:${c.id}`,
    target: { kind: 'center', id: c.id },
    at: at(c),
    off: ZERO,
    r: centerRadius(n),
    style: 'center',
    era: c.peakEra,
    alpha: 1,
    tip: `${nameIn(input.language, c.en, c.he, true).text} · ${plural(n, 'scholar')}`,
    from: 0,
    ...over,
  };
}

const centerLabel = (input: SceneInput, c: Center, over: Partial<Label> = {}): Label => ({
  id: `center:${c.id}`,
  at: at(c),
  off: ZERO,
  r: centerRadius(centerCount(input, c)),
  name: nameIn(input.language, c.en, c.he, true),
  kind: 'place',
  from: 0,
  far: c.id in CENTER_HEADLINES,
  ...over,
});

/** The curated centers, quietly, behind whatever is selected. */
const backdrop = (input: SceneInput, skip: Set<string>): Mark[] =>
  input.core.centers.filter((c) => !skip.has(c.id)).map((c) => centerMark(input, c, { alpha: FAINT, r: 2.4 }));

/* ---- scenes ----------------------------------------------------------- */

function storyScene(input: SceneInput): Scene {
  const { core, story, reduced } = input;
  const { beat, revealed } = story!;
  const byId = new Map(core.centers.map((c) => [c.id, c]));
  const told = core.migrations.slice(0, revealed);
  const [from, to] = visibleRange(beat, revealed, reduced ? STORY_ARCS_REDUCED : STORY_ARCS);
  const shown = core.migrations.slice(from, to);
  const arcs = shown.map((m) => moveArc(input, byId, m, m.toCenterId));

  // Centers stay lit once learning has reached them.
  const lit = new Set(told.flatMap((m) => [m.fromCenterId, m.toCenterId]));
  const marks = core.centers.map((c) => centerMark(input, c, beat === 0 || lit.has(c.id) ? {} : { alpha: FAINT, r: 2.4 }));

  const labels: Label[] = [];
  if (beat === 0) {
    labels.push(...[...core.centers].sort((a, b) => renown(b, b.totalScholars) - renown(a, a.totalScholars)).map((c) => centerLabel(input, c)));
  } else {
    const seen = new Set<string>();
    const names: Label[] = [];
    for (const m of [...shown].reverse())
      for (const id of [m.toCenterId, m.fromCenterId])
        if (!seen.has(id)) {
          seen.add(id);
          names.push(centerLabel(input, byId.get(id)!));
        }
    const newest = arcs.at(-1);
    labels.push(...names.slice(0, 2), ...(newest ? [caption(newest, shown.at(-1)!, input.language)] : []), ...names.slice(2));
  }
  return { marks, arcs, labels };
}

/** Nothing selected: the centers, with cities and people joining as the map is enlarged. */
function openScene(input: SceneInput, tier: ZoomTier): Scene {
  const { core, atlas, time, language, lens } = input;
  const marks: Mark[] = [];
  const labels: Label[] = [];
  const byId = new Map(core.centers.map((c) => [c.id, c]));

  const moves = lens === 'migrations' ? core.migrations.filter((m) => migrationInTime(m, time)) : [];
  const arcs = moves.map((m) => moveArc(input, byId, m, m.toCenterId));
  const ends = new Set(moves.flatMap((m) => [m.fromCenterId, m.toCenterId]));

  const rows = core.centers
    .map((c) => ({ c, n: centerCount(input, c) }))
    .filter(({ c, n }) => n > 0 || ends.has(c.id))
    .sort((a, b) => Number(ends.has(b.c.id)) - Number(ends.has(a.c.id)) || renown(b.c, b.n) - renown(a.c, a.n));
  const quiet = (c: Center) => ends.size > 0 && !ends.has(c.id);
  for (const { c, n } of rows) {
    marks.push(centerMark(input, c, quiet(c) ? { alpha: FAINT } : {}));
    if (!quiet(c)) labels.push(centerLabel(input, c, tier >= 2 && n >= 3 ? { tail: String(n) } : {}));
  }

  if (atlas && tier >= 2) {
    const people: { s: Scholar; mark: Mark }[] = [];
    const cities: { n: number; mark: Mark; label: Label }[] = [];
    for (const place of atlas.places) {
      const here = place.scholars.filter((s) => scholarInTime(s, time));
      if (!here.length) continue;
      const spot = at(place);
      const id = placeIdOf(place.scholars[0]);
      const hub = byId.get(id);
      const own = hub && hub.lat === place.lat && hub.lon === place.lon;
      if (!own) {
        const name = nameIn(language, place.en, place.he, true);
        const mark: Mark = {
          id: `place:${place.key}`,
          target: { kind: 'center', id },
          at: spot,
          off: ZERO,
          r: 2.2,
          style: 'city',
          alpha: 1,
          tip: `${name.text} · ${plural(here.length, 'scholar')}`,
          // Smaller places wait for a closer look.
          from: here.length >= 8 ? 0 : here.length >= 3 ? 4 : 6,
        };
        cities.push({ n: here.length, mark, label: { id: mark.id, at: spot, off: ZERO, r: 3, name, tail: here.length >= 3 ? String(here.length) : undefined, kind: 'minor', from: mark.from, needsMark: true } });
      }
      // Scholars fan out around their city; more of them fit as the map is enlarged.
      let i = 0;
      for (const s of here) {
        if (tier < 3 && s.tier > 2) break; // sorted by tier
        i++;
        const d = 7 + 5.8 * Math.sqrt(i);
        const off: Pt = [d * Math.cos(i * GOLDEN), d * Math.sin(i * GOLDEN)];
        people.push({
          s,
          mark: { id: `scholar:${s.id}`, target: { kind: 'scholar', id: s.id }, at: spot, off, r: s.tier === 1 ? 3 : 2, style: 'person', era: s.era, alpha: 1, tip: personTip(s, language), from: d <= 24 ? 0 : d / 4.2 },
        });
      }
    }
    people.sort((a, b) => a.s.tier - b.s.tier);
    cities.sort((a, b) => b.n - a.n);
    // The layout keeps the first few hundred in view, so the order here is the order of importance.
    const famed = people.findIndex(({ s }) => s.tier > 1);
    const split = famed < 0 ? people.length : famed;
    for (const { mark } of [...people.slice(0, split), ...cities, ...people.slice(split)]) marks.push(mark);
    const names = people.map(({ s, mark }): Label => ({ needsMark: true, id: mark.id, at: mark.at, off: mark.off, r: mark.r, name: nameIn(language, s.en, s.he, true), kind: 'person', from: Math.max(mark.from, [0, 0, 4.5, 8, 14][s.tier]) }));
    labels.push(...names.slice(0, split), ...cities.map((c) => c.label), ...names.slice(split));
  }
  return { marks, arcs, labels };
}

const RING = 40;
function scholarScene(input: SceneInput, atlas: Atlas, scholar: Scholar): Scene {
  const { language, time, generation, lens } = input;
  const chain = chainOf(atlas, scholar);
  const kin = lens === 'none' ? [] : [...chain.kin].filter(([, k]) => k.gen <= generation);
  const off = new Map<Scholar, Pt>([[scholar, ZERO]]);
  const home = cityKey(scholar);

  const byPlace = new Map<string, Scholar[]>();
  for (const [s] of kin) byPlace.set(cityKey(s), [...(byPlace.get(cityKey(s)) ?? []), s]);
  for (const [key, list] of byPlace)
    list.forEach((s, i) => {
      if (key === home) {
        // Relatives of the same city stand in rings around the selected scholar.
        const perRing = 10;
        const ring = Math.floor(i / perRing);
        const n = Math.min(perRing, list.length - ring * perRing);
        const a = -Math.PI / 2 + ((i % perRing) * 2 * Math.PI) / Math.max(n, 3) + ring * 0.3;
        const d = RING + ring * 22;
        off.set(s, [d * Math.cos(a), d * Math.sin(a)]);
      } else {
        const d = 9.5 * Math.sqrt(i);
        off.set(s, [d * Math.cos(i * GOLDEN), d * Math.sin(i * GOLDEN)]);
      }
    });

  const timely = (s: Scholar) => s === scholar || scholarInTime(s, time);
  const occupied = new Set([placeIdOf(scholar), ...kin.map(([s]) => placeIdOf(s))]);
  const marks: Mark[] = backdrop(input, occupied);
  const labels: Label[] = [];
  const mark = (s: Scholar, over: Pick<Mark, 'r' | 'style' | 'alpha'>): Mark => ({
    id: `scholar:${s.id}`,
    target: { kind: 'scholar', id: s.id },
    at: at(s),
    off: off.get(s)!,
    era: s.era,
    tip: personTip(s, language),
    from: 0,
    ...over,
  });
  for (const [s, { gen, side }] of [...kin].reverse())
    marks.push(mark(s, { r: gen === 1 ? 4 : 3, style: side === 'up' ? 'teacher' : 'student', alpha: timely(s) ? [1, 1, 0.8, 0.65][gen] : 0.25 }));
  marks.push(mark(scholar, { r: 5.5, style: 'selected', alpha: 1 }));

  labels.push({ id: `scholar:${scholar.id}`, at: at(scholar), off: ZERO, r: 12, name: nameIn(language, scholar.en, scholar.he, true), kind: 'selected', from: 0 });
  const ranked = [...kin].filter(([s]) => timely(s)).sort((a, b) => a[1].gen - b[1].gen || a[0].tier - b[0].tier);
  for (const [s] of ranked) labels.push({ id: `scholar:${s.id}`, at: at(s), off: off.get(s)!, r: 5, name: nameIn(language, s.en, s.he, true), kind: 'person', from: 0 });
  const named = new Set<string>();
  for (const s of [scholar, ...ranked.map(([k]) => k)]) {
    const key = cityKey(s);
    if (named.has(key)) continue;
    named.add(key);
    labels.push({ id: `place:${key}`, at: at(s), off: ZERO, r: key === home ? 14 : 8, name: nameIn(language, s.cityEn, s.cityHe, true), kind: 'minor', from: 0 });
  }

  const arcs = lens === 'none' ? [] : chain.links.filter((l) => l.gen <= generation).map(({ teacher: a, student: b, gen, side }): Arc => ({
    id: `${a.id}>${b.id}`,
    pts: arcPoints([a.lon, a.lat], [b.lon, b.lat]),
    a: { off: off.get(a)!, r: a === scholar ? 10 : 6 },
    b: { off: off.get(b)!, r: b === scholar ? 11 : 7 },
    kind: 'lineage',
    active: timely(a) && timely(b),
    gen,
    width: gen === 1 ? 1.5 : 1,
    // Always leads away from the selected scholar.
    target: { kind: 'scholar', id: side === 'up' ? a.id : b.id },
    tip: `${nameIn(language, a.en, a.he, true).text} → ${nameIn(language, b.en, b.he, true).text}`,
  }));
  return { marks, arcs, labels };
}

function placeScene(input: SceneInput, atlas: Atlas, center: Center): Scene {
  const { core, time, lens } = input;
  const moves = lens === 'none' ? [] : core.migrations.filter((m) => (m.fromCenterId === center.id || m.toCenterId === center.id) && migrationInTime(m, time));
  const arcs = moves.map((m) => moveArc(input, atlas.centerById, m, m.fromCenterId === center.id ? m.toCenterId : m.fromCenterId));
  const linked = [...new Set(arcs.map((a) => a.target.id))].map((id) => atlas.centerById.get(id)!);
  const marks = [
    ...backdrop(input, new Set([center.id, ...linked.map((c) => c.id)])),
    ...linked.map((c) => centerMark(input, c)),
    centerMark(input, center, { style: 'selected', r: 6 }),
  ];
  const captions = arcs.map((a, i) => caption(a, moves[i], input.language));
  const labels = [centerLabel(input, center, { kind: 'selected', r: 12 }), ...linked.map((c) => centerLabel(input, c)), ...captions];
  return { marks, arcs, labels };
}

/** One line for each city with commentaries on the book. */
function workScene(input: SceneInput, atlas: Atlas, work: Extract<Entity, { kind: 'work' }>['work']): Scene {
  const { language, time, filter, lens } = input;
  const byCity = new Map<string, Commentary[]>();
  for (const c of atlas.commentaries[work.id] ?? []) if (commentaryInTime(c, time)) byCity.set(cityKey(c), [...(byCity.get(cityKey(c)) ?? []), c]);
  const origin = cityKey(work);
  const cities = [...byCity].filter(([key]) => key !== origin).sort((a, b) => b[1].length - a[1].length);
  const lit = (key: string, list: Commentary[]) =>
    (filter.city === null || filter.city === key) && (filter.century === null || list.some((c) => centuryStart(c.year) === filter.century));

  const marks: Mark[] = backdrop(input, new Set(atlas.centers.filter((c) => byCity.has(cityKey(c)) || cityKey(c) === origin).map((c) => c.id)));
  const labels: Label[] = [
    { id: `work:${work.id}`, at: at(work), off: ZERO, r: 13, name: nameIn(language, work.title, work.heTitle), kind: 'book', from: 0 },
  ];
  const arcs: Arc[] = [];
  for (const [key, list] of cities) {
    const [c] = list;
    const active = lit(key, list);
    const r = Math.min(4.5, 2.4 + 0.6 * Math.sqrt(list.length - 1));
    const name = nameIn(language, c.cityEn, c.cityHe, true);
    const target: Target = { kind: 'city', id: key };
    const tip = `${name.text} · ${plural(list.length, 'commentary', 'commentaries')}`;
    marks.push({ id: `city:${key}`, target, at: at(c), off: ZERO, r, style: 'node', alpha: active ? 1 : 0.3, tip, from: 0 });
    if (active) labels.push({ id: `city:${key}`, at: at(c), off: ZERO, r, name, tail: list.length > 1 ? String(list.length) : undefined, kind: list.length > 1 ? 'place' : 'minor', from: 0 });
    if (lens !== 'none')
      arcs.push({
        id: `${work.id}>${key}`,
        pts: arcPoints([work.lon, work.lat], [c.lon, c.lat], 0.12),
        a: { off: ZERO, r: 11 },
        b: { off: ZERO, r: r + 2 },
        kind: 'commentary',
        active,
        gen: 1,
        width: Math.min(2, 1 + 0.2 * (list.length - 1)),
        target,
        tip,
      });
  }
  marks.push({
    id: `work:${work.id}`,
    target: { kind: 'city', id: origin },
    at: at(work),
    off: ZERO,
    r: 5.5,
    style: 'book',
    alpha: 1,
    tip: `${nameIn(language, work.title, work.heTitle).text} · ${nameIn(language, work.cityEn, work.cityHe, true).text}`,
    from: 0,
  });
  return { marks, arcs, labels };
}

let memo: { input: SceneInput; tier: ZoomTier; scene: Scene } | null = null;
/** What belongs on the map, in sheet coordinates. The same input gives back the same scene. */
export function selectScene(input: SceneInput, zoomTier: ZoomTier): Scene {
  // Only the open map reveals more as it is enlarged.
  const tier = input.story || input.entity ? 0 : zoomTier;
  if (memo && memo.input === input && memo.tier === tier) return memo.scene;
  const { atlas, entity } = input;
  const scene = input.story
    ? storyScene(input)
    : !atlas || !entity
      ? openScene(input, tier)
      : entity.kind === 'scholar'
        ? scholarScene(input, atlas, entity.scholar)
        : entity.kind === 'center'
          ? placeScene(input, atlas, entity.center)
          : workScene(input, atlas, entity.work);
  // Highlighted lines are drawn over the rest.
  scene.arcs.sort((a, b) => Number(a.active) - Number(b.active) || b.gen - a.gen);
  memo = { input, tier, scene };
  return scene;
}
