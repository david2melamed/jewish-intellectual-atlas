import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import type { Atlas, Commentary, TimeFilter, Work } from '../types';
import { cityKey, type Filter, type Focus } from '../lib/scene';
import type { SearchHit } from '../lib/search';
import { midSentence, normalize, plural, possessive, shortName } from '../lib/text';
import { centuryBins, centuryLabel, centuryStart, commentaryInTime, formatYear, isFiltered } from '../lib/time';
import Card from './Card';
import Histogram from './Histogram';
import { Explore, He, Named, Names, useLang } from './Name';
import SearchBox from './SearchBox';

/** Scroll the list, and only the list, just enough to show a row clear of the fade at its foot. */
function bringIntoView(row: Element) {
  const scroller = row.closest('.card-body')!;
  const [r, box] = [row.getBoundingClientRect(), scroller.getBoundingClientRect()];
  const over = r.top - box.top;
  const under = r.bottom - (box.bottom - 30);
  const by = over < 0 ? over : under > 0 ? Math.min(under, over) : 0;
  if (by) scroller.scrollTo({ top: scroller.scrollTop + by, behavior: 'smooth' });
}

const sameKind = new Set(['commentary', 'linked']);

/** Top-left selector: six foundations, plus a filter over every base work. */
export const WorkSelector = memo(function WorkSelector({ atlas, workId, onWork }: { atlas: Atlas; workId: string | null; onWork(id: string): void }) {
  const bases = useMemo(
    () =>
      atlas.works
        .filter((w) => w.commentaryCount > 0)
        .sort((a, b) => Number(b.featured) - Number(a.featured) || (a.featured ? 0 : b.commentaryCount - a.commentaryCount))
        .map((w) => ({ w, text: normalize(`${w.title} ${w.heTitle} ${w.authorEn} ${w.authorHe}`) })),
    [atlas],
  );
  const find = useCallback(
    (query: string): SearchHit[] => {
      const words = normalize(query).split(' ').filter(Boolean);
      return bases
        .filter(({ text }) => words.every((x) => text.includes(x)))
        .map(({ w }) => ({ kind: 'work', id: w.id, en: w.title, he: w.heTitle, note: `${w.category} · ${w.commentaryCount} ${w.commentaryCount === 1 ? 'commentary' : 'commentaries'}` }));
    },
    [bases],
  );
  return (
    <section className="selector" aria-label="Choose a book" data-solid>
      <h3 className="sec">Choose a book</h3>
      <div className="pills">
        {bases
          .filter(({ w }) => w.featured)
          .map(({ w }) => (
            <button key={w.id} type="button" aria-pressed={w.id === workId} onClick={() => onWork(w.id)}>
              <Named en={w.title} he={w.heTitle} />
            </button>
          ))}
      </div>
      <SearchBox placeholder={`Search all ${bases.length} books…`} label="Search books" find={find} onHit={(h) => onWork(h.id)} browse />
    </section>
  );
});

interface Props {
  atlas: Atlas;
  work: Work;
  time: TimeFilter;
  hover: Focus | null;
  pinned: Focus | null;
  filter: Filter;
  onFilter(filter: Filter): void;
  onCentury(start: number | null): void;
  onCenter(id: string): void;
  onHover(focus: Focus | null): void;
  onSelect(c: Commentary): void;
  onScholar(id: string): void;
  onClose(): void;
}

