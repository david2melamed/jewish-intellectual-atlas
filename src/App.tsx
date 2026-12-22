import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AtlasMap, { type MapHandle } from './components/AtlasMap';
import CenterCard from './components/CenterCard';
import Headline from './components/Headline';
import CommentaryPanel, { WorkSelector } from './components/CommentaryPanel';
import Legend from './components/Legend';
import { LangContext } from './components/Name';
import ScholarCard from './components/ScholarCard';
import TimelineBar from './components/TimelineBar';
import TopBar from './components/TopBar';
import { loadAtlas } from './lib/data';
import type { Pt } from './lib/geo';
import { chainOf, cityKey, kinWithin, linkedCenters, MAX_DEPTH, NO_FILTER, type Filter, type Focus, type Target } from './lib/scene';
import { buildIndex, search, type SearchHit } from './lib/search';
import { commentaryInTime, YEAR_MAX, YEAR_MIN } from './lib/time';
import type { Atlas, Center, Commentary, Era, Lang, Mode, Scholar, TimeFilter } from './types';

const MODES: Mode[] = ['centers', 'scholars', 'commentaries'];
const DEFAULT_SCHOLAR = 'rashi';
const DEFAULT_WORK = 'mishneh-torah';
const YEARS_PER_SECOND = 20;

/** The open mode and what is selected in it. Mirrored in the URL as #mode/id. */
interface Route {
  mode: Mode;
  id: string | null;
}

const toHash = ({ mode, id }: Route) => `#${mode}${id ? `/${encodeURIComponent(id)}` : ''}`;

function readRoute(atlas: Atlas): Route | null {
  const [mode, raw] = location.hash.slice(1).split('/');
  if (!MODES.includes(mode as Mode)) return null;
  let id: string | null = null;
  try {
    id = raw ? decodeURIComponent(raw) : null;
  } catch {
    /* malformed link: open the mode with nothing selected */
  }
  const known = { centers: atlas.centerById, scholars: atlas.scholarById, commentaries: atlas.workById }[mode as Mode];
  return { mode: mode as Mode, id: id && known.has(id) ? id : null };
}

const LANG_KEY = 'atlas-lang';
function storedLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'he') return saved;
  } catch {
    /* storage is blocked: use the default */
  }
  return 'both';
}

const NARROW = '(max-width: 767px)';
function useNarrow() {
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches);
  useEffect(() => {
    const query = matchMedia(NARROW);
    const update = () => setNarrow(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return narrow;
}

export default function App() {
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadAtlas().then(setAtlas, (error: unknown) => {
      console.error(error);
      setFailed(true);
    });
  }, []);
  if (atlas) return <Explorer atlas={atlas} />;
  return (
    <div className="loading" role="status">
      <p>The Jewish Intellectual Atlas</p>
      <span>{failed ? 'The atlas data could not be loaded. Please refresh the page.' : 'Unrolling the map…'}</span>
    </div>
  );
}

