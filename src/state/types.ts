import type { Center, Era, Scholar, Work } from '../types';

export type AppAct = 'story' | 'atlas';
export type LanguageMode = 'en' | 'he';
export type BeatIndex = 0 | 1 | 2 | 3 | 4;
export type OverlayLens = 'none' | 'lineage' | 'migrations' | 'commentaries';
export type DrawerSnap = 'closed' | 'peek' | 'half' | 'full';
export type Generation = 1 | 2 | 3;

export type Selection =
  | { kind: 'scholar'; id: string }
  /** A curated slug, or `city:<lat>,<lon>` for every other place. */
  | { kind: 'center'; id: string }
  | { kind: 'work'; id: string };

export type TimeSelection = { kind: 'all' } | { kind: 'era'; era: Era } | { kind: 'year'; year: number };

export interface StoryState {
  beat: BeatIndex;
  /** How many of the 55 migrations have been told so far. */
  revealed: number;
}

export interface CommentaryFilter {
  city: string | null;
  century: number | null;
}

export interface AtlasState {
  selection: Selection | null;
  lens: OverlayLens;
  time: TimeSelection;
  generation: Generation;
  language: LanguageMode;
  /** Read by the mobile sheet; the desktop drawer is always fully open. */
  drawer: DrawerSnap;
  commentaryFilter: CommentaryFilter;
}

export interface AppState {
  act: AppAct;
  story: StoryState;
  atlas: AtlasState;
}

export type AppAction =
  | { type: 'story/progress'; beat: BeatIndex; revealed: number }
  | { type: 'act/enterAtlas'; selection?: Selection }
  | { type: 'act/enterStory' }
  | { type: 'atlas/select'; selection: Selection }
  | { type: 'atlas/clear' }
  /** The selection in the URL turned out not to exist. */
  | { type: 'atlas/reject' }
  | { type: 'atlas/setLens'; lens: OverlayLens }
  | { type: 'atlas/setTime'; time: TimeSelection }
  | { type: 'atlas/setGeneration'; generation: Generation }
  | { type: 'atlas/setLanguage'; language: LanguageMode }
  | { type: 'atlas/setDrawer'; drawer: Exclude<DrawerSnap, 'closed'> }
  | { type: 'atlas/setCommentaryFilter'; filter: CommentaryFilter }
  | { type: 'route/restore'; state: AppState };

/** A selection resolved against the loaded data. */
export type Entity =
  | { kind: 'scholar'; scholar: Scholar }
  | { kind: 'center'; center: Center }
  | { kind: 'work'; work: Work };
