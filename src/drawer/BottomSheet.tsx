import { useRef, type PointerEvent, type ReactNode } from 'react';
import type { DrawerSnap } from '../state/types';

type Snap = Exclude<DrawerSnap, 'closed'>;
const ORDER: Snap[] = ['peek', 'half', 'full'];
const PEEK = 128;
/** Search and era chips stay clear above the open sheet. */
export const TOP_CLEAR = 116;
export const sheetHeight = (snap: Snap, vh: number): number =>
  snap === 'peek' ? Math.min(PEEK, vh * 0.45) : snap === 'half' ? Math.round(vh * 0.5) : Math.floor(Math.min(vh * 0.84, vh - TOP_CLEAR));

interface Props {
  label: string;
  entity: string;
  snap: Snap;
  head: ReactNode;
  children: ReactNode;
  onSnap(s: Snap): void;
  onClose(): void;
}

/** Dragged by its head only, so that the text below can scroll. Past the lowest stop, it closes. */
export default function BottomSheet({ label, entity, snap, head, children, onSnap, onClose }: Props) {
  const sheet = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; h: number; t: number; lastY: number; v: number; moved: boolean } | null>(null);
  const swallow = useRef(false);

  const down = (e: PointerEvent) => {
    if (e.button) return;
    swallow.current = false;
    drag.current = { y: e.clientY, h: sheet.current!.offsetHeight, t: e.timeStamp, lastY: e.clientY, v: 0, moved: false };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientY - d.y) < 6) return;
    if (!d.moved) {
      d.moved = true;
      // Capture only once it is a drag, so that taps still reach the buttons.
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      sheet.current!.classList.add('dragging');
    }
    d.v = (e.clientY - d.lastY) / Math.max(1, e.timeStamp - d.t);
    [d.lastY, d.t] = [e.clientY, e.timeStamp];
    sheet.current!.style.height = `${Math.max(40, Math.min(sheetHeight('full', innerHeight), d.h + d.y - e.clientY))}px`;
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    swallow.current = true;
    const el = sheet.current!;
    el.classList.remove('dragging');
    // A flick carries on a little in its direction; a drag that was held still does not.
    const v = e.timeStamp - d.t > 50 ? 0 : Math.max(-1.5, Math.min(1.5, d.v));
    if (el.offsetHeight < sheetHeight('peek', innerHeight) * 0.6 || (snap === 'peek' && v > 0.4)) return onClose();
    const h = el.offsetHeight - v * 120;
    const next = ORDER.reduce((a, b) => (Math.abs(sheetHeight(b, innerHeight) - h) < Math.abs(sheetHeight(a, innerHeight) - h) ? b : a));
    el.style.height = '';
    onSnap(next);
  };

  return (
    <aside ref={sheet} className={`sheet ${snap}`} data-testid="mobile-sheet" data-entity={entity} data-state={snap} aria-label={label}>
      <div className="grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={(e) => {
        // A drag that ends on a button is not a press.
        if (swallow.current) e.stopPropagation();
        swallow.current = false;
      }}>
        <button type="button" className="handle" data-testid="drawer-handle" aria-label={snap === 'full' ? 'Lower details' : 'Raise details'} onClick={() => onSnap(snap === 'full' ? 'half' : snap === 'half' ? 'full' : 'half')} />
        {head}
      </div>
      {children}
    </aside>
  );
}
