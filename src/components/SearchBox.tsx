import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { SearchHit } from '../lib/search';
import { He, useLang } from './Name';

interface Props {
  placeholder: string;
  label: string;
  find(query: string): SearchHit[];
  onHit(hit: SearchHit): void;
  /** Tag each result as scholar, work or city. */
  showKind?: boolean;
  /** Also list results before anything is typed. */
  browse?: boolean;
}

export default function SearchBox({ placeholder, label, find, onHit, showKind, browse }: Props) {
  const lang = useLang();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const deferred = useDeferredValue(query);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const wanted = open && (browse || deferred.trim() !== '');
  const hits = useMemo(() => (wanted ? find(deferred) : []), [wanted, deferred, find]);

  useEffect(() => {
    list.current?.children[cursor]?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const choose = (hit: SearchHit | undefined) => {
    if (!hit) return;
    onHit(hit);
    setQuery('');
    setOpen(false);
    input.current?.blur();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (hits.length) setCursor((c) => (c + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length);
    } else if (e.key === 'Enter') {
      // Search the text as typed, in case the list has not caught up yet.
      choose(query === deferred ? hits[cursor] : find(query)[0]);
    } else if (e.key === 'Escape') {
      setQuery('');
      setOpen(false);
      input.current?.blur();
    }
  };

  return (
    <div className="search">
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={wanted}
        aria-controls={listId}
        aria-activedescendant={hits.length ? `${listId}-${cursor}` : undefined}
        autoComplete="off"
        spellCheck={false}
        dir="auto"
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setCursor(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKey}
      />
      {wanted && (
        // Keep focus in the input while clicking or scrolling the list.
        <ul className="results" id={listId} role="listbox" ref={list} onMouseDown={(e) => e.preventDefault()}>
          {hits.map((h, i) => (
            <li
              key={`${h.kind}:${h.id}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === cursor}
              onMouseMove={() => setCursor(i)}
              onClick={() => choose(h)}
            >
              <span className="line">
                {(lang !== 'he' || !h.he) && <span className="en">{h.en}</span>}
                {lang !== 'en' && <He className={lang === 'he' ? 'he lone' : 'he'}>{h.he}</He>}
              </span>
              <span className="note">
                {showKind && <em>{h.kind === 'work' ? 'book' : h.kind}</em>}
                {h.note}
                {h.noteHe && lang !== 'en' && (
                  <>
                    {' · '}
                    <He>{h.noteHe}</He>
                  </>
                )}
              </span>
            </li>
          ))}
          {hits.length === 0 && <li className="none">Nothing found. Try another spelling.</li>}
        </ul>
      )}
    </div>
  );
}
