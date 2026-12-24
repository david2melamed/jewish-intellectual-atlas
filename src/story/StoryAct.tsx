import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { FIGURES } from '../lib/names';
import type { BeatIndex, Selection } from '../state/types';
import { useStoryProgress } from './useStoryProgress';

const COPY: { headline: string; copy: string }[] = [
  {
    headline: 'Mapping the Mesorah',
    copy: 'Mapping the Mesorah traces 2,000 years of Jewish Torah scholarship across cities, migrations, and teacher-student chains (mesorah). Scroll the story, or jump straight into the interactive map.',
  },
  {
    headline: 'Built from primary sources',
    copy: 'We pulled records from Sefaria, Wikidata, and Wikipedia to place 6,156 scholars across 1,621 cities, 79 major centers of learning, and 15 regions.',
  },
  {
    headline: 'Fifty-five migrations of learning',
    copy: 'Follow 55 historical migrations as Jewish scholarship moved from Jerusalem and Yavneh to Babylonia, Spain, the Rhineland, Eastern Europe, Israel, and America.',
  },
  {
    headline: 'Teachers, students, and texts',
    copy: 'Trace 1,127 teacher-student links connecting 1,018 scholars, alongside 1,619 works and 5,269 commentaries built around 508 foundational texts.',
  },
  {
    headline: 'Step into the map',
    copy: 'Filter by era, region, scholar, or text to see how the chain held together.',
  },
];

/** Sets the figures in a sentence apart without changing how it reads. */
const withStats = (copy: string): ReactNode[] =>
  copy.split(/(\d[\d,]*\d)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="stat" data-testid="story-stat">
        {part}
      </span>
    ) : (
      part
    ),
  );

interface Props {
  beat: BeatIndex;
  reduced: boolean;
  /** Fading out over the atlas, which is already in use. */
  leaving: boolean;
  onProgress(beat: BeatIndex, revealed: number): void;
  onEnter(selection?: Selection): void;
}

export default function StoryAct({ beat, reduced, leaving, onProgress, onEnter }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const tail = useRef<HTMLDivElement>(null);
  const start = useRef(beat);
  /** The last place on the page, kept while the story fades. */
  const scrolled = useRef(0);

  // Returning from the atlas brings the reader back to the beat they left.
  useLayoutEffect(() => {
    // The atlas locks the page; unlock it before scrolling.
    document.documentElement.dataset.act = 'story';
    const section = root.current!.querySelector<HTMLElement>(`[data-beat="${start.current + 1}"]`)!;
    window.scrollTo({ top: start.current ? section.offsetTop : 0, behavior: 'instant' });
    const keep = () => (scrolled.current = window.scrollY);
    keep();
    window.addEventListener('scroll', keep, { passive: true });
    return () => window.removeEventListener('scroll', keep);
  }, []);
  useLayoutEffect(() => {
    if (leaving) root.current!.scrollTop = scrolled.current;
  }, [leaving]);
  useStoryProgress({ root, tail, active: !leaving, reduced, onProgress, onPast: onEnter });

  return (
    <div className={leaving ? 'story leaving' : 'story'} data-testid="story-container" ref={root} inert={leaving}>
      <button type="button" className="skip" data-testid="story-skip" data-solid onClick={() => onEnter()}>
        Open the map
      </button>
      <main>
        {COPY.map(({ headline, copy }, i) => {
          const Heading = i ? 'h2' : 'h1';
          return (
            <section key={headline} data-beat={i + 1} className={`beat beat-${i + 1}`}>
              <div className="beat-text" data-testid={`story-beat-${i + 1}`} data-active={beat === i}>
                <Heading>{headline}</Heading>
                <p>{withStats(copy)}</p>
                {i === 0 && (
                  <button type="button" className="cta" data-testid="story-hero-map" onClick={() => onEnter()}>
                    Open the interactive map
                  </button>
                )}
                {i === 4 && (
                  <>
                    <button type="button" className="cta" data-testid="story-cta" onClick={() => onEnter()}>
                      Explore the Atlas
                    </button>
                    <ul className="figures" aria-label="Start with a figure">
                      {FIGURES.map((f) => (
                        <li key={f.id}>
                          <button type="button" className="chip" data-testid="famous-chip" data-scholar-id={f.id} onClick={() => onEnter({ kind: 'scholar', id: f.id })}>
                            {f.en}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </section>
          );
        })}
        <div className="tail" ref={tail} aria-hidden="true" />
      </main>
    </div>
  );
}
