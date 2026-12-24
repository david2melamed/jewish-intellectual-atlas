import type { LanguageMode } from '../state/types';

const OPTIONS: { id: LanguageMode; text: string; label: string }[] = [
  { id: 'en', text: 'EN', label: 'Names in English' },
  { id: 'he', text: 'עב', label: 'Names in Hebrew' },
];

export default function LanguageToggle({ language, onChange }: { language: LanguageMode; onChange(l: LanguageMode): void }) {
  return (
    <div className="lang" data-testid="lang-toggle" role="group" aria-label="Language of names" data-solid>
      {OPTIONS.map((o) => (
        <button key={o.id} type="button" data-lang={o.id} lang={o.id} aria-label={o.label} aria-pressed={language === o.id} onClick={() => onChange(o.id)}>
          {o.text}
        </button>
      ))}
    </div>
  );
}
