import { useMemo } from 'react';
import { Section } from '../atlas/names';
import { workByTitle } from '../lib/data';
import { plural } from '../lib/text';
import { formatYear, lifespan, migrationInTime } from '../lib/time';
import type { TimeSelection } from '../state/types';
import type { Atlas, Center } from '../types';
import { Clipped, Entry, type Go } from './parts';

export default function CenterView({ atlas, center: c, time, go }: { atlas: Atlas; center: Center; time: TimeSelection; go: Go }) {
  const scholars = c.topScholarIds.flatMap((id) => atlas.scholarById.get(id) ?? []);
  const works = useMemo(() => c.majorWorks.map((title) => ({ title, work: workByTitle(atlas, title) })), [atlas, c]);
  const moves = atlas.migrations.filter((m) => (m.fromCenterId === c.id || m.toCenterId === c.id) && migrationInTime(m, time));
  const curated = atlas.centers.includes(c);
  return (
    <>
      <p className="place">
        {c.region && `${c.region} · `}
        {plural(c.totalScholars, 'scholar')}
      </p>
      <p className="body">{c.summary}</p>
      {moves.length > 0 && (
        <Section title="Migrations" count={moves.length}>
          <ul className="list">
            {moves.map((m) => {
              const out = m.fromCenterId === c.id;
              const other = atlas.centerById.get(out ? m.toCenterId : m.fromCenterId)!;
              return (
                <li key={`${m.fromCenterId}${m.toCenterId}${m.year}`} className="move">
                  <Entry
                    to={{ kind: 'center', id: other.id }}
                    en={other.en}
                    he={other.he}
                    note={
                      <>
                        <span className="num">{m.year}</span> · {out ? 'departed for' : 'arrived from'}
                      </>
                    }
                    go={go}
                  />
                  <p>{m.label.replace(/\.$/, '')}.</p>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
      {curated && !moves.length && <p className="empty">No migrations recorded{time.kind === 'all' ? '' : ' for this time'}.</p>}
      {scholars.length > 0 && (
        <Section title="Leading scholars">
          <Clipped items={scholars} limit={6}>
            {(s) => (
              <li key={s.id}>
                <Entry to={{ kind: 'scholar', id: s.id }} en={s.en} he={s.he} note={<span className="num">{lifespan(s)}</span>} go={go} />
              </li>
            )}
          </Clipped>
        </Section>
      )}
      {works.length > 0 && (
        <Section title="Major works">
          <ul className="list">
            {works.map(({ title, work }) => (
              <li key={title}>
                {work ? (
                  <Entry to={{ kind: 'work', id: work.id }} en={work.title} he={work.heTitle} note={<span className="num">{formatYear(work.year)}</span>} go={go} />
                ) : (
                  <span className="entry plain">
                    <span className="title book">{title}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
