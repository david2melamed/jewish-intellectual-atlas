import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { MOVE_NAMES } from '../../src/lib/curated';
import { assemble, placeIdOf } from '../../src/lib/data';
import { FIGURES } from '../../src/lib/names';
import { buildIndex, search } from '../../src/lib/search';
import { ERAS } from '../../src/lib/time';
import { MAX_COMMENTARY_ARCS } from '../../src/map/budgets';
import { camera, LINE_PAD, project, viewFitting } from '../../src/map/geo';
import { chainOf, selectScene, type SceneInput } from '../../src/map/scene';
import { INITIAL_STATE, normalizeAtlas, ownLens, reduce } from '../../src/state/reducer';
import { selectCameraTarget, selectEntity } from '../../src/state/selectors';
import type { AppAction, AppState, Selection } from '../../src/state/types';
import { parseUrl, serialize } from '../../src/state/url';
import { BEATS, revealedAt, visibleRange } from '../../src/story/beats';
import { STATS } from '../../src/story/stats';
import type { AtlasCore } from '../../src/types';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../public/data/${f}.json`, import.meta.url), 'utf8'));
const { centers, migrations } = read('centers');
const core: AtlasCore = { world: null as never, centers, migrations };
const edges = read('edges');
const atlas = assemble(core, read('scholars'), edges, read('works'), read('commentaries'));
const parse = (url: string) => parseUrl(new URL(url, 'http://x').search, new URL(url, 'http://x').hash);

test.describe('Data', () => {
  test('the numbers in the copy are the numbers in the files', () => {
    expect({
      scholars: atlas.scholars.length,
      cities: new Set(atlas.scholars.map((s) => s.cityEn)).size,
      centers: centers.length,
      regions: new Set(atlas.centers.map((c) => c.region)).size,
      migrations: migrations.length,
      links: edges.length,
      linkedScholars: new Set(edges.flatMap((e: { from: string; to: string }) => [e.from, e.to])).size,
      works: atlas.works.length,
      commentaries: Object.values(atlas.commentaries).flat().length,
      baseTexts: Object.keys(atlas.commentaries).length,
    }).toEqual(STATS);
  });

  test('every scholar has a place that opens, near where they are drawn', () => {
    for (const s of atlas.scholars) {
      const c = atlas.centerById.get(placeIdOf(s));
      expect(c, s.id).toBeTruthy();
      expect(Math.abs(c!.lon - s.lon), `${s.id} in ${s.cityEn}`).toBeLessThan(2);
    }
    expect(atlas.centerById.get('city:43,-75')?.totalScholars).toBe(11);
  });

  test('beats tell all 55 migrations once: 0, 10, 26, 45, 55', () => {
    expect(BEATS.map((b) => b.to)).toEqual([0, 10, 26, 45, 55]);
    expect(BEATS.slice(1).every((b, i) => b.from === BEATS[i].to)).toBe(true);
    expect(([0, 1, 2, 3, 4] as const).map((b) => revealedAt(b, 0.85))).toEqual([0, 10, 26, 45, 55]);
    for (const m of atlas.migrations) expect(MOVE_NAMES[`${m.fromCenterId}>${m.toCenterId}:${m.year}`]).toBeTruthy();
    for (let r = 0; r <= 55; r++) for (const b of [0, 1, 2, 3, 4] as const) {
      const [from, to] = visibleRange(b, r, 8);
      expect(to - from).toBeLessThanOrEqual(8);
    }
  });

  test('search ranks a name first in either language', () => {
    const index = buildIndex(atlas);
    for (const q of ['Rashi', 'רש״י']) expect(search(index, q)[0]).toMatchObject({ kind: 'scholar', id: 'rashi' });
    for (const q of ['Maimonides', 'רמב״ם']) expect(search(index, q)[0]).toMatchObject({ kind: 'scholar', id: 'rambam' });
  });
});

const base: SceneInput = { core, atlas, story: null, reduced: false, entity: null, lens: 'none', time: { kind: 'all' }, generation: 1, language: 'en', filter: { city: null, century: null } };
const sceneOf = (selection: Selection, over: Partial<SceneInput> = {}) => selectScene({ ...base, entity: selectEntity(atlas, selection), lens: ownLens(selection), ...over }, 1);

test.describe('Scenes', () => {
  test('direct lineage: 7, 3, 7, 10 and 11 lines', () => {
    expect(FIGURES.map((f) => sceneOf({ kind: 'scholar', id: f.id }).arcs.length)).toEqual([7, 3, 7, 10, 11]);
  });
  test('migrations by era: 4, 4, 4, 14, 19 and 10', () => {
    expect(ERAS.map((e) => selectScene({ ...base, lens: 'migrations', time: { kind: 'era', era: e.id } }, 1).arcs.length)).toEqual([4, 4, 4, 14, 19, 10]);
  });
  test('budgets hold for every center, book and scholar', () => {
    for (const c of atlas.centers) expect(sceneOf({ kind: 'center', id: c.id }).arcs.length).toBeLessThanOrEqual(7);
    for (const id of Object.keys(atlas.commentaries)) expect(sceneOf({ kind: 'work', id }).arcs.length).toBeLessThanOrEqual(MAX_COMMENTARY_ARCS);
    for (const [g, max] of [[1, 31], [2, 76], [3, 144]]) expect(Math.max(...atlas.scholars.map((s) => chainOf(atlas, s).links.filter((l) => l.gen <= g).length))).toBeLessThanOrEqual(max);
  });
  test('place names on the map carry no counts, at any zoom', () => {
    const books = Object.keys(atlas.commentaries).map((id) => sceneOf({ kind: 'work', id }));
    const scenes = [...([0, 1, 2, 3] as const).map((tier) => selectScene({ ...base }, tier)), ...books];
    const names = scenes.flatMap((s) => s.labels).filter((l) => /^(center|place|city):/.test(l.id)).map((l) => l.name.text);
    expect(names.length).toBeGreaterThan(1000);
    expect(names.filter((n) => /\d$/.test(n))).toEqual([]);
  });
  test('the camera holds every migration of every center, clear of the panels', () => {
    for (const [w, h, inset] of [
      [1440, 900, { top: 84, right: 416, bottom: 72, left: 24 }],
      [1280, 800, { top: 84, right: 416, bottom: 72, left: 24 }],
      [390, 844, { top: 108, right: 0, bottom: 422, left: 0 }],
    ] as const)
      for (const c of atlas.centers) {
        const state: AppState = { ...INITIAL_STATE, act: 'atlas', atlas: normalizeAtlas({ ...INITIAL_STATE.atlas, selection: { kind: 'center', id: c.id }, drawer: 'half' }) };
        const t = selectCameraTarget(core, atlas, state, { kind: 'center', center: c })!;
        if (!t.lines!.length) continue;
        const view = viewFitting([project(c.lon, c.lat), ...t.lines!.flat()], project(...t.focus), t.scale, { w, h }, inset, [LINE_PAD, LINE_PAD]);
        expect(view.k).toBeGreaterThanOrEqual(t.scale[0]);
        expect(view.k).toBeLessThanOrEqual(t.scale[1]);
        const seen = t.lines!.flat().map(camera(view, { w, h }).toScreen);
        const least = Math.min(...seen.map(([x, y]) => Math.min(x - inset.left, w - inset.right - x, y - inset.top, h - inset.bottom - y)));
        expect(least, `${c.id} at ${w}px`).toBeGreaterThanOrEqual(LINE_PAD - 1);
      }
  });
  test('the same input gives back the same scene', () => {
    expect(selectScene(base, 1)).toBe(selectScene(base, 1));
  });
});

test.describe('URL and state', () => {
  const states = (s: Selection | null): AppState[] =>
    (['en', 'he'] as const).flatMap((language) =>
      [{ kind: 'all' as const }, { kind: 'era' as const, era: 'Rishonim' as const }, { kind: 'year' as const, year: -80 }].flatMap((time) =>
        ([1, 2, 3] as const).flatMap((generation) =>
          (['none', ownLens(s), 'migrations'] as const).map((lens) => ({
            ...INITIAL_STATE,
            act: 'atlas' as const,
            atlas: normalizeAtlas({ ...INITIAL_STATE.atlas, selection: s, drawer: s ? 'half' : 'closed', language, time, generation, lens }),
          })),
        ),
      ),
    );

  test('every entry survives the round trip through its address', () => {
    const all: Selection[] = [
      ...atlas.scholars.map((s) => ({ kind: 'scholar' as const, id: s.id })),
      ...[...atlas.centerById.keys()].map((id) => ({ kind: 'center' as const, id })),
      ...atlas.works.map((w) => ({ kind: 'work' as const, id: w.id })),
    ];
    for (const s of all) {
      const url = serialize({ ...INITIAL_STATE, act: 'atlas', atlas: normalizeAtlas({ ...INITIAL_STATE.atlas, selection: s, lens: ownLens(s) }) });
      expect(url.startsWith('/?view=atlas&sel=')).toBe(true);
      const back = parse(url).state;
      if (back.atlas.selection?.id !== s.id || back.atlas.selection.kind !== s.kind || serialize(back) !== url) throw new Error(`${url} came back as ${serialize(back)}`);
    }
    for (const s of [null, all[0], { kind: 'center' as const, id: 'city:43,-75' }, { kind: 'work' as const, id: 'mishneh-torah' }])
      for (const state of states(s)) expect(parse(serialize(state)).state).toEqual(state);
  });

  test('order, defaults, legacy links and bad values', () => {
    const tidy = (url: string) => serialize(parse(url).state);
    expect(tidy('/?lang=he&gen=2&sel=scholar:rashi&view=atlas&x=1')).toBe('/?view=atlas&sel=scholar:rashi&gen=2&lang=he');
    expect(tidy('/?view=atlas&sel=scholar%3Arashi&gen=1&lang=en&lens=lineage')).toBe('/?view=atlas&sel=scholar:rashi');
    expect(tidy('/?view=atlas&sel=center:city:43,-75')).toBe('/?view=atlas&sel=center:city:43,-75');
    expect(tidy('/?sel=work:baal-shem-tov')).toBe('/?view=atlas&sel=work:baal-shem-tov');
    expect(tidy('/?view=nonsense')).toBe('/');
    expect(tidy('/?view=atlas&era=Nope&year=99999&gen=7&lens=zz&lang=fr')).toBe('/?view=atlas');
    expect(tidy('/?view=atlas&era=Geonim&year=900')).toBe('/?view=atlas&era=Geonim');
    expect(tidy('/#scholars/rashi')).toBe('/?view=atlas&sel=scholar:rashi');
    expect(tidy('/#centers/vilna')).toBe('/?view=atlas&sel=center:vilna');
    expect(tidy('/#commentaries/mishneh-torah')).toBe('/?view=atlas&sel=work:mishneh-torah');
    expect(tidy('/#centers')).toBe('/?view=atlas');
    expect(parse('/?view=atlas&sel=rubbish').invalid).toBe(true);
  });

  test('invariants hold over long random runs', () => {
    let seed = 7;
    const pick = <T,>(list: readonly T[]): T => list[(seed = (seed * 48271) % 2147483647) % list.length];
    const sel = (): Selection => pick([{ kind: 'scholar', id: 'rashi' }, { kind: 'center', id: 'vilna' }, { kind: 'work', id: 'torah' }] as Selection[]);
    let s = INITIAL_STATE;
    for (let i = 0; i < 20_000; i++) {
      const action = pick<() => AppAction>([
        () => ({ type: 'act/enterAtlas' }), () => ({ type: 'act/enterStory' }), () => ({ type: 'atlas/select', selection: sel() }), () => ({ type: 'atlas/clear' }),
        () => ({ type: 'atlas/setLens', lens: pick(['none', 'lineage', 'migrations', 'commentaries']) }),
        () => ({ type: 'atlas/setTime', time: pick([{ kind: 'all' }, { kind: 'era', era: 'Geonim' }, { kind: 'year', year: 900 }] as const) }),
        () => ({ type: 'atlas/setGeneration', generation: pick([1, 2, 3] as const) }), () => ({ type: 'atlas/setLanguage', language: pick(['en', 'he'] as const) }),
        () => ({ type: 'atlas/setDrawer', drawer: pick(['peek', 'half', 'full'] as const) }), () => ({ type: 'atlas/setCommentaryFilter', filter: { city: null, century: pick([null, 1500]) } }),
      ])();
      const before = s;
      s = reduce(s, action);
      const a = s.atlas;
      // Plain checks: `expect` is too slow to call a hundred thousand times.
      const broken = [
        (a.drawer === 'closed') !== (a.selection === null) && 'drawer follows selection',
        !a.selection && a.lens !== 'none' && (a.lens !== 'migrations' || a.time.kind !== 'era') && 'overview needs an era',
        a.selection && a.lens !== 'none' && a.lens !== ownLens(a.selection) && 'lens fits the selection',
        reduce(s, { type: 'route/restore', state: structuredClone(s) }) !== s && 'no change, same object',
        action.type === 'atlas/select' && before.atlas.selection?.kind !== a.selection?.kind && (a.generation !== 1 || a.time.kind !== 'all' || a.language !== before.atlas.language) && 'a new selection starts afresh',
      ].filter(Boolean);
      if (broken.length) throw new Error(`${broken.join(', ')} after ${JSON.stringify(action)}`);
    }
  });
});
