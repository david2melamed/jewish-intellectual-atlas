import { memo, useMemo, type KeyboardEvent } from 'react';
import { max } from 'd3';
import type { Era, TimeFilter } from '../types';
import { ERAS, NEAR, YEAR_MAX, YEAR_MIN, eraAt } from '../lib/time';

/**
 * Each period gets a stretch of the track it can be read and clicked in, so the
 * scale is even within a period but not between them: twenty years of Tannaim
 * would otherwise be a sliver.
 */
const WIDTHS = [0.105, 0.145, 0.17, 0.2, 0.23, 0.15];
const SEGMENTS = ERAS.map((e, i) => ({
  id: e.id,
  from: Math.max(e.from, YEAR_MIN),
  to: Math.min(e.to, YEAR_MAX),
  x: WIDTHS.slice(0, i).reduce((a, b) => a + b, 0),
  w: WIDTHS[i],
}));
const position = (year: number): number => {
  const y = Math.max(YEAR_MIN, Math.min(YEAR_MAX, year));
  const s = SEGMENTS.find((q) => y < q.to) ?? SEGMENTS[SEGMENTS.length - 1];
  return s.x + (s.w * (y - s.from)) / (s.to - s.from);
};
const yearAt = (x: number): number => {
  const s = [...SEGMENTS].reverse().find((q) => x >= q.x) ?? SEGMENTS[0];
  return Math.min(YEAR_MAX, Math.round(s.from + ((x - s.x) / s.w) * (s.to - s.from)));
};
const pct = (year: number) => `${100 * position(year)}%`;

/** One bar per century, split where a period begins or ends. */
const BARS = SEGMENTS.flatMap((s) => {
  const cuts = [s.from];
  for (let y = Math.floor(s.from / 100) * 100 + 100; y < s.to; y += 100) cuts.push(y);
  return cuts.map((from, i) => ({ from, to: cuts[i + 1] ?? s.to }));
}).filter((b) => b.to - b.from > 4);

interface Props {
  time: TimeFilter;
  playing: boolean;
  /** Years of everything the map could show, for the silhouette behind the track. */
  years: number[];
  what: string;
  onPlay(): void;
  onYear(year: number): void;
  onEra(era: Era | null): void;
  onScope(upto: boolean): void;
}

function TimelineBar({ time, playing, years, what, onPlay, onYear, onEra, onScope }: Props) {
  const { era, year, upto } = time;
  const all = era === null && year === null;
  const current = era ?? (year === null ? null : eraAt(year));
  const segment = era && SEGMENTS.find((s) => s.id === era)!;
  const bars = useMemo(() => {
    const counts = BARS.map((b) => ({ ...b, n: 0 }));
    for (const y of years) {
      const c = Math.max(YEAR_MIN, Math.min(YEAR_MAX - 1, y));
      const bar = counts.find((b) => c >= b.from && c < b.to);
      if (bar) bar.n++;
    }
    const top = max(counts, (b) => b.n) || 1;
    // Square root, or the last two centuries would flatten all the others.
    return counts.map((b) => ({ ...b, h: Math.sqrt(b.n / top) }));
  }, [years]);

  // The stretch of track that the filter covers.
  const [x0, x1] = all ? [0, 1] : segment ? [upto ? 0 : segment.x, segment.x + segment.w] : upto ? [0, position(year!)] : [position(year!), position(year!)];

  // Where the thumb rests, and so where the arrow keys step from: the end of a chosen era.
  const thumb = year ?? segment?.to ?? YEAR_MAX;

  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -25, PageUp: 25 }[e.key];
    const target = e.key === 'Home' ? YEAR_MIN : e.key === 'End' ? YEAR_MAX : step && thumb + step * (e.shiftKey ? 10 : 1);
    if (!target) return;
    e.preventDefault();
    onYear(Math.max(YEAR_MIN, Math.min(YEAR_MAX, target)));
  };

  return (
    <footer className="timeline">
      <button type="button" className="play" onClick={onPlay} aria-label={playing ? 'Pause' : 'Play through the centuries'} title={playing ? 'Pause' : 'Play'}>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          {playing ? <path d="M2.5 1.5v9M9.5 1.5v9" stroke="currentColor" strokeWidth="2" /> : <path d="M2.5 1 11 6l-8.5 5z" fill="currentColor" />}
        </svg>
      </button>
      <div className="when">
        <output className={all ? 'readout all' : 'readout'}>
          {year !== null ? (
            <>
              <b>{year} CE</b>
              <span> · {current}</span>
            </>
          ) : segment ? (
            <>
              <b>{era}</b>
              <span>
                {' '}
                · {upto ? 'up to ' : `${segment.from}–`}
                {segment.to}
              </span>
            </>
          ) : (
            <>
              <b>All eras</b>
              <span> · 200–2026</span>
            </>
          )}
        </output>
        <div className="seg scope" role="group" aria-label="What the timeline shows">
          <button type="button" aria-pressed={!all && !upto} onClick={() => onScope(false)} title={`Only ${what} of the chosen time${what === 'commentaries' ? ` (within ${NEAR} years)` : ''}`}>
            At this time
          </button>
          <button type="button" aria-pressed={!all && upto} onClick={() => onScope(true)} title={`All ${what} from the beginning up to the chosen time`}>
            Up to this time
          </button>
          <button type="button" aria-pressed={all} onClick={() => onEra(null)} title={`All ${what}, whatever their date`}>
            All eras
          </button>
        </div>
      </div>
      <div className={all ? 'track idle' : 'track'}>
        <svg className="activity" width="100%" height="100%" aria-hidden="true">
          {bars.map((b) => {
            const [a, z] = [position(b.from), position(b.to)];
            return <rect key={b.from} x={`${100 * a}%`} width={`${100 * (z - a)}%`} y={`${100 * (1 - b.h)}%`} height={`${100 * b.h}%`} />;
          })}
        </svg>
        {SEGMENTS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="era"
            aria-pressed={current === s.id}
            title={era === s.id ? 'Show all eras' : `Show the ${s.id === 'Modern' ? 'Modern era' : s.id}`}
            style={{ left: `${100 * s.x}%`, width: `${100 * s.w}%` }}
            onClick={() => onEra(era === s.id ? null : s.id)}
          >
            <span>{s.id}</span>{' '}
            <small>
              {s.from}–{s.to}
            </small>
          </button>
        ))}
        <div className="rail" />
        <div className="span" style={{ left: `${100 * x0}%`, width: `${100 * (x1 - x0)}%` }} />
        {year !== null && <div className="marker" style={{ left: pct(year) }} />}
        <input
          type="range"
          min={0}
          max={1}
          step="any"
          value={position(thumb)}
          aria-label="Year"
          aria-valuetext={year === null ? (era ?? 'All eras') : `${year} CE, ${current}`}
          onKeyDown={onKey}
          onChange={(e) => onYear(yearAt(Number(e.target.value)))}
        />
      </div>
    </footer>
  );
}

export default memo(TimelineBar);
