import { useEffect, useRef, type RefObject } from 'react';
import EntityDrawer from '../drawer/EntityDrawer';
import type { MapHandle } from '../map/AtlasMap';
import type { AppAction, AtlasState, Entity, Selection } from '../state/types';
import type { Atlas } from '../types';
import EraControl from './EraControl';
import LanguageToggle from './LanguageToggle';
import SearchBar from './SearchBar';
import StartingFigures from './StartingFigures';

interface Props {
  atlas: Atlas | null;
  failed: boolean;
  entity: Entity | null;
  state: AtlasState;
  narrow: boolean;
  canGoBack: boolean;
  notice: boolean;
  map: RefObject<MapHandle | null>;
  act(a: AppAction): void;
}

export default function AtlasAct({ atlas, failed, entity, state, narrow, canGoBack, notice, map, act }: Props) {
  const { selection } = state;
  const heading = useRef<HTMLHeadingElement>(null);
  const select = (s: Selection) => act({ type: 'atlas/select', selection: s });
  const close = () => {
    act({ type: 'atlas/clear' });
    heading.current?.focus({ preventScroll: true });
  };
  const latestClose = useRef(close);
  latestClose.current = close;

  const settled = useRef(false);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    settled.current = true;
  }, []);
  const open = selection !== null;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && latestClose.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className={`atlas${open ? ' open' : ''}`}>
      <header className="bar" data-testid="atlas-controls" data-solid>
        <div className="brand" data-solid>
          <h1 ref={heading} tabIndex={-1}>
            Mapping the Mesorah
          </h1>
          <a
            href="/"
            data-testid="open-story"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              act({ type: 'act/enterStory' });
            }}
          >
            Story
          </a>
        </div>
        <SearchBar atlas={atlas} narrow={narrow} onSelect={select} />
        <LanguageToggle language={state.language} onChange={(language) => act({ type: 'atlas/setLanguage', language })} />
        <p className="intro" data-solid>
          Mapping the Mesorah traces 2,000 years of Jewish Torah scholarship across cities, migrations, and teacher-student chains. Search a scholar, city, or book, or open Story to follow the map.
        </p>
      </header>
      {!open && <StartingFigures onSelect={select} />}
      {(notice || failed || !atlas) && (
        <p className="notice" role="status" data-testid={notice ? 'route-notice' : 'loading'} data-solid>
          {failed ? 'The atlas data could not be loaded. Please refresh the page.' : notice ? "That entry isn't in the atlas." : 'Loading the scholars'}
        </p>
      )}
      <EraControl time={state.time} lens={state.lens} overview={!open} onTime={(time) => act({ type: 'atlas/setTime', time })} onLens={(lens) => act({ type: 'atlas/setLens', lens })} />
      <div className="zoom" role="group" aria-label="Map" data-solid>
        <button type="button" aria-label="Zoom in" data-testid="zoom-in" onClick={() => map.current?.zoomBy(1.7)}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
        </button>
        <button type="button" aria-label="Zoom out" data-testid="zoom-out" onClick={() => map.current?.zoomBy(1 / 1.7)}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" /></svg>
        </button>
        <button type="button" aria-label="Return to the starting view" data-testid="zoom-home" onClick={() => map.current?.home()}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" /></svg>
        </button>
      </div>
      <p className="credit" data-solid>
        Mapping the Mesorah · Sefaria · Wikidata · Wikipedia (CC BY-SA) · Natural Earth
      </p>
      {open && (
        <EntityDrawer
          atlas={atlas}
          entity={entity}
          state={state}
          narrow={narrow}
          arriving={!settled.current}
          canGoBack={canGoBack}
          go={select}
          onClose={close}
          onSnap={(drawer) => act({ type: 'atlas/setDrawer', drawer })}
          onGeneration={(generation) => act({ type: 'atlas/setGeneration', generation })}
          onFilter={(filter) => act({ type: 'atlas/setCommentaryFilter', filter })}
        />
      )}
    </div>
  );
}
