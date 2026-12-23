// The menu at the top as a sheet (05.12.2026, Varianten-Labor „menue-form“): the child's hero and level, big switches
// for sound and calm motion, and a clear "Abmelden" – instead of a small list with two ticks and a text link.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SymbolStufe } from '../figuren/symbole';
import { heldenstufe, titel, woche } from '../rules';
import { AUSSCHNITT_KOPF, AvatarBild } from './avatar';
import { useBlatt } from './blatt';
import { RUHIG, spiele } from './feder';
import { leichtAn, setzeLeicht, type Daten } from './speicher';

/** An on/off switch with a title and one line of explanation; the whole row is the target. */
function Schalter({ an, onChange, titel: t, text }: { an: boolean; onChange: (an: boolean) => void; titel: string; text: string }) {
  return (
    <button type="button" role="switch" aria-checked={an} className="lq-schalter" onClick={() => onChange(!an)}>
      <span>
        <strong>{t}</strong>
        <small>{text}</small>
      </span>
      <span className="lq-schalter-bahn" aria-hidden>
        <span />
      </span>
    </button>
  );
}

export interface MenueBlattProps {
  daten: Daten;
  tonAn: boolean;
  setTon: (an: boolean) => void;
  ruhigAn: boolean;
  setRuhig: (an: boolean) => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function MenueBlatt({ daten, tonAn, setTon, ruhigAn, setRuhig, onSignOut, onClose }: MenueBlattProps) {
  const zu = useRef<HTMLButtonElement>(null);
  const blatt = useRef<HTMLDivElement>(null);
  const { zu: schliessen, griff } = useBlatt(blatt, onClose);
  useEffect(() => void spiele(blatt.current, [{ transform: 'translateY(100%)' }, { transform: 'none' }], RUHIG), []);
  const [leicht, setLeicht] = useState(leichtAn);
  const h = heldenstufe(daten.stand.xp);
  const w = woche(daten.stand.tage);
  useEffect(() => {
    // Focus into the sheet, Escape closes it, and focus goes back to the button that opened it.
    const vorher = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    zu.current?.focus();
    const taste = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', taste);
    return () => {
      window.removeEventListener('keydown', taste);
      vorher?.focus();
    };
  }, [onClose]);
  return createPortal(
    <div className="lq-dialog-grund lq-blatt-grund" onClick={(e) => e.target === e.currentTarget && schliessen()}>
      <div ref={blatt} className="lq-dialog lq-blatt" role="dialog" aria-modal="true" aria-labelledby="lq-blatt-titel">
        <div className="lq-blatt-kopf" {...griff}>
          <span className="lq-blatt-bild" aria-hidden>
            <AvatarBild avatar={daten.stand.avatar} ausschnitt={AUSSCHNITT_KOPF} />
          </span>
          <div>
            <h2 id="lq-blatt-titel">{daten.name}</h2>
            <p className="lq-klein">Klasse {daten.klasse}</p>
          </div>
          <button ref={zu} type="button" className="lq-x" aria-label="Schließen" onClick={() => schliessen()}>
            ×
          </button>
        </div>
        <div className="lq-blatt-stufe">
          <span className="lq-stufe-abzeichen" aria-hidden>
            <SymbolStufe groesse={40} />
            <b>{h.stufe}</b>
          </span>
          <div>
            <strong>
              Heldenstufe {h.stufe} · {titel(h.stufe)}
            </strong>
            <span className="lq-xp" role="progressbar" aria-valuemin={0} aria-valuemax={h.noetig} aria-valuenow={h.drin} aria-label={`${h.drin} von ${h.noetig} Erfahrung bis Stufe ${h.stufe + 1}`}>
              <span style={{ width: `${(100 * h.drin) / h.noetig}%` }} />
            </span>
            <span className="lq-klein">
              {h.drin} / {h.noetig} EP bis Stufe {h.stufe + 1} · {w.geschafft} {w.geschafft === 1 ? 'Woche' : 'Wochen'} mit Wochenziel
            </span>
          </div>
        </div>
        <div className="lq-blatt-schalter">
          <Schalter an={tonAn} onChange={setTon} titel="Töne" text="Klänge bei Antworten, Sternen und Truhen" />
          <Schalter an={ruhigAn} onChange={setRuhig} titel="Bewegung reduzieren" text="Weniger Hüpfen, Wackeln und Fliegen" />
          <Schalter
            an={leicht}
            onChange={(an) => {
              setzeLeicht(an);
              setLeicht(an);
            }}
            titel="Leichter lesen"
            text="Größere Schrift und mehr Abstand"
          />
        </div>
        <button type="button" className="lq-knopf lq-hell lq-blatt-abmelden" onClick={onSignOut}>
          Abmelden
        </button>
      </div>
    </div>,
    document.body,
  );
}
