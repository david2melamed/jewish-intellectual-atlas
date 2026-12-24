import { createContext, useContext, type ReactNode } from 'react';
import { nameIn } from '../lib/names';
import type { LanguageMode } from '../state/types';

export const LanguageContext = createContext<LanguageMode>('en');
export const useLanguage = () => useContext(LanguageContext);

/** Hebrew text, isolated from the English around it. */
export const He = ({ children, className = 'he' }: { children: string; className?: string }) => (
  <bdi className={className} lang="he" dir="rtl">
    {children}
  </bdi>
);

/** A name in the chosen language. Where no Hebrew is on record it stays in English, and says so to the tests. */
export function Name({ en, he, short }: { en: string; he?: string | null; short?: boolean }) {
  const shown = nameIn(useLanguage(), en, he, short);
  if (shown.he) return <He>{shown.text}</He>;
  return shown.fallback ? <span data-lang-fallback="true">{shown.text}</span> : <>{shown.text}</>;
}

export function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section>
      <h3>
        {title}
        {count !== undefined && <span className="num">{count.toLocaleString('en-US')}</span>}
      </h3>
      {children}
    </section>
  );
}