function Explorer({ atlas }: { atlas: Atlas }) {
  const map = useRef<MapHandle>(null);
  const narrow = useNarrow();
  const [route, setRoute] = useState<Route>(() => readRoute(atlas) ?? { mode: 'scholars', id: DEFAULT_SCHOLAR });
  const [moment, setMoment] = useState<{ era: Era | null; year: number | null }>({ era: null, year: null });
  /** "Up to this time" or only "at this time", remembered for each mode. Books gather their commentaries over time. */
  const [scope, setScope] = useState<Record<Mode, boolean>>({ centers: false, scholars: false, commentaries: true });
  const [lang, setLang] = useState<Lang>(storedLang);
  const [depth, setDepth] = useState(1);
  const [trail, setTrail] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [century, setCentury] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState<Focus | null>(null);
  const [pinned, setPinned] = useState<Focus | null>(null);
  /** Last selection per mode, restored when its tab is reopened. */
  const memory = useRef<Record<Mode, string | null>>({ centers: null, scholars: DEFAULT_SCHOLAR, commentaries: DEFAULT_WORK });

  const { mode, id } = route;
  const scholar = mode === 'scholars' && id ? (atlas.scholarById.get(id) ?? null) : null;
  const center = mode === 'centers' && id ? (atlas.centerById.get(id) ?? null) : null;
  const work = mode === 'commentaries' && id ? (atlas.workById.get(id) ?? null) : null;

  const time = useMemo((): TimeFilter => ({ ...moment, upto: scope[mode] }), [moment, scope, mode]);
  const generations = scholar ? chainOf(atlas, scholar).depth : 0;
  const drawn = Math.max(1, Math.min(depth, generations));

  // ---- navigation ------------------------------------------------------
  const pendingMove = useRef<(() => void) | null>(null);
  /** Frame the selection once the new card (and so the map's insets) is in place. */
  const frame = useCallback(
    (r: Route & { depth?: number }) => {
      pendingMove.current = () => {
        const m = map.current;
        if (!m || !r.id) return;
        if (r.mode === 'scholars') {
          const s = atlas.scholarById.get(r.id)!;
          const chain = chainOf(atlas, s);
          const kin = kinWithin(chain, Math.max(1, Math.min(r.depth ?? 1, chain.depth)));
          const points = [s, ...kin].map((p): Pt => [p.lon, p.lat]);
          if (kin.length) m.fit(points, [s.lon, s.lat], [(r.depth ?? 1) > 1 ? 0.6 : 1, 6], [120, 80]);
          else m.flyTo(s.lon, s.lat, Math.max(m.scale(), 3));
        } else if (r.mode === 'centers') {
          const c = atlas.centerById.get(r.id)!;
          // Keep both ends of its migrations in view, but do not cross an ocean for them.
          const points = [c, ...linkedCenters(atlas, c).filter((o) => Math.abs(o.lon - c.lon) < 50)].map((p): Pt => [p.lon, p.lat]);
          if (points.length > 1) m.fit(points, [c.lon, c.lat], [0.9, 3.4], [70, 56]);
          else m.flyTo(c.lon, c.lat, Math.max(m.scale(), 2.6));
        } else {
          const w = atlas.workById.get(r.id)!;
          // Frame the Old World reach; the Americas are a drag away.
          const points = (atlas.commentaries[w.id] ?? []).filter((c) => c.lon > -15 && c.lon < 55).map((c): Pt => [c.lon, c.lat]);
          m.fit([[w.lon, w.lat], ...points], [w.lon, w.lat], [0.35, 2.5], [92, 48]);
        }
      };
    },
    [atlas],
  );
  useEffect(() => {
    pendingMove.current?.();
    pendingMove.current = null;
  }, [route, depth]);

  const depthNow = useRef(depth);
  depthNow.current = depth;
  const apply = useCallback((next: Route, visited: string[] | ((t: string[]) => string[]) = []) => {
    memory.current[next.mode] = next.id;
    setTrail(visited);
    setFilter(NO_FILTER);
    setCentury(null);
    setPinned(null);
    setHover(null);
    setRoute(next);
  }, []);
  const navigate = useCallback(
    (next: Route, move = true, visited: string[] = []) => {
      if (toHash(next) !== location.hash) history.pushState(null, '', toHash(next));
      if (move) frame({ ...next, depth: depthNow.current });
      apply(next, visited);
    },
    [apply, frame],
  );

  useEffect(() => {
    const initial = readRoute(atlas);
    if (initial?.id) {
      frame(initial);
      apply(initial);
    }
    const onPop = () => {
      const next = readRoute(atlas) ?? { mode: 'scholars' as const, id: DEFAULT_SCHOLAR };
      frame({ ...next, depth: depthNow.current });
      // Stepping back in the browser also steps back along the trail.
      apply(next, (t) => (next.mode === 'scholars' && next.id && t.includes(next.id) ? t.slice(0, t.indexOf(next.id)) : []));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [atlas, apply, frame]);

  /** Following a teacher or student from one scholar to the next leaves a trail back. */
  const openScholar = useCallback(
    (sid: string) => {
      const from = mode === 'scholars' && id && id !== sid ? [...trail, id] : [];
      navigate({ mode: 'scholars', id: sid }, true, from.includes(sid) ? from.slice(0, from.indexOf(sid)) : from);
    },
    [navigate, mode, id, trail],
  );
  const goBack = useCallback(
    (steps: number) => {
      const at = trail.length - steps;
      if (at >= 0) navigate({ mode: 'scholars', id: trail[at] }, true, trail.slice(0, at));
    },
    [navigate, trail],
  );
  const openCenter = useCallback((cid: string) => navigate({ mode: 'centers', id: cid }), [navigate]);
  const openWork = useCallback((wid: string) => navigate({ mode: 'commentaries', id: wid }), [navigate]);
  const showScholarsOf = useCallback(
    (c: Center) => {
      navigate({ mode: 'scholars', id: null }, false);
      pendingMove.current = () => map.current?.flyTo(c.lon, c.lat, 7);
    },
    [navigate],
  );
  const changeDepth = (next: number) => {
    setDepth(next);
    if (id) frame({ mode, id, depth: next });
  };
  const close = useCallback(() => navigate({ mode, id: null }, false), [navigate, mode]);
  const changeMode = (next: Mode) => {
    if (next === mode) return;
    setPlaying(false);
    navigate({ mode: next, id: memory.current[next] ?? (next === 'commentaries' ? DEFAULT_WORK : null) }, next === 'commentaries');
  };

  const pick = (picked: Target | null) => {
    if (!picked) {
      setPinned(null);
      if (filter.city) setFilter({ ...filter, city: null });
      return;
    }
    const { kind, id: target } = picked;
    if (kind === 'scholar') return openScholar(target);
    if (kind === 'center') return openCenter(target);
    // A city narrows the list to what was written there; a second click widens it again.
    const here = (atlas.commentaries[work!.id] ?? []).filter((c) => cityKey(c) === target && commentaryInTime(c, time));
    const again = filter.city === target || !here.length;
    setFilter({ century: null, city: again ? null : target });
    setPinned(again ? null : { city: target, workId: here.length === 1 ? here[0].workId : null });
  };
  const changeFilter = useCallback((next: Filter) => {
    setFilter(next);
    if (!next.city) setPinned(null);
  }, []);

  // ---- search ----------------------------------------------------------
  const index = useMemo(() => buildIndex(atlas), [atlas]);
  const find = useCallback((q: string) => search(index, q), [index]);
  const openHit = (hit: SearchHit) => (hit.kind === 'scholar' ? openScholar : hit.kind === 'city' ? openCenter : openWork)(hit.id);

  // ---- time ------------------------------------------------------------
  useEffect(() => {
    if (!playing) return;
    let handle = 0;
    let previous = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      carry += ((now - previous) / 1000) * YEARS_PER_SECOND;
      previous = now;
      const years = Math.min(Math.floor(carry), 5); // no leaps after a background tab
      if (years > 0) {
        carry = Math.min(carry - years, 1);
        setMoment((t) => ({ era: null, year: Math.min((t.year ?? YEAR_MIN) + years, YEAR_MAX) }));
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [playing]);
  useEffect(() => {
    if (moment.year === YEAR_MAX) setPlaying(false);
  }, [moment.year]);

  const togglePlay = useCallback(() => {
    if (!playing) {
      // A book's story starts when it was written, and its commentaries then gather up to today.
      const start = mode === 'commentaries' && work ? Math.max(YEAR_MIN, Math.min(work.year, YEAR_MAX - 1)) : YEAR_MIN;
      if (mode === 'commentaries') setScope((s) => ({ ...s, commentaries: true }));
      setMoment(({ year }) => ({ era: null, year: year === null || year >= YEAR_MAX || year < start ? start : year }));
    }
    setPlaying(!playing);
  }, [playing, mode, work]);
  const setYear = useCallback((year: number) => {
    setPlaying(false);
    setMoment({ era: null, year });
  }, []);
  const setEra = useCallback((era: Era | null) => {
    setPlaying(false);
    setMoment({ era, year: null });
  }, []);
  const changeScope = useCallback(
    (upto: boolean) => {
      setScope((s) => ({ ...s, [mode]: upto }));
      // With no time chosen yet, start from one that suits what is open.
      const here = scholar?.flourished ?? (work ? Math.max(work.year + 200, 1200) : 1150);
      setMoment((m) => (m.era || m.year !== null ? m : { era: null, year: Math.max(YEAR_MIN, Math.min(YEAR_MAX, here)) }));
    },
    [mode, scholar, work],
  );
  const activity = useMemo(
    () =>
      work
        ? (atlas.commentaries[work.id] ?? []).map((c) => c.year)
        : ((center && atlas.membersByCenter.get(center.id)) ?? atlas.scholars).map((s) => s.flourished),
    [atlas, work, center],
  );
  const changeLang = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      /* the choice just lasts for this visit */
    }
  };

  const selectCommentary = useCallback(
    (c: Commentary) => {
      const again = pinned?.workId === c.workId;
      setPinned(again ? null : { city: cityKey(c), workId: c.workId });
      const base = work && atlas.workById.get(work.id);
      // Keep both ends of the line in sight.
      if (!again && base) map.current?.ensure([[base.lon, base.lat], [c.lon, c.lat]], [0.3, 2.5]);
    },
    [atlas, work, pinned],
  );

  const hasCard = Boolean(scholar || center || work);
  const insets = useMemo(
    () => (narrow ? { top: 0, right: 84, bottom: hasCard ? Math.round(innerHeight * (mode === 'commentaries' ? 0.36 : 0.44)) : 0, left: 0 } : { top: 0, right: hasCard ? 390 : 0, bottom: 0, left: 0 }),
    [narrow, hasCard, mode],
  );
  const visited = useMemo(() => trail.map((t): Scholar => atlas.scholarById.get(t)!), [atlas, trail]);

  return (
    <LangContext value={lang}>
    <div className="app">
      <TopBar mode={mode} onMode={changeMode} lang={lang} onLang={changeLang} find={find} onHit={openHit} />
      <main>
        <AtlasMap
          ref={map}
          atlas={atlas}
          mode={mode}
          time={time}
          lang={lang}
          scholar={scholar}
          depth={drawn}
          center={center}
          work={work}
          hover={hover}
          pinned={pinned}
          filter={filter}
          century={century}
          insets={insets}
          onPick={pick}
          onHover={setHover}
        >
          <Legend mode={mode} scholar={scholar} depth={drawn} work={work} />
        </AtlasMap>
        <div className="lead">
          <Headline atlas={atlas} mode={mode} scholar={scholar} center={center} work={work} />
          {scholar && generations > 0 && (
            <div className="depth" role="group" aria-label="Generations shown" data-solid>
              <span>Show:</span>
              {Array.from({ length: MAX_DEPTH }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" aria-pressed={n === drawn} disabled={n > generations} title={n > generations ? 'No earlier or later generations are recorded' : undefined} onClick={() => changeDepth(n)}>
                  {n} generation{n > 1 && 's'}
                </button>
              ))}
            </div>
          )}
          {mode === 'commentaries' && <WorkSelector atlas={atlas} workId={id} onWork={openWork} />}
        </div>
        {scholar && (
          <ScholarCard atlas={atlas} scholar={scholar} trail={visited} onBack={goBack} onScholar={openScholar} onCenter={openCenter} onWork={openWork} onClose={close} />
        )}
        {center && <CenterCard atlas={atlas} center={center} onScholar={openScholar} onCenter={openCenter} onScholars={showScholarsOf} onWork={openWork} onClose={close} />}
        {work && (
          <CommentaryPanel
            atlas={atlas}
            work={work}
            time={time}
            hover={hover}
            pinned={pinned}
            filter={filter}
            onFilter={changeFilter}
            onCentury={setCentury}
            onCenter={openCenter}
            onHover={setHover}
            onSelect={selectCommentary}
            onScholar={openScholar}
            onClose={close}
          />
        )}
        <p className="credit">Data: Sefaria · Wikidata · Wikipedia (CC BY-SA) · Natural Earth</p>
      </main>
      <TimelineBar time={time} playing={playing} years={activity} what={mode === 'commentaries' ? 'commentaries' : 'scholars'} onScope={changeScope} onPlay={togglePlay} onYear={setYear} onEra={setEra} />
    </div>
    </LangContext>
  );
}
