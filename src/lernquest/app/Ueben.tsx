// „Üben“ (23.12.2026, before two tabs „Aufgaben“ and „Wiederholen“): under „Heute“ the day's path, what is due again, the
// story and the training; under „Woche“ the week's goal, the records and the class task.
import type { ReactNode } from 'react';
import { SymbolMuenze } from '../figuren/symbole';
import type { WeltId } from '../figuren/welten';
import { heute, mitZahl, TRAINING_AB, WDH_RUNDE, woche, WOCHENZIEL } from '../rules';
import { tagesWeg } from '../tagesweg';
import type { Paket, Stand } from '../types';
import { AvatarBild } from './avatar';
import { KlassenAufgabeBox, TagesListe, TruhenFortschritt, Wochenziel } from './Fortschritt';
import { Fuchs } from './Fuchs';
import { FUCHS_ZUEGE, HELD_ZUEGE, Kitzeln } from './Kitzeln';
import { Posten } from './RundenSzene';
import { DuGegenDich, WochenHuete, WochenZusage } from './Selbst';
import { DAVOR, WeltSzene } from './WeltSzene';
import { WissenKarte } from './Wissen';

export type UebenAnsicht = 'heute' | 'woche';

export interface UebenProps {
  ansicht: UebenAnsicht;
  setAnsicht: (a: UebenAnsicht) => void;
  kind: string;
  stand: Stand;
  /** The world of the region the child is in. */
  welt: WeltId;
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

/** From one post of the way to the next, in units of the scene. */
const ETAPPE = 84;

/** The way of the day, or of the week, as a scene (24.12.2026; before, this page was a plain list): a post for each of the
 *  three tasks or learning days, the fox waits at the last one, the hero stands where the child is. */
function WegSzene({ welt, stand, ansicht }: { welt: WeltId; stand: Stand; ansicht: UebenAnsicht }) {
  const tag = ansicht === 'heute';
  const n = tag ? 3 : WOCHENZIEL;
  const fertig = tag ? tagesWeg(stand.aufgaben, heute()).fertig : Math.min(n, woche(stand.tage).diese);
  const da = fertig === n;
  return (
    <WeltSzene
      welt={welt}
      className="lq-ueben-szene"
      stand={[0.17, 0.27]}
      hoch={212}
      breitMin={ETAPPE * n + 72}
      ziel={(weit) => ({ x: Math.max(weit - 60, ETAPPE * n + 130), y: -22, k: 0.7 })}
      amWeg={Array.from({ length: n }, (_, i) => (
        <Posten key={i} x={DAVOR + (i + 1) * ETAPPE - 34} da={i < fertig} letzter={i === n - 1} />
      ))}
      davor={
        <div className="lq-hb-schild">
          <h1>Üben</h1>
          <span>{tag ? (da ? 'Für heute geschafft' : `Heute ${fertig} von ${n}`) : da ? 'Wochenziel geschafft' : `Diese Woche ${fertig} von ${n}`}</span>
        </div>
      }
    >
      {() => (
        <>
          <span className="lqr-feind lq-ueben-fuchs" style={{ left: ETAPPE * n + 4 }}>
            <Kitzeln zuege={FUCHS_ZUEGE}>{(zug, nr) => <Fuchs key={nr} pose={da ? 'jubeln' : 'winken'} groesse={88} animation={zug} />}</Kitzeln>
          </span>
          <span className="lq-ueben-held" style={{ transform: `translateX(${fertig * ETAPPE - (da ? 26 : 0)}px)` }}>
            <Kitzeln zuege={HELD_ZUEGE} className="lqr-laeufer">
              {(zug, nr) => <AvatarBild key={nr} avatar={{ ...stand.avatar, hintergrund: '' }} pose={da ? 'jubeln' : undefined} animation={zug} lebendig />}
            </Kitzeln>
          </span>
        </>
      )}
    </WeltSzene>
  );
}

export function UebenSeite(p: UebenProps) {
  const { ansicht, stand, dran, morgen, schwer } = p;
  return (
    <div className="lq-ueben">
      <WegSzene welt={p.welt} stand={stand} ansicht={ansicht} />
      <div className="lq-umschalter lq-aufgaben-reiter" role="group" aria-label="Ansicht">
        {(['heute', 'woche'] as const).map((a) => (
          <button key={a} type="button" className={ansicht === a ? 'an' : ''} aria-pressed={ansicht === a} onClick={() => p.setAnsicht(a)}>
            {a === 'heute' ? 'Heute' : 'Woche'}
          </button>
        ))}
      </div>
      {ansicht === 'heute' ? (
        <div className="lq-ueben-inhalt">
          <section className="lq-box lq-weg-heute" aria-labelledby="lq-weg-titel">
            <div className="lq-zeile-zwischen">
              <h2 id="lq-weg-titel">Dein Weg heute</h2>
              <small className="lq-gold-zahl lq-mit-muenze">
                Ziel <SymbolMuenze groesse={20} />+{tagesWeg(stand.aufgaben, heute()).bonus}
                <span className="lq-unsichtbar"> Münzen</span>
              </small>
            </div>
            <TagesListe stand={stand} />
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
        </div>
      ) : (
        <div className="lq-ueben-inhalt">
          <Wochenziel tage={stand.tage} />
          <WochenZusage kind={p.kind} tage={stand.tage} />
          <WochenHuete kind={p.kind} tage={stand.tage} />
          <DuGegenDich kind={p.kind} stand={stand} />
          <KlassenAufgabeBox stand={stand} />
        </div>
      )}
    </div>
  );
}
