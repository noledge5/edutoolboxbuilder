// Wochenüberblick (Paket 1 der Duolingo-Studie, 06.12.2026): the first card of a class on the teacher's page. Four
// things at one glance, without a click: weekly goals, who needs help, who has been away, which exercises wobble. The
// numbers come from `ueberblick.ts`, counted like the evaluation further down.
import { useMemo } from 'react';
import type { Library } from '../../library/types';
import { aufgabeKurz, klassenAuswertung } from '../auswertung';
import { WOCHENZIEL } from '../rules';
import type { KlasseInfo } from '../server';
import { WEG_TAGE, wochenUeberblick } from '../ueberblick';

/** `jetzt` only for tests. */
export function Wochenueberblick({ lib, klasse, jetzt }: { lib: Library; klasse: KlasseInfo; jetzt?: Date }) {
  const kinder = useMemo(() => klasse.kinder.filter((k) => !k.geloescht), [klasse]);
  const u = useMemo(() => wochenUeberblick(kinder, klassenAuswertung(lib, klasse.stunden, kinder), jetzt), [kinder, lib, klasse.stunden, jetzt]);
  if (!u.kinder) return null;
  const titel = `lqt-woche-${klasse.id}`;
  return (
    <section className="lqt-card lqt-woche" aria-labelledby={titel}>
      <h2 id={titel}>Wochenüberblick</h2>
      <div className="lqt-woche-zahlen">
        <div className="lqt-zahl">
          <span className="lqt-zahl-name">Wochenziel geschafft</span>
          <span className="lqt-zahl-wert">
            {u.ziel} <small>von {u.kinder}</small>
          </span>
          <span className="lqt-meter" aria-hidden="true">
            <span style={{ width: `${Math.round((u.ziel / u.kinder) * 100)}%` }} />
          </span>
          <span className="lqt-zahl-mehr">
            {WOCHENZIEL} Lerntage diese Woche. Letzte Woche: {u.zielLetzteWoche} von {u.kinder}
          </span>
        </div>
        <div className="lqt-zahl">
          <span className="lqt-zahl-name">Brauchen Hilfe</span>
          <span className="lqt-zahl-wert">{u.hilfe.length}</span>
          <span className="lqt-zahl-mehr">
            {u.hilfe.length
              ? u.hilfe.map((h, i) => (
                  <span key={h.name + i} title={`${h.name}: ${h.wo.join(', ')}`}>
                    {i > 0 && ', '}
                    {h.name}
                  </span>
                ))
              : 'Gerade niemand. Gezählt wie unten bei „Brauchen Hilfe“.'}
          </span>
        </div>
        <div className="lqt-zahl">
          <span className="lqt-zahl-name">Seit {WEG_TAGE} Tagen nicht da</span>
          <span className="lqt-zahl-wert">{u.weg.length}</span>
          <span className="lqt-zahl-mehr">{u.weg.length ? u.weg.map((w) => (w.nie ? `${w.name} (noch nie)` : w.name)).join(', ') : `Alle waren in den letzten ${WEG_TAGE} Tagen da.`}</span>
        </div>
      </div>
      <div className="lqt-woche-wackelt">
        <span className="lqt-zahl-name">Wackelt am meisten</span>
        {u.wackelt.length ? (
          <ol>
            {u.wackelt.map((s) => (
              <li key={s.key} title={`Zuletzt falsch: ${s.namen.join(', ')}`}>
                <span>{aufgabeKurz(s.u)}</span>
                <span className="ev-share is-low">
                  {s.falsch} von {s.geuebt} falsch
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="lqt-hint">Keine Aufgabe, die viele zuletzt falsch hatten.</p>
        )}
      </div>
    </section>
  );
}
