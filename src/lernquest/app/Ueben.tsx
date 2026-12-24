// „Üben“ (23.12.2026, before two tabs „Aufgaben“ and „Wiederholen“): under „Heute“ the day's path, what is due again, the
// story and the training; under „Woche“ the week's goal, the records and the class task.
import type { ReactNode } from 'react';
import { mitZahl, TRAINING_AB, WDH_RUNDE } from '../rules';
import type { Paket, Stand } from '../types';
import { KlassenAufgabeBox, TagesPfad, TruhenFortschritt, Wochenziel } from './Fortschritt';
import { DuGegenDich, WochenHuete, WochenZusage } from './Selbst';
import { WissenKarte } from './Wissen';

export type UebenAnsicht = 'heute' | 'woche';

export interface UebenProps {
  ansicht: UebenAnsicht;
  setAnsicht: (a: UebenAnsicht) => void;
  kind: string;
  stand: Stand;
  pakete: Paket[];
  /** Exercises due now, tomorrow, and repeated today already. */
  dran: number;
  morgen: number;
  schonHeute: number;
  /** The teacher released exercises to practise (before a test). */
  extraHeute: boolean;
  /** Hard cards to train. */
  schwer: number;
  wiederholen: () => void;
  trainieren: () => void;
  onTruhe: () => void;
  /** The cards for the story and the hero's path (they come with their own drawings, later than the page). */
  abenteuer: ReactNode;
}

export function UebenSeite(p: UebenProps) {
  const { ansicht, stand, dran, morgen, schwer } = p;
  return (
    <div className="lq-ueben">
      <h1 className="lq-seitentitel">Üben</h1>
      <div className="lq-umschalter lq-aufgaben-reiter" role="group" aria-label="Ansicht">
        {(['heute', 'woche'] as const).map((a) => (
          <button key={a} type="button" className={ansicht === a ? 'an' : ''} aria-pressed={ansicht === a} onClick={() => p.setAnsicht(a)}>
            {a === 'heute' ? 'Heute' : 'Woche'}
          </button>
        ))}
      </div>
      {ansicht === 'heute' ? (
        <>
          <section className="lq-box lq-weg-heute" aria-labelledby="lq-weg-titel">
            <h2 id="lq-weg-titel">Dein Weg heute</h2>
            <TagesPfad stand={stand} avatar={stand.avatar} />
          </section>
          <section className="lq-box lq-ueben-zeile">
            <div>
              <h2>Wiederholen</h2>
              <p>
                {dran
                  ? `${mitZahl(dran, 'Aufgabe ist', 'Aufgaben sind')} heute dran${dran > WDH_RUNDE ? `, ${WDH_RUNDE} in jeder Runde` : ''}`
                  : p.schonHeute > 0
                    ? 'Für heute genug wiederholt'
                    : 'Gerade ist nichts dran. Was du auf der Karte übst, kommt hier später wieder'}
              </p>
              {p.extraHeute && dran > 0 && <p>Deine Lehrkraft hat Aufgaben zum Üben freigegeben, zum Beispiel vor einer Klassenarbeit.</p>}
              {!dran && morgen > 0 && <p>Morgen {mitZahl(morgen, 'Aufgabe', 'Aufgaben')}</p>}
            </div>
            {dran > 0 && (
              <button type="button" className="lq-knopf" onClick={p.wiederholen}>
                Los
              </button>
            )}
          </section>
          {p.abenteuer}
          {/* Training (28.11.2026): the hardest cards, as often as the child likes, without rewards. */}
          <section className="lq-box lq-ueben-zeile">
            <div>
              <h2>Training</h2>
              <p>{schwer >= TRAINING_AB ? `${mitZahl(schwer, 'Aufgabe fällt', 'Aufgaben fallen')} dir noch schwer. Üben, so oft du willst, ohne Münzen` : 'Gerade fällt dir nichts schwer. Stark'}</p>
            </div>
            {schwer >= TRAINING_AB && (
              <button type="button" className="lq-knopf lq-hell" onClick={p.trainieren}>
                Üben
              </button>
            )}
          </section>
          <TruhenFortschritt rest={stand.sterneRest} truhen={stand.truhen} onOeffnen={p.onTruhe} />
          <WissenKarte pakete={p.pakete} leitner={stand.leitner} />
        </>
      ) : (
        <>
          <Wochenziel tage={stand.tage} />
          <WochenZusage kind={p.kind} tage={stand.tage} />
          <WochenHuete kind={p.kind} tage={stand.tage} />
          <DuGegenDich kind={p.kind} stand={stand} />
          <KlassenAufgabeBox stand={stand} />
        </>
      )}
    </div>
  );
}
