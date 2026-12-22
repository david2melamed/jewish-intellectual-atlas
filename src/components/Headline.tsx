import { useState, type ReactNode } from 'react';
import type { Atlas, Center, Mode, Scholar, Work } from '../types';
import { CENTER_HEADLINES } from '../lib/curated';
import { authorOf } from '../lib/scene';
import { midSentence, plural, pronounsOf, shortName, theTitle } from '../lib/text';
import { formatYear } from '../lib/time';
import { Named } from './Name';

interface Subject {
  atlas: Atlas;
  mode: Mode;
  scholar: Scholar | null;
  center: Center | null;
  work: Work | null;
}

/** Fewer scholars than this, and "center of learning" would be saying too much. */
const FEW = 5;

function copy({ atlas, mode, scholar, center, work }: Subject): [title: ReactNode, note: ReactNode] {
  if (mode === 'centers') {
    if (!center) return ['Where Torah learning flourished', 'Explore how the centers of Jewish learning shifted across the world over 1,800 years.'];
    const city = <Named en={shortName(center.en)} he={center.he} />;
    const curated = CENTER_HEADLINES[center.id];
    const n = center.totalScholars;
    return [
      curated ?? (center.id.startsWith('city:') && n < FEW ? <>The Torah scholars of {city}</> : <>{city}: center of {center.peakEra} Torah</>),
      <>
        {plural(n, 'scholar')} in this atlas {n === 1 ? 'was' : 'were'} associated with {city}.
      </>,
    ];
  }
  if (mode === 'scholars') {
    if (!scholar) return ['Who taught whom?', 'Follow the chain of Torah teachers and students across generations.'];
    const name = <Named en={midSentence(shortName(scholar.en))} he={scholar.he} />;
    return [
      <>The world of {name}</>,
      <>
        See who taught {name} and whom {pronounsOf(scholar).subject} taught.
      </>,
    ];
  }
  if (!work) return ['How one book inspired generations', 'Discover where and when scholars wrote commentaries on foundational Jewish texts.'];
  const n = plural(atlas.commentaries[work.id]?.length ?? 0, 'commentary', 'commentaries');
  const author = authorOf(work);
  const legend = /^traditionally:\s*(.*)/i.exec(work.authorEn)?.[1];
  const opening = author ? (
    <>
      Written by <Named en={midSentence(author)} he={work.authorHe} /> in {formatYear(work.year).replace(' CE', '')}, it
    </>
  ) : legend ? (
    <>
      Traditionally attributed to <Named en={legend} he={work.authorHe} />, it
    </>
  ) : (
    <>Written around {formatYear(work.year).replace(' CE', '')}, it</>
  );
  return [
    <>
      The reach of <Named en={theTitle(work.title)} he={work.heTitle} />
    </>,
    <>
      {opening} inspired {n} recorded in this atlas.
    </>,
  ];
}

/** The editorial headline, set straight on the map. A new one fades in over the old. */
export default function Headline(subject: Subject) {
  const key = `${subject.mode}/${(subject.scholar ?? subject.center ?? subject.work)?.id ?? ''}`;
  const [now, setNow] = useState({ key, subject });
  const [old, setOld] = useState<typeof now | null>(null);
  if (now.key !== key) {
    setOld(now);
    setNow({ key, subject });
  }
  const render = (s: Subject) => {
    const [title, note] = copy(s);
    return (
      <>
        <h2>{title}</h2>
        <p>{note}</p>
      </>
    );
  };
  return (
    <div className="headline" data-solid>
      {old && (
        <div key={old.key} className="leaving" aria-hidden="true" onAnimationEnd={() => setOld(null)}>
          {render(old.subject)}
        </div>
      )}
      <div key={key} className={old ? 'arriving' : undefined}>
        {render(subject)}
      </div>
    </div>
  );
}
