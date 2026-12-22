import { useState } from 'react';
import { max } from 'd3';
import { centuryLabel, type Bin } from '../lib/time';

interface Props {
  bins: Bin[];
  /** Says what a bar counts: "14 scholars". */
  count(n: number): string;
  label: string;
  active?: number | null;
  onHover?(start: number | null): void;
  onPick?(start: number): void;
}

const H = 38;
const tick = (start: number) => (start >= 0 ? String(start || 1) : `${-start} BCE`);

/** Thin bars, one per century. With `onPick`, each century is a button. */
export default function Histogram({ bins, count, label, active = null, onHover, onPick }: Props) {
  const [over, setOver] = useState<number | null>(null);
  const top = max(bins, (b) => b.n) ?? 1;
  const w = 100 / bins.length;
  const point = (start: number | null) => {
    setOver(start);
    onHover?.(start);
  };
  const shown = over ?? active;
  const at = bins.findIndex((b) => b.start === shown);
  const every = Math.ceil(bins.length / 6);
  const Bar = onPick ? 'button' : 'div';

  return (
    <div className="histogram" role="group" aria-label={label} onPointerLeave={() => point(null)}>
      <svg width="100%" height={H + 1} aria-hidden="true">
        {bins.map((b, i) => {
          const h = b.n ? Math.max(2, (H * b.n) / top) : 0;
          return <rect key={b.start} className={b.start === shown ? 'on' : undefined} x={`${(i + 0.21) * w}%`} width={`${0.58 * w}%`} y={H - h} height={h} />;
        })}
        <line x1="0" x2="100%" y1={H + 0.5} y2={H + 0.5} />
      </svg>
      <div className="hits">
        {bins.map((b) => (
          <Bar
            key={b.start}
            {...(onPick
              ? { type: 'button' as const, disabled: !b.n, 'aria-pressed': active === b.start, onClick: () => onPick(b.start) }
              : { role: 'img' })}
            aria-label={`${centuryLabel(b.start)}: ${count(b.n)}`}
            onPointerEnter={(e: React.PointerEvent) => e.pointerType === 'mouse' && point(b.n ? b.start : null)}
          />
        ))}
      </div>
      <div className="ticks" aria-hidden="true">
        {bins.map((b, i) =>
          i % every === 0 ? (
            <span key={b.start} style={{ left: `${(i + 0.5) * w}%` }}>
              {tick(b.start)}
            </span>
          ) : null,
        )}
      </div>
      {at >= 0 && over !== null && (
        <div className="bartip" style={{ left: `${(at + 0.5) * w}%`, transform: `translateX(-${Math.round(((at + 0.5) / bins.length) * 100)}%)` }}>
          {centuryLabel(bins[at].start)} · {count(bins[at].n)}
        </div>
      )}
    </div>
  );
}
