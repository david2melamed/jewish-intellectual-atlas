import { useState, type ReactNode } from 'react';
import type { Selection } from '../state/types';
import { Name } from '../atlas/names';

export type Go = (s: Selection) => void;

/** A person, place or book that opens in this same drawer. */
export function Entry({ to, en, he, note, go }: { to: Selection; en: string; he: string; note?: ReactNode; go: Go }) {
  return (
    <button type="button" className={`entry ${to.kind}`} data-testid="entity-link" data-entity={`${to.kind}:${to.id}`} onClick={() => go(to)}>
      <span className="title">
        <Name en={en} he={he} />
      </span>
      {note && <span className="note">{note}</span>}
    </button>
  );
}

/** Show the first few items, with a quiet button for the rest. */
export function Clipped<T>({ items, limit, children }: { items: T[]; limit: number; children(item: T): ReactNode }) {
  const [all, setAll] = useState(false);
  const cut = !all && items.length > limit + 1;
  return (
    <ul className="list">
      {(cut ? items.slice(0, limit) : items).map(children)}
      {cut && (
        <li>
          <button type="button" className="more" onClick={() => setAll(true)}>
            Show all {items.length.toLocaleString('en-US')}
          </button>
        </li>
      )}
    </ul>
  );
}

export const Source = ({ href, children, lang }: { href: string; children: ReactNode; lang?: string }) => (
  <a className="source" href={href} target="_blank" rel="noreferrer" lang={lang}>
    {children}
  </a>
);
