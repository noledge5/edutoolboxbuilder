// Labor Unterricht, stage 2, variant "Eingabeleiste": a bar right above the keyboard (or at the bottom, with a hardware
// keyboard) that names the field, shows what is typed in large letters and steps to the previous or next field. The
// field itself stays the one on the page (so Scribble works there too); the bar only shows and steps. Its buttons do
// not take the focus, so the keyboard stays up.
import type { SyntheticEvent } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Icon } from '../../icons';
import { nachbarFeld } from './eingaben';
import { springe } from './Felder';

/** Height of the bar (CSS px, without the safe area); the page keeps its fields above it. */
export const LEISTE_H = 68;

const halten = (e: SyntheticEvent) => e.preventDefault();

/** A long text shows its end, where the typing is. */
const ende = (t: string) => (t.length > 80 ? '…' + t.slice(-80) : t).replace(/\n/g, ' ⏎ ');

export function Eingabeleiste({ feld, text, tastatur }: { feld: HTMLElement; text: string; tastatur: boolean }) {
  const knopf = (r: 1 | -1) => (
    <button
      type="button"
      className="ul-rund is-klein"
      aria-label={r < 0 ? 'Voriges Feld' : 'Nächstes Feld'}
      title={r < 0 ? 'Voriges Feld' : 'Nächstes Feld'}
      disabled={!nachbarFeld(feld, r)}
      onPointerDown={halten}
      onMouseDown={halten}
      onClick={() => springe(feld, r)}
    >
      <Icon icon={r < 0 ? ChevronUp : ChevronDown} size={22} />
    </button>
  );
  return (
    <div className={'ul-eingabeleiste' + (tastatur ? '' : ' is-ohne-tastatur')} role="group" aria-label="Eingabe">
      <div className="ul-eingabeleiste-text">
        <span className="ul-eingabeleiste-name">{feld.getAttribute('aria-label')}</span>
        <span className={'ul-eingabeleiste-wert' + (text ? '' : ' is-leer')}>{text ? ende(text) : 'Tippen oder mit dem Pencil hineinschreiben'}</span>
      </div>
      {knopf(-1)}
      {knopf(1)}
      <button type="button" className="ui-btn btn-primary ul-eingabeleiste-fertig" onPointerDown={halten} onMouseDown={halten} onClick={() => feld.blur()}>
        Fertig
      </button>
    </div>
  );
}
