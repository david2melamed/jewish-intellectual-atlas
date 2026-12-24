import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { FIGURES } from '../lib/names';
import { buildIndex, searchGrouped, type HitGroup } from '../lib/search';
import type { Selection } from '../state/types';
import type { Atlas } from '../types';
import { Name } from './names';

const START: HitGroup[] = [{ kind: 'scholar', title: 'Start with', hits: FIGURES.map((f) => ({ kind: 'scholar', id: f.id, en: f.en, he: f.he, note: '' })) }];

export default function SearchBar({ atlas, narrow, onSelect }: { atlas: Atlas | null; narrow: boolean; onSelect(s: Selection): void }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const deferred = useDeferredValue(query);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const index = useMemo(() => (atlas ? buildIndex(atlas) : null), [atlas]);
  const find = (q: string) => (!index ? [] : q.trim() ? searchGrouped(index, q) : START);
  const groups = useMemo(() => (open ? find(deferred) : []), [open, deferred, index]);
  const hits = groups.flatMap((g) => g.hits);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const at = e.target as HTMLElement;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || at.closest('input, textarea, [contenteditable]')) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const close = () => {
    setQuery('');
    setCursor(0);
    setOpen(false);
    input.current?.blur();
  };
  const choose = (hit: Selection | undefined) => {
    if (!hit) return;
    close();
    onSelect({ kind: hit.kind, id: hit.id });
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (hits.length) setCursor((c) => (c + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length);
    } else if (e.key === 'Enter') {
      // Search the text as typed, in case the list has not caught up yet.
      const now = query === deferred ? hits : find(query).flatMap((g) => g.hits);
      if (query.trim() || cursor > 0) choose(now[cursor] ?? now[0]);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };

  let n = -1;
  return (
    <div className="search" data-solid>
      <svg className="glass" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.4 10.4 14 14" />
      </svg>
      <input
        ref={input}
        data-testid="atlas-search"
        type="search"
        role="combobox"
        aria-label="Search scholars, places and books in English or Hebrew"
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={hits.length ? `${id}-${cursor}` : undefined}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        dir="auto"
        placeholder={narrow ? 'Search the atlas' : 'Search scholars, places, books'}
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
      <kbd aria-hidden="true">/</kbd>
      {open && (
        // Keep the cursor in the field while clicking or scrolling the list.
        <div className="results" id={id} role="listbox" aria-label="Search results" ref={list} onMouseDown={(e) => e.preventDefault()}>
          {groups.map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              <p className="kicker">{g.title}</p>
              {g.hits.map((h) => {
                const i = ++n;
                return (
                  <div
                    key={h.id}
                    id={`${id}-${i}`}
                    role="option"
                    className={`result ${h.kind}`}
                    data-group={g.title}
                    data-testid="search-result"
                    data-entity={`${h.kind}:${h.id}`}
                    aria-selected={i === cursor}
                    onMouseMove={() => i !== cursor && setCursor(i)}
                    onClick={() => choose(h)}
                  >
                    <span className="title">
                      <Name en={h.en} he={h.he} />
                    </span>
                    {h.note && <span className="note">{h.note}</span>}
                  </div>
                );
              })}
            </div>
          ))}
          {!hits.length && <p className="none">{index ? 'Nothing found. Try another spelling.' : 'The scholars are still loading.'}</p>}
        </div>
      )}
    </div>
  );
}
