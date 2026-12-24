import type { AppAction, AppState, AtlasState, OverlayLens, Selection } from './types';

export const NO_FILTER = { city: null, century: null };

export const INITIAL_ATLAS: AtlasState = {
  selection: null,
  lens: 'none',
  time: { kind: 'all' },
  generation: 1,
  language: 'en',
  drawer: 'closed',
  commentaryFilter: NO_FILTER,
};
export const INITIAL_STATE: AppState = { act: 'story', story: { beat: 0, revealed: 0 }, atlas: INITIAL_ATLAS };

const OWN_LENS: Record<Selection['kind'], OverlayLens> = { scholar: 'lineage', center: 'migrations', work: 'commentaries' };
export const ownLens = (selection: Selection | null): OverlayLens => (selection ? OWN_LENS[selection.kind] : 'none');

export const sameSelection = (a: Selection | null, b: Selection | null) => a === b || (a?.kind === b?.kind && a?.id === b?.id);

const equal = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Restores the invariants that every atlas state must satisfy. */
export function normalizeAtlas(a: AtlasState): AtlasState {
  let { lens, drawer, generation, commentaryFilter } = a;
  if (a.selection) {
    if (lens !== 'none' && lens !== ownLens(a.selection)) lens = ownLens(a.selection);
    if (drawer === 'closed') drawer = 'half';
  } else {
    drawer = 'closed';
    if (lens !== 'none' && (lens !== 'migrations' || a.time.kind !== 'era')) lens = 'none';
  }
  if (a.selection?.kind !== 'scholar') generation = 1;
  if (a.selection?.kind !== 'work' && !equal(commentaryFilter, NO_FILTER)) commentaryFilter = NO_FILTER;
  if (lens === a.lens && drawer === a.drawer && generation === a.generation && commentaryFilter === a.commentaryFilter) return a;
  return { ...a, lens, drawer, generation, commentaryFilter };
}

const selecting = (a: AtlasState, selection: Selection): AtlasState => ({
  ...INITIAL_ATLAS,
  language: a.language,
  selection,
  lens: ownLens(selection),
  drawer: 'half',
});

function step(s: AppState, action: AppAction): AppState {
  const patch = (atlas: Partial<AtlasState>): AppState => ({ ...s, atlas: { ...s.atlas, ...atlas } });
  switch (action.type) {
    case 'story/progress':
      return { ...s, story: { beat: action.beat, revealed: action.revealed } };
    case 'act/enterAtlas':
      return { ...s, act: 'atlas', atlas: action.selection ? selecting(s.atlas, action.selection) : { ...INITIAL_ATLAS, language: s.atlas.language } };
    case 'act/enterStory':
      return { ...s, act: 'story', story: INITIAL_STATE.story };
    case 'atlas/select':
      return sameSelection(s.atlas.selection, action.selection) ? s : { ...s, act: 'atlas', atlas: selecting(s.atlas, action.selection) };
    case 'atlas/clear':
    case 'atlas/reject':
      return s.atlas.selection ? { ...s, atlas: { ...INITIAL_ATLAS, language: s.atlas.language } } : s;
    case 'atlas/setLens':
      // The migrations overview always belongs to an era.
      return !s.atlas.selection && action.lens === 'migrations' && s.atlas.time.kind !== 'era'
        ? patch({ lens: 'migrations', time: { kind: 'era', era: 'Tannaim' } })
        : patch({ lens: action.lens });
    case 'atlas/setTime':
      return patch({ time: action.time });
    case 'atlas/setGeneration':
      return patch({ generation: action.generation });
    case 'atlas/setLanguage':
      return patch({ language: action.language });
    case 'atlas/setDrawer':
      return s.atlas.selection ? patch({ drawer: action.drawer }) : s;
    case 'atlas/setCommentaryFilter':
      return patch({ commentaryFilter: action.filter });
    case 'route/restore':
      return action.state;
  }
}

/** Actions that change nothing return the same object. */
export function reduce(state: AppState, action: AppAction): AppState {
  const next = step(state, action);
  if (next === state) return state;
  const atlas = normalizeAtlas(next.atlas);
  const out = atlas === next.atlas ? next : { ...next, atlas };
  if (equal(out, state)) return state;
  // Keep references stable where the content is the same.
  return {
    act: out.act,
    story: equal(out.story, state.story) ? state.story : out.story,
    atlas: equal(out.atlas, state.atlas)
      ? state.atlas
      : {
          ...out.atlas,
          selection: equal(out.atlas.selection, state.atlas.selection) ? state.atlas.selection : out.atlas.selection,
          time: equal(out.atlas.time, state.atlas.time) ? state.atlas.time : out.atlas.time,
          commentaryFilter: equal(out.atlas.commentaryFilter, state.atlas.commentaryFilter) ? state.atlas.commentaryFilter : out.atlas.commentaryFilter,
        },
  };
}
