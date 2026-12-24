import { useMemo } from 'react';
import { Name, Section } from '../atlas/names';
import { placeIdOf, worksOf } from '../lib/data';
import { plural } from '../lib/text';
import { lifespan } from '../lib/time';
import { chainOf } from '../map/scene';
import type { Generation } from '../state/types';
import type { Atlas, Scholar } from '../types';
import { Clipped, Entry, Source, type Go } from './parts';

const PLACE_NOTE: Partial<Record<Scholar['placeBasis'], string>> = { born: 'place of birth', died: 'place of death', region: 'approximate region' };

interface Props {
  atlas: Atlas;
  scholar: Scholar;
  generation: Generation;
  onGeneration(g: Generation): void;
  go: Go;
}

export default function ScholarView({ atlas, scholar: s, generation, onGeneration, go }: Props) {
  const works = useMemo(() => worksOf(atlas, s), [atlas, s]);
  const teachers = atlas.teachers.get(s.id) ?? [];
  const students = atlas.students.get(s.id) ?? [];
  const { depth } = chainOf(atlas, s);
  const basis = PLACE_NOTE[s.placeBasis];
  const people = (list: Scholar[]) => (
    <Clipped items={list} limit={6}>
      {(p) => (
        <li key={p.id}>
          <Entry to={{ kind: 'scholar', id: p.id }} en={p.en} he={p.he} note={<span className="num">{lifespan(p)}</span>} go={go} />
        </li>
      )}
    </Clipped>
  );

  return (
    <>
      <p className="place">
        <button type="button" className="inline" data-testid="entity-link" data-entity={`center:${placeIdOf(s)}`} onClick={() => go({ kind: 'center', id: placeIdOf(s) })}>
          <Name en={s.cityEn} he={s.cityHe} />
        </button>
        {basis && <span> ({basis})</span>}
      </p>
      {s.bio && <p className="body">{s.bio}</p>}

      {teachers.length + students.length === 0 ? (
        <p className="empty">No teachers or students recorded.</p>
      ) : (
        <div className="generations" role="group" aria-label="Generations shown on the map">
          <span>Generations on the map</span>
          {([1, 2, 3] as const).map((g) => (
            <button key={g} type="button" data-testid="generation" data-generation={g} aria-label={plural(g, 'generation')} aria-pressed={g === Math.min(generation, depth)} disabled={g > depth} onClick={() => onGeneration(g)}>
              {g}
            </button>
          ))}
        </div>
      )}
      {teachers.length > 0 && (
        <Section title={teachers.length > 1 ? 'Teachers' : 'Teacher'} count={teachers.length}>
          {people(teachers)}
        </Section>
      )}
      {students.length > 0 && (
        <Section title={students.length > 1 ? 'Students' : 'Student'} count={students.length}>
          {people(students)}
        </Section>
      )}
      {works.length > 0 && (
        <Section title="Works" count={works.length}>
          <Clipped items={works} limit={6}>
            {({ title, work }) => (
              <li key={work?.id ?? title}>
                {work ? (
                  <Entry to={{ kind: 'work', id: work.id }} en={title} he={work.heTitle} note={work.commentaryCount ? plural(work.commentaryCount, 'commentary', 'commentaries') : undefined} go={go} />
                ) : (
                  <span className="entry plain">
                    <span className="title book">{title}</span>
                  </span>
                )}
              </li>
            )}
          </Clipped>
        </Section>
      )}
      {(s.sefariaUrl || s.wikiUrl || s.heWikiUrl) && (
        <Section title="Sources">
          <p className="sources">
            {s.sefariaUrl && <Source href={s.sefariaUrl}>Sefaria</Source>}
            {s.wikiUrl && <Source href={s.wikiUrl}>Wikipedia</Source>}
            {s.heWikiUrl && <Source href={s.heWikiUrl}>Hebrew Wikipedia</Source>}
          </p>
        </Section>
      )}
    </>
  );
}
