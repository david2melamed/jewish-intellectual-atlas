import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import AtlasAct from './atlas/AtlasAct';
import { LanguageContext } from './atlas/names';
import { sheetHeight } from './drawer/BottomSheet';
import { loadAtlas, loadCore } from './lib/data';
import AtlasMap, { type MapHandle } from './map/AtlasMap';
import { NARROW } from './map/budgets';
import type { Insets } from './map/geo';
import type { SceneInput, Target } from './map/scene';
import { reduce } from './state/reducer';
import { selectCameraTarget, selectEntity } from './state/selectors';
import type { AppAction, AppState, BeatIndex, Selection } from './state/types';
import { historyMode, parseUrl, serialize } from './state/url';
import StoryAct from './story/StoryAct';
import type { Atlas, AtlasCore } from './types';

/** Keep in step with `--drawer` in tokens.css. */
const DRAWER = 392;
/** Share of the screen given to the story's text. Keep in step with `--column`. */
const COLUMN = 0.42;
const FADE_MS = 360;

/** Kept with each history entry. */
interface Entry {
  /** The story beat to come back to. */
  beat: BeatIndex;
  /** How many entries of this app lie behind. */
  depth: number;
}
const entryNow = (): Entry => {
  const s = history.state as Partial<Entry> | null;
  return { beat: ([0, 1, 2, 3, 4].includes(s?.beat as number) ? s!.beat : 0) as BeatIndex, depth: Number(s?.depth) || 0 };
};

function readLocation(): { state: AppState; invalid: boolean } {
  const { state, invalid } = parseUrl(location.search, location.hash);
  return { state: state.act === 'story' ? { ...state, story: { ...state.story, beat: entryNow().beat } } : state, invalid };
}

const subscribe = (query: string) => (changed: () => void) => {
  const m = matchMedia(query);
  m.addEventListener('change', changed);
  return () => m.removeEventListener('change', changed);
};
const REDUCED = '(prefers-reduced-motion: reduce)';
const watchReduced = subscribe(REDUCED);
const watchSize = (changed: () => void) => {
  window.addEventListener('resize', changed);
  return () => window.removeEventListener('resize', changed);
};

const preload = loadCore();
const preloadAtlas = loadAtlas(preload);
preload.catch(() => {});
preloadAtlas.catch(() => {});

