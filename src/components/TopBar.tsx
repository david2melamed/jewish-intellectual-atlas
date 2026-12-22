import type { Lang, Mode } from '../types';
import type { SearchHit } from '../lib/search';
import SearchBox from './SearchBox';

const TABS: { id: Mode; label: string }[] = [
  { id: 'centers', label: 'Centers' },
  { id: 'scholars', label: 'Scholars' },
  { id: 'commentaries', label: 'Commentaries' },
];
const LANGS: { id: Lang; label: string; title: string }[] = [
  { id: 'en', label: 'EN', title: 'Names in English' },
  { id: 'he', label: 'עברית', title: 'Names in Hebrew' },
  { id: 'both', label: 'Both', title: 'Names in English and Hebrew' },
];

interface Props {
  mode: Mode;
  onMode(mode: Mode): void;
  lang: Lang;
  onLang(lang: Lang): void;
  find(query: string): SearchHit[];
  onHit(hit: SearchHit): void;
}

export default function TopBar({ mode, onMode, lang, onLang, find, onHit }: Props) {
  return (
    <header className="top">
      <h1 className="brand">
        <span className="en">The Jewish Intellectual Atlas</span>
        <span className="sep">·</span>
        <span className="he" lang="he" dir="rtl">
          אטלס המחשבה היהודית
        </span>
      </h1>
      <nav className="tabs" aria-label="Map view">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={t.id === mode ? 'active' : undefined}
            aria-current={t.id === mode ? 'page' : undefined}
            onClick={() => onMode(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <SearchBox placeholder="Search scholars, cities, books…" label="Search scholars, cities and books" find={find} onHit={onHit} showKind />
      <div className="seg lang" role="group" aria-label="Language of names">
        {LANGS.map((l) => (
          <button key={l.id} type="button" title={l.title} lang={l.id === 'he' ? 'he' : undefined} aria-pressed={l.id === lang} onClick={() => onLang(l.id)}>
            {l.label}
          </button>
        ))}
      </div>
    </header>
  );
}
