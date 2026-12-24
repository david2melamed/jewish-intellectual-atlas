import { FIGURES } from '../lib/names';
import type { Selection } from '../state/types';
import { Name } from './names';

/** Five ways in, for a reader who does not yet know whom to look for. */
export default function StartingFigures({ onSelect }: { onSelect(s: Selection): void }) {
  return (
    <ul className="figures" aria-label="Start with a figure">
      {FIGURES.map((f) => (
        <li key={f.id}>
          <button type="button" className="chip" data-testid="famous-chip" data-scholar-id={f.id} data-solid onClick={() => onSelect({ kind: 'scholar', id: f.id })}>
            <Name en={f.en} he={f.he} />
          </button>
        </li>
      ))}
    </ul>
  );
}