export default function App() {
  const [core, setCore] = useState<AtlasCore | null>(null);
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [failed, setFailed] = useState(false);
  const initial = useMemo(readLocation, []);
  const [state, setState] = useState(initial.state);
  const [notice, setNotice] = useState(initial.invalid);
  const [depth, setDepth] = useState(() => entryNow().depth);
  /** The story lingers for a moment while it fades. */
  const [leaving, setLeaving] = useState(false);
  /** A new visit to the story starts afresh, even while the last one is still fading. */
  const [visit, setVisit] = useState(0);
  const [fonts, setFonts] = useState(false);
  const map = useRef<MapHandle>(null);
  const reduced = useSyncExternalStore(watchReduced, () => matchMedia(REDUCED).matches);
  const width = useSyncExternalStore(watchSize, () => document.documentElement.clientWidth);
  const height = useSyncExternalStore(watchSize, () => window.innerHeight);
  const narrow = width < NARROW;

  useEffect(() => {
    const fail = (error: unknown) => {
      console.error(error);
      setFailed(true);
    };
    preload.then(setCore, fail);
    preloadAtlas.then(setAtlas, fail);
    void document.fonts.ready.then(() => setFonts(true));
  }, []);

  /* ---- state and history ---- */
  const now = useRef(state);
  const act = useCallback((action: AppAction) => {
    const prev = now.current;
    const next = reduce(prev, action);
    if (next === prev) return;
    now.current = next;
    setState(next);
    const mode = historyMode(action);
    if (action.type !== 'story/progress' && action.type !== 'atlas/setDrawer') setNotice(action.type === 'atlas/reject');
    if (next.act !== prev.act) setLeaving(next.act === 'atlas');
    if (next.act === 'story' && prev.act === 'atlas') setVisit((v) => v + 1);
    const entry = entryNow();
    if (mode === 'none') {
      if (next.story.beat !== prev.story.beat) history.replaceState({ ...entry, beat: next.story.beat }, '');
      return;
    }
    const url = serialize(next);
    if (mode === 'push' && url !== location.pathname + location.search) {
      history.pushState({ beat: 0, depth: entry.depth + 1 } satisfies Entry, '', url);
      setDepth(entry.depth + 1);
    } else history.replaceState(entry, '', url);
  }, []);

  useEffect(() => {
    history.scrollRestoration = 'manual';
    // Tidy the address: legacy hashes, unknown parameters, defaults spelled out.
    const restore = () => {
      const { state: read, invalid } = readLocation();
      const url = serialize(invalid ? { ...read, atlas: { ...read.atlas, selection: null } } : read);
      if (url !== location.pathname + location.search + location.hash) history.replaceState(entryNow(), '', url);
      setNotice(invalid);
      return read;
    };
    restore();
    const onPop = () => {
      const from = now.current.act;
      const read = restore();
      setLeaving(from === 'story' && read.act === 'atlas');
      if (from === 'atlas' && read.act === 'story') setVisit((v) => v + 1);
      setDepth(entryNow().depth);
      now.current = reduce(now.current, { type: 'route/restore', state: read });
      setState(now.current);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setLeaving(false), reduced ? 0 : FADE_MS);
    return () => clearTimeout(t);
  }, [leaving, reduced]);
  useLayoutEffect(() => {
    document.documentElement.dataset.act = state.act;
  }, [state.act]);

  /* ---- what the map shows ---- */
  const { selection, lens, time, generation, language, commentaryFilter: filter, drawer } = state.atlas;
  const entity = atlas ? selectEntity(atlas, selection) : null;
  useEffect(() => {
    if (atlas && selection && !entity) act({ type: 'atlas/reject' });
  }, [atlas, selection, entity, act]);

  const story = state.act === 'story' ? state.story : null;
  const input = useMemo<SceneInput | null>(
    () => core && { core, atlas, story, reduced, entity, lens, time, generation, language: story ? 'en' : language, filter },
    [core, atlas, story, reduced, entity, lens, time, generation, language, filter],
  );
  const cover = useMemo<Insets>(() => {
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    if (story) return narrow ? none : { ...none, left: Math.round(width * COLUMN) };
    if (drawer === 'closed') return none;
    return narrow ? { ...none, bottom: sheetHeight(drawer, height) } : { ...none, right: DRAWER };
  }, [story !== null, narrow, width, height, drawer]);
  const target = core && selectCameraTarget(core, atlas, state, entity);

  const pick = useCallback(
    (t: Target) => {
      if (t.kind !== 'city') return act({ type: 'atlas/select', selection: t });
      const { city, century } = now.current.atlas.commentaryFilter;
      act({ type: 'atlas/setCommentaryFilter', filter: { city: city === t.id ? null : t.id, century } });
    },
    [act],
  );
  const enter = useCallback((s?: Selection) => act({ type: 'act/enterAtlas', selection: s }), [act]);
  const progress = useCallback((beat: BeatIndex, revealed: number) => act({ type: 'story/progress', beat, revealed }), [act]);

  return (
    <LanguageContext value={language}>
      <div className="app" data-testid="app" data-act={state.act} data-ready={Boolean(atlas && fonts)} data-lang={language}>
        <div className="stage">{core && input && <AtlasMap ref={map} world={core.world} input={input} target={target} cover={cover} interactive={!story} onPick={pick} />}</div>
        <div className="scrim" aria-hidden="true" />
        {(story || leaving) && <StoryAct key={visit} beat={state.story.beat} reduced={reduced} leaving={!story} onProgress={progress} onEnter={enter} />}
        {!story && (
          <AtlasAct atlas={atlas} failed={failed} entity={entity} state={state.atlas} narrow={narrow} canGoBack={depth > 0} notice={notice} map={map} act={act} />
        )}
      </div>
    </LanguageContext>
  );
}
