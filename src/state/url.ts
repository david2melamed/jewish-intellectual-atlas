import { ERAS, YEAR_MAX, YEAR_MIN } from '../lib/time';
import type { Era } from '../types';
import { INITIAL_ATLAS, INITIAL_STATE, normalizeAtlas, ownLens } from './reducer';
import type { AppAction, AppState, Generation, OverlayLens, Selection, TimeSelection } from './types';

/**
 * The pathname is always "/". Everything lives in the query string, because the
 * production host answers any other path with a 404.
 */
const KINDS = ['scholar', 'center', 'work'] as const;
const LENSES: OverlayLens[] = ['none', 'lineage', 'migrations', 'commentaries'];
const LEGACY: Record<string, Selection['kind']> = { scholars: 'scholar', centers: 'center', commentaries: 'work' };

/** Splits on the first colon only: `center:city:43,-75` names the place `city:43,-75`. */
export function parseSelection(raw: string): Selection | null {
  const at = raw.indexOf(':');
  const kind = KINDS.find((k) => k === raw.slice(0, at));
  const id = raw.slice(at + 1);
  return at > 0 && kind && id ? { kind, id } : null;
}

const encode = (s: string) => encodeURIComponent(s).replace(/%3A/g, ':').replace(/%2C/g, ',');

export interface Parsed {
  state: AppState;
  /** The link named an entry in a form that cannot be read. */
  invalid: boolean;
}

function legacy(hash: string): { selection: Selection | null } | null {
  const [mode, raw] = hash.replace(/^#/, '').split('/');
  const kind = Object.hasOwn(LEGACY, mode) ? LEGACY[mode] : null;
  if (!kind) return null;
  let id = '';
  try {
    id = decodeURIComponent(raw ?? '');
  } catch {
    /* a malformed link still opens the atlas */
  }
  return { selection: id ? { kind, id } : null };
}

const inAtlas = (selection: Selection | null, rest: Partial<AppState['atlas']> = {}): AppState => ({
  ...INITIAL_STATE,
  act: 'atlas',
  atlas: normalizeAtlas({ ...INITIAL_ATLAS, selection, lens: ownLens(selection), ...rest }),
});

export function parseUrl(search: string, hash = ''): Parsed {
  const q = new URLSearchParams(search);
  const rawSel = q.get('sel');
  if (q.get('view') !== 'atlas' && rawSel === null) {
    const old = legacy(hash);
    return { state: old ? inAtlas(old.selection) : INITIAL_STATE, invalid: false };
  }
  const selection = rawSel === null ? null : parseSelection(rawSel);

  let time: TimeSelection = { kind: 'all' };
  const era = ERAS.find((e) => e.id === q.get('era'))?.id as Era | undefined;
  const year = /^-?\d{1,4}$/.test(q.get('year') ?? '') ? Number(q.get('year')) : NaN;
  if (era) time = { kind: 'era', era };
  else if (year >= YEAR_MIN && year <= YEAR_MAX) time = { kind: 'year', year };

  const lens = LENSES.find((l) => l === q.get('lens')) ?? ownLens(selection);
  const gen = q.get('gen');
  return {
    state: inAtlas(selection, {
      time,
      lens,
      generation: (gen === '2' || gen === '3' ? Number(gen) : 1) as Generation,
      language: q.get('lang') === 'he' ? 'he' : 'en',
    }),
    invalid: rawSel !== null && !selection,
  };
}

/** Parameters in a fixed order, with defaults left out. */
export function serialize({ act, atlas }: AppState): string {
  if (act === 'story') return '/';
  const { selection, lens, time, generation, language } = atlas;
  const parts = ['view=atlas'];
  if (selection) parts.push(`sel=${selection.kind}:${encode(selection.id)}`);
  if (lens !== ownLens(selection)) parts.push(`lens=${lens}`);
  if (time.kind === 'era') parts.push(`era=${time.era}`);
  if (time.kind === 'year') parts.push(`year=${time.year}`);
  if (generation !== 1) parts.push(`gen=${generation}`);
  if (language !== 'en') parts.push(`lang=${language}`);
  return `/?${parts.join('&')}`;
}

/** How a change reaches the browser's history. */
export function historyMode(action: AppAction): 'push' | 'replace' | 'none' {
  switch (action.type) {
    case 'act/enterAtlas':
    case 'act/enterStory':
    case 'atlas/select':
    case 'atlas/clear':
      return 'push';
    case 'atlas/reject':
    case 'atlas/setLens':
    case 'atlas/setTime':
    case 'atlas/setGeneration':
    case 'atlas/setLanguage':
      return 'replace';
    default:
      return 'none';
  }
}
