import { useEffect, useRef, type ReactNode } from 'react';
import { He, useLanguage } from '../atlas/names';
import { formatYear, lifespan } from '../lib/time';
import type { AtlasState, CommentaryFilter, DrawerSnap, Entity, Generation } from '../state/types';
import type { Atlas } from '../types';
import BottomSheet from './BottomSheet';
import CenterView from './CenterView';
import type { Go } from './parts';
import ScholarView from './ScholarView';
import WorkView from './WorkView';

interface Props {
  atlas: Atlas | null;
  /** Null while the scholars are loading. */
  entity: Entity | null;
  state: AtlasState;
  narrow: boolean;
  /** The page has only just loaded with this entry open. */
  arriving: boolean;
  /** Set when the app itself made the previous history entry. */
  canGoBack: boolean;
  go: Go;
  onClose(): void;
  onSnap(s: Exclude<DrawerSnap, 'closed'>): void;
  onGeneration(g: Generation): void;
  onFilter(f: CommentaryFilter): void;
}

function heading(e: Entity | null): { kicker: string; en: string; he: string } {
  if (!e) return { kicker: '', en: 'Loading', he: '' };
  if (e.kind === 'scholar') return { kicker: `${e.scholar.era} · ${lifespan(e.scholar)}`, en: e.scholar.en, he: e.scholar.he };
  if (e.kind === 'center') return { kicker: e.center.id.startsWith('city:') ? 'City' : 'Center of learning', en: e.center.en, he: e.center.he };
  return { kicker: `${e.work.category} · ${formatYear(e.work.year)}`, en: e.work.title, he: e.work.heTitle };
}

export default function EntityDrawer({ atlas, entity, state, narrow, arriving, canGoBack, go, onClose, onSnap, onGeneration, onFilter }: Props) {
  const lang = useLanguage();
  const { selection } = state;
  const { kicker, en, he } = heading(entity);
  const title = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const subject = `${selection!.kind}:${selection!.id}`;
  useEffect(() => {
    body.current?.scrollTo(0, 0);
    // Follow the reader from one entry to the next, but do not steal focus on arrival.
    if (!arriving) title.current?.focus({ preventScroll: true });
  }, [subject]);

  const hebrew = lang === 'he' && he;
  const head = (
    <header>
      <div className={canGoBack ? 'row' : 'row alone'}>
        {canGoBack ? (
          <button type="button" className="back" data-testid="drawer-back" onClick={() => history.back()}>
            <span aria-hidden="true">←</span> Back
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="close" data-testid="drawer-close" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 3l10 10M13 3 3 13" />
          </svg>
        </button>
      </div>
      <p className="kicker">{kicker}</p>
      <h2 ref={title} tabIndex={-1} className={entity?.kind === 'work' ? 'book' : undefined} data-lang-fallback={lang === 'he' && !he && entity ? 'true' : undefined}>
        {hebrew ? <He>{he}</He> : en}
        {!hebrew && he && lang === 'en' && <> <He className="he aside">{he}</He></>}
      </h2>
    </header>
  );
  let content: ReactNode = <p className="empty">The scholars are still loading.</p>;
  if (atlas && entity?.kind === 'scholar') content = <ScholarView key={subject} atlas={atlas} scholar={entity.scholar} generation={state.generation} onGeneration={onGeneration} go={go} />;
  if (atlas && entity?.kind === 'center') content = <CenterView key={subject} atlas={atlas} center={entity.center} time={state.time} go={go} />;
  if (atlas && entity?.kind === 'work') content = <WorkView key={subject} atlas={atlas} work={entity.work} time={state.time} language={state.language} filter={state.commentaryFilter} onFilter={onFilter} go={go} />;

  const inner = (
    <div className="drawer-body" ref={body} data-testid="drawer-body">
      {content}
    </div>
  );
  if (narrow)
    return (
      <BottomSheet label={en} entity={subject} snap={state.drawer === 'closed' ? 'half' : state.drawer} onSnap={onSnap} onClose={onClose} head={head}>
        {inner}
      </BottomSheet>
    );
  return (
    <aside className="drawer" data-testid="detail-drawer" data-entity={subject} data-state="full" aria-label={en}>
      {head}
      {inner}
    </aside>
  );
}
