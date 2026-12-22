import { createContext, useContext, type ReactNode } from 'react';
import type { Lang } from '../types';

/** The language that names are shown in. */
export const LangContext = createContext<Lang>('both');
export const useLang = () => useContext(LangContext);

/** Hebrew text, isolated from the English around it. */
export function He({ children, className = 'he' }: { children: string; className?: string }) {
  if (!children) return null;
  return (
    <bdi className={className} lang="he" dir="rtl">
      {children}
    </bdi>
  );
}

/** One name in running text: Hebrew when that is the chosen language, otherwise English. */
export function Named({ en, he }: { en: string; he?: string | null }) {
  return useLang() === 'he' && he ? <He className="he lone">{he}</He> : <>{en}</>;
}

/** Both names, or whichever one the chosen language calls for. */
export function Names({ en, he, sep = ' ' }: { en: ReactNode; he: string; sep?: string }) {
  const lang = useLang();
  if (lang === 'he' && he) return <He className="he lone">{he}</He>;
  return (
    <>
      {en}
      {lang === 'both' && he && (
        <>
          {sep}
          <He>{he}</He>
        </>
      )}
    </>
  );
}

/** A section heading: "HIS TEACHERS · רבותיו". */
export function Heading({ en, he, className = 'sec' }: { en: string; he: string; className?: string }) {
  return (
    <h3 className={className}>
      <Names en={en} he={he} sep=" · " />
    </h3>
  );
}

/** A list entry for a person: English and Hebrew names on one line, a quiet note beneath. */
export function Person({ en, he, note, onClick }: { en: string; he: string; note: ReactNode; onClick?(): void }) {
  const lang = useLang();
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className="person" {...(onClick && { type: 'button' as const, onClick })}>
      {lang === 'he' && he ? (
        <He className="he lone">{he}</He>
      ) : (
        <>
          <span className="en">{en}</span>
          {lang === 'both' && <He>{he}</He>}
        </>
      )}
      <small>{note}</small>
    </Tag>
  );
}

/** Links onward to the other two views, at the foot of a card. */
export function Explore({ links }: { links: { key: string; label: ReactNode; onClick(): void }[] }) {
  if (!links.length) return null;
  return (
    <nav className="explore" aria-label="Explore further">
      <h3 className="sec">Explore further</h3>
      {links.map((l) => (
        <button key={l.key} type="button" onClick={l.onClick}>
          <span>{l.label}</span>
          <span aria-hidden="true">→</span>
        </button>
      ))}
    </nav>
  );
}
