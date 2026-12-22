import { rollup } from 'd3';
import type { Atlas, Center, Commentary, Lang, Mode, Scholar, TimeFilter, Work } from '../types';
import { MOVE_NAMES } from './curated';
import { arcPoints, project, type Camera, type Pt, type Size } from './geo';
import type { LabelRequest, Spot } from './labels';
import { midSentence, plural, possessive, pronounsOf, shortName, theTitle } from './text';
import { centuryOf, centuryStart, commentaryInTime, formatYear, inEra, isFiltered, learningYear, lifespan, migrationInTime, scholarInTime } from './time';

/** Everything that decides what the map shows, apart from the camera. */
export interface SceneInput {
  atlas: Atlas;
  mode: Mode;
  time: TimeFilter;
  lang: Lang;
  scholar: Scholar | null;
  /** How many generations of teachers and students to draw. */
  depth: number;
  center: Center | null;
  work: Work | null;
  /** Under the pointer, in the commentary list or on the map. */
  hover: Focus | null;
  /** Chosen by a click; stays until something else is chosen. */
  pinned: Focus | null;
  /** The commentary list is narrowed to one city and/or century. */
  filter: Filter;
  /** Century under the pointer in the commentary histogram. */
  century: number | null;
}

/** A place in Commentaries mode: a city key, and one commentary written there (null means all of them). */
export interface Focus {
  city: string;
  workId: string | null;
}

export interface Filter {
  city: string | null;
  century: number | null;
}
export const NO_FILTER: Filter = { city: null, century: null };

export type Target = { kind: 'scholar' | 'center' | 'city'; id: string };

/** A run of tooltip text; Hebrew runs are isolated and muted. */
export type TipRun = string | { he: string };
export interface Tip {
  title: TipRun[];
  notes: TipRun[][];
}
/** "Rashi (רש״י)", or just one of the two. */
const named = (en: string, he: string, lang: Lang): TipRun[] =>
  !he || lang === 'en' ? [en] : lang === 'he' ? [{ he }] : [`${en} (`, { he }, ')'];
/** One name only: the Hebrew if that is the reading language. */
const brief = (en: string, he: string, lang: Lang): TipRun => (lang === 'he' && he ? { he } : en);

const RLI = '\u2067';
const PDI = '\u2069';
/** What a map label says in each language. */
const names = (en: string, he: string | null | undefined, lang: Lang, wrap = (s: string) => s) =>
  lang === 'he' && he ? { en: wrap(RLI + he + PDI) } : { en: wrap(en), he: (lang === 'both' && he) || undefined };

export interface Mark {
  target: Target;
  x: number;
  y: number;
  r: number;
  style: 'major' | 'minor' | 'teacher' | 'student' | 'selected' | 'bubble' | 'bubble-on' | 'node' | 'node-on' | 'book';
  tip: Tip;
  alpha: number;
  /** Printed inside the circle, where there is room. */
  count?: number;
}

export interface Arc {
  id: string;
  pts: Pt[];
  trim: [number, number];
  color: 'brass' | 'steel';
  /** `hot` and `on` are the highlighted states: pointed at, and chosen. */
  weight: 'faint' | 'gen3' | 'gen2' | 'normal' | 'strong' | 'on' | 'hot';
  tip: Tip;
  /** Where a click on the line leads. */
  target: Target;
}

