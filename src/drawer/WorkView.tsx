import { useMemo } from 'react';
import { Name, Section } from '../atlas/names';
import { placeAt } from '../lib/data';
import { nameIn } from '../lib/names';
import { plural } from '../lib/text';
import { centuryBins, centuryLabel, centuryStart, commentaryInTime, formatYear } from '../lib/time';
import { cityKey } from '../map/scene';
import type { CommentaryFilter, LanguageMode, TimeSelection } from '../state/types';
import type { Atlas, Commentary, Work } from '../types';
import { Clipped, Entry, Source, type Go } from './parts';

interface Props {
  atlas: Atlas;
  work: Work;
  time: TimeSelection;
  language: LanguageMode;
  filter: CommentaryFilter;
  onFilter(f: CommentaryFilter): void;
  go: Go;
}

export default function WorkView({ atlas, work: w, time, language, filter, onFilter, go }: Props) {
  const all = useMemo(() => [...(atlas.commentaries[w.id] ?? [])].sort((a, b) => a.year - b.year), [atlas, w]);
  const author = w.authorId ? atlas.scholarById.get(w.authorId) : undefined;
  const place = placeAt(atlas, w);
  const shown = all.filter(
    (c) => commentaryInTime(c, time) && (filter.city === null || cityKey(c) === filter.city) && (filter.century === null || centuryStart(c.year) === filter.century),
  );
  const cities = new Set(all.map(cityKey)).size;
  const bins = useMemo(() => centuryBins(all.map((c) => c.year)), [all]);
  const top = Math.max(1, ...bins.map((b) => b.n));
  const chosen = filter.city === null ? null : all.find((c) => cityKey(c) === filter.city);
  const narrowed = shown.length !== all.length;
  const byline = (c: Commentary) => (c.authorEn ? `${nameIn(language, c.authorEn, c.authorHe, true).text}, ` : '');

  return (
    <>
      <p className="place">
        {author ? (
          <button type="button" className="inline" data-testid="entity-link" data-entity={`scholar:${author.id}`} onClick={() => go({ kind: 'scholar', id: author.id })}>
            <Name en={author.en} he={author.he} />
          </button>
        ) : (
          w.authorEn && <Name en={w.authorEn} he={w.authorHe} />
        )}
        {(author || w.authorEn) && ' · '}
        {place ? (
          <button type="button" className="inline" data-testid="entity-link" data-entity={`center:${place.id}`} onClick={() => go({ kind: 'center', id: place.id })}>
            <Name en={w.cityEn} he={w.cityHe} />
          </button>
        ) : (
          <Name en={w.cityEn} he={w.cityHe} />
        )}
      </p>
      <p className="body">
        {w.category}, {formatYear(w.year)}.{' '}
        {all.length > 0 && `The atlas records ${plural(all.length, 'commentary', 'commentaries')} on it, written in ${plural(cities, 'city', 'cities')}.`}
      </p>
      {all.length === 0 ? (
        <p className="empty">No commentaries recorded.</p>
      ) : (
        <>
          <Section title="By century">
            <div className="centuries" role="group" aria-label="Commentaries by century">
              {bins.map((b, i) => (
                <button
                  key={b.start}
                  type="button"
                  disabled={!b.n}
                  aria-pressed={filter.century === b.start}
                  aria-label={`${centuryLabel(b.start)}: ${plural(b.n, 'commentary', 'commentaries')}`}
                  title={`${centuryLabel(b.start)}: ${b.n}`}
                  onClick={() => onFilter({ ...filter, century: filter.century === b.start ? null : b.start })}
                >
                  <i style={{ height: b.n ? `${Math.max(6, (b.n / top) * 100)}%` : 0 }} />
                  {i % Math.ceil(bins.length / 5) === 0 && <span className="num">{b.start < 0 ? `${-b.start} BCE` : b.start || 1}</span>}
                </button>
              ))}
            </div>
          </Section>
          <Section title="Commentaries" count={shown.length}>
            {(chosen || filter.century !== null) && (
              <p className="filters">
                {chosen && (
                  <button type="button" className="chip" onClick={() => onFilter({ ...filter, city: null })} aria-label={`Clear city: ${chosen.cityEn}`}>
                    <Name en={chosen.cityEn} he={chosen.cityHe} short /> <span aria-hidden="true">×</span>
                  </button>
                )}
                {filter.century !== null && (
                  <button type="button" className="chip" onClick={() => onFilter({ ...filter, century: null })} aria-label={`Clear century: ${centuryLabel(filter.century)}`}>
                    {centuryLabel(filter.century)} <span aria-hidden="true">×</span>
                  </button>
                )}
              </p>
            )}
            {shown.length === 0 && <p className="empty">None of the {all.length} commentaries match this filter.</p>}
            <Clipped key={narrowed ? 'some' : 'all'} items={shown} limit={12}>
              {(c) => (
                <li key={c.workId}>
                  {atlas.workById.has(c.workId) ? (
                    <Entry to={{ kind: 'work', id: c.workId }} en={c.title} he={c.heTitle} note={<>{byline(c)}{nameIn(language, c.cityEn, c.cityHe, true).text}, <span className="num">{formatYear(c.year)}</span></>} go={go} />
                  ) : (
                    <span className="entry plain">
                      <span className="title book"><Name en={c.title} he={c.heTitle} /></span>
                      <span className="note">{byline(c)}{nameIn(language, c.cityEn, c.cityHe, true).text}, <span className="num">{formatYear(c.year)}</span></span>
                    </span>
                  )}
                </li>
              )}
            </Clipped>
          </Section>
        </>
      )}
      {w.sefariaUrl && (
        <Section title="Sources">
          <p className="sources">
            <Source href={w.sefariaUrl}>Read on Sefaria</Source>
          </p>
        </Section>
      )}
    </>
  );
}
