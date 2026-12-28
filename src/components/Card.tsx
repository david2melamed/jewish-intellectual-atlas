import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { He, useLang } from './Name';

interface Props {
  /** Changes with the subject, so the card scrolls back to the top. */
  subject: string;
  /** Above the kicker: the way back. */
  crumbs?: ReactNode;
  kicker: string;
  en: string;
  he: string;
  /** Stays in place under the title while the rest scrolls. */
  head?: ReactNode;
  onClose(): void;
  children: ReactNode;
}

/** The journal card: a side panel on wide screens, a bottom sheet on narrow ones. */
export default function Card({ subject, crumbs, kicker, en, he, head, onClose, children }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const lang = useLang();
  const hebrew = lang === 'he' && he !== '';
  const [lowered, setLowered] = useState(false);
  /** Whether anything is hidden past the top and bottom edges of the scroll area. */
  const [above, setAbove] = useState(false);
  const [below, setBelow] = useState(false);
  const look = useCallback(() => {
    const { scrollTop, scrollHeight, clientHeight } = body.current!;
    setAbove(scrollTop > 1);
    setBelow(scrollHeight - clientHeight - scrollTop > 2);
  }, []);
  useEffect(() => {
    const observer = new ResizeObserver(look);
    observer.observe(body.current!);
    observer.observe(content.current!);
    return () => observer.disconnect();
  }, [look]);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
    setLowered(false);
  }, [subject]);

  // Escape closes the card, unless the key was meant for the search box (which uses it to clear itself).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (e.target instanceof Element && e.target.closest('.search')) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside className={['card', lowered && 'lowered', above && 'above', below && 'below'].filter(Boolean).join(' ')} aria-label={en}>
      <button
        type="button"
        className="handle"
        aria-label={lowered ? 'Expand details' : 'Collapse details'}
        aria-expanded={!lowered}
        onClick={() => setLowered(!lowered)}
      />
      <button type="button" className="close" aria-label="Close" title="Close" onClick={onClose}>
        ×
      </button>
      <div className="card-head">
        {crumbs}
        <div className="kicker">{kicker}</div>
        <div className={en.length > 16 ? 'titlerow long' : 'titlerow'}>
          <h2 className={hebrew ? 'main' : 'en'}>{hebrew ? <He>{he}</He> : en}</h2>
          {lang === 'both' && <He>{he}</He>}
        </div>
        {head}
      </div>
      <div className="card-scroll">
        <div className="card-body" ref={body} onScroll={look}>
          <div className="card-content" ref={content}>
            {children}
          </div>
        </div>
      </div>
    </aside>
  );
}

/** Show the first few items, with a quiet button for the rest. */
export function Clipped<T>({ items, limit, children }: { items: T[]; limit: number; children(item: T): ReactNode }) {
  const [all, setAll] = useState(false);
  const cut = !all && items.length > limit + 1;
  return (
    <>
      {(cut ? items.slice(0, limit) : items).map(children)}
      {cut && (
        <li className="more">
          <button type="button" onClick={() => setAll(true)}>
            Show all {items.length}
          </button>
        </li>
      )}
    </>
  );
}
