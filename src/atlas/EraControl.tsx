import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { ERAS, formatYear, YEAR_MAX, YEAR_MIN } from '../lib/time';
import type { OverlayLens, TimeSelection } from '../state/types';

interface Props {
  time: TimeSelection;
  lens: OverlayLens;
  /** Migrations of a whole era can be shown only while nothing is selected. */
  overview: boolean;
  onTime(t: TimeSelection): void;
  onLens(l: OverlayLens): void;
}

/** Six eras, an optional year, and the migrations of an era. */
export default function EraControl({ time, lens, overview, onTime, onLens }: Props) {
  const [picking, setPicking] = useState(time.kind === 'year');
  /** Follows the thumb; the map is redrawn on release. */
  const [year, setYear] = useState(time.kind === 'year' ? time.year : 1100);
  useEffect(() => {
    if (time.kind === 'year') setYear(time.year);
    setPicking(time.kind === 'year');
  }, [time]);
  const strip = useRef<HTMLDivElement>(null);
  /** On phones the strip scrolls sideways, and fades at the right until its end is reached. */
  const [more, setMore] = useState(false);
  const look = () => {
    const el = strip.current!;
    setMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 2);
  };
  useEffect(() => {
    const observer = new ResizeObserver(look);
    for (const el of [strip.current!, ...strip.current!.children]) observer.observe(el);
    return () => observer.disconnect();
  }, [overview]);
  const commit = (e: SyntheticEvent<HTMLInputElement>) => {
    // Read from the control itself: state may be a render behind the last key.
    const chosen = Number(e.currentTarget.value);
    if (time.kind !== 'year' || time.year !== chosen) onTime({ kind: 'year', year: chosen });
  };

  return (
    <div className="timeline" data-testid="timeline-bar" data-more={more} data-solid role="group" aria-label="Filter by time">
      {picking && (
        <div className="scrubber">
          <output className="num">{formatYear(year)}</output>
          <input
            type="range"
            min={YEAR_MIN}
            max={YEAR_MAX}
            value={year}
            aria-label="Year"
            aria-valuetext={formatYear(year)}
            onChange={(e) => setYear(Number(e.target.value))}
            onPointerUp={commit}
            onKeyUp={commit}
            onBlur={commit}
          />
        </div>
      )}
      <div className="eras" ref={strip} onScroll={look}>
        <button type="button" className="chip" aria-pressed={time.kind === 'all' && !picking} onClick={() => (setPicking(false), onTime({ kind: 'all' }))}>
          All eras
        </button>
        {ERAS.map((e) => {
          const on = time.kind === 'era' && time.era === e.id;
          return (
            <button key={e.id} type="button" className="chip" data-testid="era-chip" data-era={e.id} aria-pressed={on} onClick={() => onTime(on ? { kind: 'all' } : { kind: 'era', era: e.id })}>
              <i className={`era-${e.id}`} aria-hidden="true" />
              {e.id}
            </button>
          );
        })}
        <button type="button" className="chip" aria-expanded={picking} aria-pressed={picking} onClick={() => (picking ? (setPicking(false), time.kind === 'year' && onTime({ kind: 'all' })) : setPicking(true))}>
          Pick a year
        </button>
        {overview && (
          <button type="button" className="chip moves" data-testid="lens-migrations" aria-pressed={lens === 'migrations'} onClick={() => onLens(lens === 'migrations' ? 'none' : 'migrations')}>
            Show migrations
          </button>
        )}
      </div>
    </div>
  );
}
