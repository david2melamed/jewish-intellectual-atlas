import { memo } from 'react';
import type { Mode, Scholar, Work } from '../types';
import { possessive, shortName, theTitle } from '../lib/text';
import { Named } from './Name';

const Line = ({ color, faint }: { color: 'brass' | 'steel'; faint?: boolean }) => (
  <svg className={`key ${color}${faint ? ' faint' : ''}`} viewBox="0 0 30 10" width="30" height="10" aria-hidden="true">
    <path d="M1 5H28M23.5 1.8 28.4 5 23.5 8.2" />
  </svg>
);
const Circle = ({ ring }: { ring?: boolean }) => (
  <svg className={ring ? 'key ring' : 'key circle'} viewBox="0 0 30 16" width="30" height="16" aria-hidden="true">
    {ring ? (
      <>
        <circle cx="15" cy="8" r="7" />
        <circle cx="15" cy="8" r="4.8" />
        <circle className="core" cx="15" cy="8" r="2.6" />
      </>
    ) : (
      <>
        <circle cx="7" cy="10" r="3" />
        <circle cx="19" cy="8" r="7" />
      </>
    )}
  </svg>
);

interface Props {
  mode: Mode;
  scholar: Scholar | null;
  /** Generations drawn at present. */
  depth: number;
  work: Work | null;
}

/** What the marks on the map mean, above the zoom controls. */
function Legend({ mode, scholar, depth, work }: Props) {
  const who = scholar && shortName(scholar.en);
  const whose = (word: string) =>
    who ? (
      <span>
        <Named en={possessive(who)} he={scholar.he} /> {word}
      </span>
    ) : (
      <span className="cap">{word}</span>
    );
  const book = work && <Named en={theTitle(work.title)} he={work.heTitle} />;
  return (
    <section className="legend" aria-label="Map legend">
      <ul>
        {mode === 'centers' && (
          <>
            <li>
              <Line color="brass" />
              Migration of Torah centers
            </li>
            <li>
              <Circle />
              Bigger circles mean more scholars (in this atlas)
            </li>
          </>
        )}
        {mode === 'scholars' && (
          <>
            <li>
              <Line color="steel" />
              {whose('teachers')}
            </li>
            <li>
              <Line color="brass" />
              {whose('students')}
            </li>
            {scholar && depth > 1 && (
              <li className="extra">
                <Line color="steel" faint />
                Earlier / later generations
              </li>
            )}
          </>
        )}
        {mode === 'commentaries' && (
          <>
            <li>
              <Circle ring />
              <span>Where {book ?? 'the book'} was written</span>
            </li>
            <li>
              <Line color="steel" />
              Where commentaries were written
            </li>
          </>
        )}
      </ul>
      <p>
        {mode === 'centers' && 'Click any city or line'}
        {mode === 'scholars' && (scholar ? 'Click any line or scholar' : 'Click any scholar')}
        {mode === 'commentaries' && (work ? 'Click any city or line to read' : 'Choose a book to see its reach')}
      </p>
    </section>
  );
}

export default memo(Legend);