function CommentaryPanel({ atlas, work, time, hover, pinned, filter, onFilter, onCentury, onCenter, onHover, onSelect, onScholar, onClose }: Props) {
  const all = useMemo(() => [...(atlas.commentaries[work.id] ?? [])].sort((a, b) => a.year - b.year), [atlas, work]);
  const lang = useLang();
  const timely = all.filter((c) => commentaryInTime(c, time));
  const inCity = filter.city === null ? timely : timely.filter((c) => cityKey(c) === filter.city);
  const shown = filter.century === null ? inCity : inCity.filter((c) => centuryStart(c.year) === filter.century);
  const filtered = isFiltered(time) || filter.city !== null || filter.century !== null;
  // The scale stays put while filters change the bars.
  const bins = useMemo(() => {
    const kept = new Map(centuryBins(inCity.map((c) => c.year)).map((b) => [b.start, b.n]));
    return centuryBins(all.map((c) => c.year)).map((b) => ({ ...b, n: kept.get(b.start) ?? 0 }));
  }, [all, inCity.length, filter.city, time]);
  const reach = [new Set(shown.map(cityKey)).size, new Set(shown.map((c) => centuryStart(c.year))).size];
  const cityName = filter.city !== null && all.find((c) => cityKey(c) === filter.city);
  const origin = atlas.centers.find((c) => c.en === work.cityEn || cityKey(c) === cityKey(work));
  const author = work.authorId ? atlas.scholarById.get(work.authorId) : undefined;

  const list = useRef<HTMLOListElement>(null);
  const hovering = useRef(false);
  /** The choice last brought into view. */
  const settled = useRef<Focus | null>(null);
  useEffect(() => {
    // Whatever is pointed at or chosen on the map comes into view here; brief passes over a line do not.
    // A row under the pointer stays put, unless it has just been chosen and grown.
    if (!pinned) settled.current = null;
    if (!(hover ?? pinned) || (hovering.current && settled.current === pinned)) return;
    const wait = setTimeout(() => {
      const row = list.current?.querySelector(!hover || hover.city === pinned?.city ? '.chosen' : '.on') ?? list.current?.querySelector('.on');
      settled.current = pinned;
      if (row) bringIntoView(row);
    }, 90);
    return () => clearTimeout(wait);
  }, [hover, pinned]);
  const matches = (f: Focus | null, c: Commentary) => f !== null && f.city === cityKey(c) && (f.workId === null || f.workId === c.workId);

  return (
    <Card
      subject={work.id}
      kicker={`${work.category} · ${formatYear(work.year)}`}
      en={work.title}
      he={work.heTitle}
      onClose={onClose}
      head={
        <>
          <div className="sub">
            {(author ?? work.authorEn) && (
              <Names
                en={
                  author ? (
                    <button type="button" onClick={() => onScholar(author.id)}>
                      {author.en}
                    </button>
                  ) : (
                    work.authorEn
                  )
                }
                he={author?.he ?? work.authorHe}
              />
            )}
            <div>
              <Names en={work.cityEn} he={work.cityHe} />
              {work.sefariaUrl && (
                <a href={work.sefariaUrl} target="_blank" rel="noreferrer">
                  Read on Sefaria ↗
                </a>
              )}
            </div>
          </div>
          <hr />
          <p className="tally">
            <b>{filtered ? `${shown.length} of ${all.length}` : all.length}</b> {all.length === 1 ? 'commentary' : 'commentaries'}
            {shown.length > 0 && ` · Across ${plural(reach[0], 'city', 'cities')} and ${plural(reach[1], 'century', 'centuries')}`}
          </p>
          {bins.length > 0 && (
            <Histogram
              bins={bins}
              count={(n) => plural(n, 'commentary', 'commentaries')}
              label="Commentaries by century"
              active={filter.century}
              onHover={onCentury}
              onPick={(start) => onFilter({ ...filter, century: filter.century === start ? null : start })}
            />
          )}
          {(cityName || filter.century !== null) && (
            <div className="filters">
              {cityName && (
                <button type="button" title="Show every city" onClick={() => onFilter({ ...filter, city: null })}>
                  City: <Named en={shortName(cityName.cityEn)} he={cityName.cityHe} /> ({timely.filter((c) => cityKey(c) === filter.city).length}) <span aria-hidden="true">×</span>
                </button>
              )}
              {filter.century !== null && (
                <button type="button" title="Show every century" onClick={() => onFilter({ ...filter, century: null })}>
                  Century: {centuryLabel(filter.century)} <span aria-hidden="true">×</span>
                </button>
              )}
            </div>
          )}
        </>
      }
    >
      {shown.length === 0 && (
        <p className="empty">{all.length ? 'None match. Clear the filters, or choose “All eras” on the timeline, to see every one.' : 'No commentaries on this work are recorded.'}</p>
      )}
      <ol
        className="commentaries"
        ref={list}
        onPointerLeave={() => {
          hovering.current = false;
          onHover(null);
        }}
      >
        {shown.map((c) => {
          const chosen = pinned?.workId === c.workId;
          return (
            <li
              key={c.workId}
              data-work={c.workId}
              className={chosen ? 'on chosen' : matches(hover, c) || (!hover && matches(pinned, c)) ? 'on' : undefined}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'mouse') return;
                hovering.current = true;
                onHover({ city: cityKey(c), workId: c.workId });
              }}
              onClick={(e) => {
                // The whole row selects, except for its links to the author and to Sefaria.
                if (!(e.target as Element).closest('a, .meta button')) onSelect(c);
              }}
            >
              <span className="year">{c.year < 0 ? `${-c.year} BCE` : c.year}</span>
              <div>
                <button type="button" className="title" aria-pressed={chosen} title={`Show ${c.cityEn} on the map`}>
                  <Named en={c.title} he={c.heTitle} />
                </button>
                <div className="meta">
                  {c.authorEn && (
                    <Names
                      en={
                        c.authorId && atlas.scholarById.has(c.authorId) ? (
                          <button type="button" onClick={() => onScholar(c.authorId!)}>
                            {c.authorEn}
                          </button>
                        ) : (
                          c.authorEn
                        )
                      }
                      he={c.authorHe}
                    />
                  )}
                </div>
                <div className="meta">
                  <Named en={c.cityEn} he={c.cityHe} />
                  {!sameKind.has(c.relationship) && ` · ${c.relationship}`}
                </div>
                {chosen && (
                  <div className="detail">
                    {lang === 'both' && <He>{c.heTitle}</He>}
                    {c.sefariaUrl ? (
                      <a href={c.sefariaUrl} target="_blank" rel="noreferrer">
                        Read on Sefaria ↗
                      </a>
                    ) : (
                      <span>Not available on Sefaria</span>
                    )}
                  </div>
                )}
              </div>
              {c.sefariaUrl && !chosen && (
                <a href={c.sefariaUrl} target="_blank" rel="noreferrer" aria-label={`${c.title} on Sefaria`} title="Open on Sefaria">
                  ↗
                </a>
              )}
            </li>
          );
        })}
      </ol>
      <Explore
        links={[
          ...(author
            ? [{ key: 'author', label: <>Explore <Named en={possessive(midSentence(shortName(author.en)))} he={author.he} /> teachers &amp; students</>, onClick: () => onScholar(author.id) }]
            : []),
          ...(origin
            ? [{ key: 'city', label: <><Named en={shortName(origin.en)} he={origin.he} /> as a center of learning</>, onClick: () => onCenter(origin.id) }]
            : []),
        ]}
      />
    </Card>
  );
}

export default memo(CommentaryPanel);
