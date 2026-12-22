import { memo, useMemo } from 'react';
import type { Atlas, Center } from '../types';
import { workByTitle } from '../lib/data';
import { centuryBins, centuryLabel, formatYear, lifespan } from '../lib/time';
import { plural, possessive, shortName } from '../lib/text';
import Card, { Clipped } from './Card';
import Histogram from './Histogram';
import { Explore, Named, Names, Person } from './Name';

interface Props {
  atlas: Atlas;
  center: Center;
  onScholar(id: string): void;
  onCenter(id: string): void;
  /** Show the city on the scholars map. */
  onScholars(c: Center): void;
  onWork(id: string): void;
  onClose(): void;
}

function CenterCard({ atlas, center: c, onScholar, onCenter, onScholars, onWork, onClose }: Props) {
  const scholars = c.topScholarIds.flatMap((id) => atlas.scholarById.get(id) ?? []);
  const works = useMemo(() => c.majorWorks.map((title) => ({ title, work: workByTitle(atlas, title) })), [atlas, c]);
  const moves = atlas.migrations.filter((m) => m.fromCenterId === c.id || m.toCenterId === c.id);
  const curated = atlas.centers.includes(c);
  const bins = useMemo(() => centuryBins((atlas.membersByCenter.get(c.id) ?? []).map((s) => s.flourished)), [atlas, c]);
  const peak = bins.reduce((a, b) => (b.n > a.n ? b : a));

  return (
    <Card
      subject={c.id} kicker={curated ? 'Center of Torah learning' : 'City'} en={c.en} he={c.he} onClose={onClose}
      head={
        <>
          <div className="sub">{[c.region, `most active in the ${centuryLabel(peak.start)}`].filter(Boolean).join(' · ')}</div>
          <p className="tally">
            <b>{c.totalScholars.toLocaleString('en-US')}</b> {c.totalScholars === 1 ? 'scholar' : 'scholars'} documented in this atlas
          </p>
        </>
      }
    >
      <p className="summary">{c.summary}</p>

      {bins.length > 0 && (
        <>
          <hr />
          <h3 className="sec">Scholars by century</h3>
          <Histogram bins={bins} count={(n) => plural(n, 'scholar')} label={`Scholars of ${shortName(c.en)} by century`} />
        </>
      )}

      {scholars.length > 0 && (
        <>
          <hr />
          <h3 className="sec">Key scholars</h3>
          <ul className="people" key={c.id}>
            <Clipped items={scholars} limit={7}>
              {(s) => (
                <li key={s.id}>
                  <Person en={s.en} he={s.he} note={lifespan(s, false)} onClick={() => onScholar(s.id)} />
                </li>
              )}
            </Clipped>
          </ul>
        </>
      )}

      {works.length > 0 && (
        <>
          <hr />
          <h3 className="sec">Written here</h3>
          <ul className="works">
            {works.map(({ title, work }) => (
              <li key={title}>
                {work ? (
                  <button type="button" onClick={() => onWork(work.id)}>
                    <span>{title}</span>
                    <small>{formatYear(work.year)}</small>
                  </button>
                ) : (
                  <span>{title}</span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {moves.length > 0 && (
        <>
          <hr />
          <h3 className="sec">Movements of learning</h3>
          <ul className="moves" key={`${c.id}-moves`}>
            <Clipped items={moves} limit={4}>
              {(m) => {
                const other = atlas.centerById.get(m.fromCenterId === c.id ? m.toCenterId : m.fromCenterId)!;
                return (
                  <li key={`${m.fromCenterId}${m.toCenterId}${m.year}`}>
                    <small>
                      {formatYear(m.year)} · {m.fromCenterId === c.id ? 'to' : 'from'}{' '}
                      <Names
                        en={
                          <button type="button" onClick={() => onCenter(other.id)}>
                            {other.en}
                          </button>
                        }
                        he={other.he}
                      />
                    </small>
                    {m.label}
                  </li>
                );
              }}
            </Clipped>
          </ul>
        </>
      )}
      <Explore links={[{ key: 'map', label: <>View <Named en={possessive(shortName(c.en))} he={c.he} /> scholars on the map</>, onClick: () => onScholars(c) }]} />
    </Card>
  );
}

export default memo(CenterCard);
