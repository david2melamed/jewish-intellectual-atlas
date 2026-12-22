import { Fragment, memo, useMemo } from 'react';
import type { Atlas, Scholar } from '../types';
import { worksOf } from '../lib/data';
import { midSentence, possessive, pronounsOf, shortName } from '../lib/text';
import { lifespan } from '../lib/time';
import Card, { Clipped } from './Card';
import { Explore, Heading, Named, Names, Person } from './Name';

const PLACE_NOTE: Partial<Record<Scholar['placeBasis'], string>> = {
  born: 'place of birth',
  died: 'place of death',
  region: 'approximate region',
};

interface Props {
  atlas: Atlas;
  scholar: Scholar;
  /** The scholars visited on the way here, most recent last. */
  trail: Scholar[];
  onBack(steps: number): void;
  onScholar(id: string): void;
  onCenter(id: string): void;
  onWork(id: string): void;
  onClose(): void;
}

function ScholarCard({ atlas, scholar: s, trail, onBack, onScholar, onCenter, onWork, onClose }: Props) {
  const works = useMemo(() => worksOf(atlas, s), [atlas, s]);
  const teachers = atlas.teachers.get(s.id) ?? [];
  const students = atlas.students.get(s.id) ?? [];
  const traced = works.reduce<(typeof works)[number]['work']>(
    (best, { work }) => (work && work.commentaryCount > (best?.commentaryCount ?? 0) ? work : best),
    null,
  );
  const city = atlas.centers.find((c) => c.id === s.centerId);
  const note = PLACE_NOTE[s.placeBasis];
  const { possessive: whose, teachersHe, studentsHe } = pronounsOf(s);
  const last = trail[trail.length - 1];

  const people = (list: Scholar[]) => (
    <ul className="people" key={s.id}>
      <Clipped items={list} limit={5}>
        {(p) => (
          <li key={p.id}>
            <Person en={p.en} he={p.he} note={<Named en={p.cityEn} he={p.cityHe} />} onClick={() => onScholar(p.id)} />
          </li>
        )}
      </Clipped>
    </ul>
  );

  return (
    <Card
      subject={s.id}
      crumbs={
        last && (
          <nav className="crumbs" aria-label="Scholars visited">
            <button type="button" onClick={() => onBack(1)}>
              ← Back to <Named en={midSentence(shortName(last.en))} he={last.he} />
            </button>
            {trail.length > 1 && (
              <span>
                {trail.slice(-3).map((t, i, row) => (
                  <Fragment key={t.id}>
                    <button type="button" onClick={() => onBack(row.length - i)}>
                      <Named en={shortName(t.en)} he={t.he} />
                    </button>
                    {' › '}
                  </Fragment>
                ))}
                <Named en={shortName(s.en)} he={s.he} />
              </span>
            )}
          </nav>
        )
      }
      kicker={`${s.era} · ${lifespan(s)}`}
      en={s.en}
      he={s.he}
      onClose={onClose}
      head={
        <div className="sub">
          <Names en={s.cityEn} he={s.cityHe} />
          {note && <span className="basis"> ({note})</span>}
        </div>
      }
    >
      {s.bio && <p className="summary">{s.bio}</p>}

      {teachers.length > 0 && (
        <section className="kin up">
          <Heading en={`${whose} ${teachers.length > 1 ? 'teachers' : 'teacher'}`} he={teachersHe} />
          {people(teachers)}
        </section>
      )}
      {students.length > 0 && (
        <section className="kin down">
          <Heading en={`${whose} ${students.length > 1 ? 'students' : 'student'}`} he={studentsHe} />
          {people(students)}
        </section>
      )}
      {teachers.length + students.length === 0 && (
        <>
          <hr />
          <p className="empty">No teachers or students are recorded for this scholar.</p>
        </>
      )}

      {works.length > 0 && (
        <>
          <hr />
          <Heading en="Major works" he="ספרים" />
          <ul className="works" key={s.id}>
            <Clipped items={works} limit={6}>
              {({ title, work }) => (
                <li key={work?.id ?? title}>
                  {work && work.commentaryCount > 0 ? (
                    <button type="button" onClick={() => onWork(work.id)} title="Trace its commentaries">
                      <span>{title}</span>
                      <small>
                        {work.commentaryCount} {work.commentaryCount === 1 ? 'commentary' : 'commentaries'}
                      </small>
                    </button>
                  ) : work?.sefariaUrl ? (
                    <a href={work.sefariaUrl} target="_blank" rel="noreferrer">
                      <span>{title}</span>
                      <small>Sefaria ↗</small>
                    </a>
                  ) : (
                    <span>{title}</span>
                  )}
                </li>
              )}
            </Clipped>
          </ul>
        </>
      )}

      <Explore
        links={[
          ...(city
            ? [{ key: 'city', label: <><Named en={shortName(city.en)} he={city.he} /> as a center of learning</>, onClick: () => onCenter(city.id) }]
            : []),
          ...(traced
            ? [{ key: 'works', label: <>Commentaries on <Named en={possessive(midSentence(shortName(s.en)))} he={s.he} /> works</>, onClick: () => onWork(traced.id) }]
            : []),
        ]}
      />

      {(s.sefariaUrl || s.wikiUrl || s.heWikiUrl) && (
        <div className="links">
          {s.sefariaUrl && (
            <a href={s.sefariaUrl} target="_blank" rel="noreferrer">
              Sefaria ↗
            </a>
          )}
          {s.wikiUrl && (
            <a href={s.wikiUrl} target="_blank" rel="noreferrer">
              Wikipedia ↗
            </a>
          )}
          {s.heWikiUrl && (
            <a href={s.heWikiUrl} target="_blank" rel="noreferrer" lang="he">
              ויקיפדיה ↗
            </a>
          )}
        </div>
      )}
    </Card>
  );
}

export default memo(ScholarCard);