export interface Scene {
  marks: Mark[];
  arcs: Arc[];
  labels: LabelRequest[];
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const SPACING = 5.4;

/** Zoom level at which each tier appears. */
const TIER_ZOOM = [0, 0, 0.7, 2.4, 6];
/** Names follow later than dots, so the map stays quiet. */
const NAME_ZOOM = [0, 0, 3.2, 6, 12];

export const MAX_DEPTH = 3;
type Side = 'up' | 'down';
interface Chain {
  teachers: Scholar[];
  students: Scholar[];
  /** How many steps away each relative is, and in which direction. */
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
  const chain: Chain = { teachers: atlas.teachers.get(s.id) ?? [], students: atlas.students.get(s.id) ?? [], kin: new Map(), links: [], depth: 0 };
  const drawn = new Set<string>();
  for (const [side, next] of [['up', atlas.teachers], ['down', atlas.students]] as const) {
    let row = [s];
    for (let gen = 1; gen <= MAX_DEPTH && row.length; gen++) {
      const further: Scholar[] = [];
      for (const from of row)
        for (const to of next.get(from.id) ?? []) {
          if (to === s) continue;
          const [teacher, student] = side === 'up' ? [to, from] : [from, to];
          if (!drawn.has(`${teacher.id}>${student.id}`)) chain.links.push({ teacher, student, gen, side });
          drawn.add(`${teacher.id}>${student.id}`);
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
/** The selected scholar's relatives down to the chosen depth. */
export const kinWithin = (chain: Chain, depth: number): Scholar[] => [...chain.kin].filter(([, k]) => k.gen <= depth).map(([s]) => s);

const onScreen = ([x, y]: Pt, { w, h }: Size, m = 60) => x > -m && y > -m && x < w + m && y < h + m;
const FADED = 0.1;
const GEN_ALPHA = [1, 1, 0.5, 0.32];

function scholarScene({ atlas, time, scholar, lang, depth }: SceneInput, cam: Camera, k: number, size: Size): Scene {
  const marks: Mark[] = [];
  const labels: LabelRequest[] = [];
  const at = new Map<Scholar, Pt>();
  const chain = scholar ? chainOf(atlas, scholar) : null;
  const kinOf = (s: Scholar) => {
    const kin = chain?.kin.get(s);
    return kin && kin.gen <= depth ? kin : undefined;
  };

  // A narrow filter leaves few scholars, so all of them can be shown at once.
  const filtered = isFiltered(time);
  const pool = filtered ? atlas.scholars.reduce((n, s) => n + (scholarInTime(s, time) ? 1 : 0), 0) : Infinity;
  const relax = pool <= 160 ? 4 : pool <= 420 ? 3 : 1;
  // Scholars of one city fan out into a rosette that grows as you zoom in.
  const reach = Math.max(24, 4.2 * k);
  const capacity = Math.floor((reach / SPACING) ** 2);

  const names3: LabelRequest[] = [];
  const cityLabels: LabelRequest[] = [];
  const cluster: Record<Side, Pt[]> = { up: [], down: [] };
  const home = scholar && cam.toScreen(project(scholar.lon, scholar.lat));

  for (const place of atlas.places) {
    const origin = cam.toScreen(project(place.lon, place.lat));
    const visible = onScreen(origin, size, 60 + reach);
    if (!visible && !chain) continue;

    // The selected scholar takes the city's exact point, relatives gather round, everyone else fills in behind.
    const family: Scholar[] = [];
    const rest: Scholar[] = [];
    let total = 0;
    for (const s of place.scholars) {
      const ok = scholarInTime(s, time);
      if (ok) total++;
      if (s === scholar) family.unshift(s);
      else if (kinOf(s)) family.push(s);
      else if (visible && ok && rest.length < capacity && (s.tier <= relax || k >= TIER_ZOOM[s.tier])) rest.push(s);
    }
    if (family.length > 1) family.sort((a, b) => (kinOf(a)?.gen ?? 0) - (kinOf(b)?.gen ?? 0));

    const here = family[0] === scholar && scholar !== null;
    let cityGen = here ? 0 : Infinity;
    let extent = 0;
    const list = [...family, ...rest];
    const ring = Math.max(36, ((family.length - 1) * 17) / (2 * Math.PI));
    list.forEach((s, i) => {
      const kin = kinOf(s);
      let [d, a] = [0, i * GOLDEN];
      if (i && here && i < family.length) [d, a] = [ring, -Math.PI / 2 + ((i - 1) * 2 * Math.PI) / Math.max(family.length - 1, 5)];
      else if (i && i < family.length) d = 9.5 * Math.sqrt(i);
      else if (i) d = SPACING * 1.15 * Math.sqrt(i) + (here ? 14 : family.length > 1 ? 10 : 0);
      const x = origin[0] + d * Math.cos(a);
      const y = origin[1] + d * Math.sin(a);
      at.set(s, [x, y]);
      if (kin) {
        cityGen = Math.min(cityGen, kin.gen);
        extent = Math.max(extent, d);
        if (kin.gen === 1) cluster[kin.side].push([x, y]);
      }
      if (!visible) return;
      const selected = s === scholar;
      const direct = kin?.gen === 1;
      const major = s.tier === 1;
      const late = filtered && !scholarInTime(s, time) ? 0.35 : 1;
      const alpha = !scholar || selected ? 1 : kin ? GEN_ALPHA[kin.gen] * late : FADED;
      const r = selected ? 5 : direct ? 4.2 : major && !scholar ? 3.5 : kin ? 3.2 : s.tier === 2 ? 2.6 : major ? 3 : 2.1;
      marks.push({
        target: { kind: 'scholar', id: s.id },
        x,
        y,
        r,
        style: selected ? 'selected' : kin ? (kin.side === 'up' ? 'teacher' : 'student') : major ? 'major' : 'minor',
        alpha,
        tip: { title: named(s.en, s.he, lang), notes: [[`${lifespan(s)} · `, ...named(s.cityEn, s.cityHe, lang)]] },
      });
      if (selected || (scholar && !kin)) return;
      if (kin) {
        names3.push({
          id: s.id,
          x,
          y,
          r: r + 1,
          ...names(shortName(s.en), s.he, lang),
          kind: direct ? 'major' : 'minor',
          strict: true,
          reach: size.w < 768 ? (direct ? 90 : undefined) : direct ? 190 : 60,
          away: home ? Math.atan2(y - home[1], x - home[0]) : undefined,
          alpha: direct ? Math.max(late, 0.5) : 0.65 * late,
        });
      } else if (major || k >= NAME_ZOOM[s.tier])
        labels.push({ id: s.id, x, y, r: 3, ...names(shortName(s.en), s.he, lang), kind: major ? 'major' : 'minor' });
    });
    if (!visible) continue;
    if (scholar && cityGen <= depth) {
      cityLabels.push({
        id: `city:${place.key}`,
        x: origin[0],
        y: origin[1],
        r: here ? 15 : extent + 5,
        ...names(shortName(place.en), place.he, lang),
        kind: 'city',
        strict: true,
        reach: cityGen <= 1 && size.w >= 768 ? 90 : undefined,
        alpha: cityGen <= 1 ? 0.75 : 0.5,
      });
    } else if (!scholar && k >= 2.4 && total >= 3) {
      cityLabels.push({
        id: `city:${place.key}`,
        x: origin[0],
        y: origin[1],
        r: SPACING * 1.15 * Math.sqrt(list.length) + 1,
        ...names(shortName(place.en), lang === 'he' ? place.he : null, lang, (n) => `${n} (${total})`),
        kind: 'minor',
      });
    }
  }

  const tier = (l: LabelRequest) => atlas.scholarById.get(l.id)!.tier;
  if (scholar && home) {
    const name = shortName(scholar.en);
    labels.length = 0;
    if (onScreen(home, size, 0))
      labels.push({
        id: `sel:${scholar.id}`,
        x: home[0],
        y: home[1],
        r: 15,
        ...names(name.toUpperCase(), scholar.he, lang),
        tail: lifespan(scholar, false),
        kind: 'selected',
        reach: 170,
        force: true,
      });
    const { teachersHe, studentsHe } = pronounsOf(scholar);
    const group = (side: Side, word: string, he: string, kind: LabelRequest['kind']) => {
      const seen = cluster[side].filter((p) => onScreen(p, size, 0));
      if (!seen.length) return;
      const xs = seen.map((p) => p[0]);
      const ys = seen.map((p) => p[1]);
      const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
      const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
      const spots: Spot[] = [];
      // Above the group, then below it, stepping outwards.
      for (const dy of [34, 50, 68, 88, 110])
        for (const dx of [0, 50, -50, 100, -100]) spots.push([cx + dx, top - dy, 'middle'], [cx + dx, bottom + dy + 6, 'middle']);
      const en = `${possessive(name)} ${word}`.toUpperCase();
      labels.push({ id: `group:${side}`, x: cx, y: (top + bottom) / 2, r: 0, ...(lang === 'he' ? { en: `${RLI}${he}${PDI}` } : { en, he: lang === 'both' ? he : undefined }), kind, strict: true, spots });
    };
    group('up', chain!.teachers.length > 1 ? 'teachers' : 'teacher', teachersHe, 'group-steel');
    group('down', chain!.students.length > 1 ? 'students' : 'student', studentsHe, 'group-brass');
    const gen = (l: LabelRequest) => chain!.kin.get(atlas.scholarById.get(l.id)!)!.gen;
    names3.sort((a, b) => gen(a) - gen(b) || tier(a) - tier(b));
    cityLabels.sort((a, b) => b.alpha! - a.alpha!);
    const direct = names3.filter((l) => gen(l) === 1);
    labels.push(...direct, ...cityLabels, ...names3.slice(direct.length));
  } else {
    labels.sort((a, b) => tier(a) - tier(b));
    const firstMinor = labels.findIndex((l) => l.kind === 'minor');
    labels.splice(firstMinor < 0 ? labels.length : firstMinor, 0, ...cityLabels);
  }

  const arcs: Arc[] = [];
  if (scholar && chain) {
    for (const { teacher: a, student: b, gen, side } of chain.links) {
      if (gen > depth) continue;
      const p = at.get(a);
      const q = at.get(b);
      if (!p || !q) continue;
      const base = arcPoints([a.lon, a.lat], [b.lon, b.lat]).map(cam.toScreen);
      const [p0, q0] = [base[0], base[base.length - 1]];
      // Shift each end from the city's point to the scholar's own dot.
      const pts = base.map(([x, y], i): Pt => {
        const t = i / (base.length - 1);
        return [x + (p[0] - p0[0]) * (1 - t) + (q[0] - q0[0]) * t, y + (p[1] - p0[1]) * (1 - t) + (q[1] - q0[1]) * t];
      });
      const when = centuryOf(learningYear(a, b));
      const late = filtered && !(scholarInTime(a, time) && scholarInTime(b, time));
      arcs.push({
        id: `${a.id}>${b.id}`,
        pts,
        trim: [a === scholar ? 15 : 7, b === scholar ? 16 : 8],
        color: side === 'up' ? 'steel' : 'brass',
        weight: late ? 'faint' : gen === 1 ? 'strong' : gen === 2 ? 'gen2' : 'gen3',
        tip: {
          title: [...named(shortName(a.en), a.he, lang), ' taught ', ...named(midSentence(shortName(b.en)), b.he, lang)],
          notes: [
            a.cityEn === b.cityEn
              ? ['In ', brief(shortName(a.cityEn), a.cityHe, lang), ` · ${when}`]
              : [brief(shortName(a.cityEn), a.cityHe, lang), ' → ', brief(shortName(b.cityEn), b.cityHe, lang), ` · ${when}`],
          ],
        },
        // Teachers lie upstream, students downstream: a click always leads away from the selected scholar.
        target: { kind: 'scholar', id: side === 'up' ? a.id : b.id },
      });
    }
  }
  // Draw prominent dots over minor ones.
  marks.sort((a, b) => a.alpha - b.alpha || a.r - b.r);
  return { marks, arcs, labels };
}

export function centerCount(atlas: Atlas, c: Center, time: TimeFilter): number {
  if (time.era) return Object.entries(c.eraCounts).reduce((n, [era, count]) => n + (inEra(era as Center['peakEra'], time) ? count : 0), 0);
  if (time.year === null) return c.totalScholars;
  return (atlas.membersByCenter.get(c.id) ?? []).filter((s) => scholarInTime(s, time)).length;
}

/** The centers a city sent learning to or received it from. */
export const linkedCenters = (atlas: Atlas, c: Center): Center[] => [
  ...new Set(
    atlas.migrations
      .filter((m) => m.fromCenterId === c.id || m.toCenterId === c.id)
      .map((m) => atlas.centerById.get(m.fromCenterId === c.id ? m.toCenterId : m.fromCenterId)!),
  ),
];

/** Circle area follows the number of scholars. */
const centerRadius = (n: number, grow: number) => Math.max(3, Math.min(42, 1.6 * Math.sqrt(n) * grow));
const ROOM_FOR_COUNT = 10;

function centerScene({ atlas, time, center, lang }: SceneInput, cam: Camera, k: number, size: Size): Scene {
  const marks: Mark[] = [];
  const labels: LabelRequest[] = [];
  const radius = new Map<string, number>();
  const list = center && !atlas.centers.includes(center) ? [...atlas.centers, center] : atlas.centers;
  const grow = Math.max(0.75, Math.min(1.4, k ** 0.25));
  const linked = new Set(center && linkedCenters(atlas, center));

  const rank = (c: Center) => (c === center ? 0 : linked.has(c) ? 1 : 2);
  const rows = list
    .map((c) => ({ c, n: centerCount(atlas, c, time) }))
    .filter(({ c, n }) => n > 0 || rank(c) < 2)
    .sort((a, b) => rank(a.c) - rank(b.c) || b.n - a.n);
  const quiet = linked.size > 0;
  for (const { c, n } of rows) {
    const [x, y] = cam.toScreen(project(c.lon, c.lat));
    const r = centerRadius(n, grow);
    radius.set(c.id, r);
    if (!onScreen([x, y], size)) continue;
    const on = c === center;
    const kin = linked.has(c);
    marks.push({
      target: { kind: 'center', id: c.id },
      x,
      y,
      r,
      style: on ? 'bubble-on' : 'bubble',
      alpha: !quiet || on || kin ? 1 : 0.5,
      count: r >= ROOM_FOR_COUNT ? n : undefined,
      tip: { title: named(c.en, c.he, lang), notes: [[`${plural(n, 'scholar')} documented in this atlas`]] },
    });
    labels.push({
      id: c.id,
      x,
      y,
      r,
      ...names(shortName(c.en), c.he, lang),
      kind: on ? 'selected' : kin || n >= 12 || k > 2 ? 'major' : 'minor',
      force: on,
      strict: !on && (quiet || n < 12),
      reach: on || kin ? r + 110 : n >= 12 && !quiet ? r + 60 : undefined,
      alpha: !quiet || on || kin ? 1 : 0.6,
    });
  }
  marks.sort((a, b) => b.r - a.r); // small circles stay clickable on top of large ones

  const moves: LabelRequest[] = [];
  const arcs = atlas.migrations
    .filter((m) => migrationInTime(m, time))
    .map((m): Arc => {
      const a = atlas.centerById.get(m.fromCenterId)!;
      const b = atlas.centerById.get(m.toCenterId)!;
      const on = a === center || b === center;
      const id = `${a.id}>${b.id}:${m.year}`;
      const pts = arcPoints([a.lon, a.lat], [b.lon, b.lat], 0.14).map(cam.toScreen);
      if (on) {
        // Beside the middle of whatever part of the line is in view.
        const seen = pts.filter((p) => onScreen(p, size, -30));
        const spots: Spot[] = [];
        for (const off of [9, 16, 26, 40])
          for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82]) {
            const p = seen[Math.round(t * (seen.length - 1))];
            if (p) spots.push([p[0] + off, p[1] + 5, 'start'], [p[0] - off, p[1] + 5, 'end'], [p[0], p[1] - off, 'middle'], [p[0], p[1] + off + 10, 'middle']);
          }
        const name = { id: `move:${id}`, en: `c. ${m.year} · ${MOVE_NAMES[id] ?? m.era}`, kind: 'move' as const, strict: true };
        const [p, q] = [pts[0], pts[pts.length - 1]];
        // A short hop has no room beside it, so its name stands off on a leader line, on the far side from the city.
        if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 70) {
          const far = b === center ? p : q;
          const near = b === center ? q : p;
          const [x, y] = pts[20];
          if (onScreen([x, y], size, 0)) moves.push({ ...name, x, y, r: 4, reach: 150, away: Math.atan2(far[1] - near[1], far[0] - near[0]) });
        } else if (seen.length > 6) moves.push({ ...name, x: 0, y: 0, r: 0, spots });
      }
      return {
        id,
        pts,
        trim: [(radius.get(a.id) ?? 2) + 3, (radius.get(b.id) ?? 2) + 4],
        color: 'brass',
        weight: on ? 'strong' : center ? 'faint' : 'normal',
        tip: {
          title: [brief(shortName(a.en), a.he, lang), ' → ', brief(shortName(b.en), b.he, lang), ` · c. ${m.year}`],
          notes: [[`${m.label.replace(/\.$/, '')}.`]],
        },
        target: { kind: 'center', id: (b === center ? a : b).id },
      };
    });
  // After the city itself and those it is tied to, before everything else.
  const lead = labels.filter((l) => l.kind === 'selected' || linked.has(atlas.centerById.get(l.id)!)).length;
  labels.splice(lead, 0, ...moves);
  return { marks, arcs, labels };
}

export const cityKey = (o: { lat: number; lon: number }) => `${o.lat},${o.lon}`;

const VERB: Record<string, string> = {
  targum: 'wrote this translation of',
  novellae: 'wrote these novellae on',
  glosses: 'wrote these glosses on',
  code: 'wrote this code, which draws on',
  midrash: 'wrote this midrash on',
  anthology: 'compiled this anthology on',
  digest: 'wrote this digest of',
};

/** The base work's author, unless the attribution is traditional, collective or missing. */
export const authorOf = (work: Work): string | null => (work.authorEn && !/^traditionally/i.test(work.authorEn) ? shortName(work.authorEn) : null);

function elapsed(base: number, year: number): string {
  if (base < 0) return ` about ${(Math.round((year - base - 1) / 50) * 50).toLocaleString('en-US')} years later`;
  const n = year - base;
  return n > 0 ? ` ${plural(n, 'year')} later` : n === 0 ? ' in the same year' : '';
}

/** "Abraham de Boton (…) wrote this commentary on Rambam's Mishneh Torah 405 years later." */
export function commentarySentence(work: Work, c: Commentary, lang: Lang): TipRun[] {
  const author = authorOf(work);
  const verb = VERB[c.relationship] ?? 'wrote this commentary on';
  const title: TipRun[] =
    lang === 'he' && work.heTitle
      ? [...(author ? [brief(author, work.authorHe, lang), "'s "] : []), { he: work.heTitle }]
      : [author ? `${possessive(midSentence(author))} ${work.title}` : theTitle(work.title)];
  const tail = `${elapsed(work.year, c.year)}.`;
  if (c.authorEn) return [...named(shortName(c.authorEn), c.authorHe, lang), ` ${verb} `, ...title, tail];
  return ['This work on ', ...title, ` was written${tail}`];
}

/** Tooltip for everything written on a base work in one city. */
function commentaryTip(work: Work, list: Commentary[], chosen: string | null, filtered: boolean, lang: Lang): Tip {
  const c = list[0];
  const city = brief(shortName(c.cityEn), c.cityHe, lang);
  const only = list.length === 1 ? c : list.find((x) => x.workId === chosen);
  if (only)
    return {
      title: [brief(only.title, only.heTitle, lang), ' · ', city, `, ${formatYear(only.year).replace(' CE', '')}`],
      notes: [commentarySentence(work, only, lang)],
    };
  const MAX = 3;
  return {
    title: [city, ` · ${list.length} commentaries — click to ${filtered ? 'show all cities' : 'filter'}`],
    notes: [
      ...list.slice(0, MAX).map((x): TipRun[] => [
        brief(x.title, x.heTitle, lang),
        ', ',
        ...(x.authorEn ? [brief(shortName(x.authorEn), x.authorHe, lang), ', '] : []),
        String(x.year),
      ]),
      ...(list.length > MAX ? [[`and ${list.length - MAX} more`]] : []),
    ],
  };
}

function commentaryScene({ atlas, time, work, hover, pinned, filter, century, lang }: SceneInput, cam: Camera, _k: number, size: Size): Scene {
  if (!work) return { marks: [], arcs: [], labels: [] };
  const marks: Mark[] = [];
  const labels: LabelRequest[] = [];
  const list = (atlas.commentaries[work.id] ?? []).filter((c) => commentaryInTime(c, time)).sort((a, b) => a.year - b.year);
  const byCity = rollup(list, (v) => v, cityKey) as Map<string, Commentary[]>;
  // Pointing at a line must not rearrange the labels, so only a chosen city jumps the queue.
  const first = filter.city ?? pinned?.city;
  const cities = [...byCity].sort((a, b) => Number(b[0] === first) - Number(a[0] === first) || b[1].length - a[1].length);

  // A century pointed at in the histogram, or else the chosen one, lights up its cities.
  const lens = century ?? filter.century;
  const lit = (key: string, entries: Commentary[]) => {
    if (lens !== null && !entries.some((c) => centuryStart(c.year) === lens)) return false;
    return century !== null || filter.city === null || filter.city === key;
  };
  const narrowed = lens !== null || filter.city !== null;
  const focused = narrowed || cities.some(([key]) => key === pinned?.city || key === hover?.city);

  const origin = cityKey(work);
  const [ox, oy] = cam.toScreen(project(work.lon, work.lat));
  const author = authorOf(work);
  labels.push({
    id: 'origin',
    x: ox,
    y: oy,
    r: 18,
    ...names(work.title, work.heTitle, lang),
    sub: [
      lang === 'he' && work.authorHe ? RLI + work.authorHe + PDI : (author ?? (work.authorEn || null)),
      formatYear(work.year).replace(' CE', ''),
      lang === 'he' && work.cityHe ? RLI + work.cityHe + PDI : shortName(work.cityEn),
    ]
      .filter(Boolean)
      .join(' · '),
    kind: 'book',
    reach: 150,
    force: onScreen([ox, oy], size, 0),
  });

  const arcs: Arc[] = [];
  for (const [key, entries] of cities) {
    if (key === origin) continue;
    const c = entries[0];
    const bright = lit(key, entries);
    const hot = key === hover?.city || (century !== null && bright);
    const on = key === pinned?.city || (narrowed && bright);
    const r = 3 + Math.sqrt(entries.length) * 1.1;
    const chosen = hover?.city === key && hover.workId ? hover.workId : pinned?.city === key ? pinned.workId : null;
    const tip = commentaryTip(work, entries, chosen, filter.city === key, lang);
    const [x, y] = cam.toScreen(project(c.lon, c.lat));
    const dim = narrowed && !bright && !hot;
    if (onScreen([x, y], size)) {
      marks.push({ target: { kind: 'city', id: key }, x, y, r, style: hot || on ? 'node-on' : 'node', tip, alpha: dim ? 0.4 : 1 });
      labels.push({
        id: key,
        x,
        y,
        r,
        ...names(shortName(c.cityEn), c.cityHe, lang, (n) => `${n} · ${entries.length}`),
        kind: entries.length > 1 || key === first ? 'major' : 'minor',
        strict: true,
        reach: entries.length > 1 ? 104 : 80,
        away: Math.atan2(y - oy, x - ox),
        alpha: dim ? 0.45 : 1,
      });
    }
    // While the timeline moves, lines of the last fifty years stand out.
    const fresh = time.year !== null && time.upto && entries.some((e) => e.year > time.year! - 50);
    arcs.push({
      id: key,
      pts: arcPoints([work.lon, work.lat], [c.lon, c.lat], 0.12).map(cam.toScreen),
      trim: [20, r + 3],
      color: 'steel',
      weight: hot ? 'hot' : on ? 'on' : focused ? 'faint' : fresh ? 'strong' : 'normal',
      tip,
      target: { kind: 'city', id: key },
    });
  }
  const local = byCity.get(origin);
  marks.push({
    target: { kind: 'city', id: origin },
    x: ox,
    y: oy,
    r: 6,
    style: 'book',
    alpha: 1,
    tip: {
      title: named(work.title, work.heTitle, lang),
      notes: [
        [
          ...(work.authorEn ? [...named(work.authorEn, work.authorHe, lang), ' · '] : []),
          `${formatYear(work.year)} · `,
          brief(shortName(work.cityEn), work.cityHe, lang),
        ],
        ...(local ? [[`${plural(local.length, 'commentary', 'commentaries')} also written here — click to ${filter.city === origin ? 'show all cities' : 'filter'}`]] : []),
      ],
    },
  });
  return { marks, arcs, labels };
}

export function buildScene(input: SceneInput, cam: Camera, k: number, size: Size): Scene {
  const build = { scholars: scholarScene, centers: centerScene, commentaries: commentaryScene }[input.mode];
  const scene = build(input, cam, k, size);
  const order = { faint: 0, gen3: 1, gen2: 2, normal: 3, strong: 4, on: 5, hot: 6 };
  scene.arcs.sort((a, b) => order[a.weight] - order[b.weight]);
  return scene;
}
