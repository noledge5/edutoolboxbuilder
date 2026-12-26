// The end of a round (rebuilt 23.12.2026): the hero and how it went, what the round brought, what is new in one plain list,
// what to take away, and one main button – the next step of the day's path (tagesweg.ts), or a clear end once the day's
// path is walked.
import { useEffect, useRef, type ReactNode } from 'react';
import { SymbolFlamme, SymbolKlasse, SymbolMuenze, SymbolStern, SymbolStufe, SymbolTruhe } from '../figuren/symbole';
import { WELTEN, weltVon } from '../figuren/welten';
import { MEILENSTEIN_GUT, waechterLeben } from '../karte';
import { kannDerRegion, meilensteinNeu } from '../selbst';
import { geschafft, laengsteSerie, LADEN_AB, merksatz, mitZahl, rundenFazit, rundenZahl, STERNE_JE_TRUHE, TAGESAUFGABEN, titel, woche, WOCHENZIEL } from '../rules';
import { SELTENHEITEN } from '../teile';
import type { Paket, Stand } from '../types';
import { AbzeichenNeu } from './Abzeichen';
import { AvatarBild } from './avatar';
import { clipFuerWoche } from './clips';
import { auftritt } from './feder';
import { Sterne } from './Fortschritt';
import { Fuchs } from './Fuchs';
import { HakenIcon, KreuzIcon } from './icons';
import { Jubel } from './Jubel';
import { FUCHS_ZUEGE, HELD_ZUEGE, Kitzeln } from './Kitzeln';
import type { Screen } from './screen';
import { IchKann } from './Selbst';
import { Rich } from './Uebungen';
import { WaechterBild } from './Waechter';
import { WeltSzene } from './WeltSzene';
import { WochenVideo } from './WochenVideo';
import { Zaehler } from './Zaehler';

export type ErgebnisScreen = Extract<Screen, { kind: 'ergebnis' }>;

/** The parts of the result come in one after the other; the buttons are there at once. */
function Auftritt() {
  useEffect(() => auftritt(document.querySelectorAll('.lq-ergebnis-blatt > :not(.lq-sterne, .lq-ergebnis-knoepfe, .lq-platz, .lq-video-grund)'), 60, 120), []);
  return null;
}

export interface ErgebnisProps {
  screen: ErgebnisScreen;
  stand: Stand;
  paket?: Paket;
  pakete: Paket[];
  /** The same round (or fight, or training) once more. */
  nochmal: () => void;
  /** The station's next round that is not done yet. */
  naechsteRunde?: () => void;
  /** What the day's path offers now. */
  weiter?: { text: string; los: () => void };
  /** The day's three tasks are done: going on is an offer, no more. */
  tagFertig: boolean;
  onTruhe: () => void;
  onKarte: () => void;
}

export function ErgebnisSeite({ screen: e, stand, paket: p, pakete, nochmal, naechsteRunde, weiter, tagFertig, onTruhe, onKarte }: ErgebnisProps) {
  const blatt = useRef<HTMLElement>(null);
  const w = woche(stand.tage);
  const fazit = rundenFazit(e.richtig, e.gesamt);
  // „Fast!“ only for a station's round, which can be played again at once; what was missed in „Wiederholen“ comes back by itself.
  const schwach = fazit === 'schwach' && !!p;
  const ms = e.meilenstein;
  const sieg = !!ms && e.richtig * 100 >= e.gesamt * MEILENSTEIN_GUT;
  const trauer = schwach || (!!ms && !sieg);
  const titelText = e.training ? 'Gut geübt!' : ms ? (sieg ? 'Wächter besiegt!' : 'Noch nicht besiegt') : schwach ? 'Fast!' : !e.stunde ? 'Wiederholt!' : e.sterneJetzt > 0 && e.sterneVorher === 0 ? 'Station geschafft!' : fazit === 'perfekt' ? 'Perfekt!' : 'Runde geschafft!';
  const welt = p ? weltVon(p.modul.id, p.modul.nummer) : WELTEN[ms?.welt ?? 'wiese'];
  const stationFertig = !!p && Array.from({ length: rundenZahl(p.uebungen.length) }, (_, i) => i).every((i) => geschafft(stand.bestwerte[p.stunde]?.[i]));
  // „Ich kann …“: after the last open round of a station, and after beating the region's guard.
  const kann = ms && sieg ? kannDerRegion(pakete, ms.id) : p && !schwach && !e.wiederholung && stationFertig ? (p.kann ?? []) : [];
  // keyed by position too: a Meilenstein or a review mixes stations, whose exercise ids may repeat
  const mitnehmen = (e.verpasst ?? []).map((u, i) => ({ id: `${i}:${u.id}`, m: merksatz(u) })).filter((z) => z.m);
  const clip = e.punktePlus > 0 ? clipFuerWoche(w.geschafft) : null;

  // One main button and at most one beside it.
  const karte = { text: 'Zur Karte', los: onKarte };
  const vor = trauer || e.training ? { text: e.training ? 'Nochmal üben' : ms ? 'Nochmal kämpfen' : 'Runde nochmal spielen', los: nochmal } : naechsteRunde ? { text: 'Nächste Runde', los: naechsteRunde } : weiter;
  const haupt = e.truhenPlus > 0 ? { text: 'Truhe öffnen', los: onTruhe } : tagFertig && !trauer ? karte : (vor ?? karte);
  const neben = haupt === karte ? vor : e.truhenPlus > 0 && vor ? vor : karte;

  return (
    <main className="lq-app lq-ergebnis mit-szene">
      <Auftritt />
      {((!trauer && (e.sterneJetzt > e.sterneVorher || fazit === 'perfekt' || sieg)) || !!e.aufstieg) && <Jubel stark={fazit === 'perfekt' || sieg || !!e.aufstieg} />}
      {/* Hero and fox at the end of the way they just walked, before the region's landmark (24.12.2026: the same world as in
          the round, before it was a green hill). They cheer, or after a weak round the fox comforts. After the Meilenstein
          the region's guard stands there instead: beaten, or still smug. */}
      <WeltSzene
        welt={welt.id}
        className="lq-ergebnis-szene"
        blatt={blatt}
        stand={[0.34, 0.44]}
        hoch={200}
        breitMin={150}
        // On a wide screen the scene is a tall half: the castle stands between the two, higher up the hill.
        ziel={(weit) => (weit < 200 ? { x: 62, y: -52, k: 0.7 } : { x: Math.min(weit - 70, 230), y: -20, k: 0.74 })}
      >
        {() => (
          <>
            <Kitzeln zuege={HELD_ZUEGE} className="lqr-laeufer">
              {(zug, nr) => <AvatarBild key={nr} avatar={{ ...stand.avatar, hintergrund: '' }} pose={trauer ? 'denken' : 'jubeln'} animation={zug ?? (trauer ? 'seufzen' : 'jubeln')} lebendig />}
            </Kitzeln>
            {ms ? (
              <span className="lqr-feind" style={{ left: 40, width: 118 }}>
                <WaechterBild welt={ms.welt} breite={118} besiegt={sieg} />
              </span>
            ) : (
              <Kitzeln zuege={FUCHS_ZUEGE} className="lqr-feind lq-ergebnis-fuchs">
                {(zug, nr) => <Fuchs key={nr} pose={trauer ? 'troesten' : 'jubeln'} groesse={104} animation={zug} />}
              </Kitzeln>
            )}
          </>
        )}
      </WeltSzene>
      <section className="lq-ergebnis-blatt" ref={blatt}>
        {e.stunde && <Sterne n={e.sterneJetzt} vorher={Math.min(e.sterneVorher, e.sterneJetzt)} gross />}
        <h1>{titelText}</h1>
        <p className="lq-untertitel">
          {p ? `${p.titel} · ` : ms ? `${ms.titel} · ` : ''}
          {e.richtig} von {e.gesamt} beim ersten Versuch richtig
        </p>
        <ol className="lq-punkte-reihe" aria-hidden>
          {e.ergebnisse.map((r, i) => (
            <li key={i} className={r ? 'ok' : 'nein'} style={{ animationDelay: `${i * 60}ms` }}>
              {r ? <HakenIcon /> : <KreuzIcon />}
            </li>
          ))}
        </ol>
        {e.fuchsSatz && <p className="lq-fuchs-satz">„{e.fuchsSatz}“</p>}
        {!e.training && (
          <dl className="lq-lohn">
            <div>
              <dt>Erfahrung</dt>
              <dd>
                <SymbolStufe groesse={26} />+<Zaehler wert={e.plus} verzoegerung={450} />
              </dd>
            </div>
            <div>
              <dt>Münzen</dt>
              <dd>
                <SymbolMuenze groesse={26} />+<Zaehler wert={e.muenzenPlus + e.aufgabenPlus} verzoegerung={950} klang />
              </dd>
            </div>
            <div>
              <dt>Lerntage</dt>
              <dd>
                {Math.min(w.diese, WOCHENZIEL)} von {WOCHENZIEL}
              </dd>
            </div>
          </dl>
        )}
        <p className="lq-klein lq-mitte">{satz(e, { schwach, sieg })}</p>
        <Neues e={e} />
        <AbzeichenNeu neu={e.abzeichenNeu ?? []} />
        {kann.length > 0 && <IchKann titel="Das kannst du jetzt" liste={kann.map((text) => ({ text, ok: true }))} />}
        {mitnehmen.length > 0 && (
          <section className="lq-box lq-mitnehmen" aria-labelledby="lq-mitnehmen-titel">
            <h2 id="lq-mitnehmen-titel">Das nimmst du mit</h2>
            <ul>
              {mitnehmen.map(({ id, m }) => (
                <li key={id}>
                  <span>
                    <Rich text={m!.frage} />
                  </span>
                  <strong>
                    <Rich text={m!.antwort} />
                  </strong>
                </li>
              ))}
            </ul>
          </section>
        )}
        {/* The weekly goal reached with this round: the clip of the week (05.12.2026), when there are clips. */}
        {clip && <WochenVideo src={clip} woche={w.geschafft} />}
        <div className="lq-platz" />
        {/* The way on stays at the bottom edge, also when the take-away list makes the page long (27.11.2026). */}
        <div className="lq-ergebnis-knoepfe">
          <button type="button" className={`lq-knopf${e.truhenPlus > 0 ? ' lq-gold' : ''}`} onClick={haupt.los}>
            {haupt.text}
          </button>
          {neben && (
            <button type="button" className="lq-knopf lq-hell" onClick={neben.los}>
              {neben.text}
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

/** The one line under the rewards: what matters most about this round. */
function satz(e: ErgebnisScreen, { schwach, sieg }: { schwach: boolean; sieg: boolean }): string {
  if (e.training) return 'Training zählt nicht für Erfahrung und Münzen. Ob es sitzt, zeigt dir das Wiederholen.';
  if (e.meilenstein)
    return sieg ? 'Du kannst die ganze Region. Stark!' : `Mit ${waechterLeben(e.gesamt)} von ${e.gesamt} richtig beim ersten Versuch fällt er. Übe die Stationen der Region und versuch es nochmal.`;
  if (schwach) return 'Das sitzt noch nicht. Spiel die Runde gleich nochmal, dann klappt es besser.';
  if (!e.plus) return 'Für heute gibt es keine Erfahrung mehr, aber Üben zählt trotzdem.';
  if (!e.stunde) return e.richtig < e.gesamt ? 'Was noch nicht saß, kommt morgen wieder dran.' : 'Alles noch gewusst. Diese Aufgaben kommen jetzt seltener.';
  return sterneHinweis(e.sternePlus, e.sterneJetzt, e.sterneRest);
}

/** The line under a station's result: new stars, and how many are missing for the next chest. */
export function sterneHinweis(plus: number, jetzt: number, rest: number): string {
  const fehlen = STERNE_JE_TRUHE - rest;
  const bis = `noch ${mitZahl(fehlen, 'Stern', 'Sterne')} bis zur nächsten Truhe`;
  const neu = `+${mitZahl(plus, 'Stern', 'Sterne')}`;
  // Fewer stars left over than came in: they filled a chest.
  if (plus > 0) return rest < plus ? `${neu}, die Truhe ist voll. Noch ${fehlen} bis zur nächsten.` : `${neu}, ${bis}.`;
  if (jetzt === 0) return `Spiel alle Runden für den ersten Stern, ${bis}.`;
  if (jetzt < 3) return `Fehlerfreie Runden bringen mehr Sterne, ${bis}.`;
  return `Alle Sterne geholt, ${bis}.`;
}

/** What is new with this round, each thing as one row: no box beside the other shouting. */
function Neues({ e }: { e: ErgebnisScreen }) {
  const zeilen: { id: string; bild: ReactNode; titel: string; text?: string }[] = [];
  const serie = laengsteSerie(e.ergebnisse);
  if (e.truhenPlus > 0)
    zeilen.push({ id: 'truhe', bild: <SymbolTruhe groesse={36} />, titel: e.truhenPlus > 1 ? `${e.truhenPlus} Truhen verdient` : e.waechterTruhe ? 'Truhe vom Wächter' : 'Truhe verdient', text: 'Öffne sie gleich oder später bei deinem Helden.' });
  if (e.aufstieg) {
    const laden = LADEN_AB.indexOf(e.aufstieg);
    zeilen.push({
      id: 'stufe',
      bild: (
        <span className="lq-stufe-abzeichen">
          <SymbolStufe groesse={36} />
          <b>{e.aufstieg}</b>
        </span>
      ),
      titel: `Heldenstufe ${e.aufstieg}`,
      text: `Du bist jetzt „${titel(e.aufstieg)}“.${laden > 0 ? ` Im Laden gibt es jetzt ${SELTENHEITEN[laden].name.toLowerCase()}e Teile.` : ''}`,
    });
  }
  if (e.punktePlus > 0) zeilen.push({ id: 'woche', bild: <SymbolStern groesse={36} />, titel: 'Wochenziel erreicht', text: `+${e.punktePlus} Klassenpunkte, einlösbar unter „Held“ bei den Gutscheinen.` });
  if (e.aufgabenNeu.length)
    zeilen.push({
      id: 'aufgabe',
      bild: <SymbolMuenze groesse={36} />,
      titel: `${e.aufgabenNeu.length > 1 ? 'Tagesaufgaben' : 'Tagesaufgabe'} geschafft`,
      text: `${e.aufgabenNeu.map((id) => TAGESAUFGABEN.find((t) => t.id === id)?.text).join(', ')} · +${e.aufgabenPlus} Münzen`,
    });
  if (e.klassenGeschafft) zeilen.push({ id: 'klasse', bild: <SymbolKlasse groesse={36} />, titel: 'Klassen-Aufgabe geschafft', text: 'Alle, die diese Woche Sterne geholt haben, bekommen eine Truhe.' });
  const hut = e.punktePlus > 0 ? meilensteinNeu(e.wochenziele ?? 0) : null;
  if (hut) zeilen.push({ id: 'hut', bild: <Fuchs pose="jubeln" groesse={44} hut={hut.hut} />, titel: hut.n === 1 ? 'Dein erstes Wochenziel' : `Dein ${hut.n}. Wochenziel`, text: `Dein Fuchs trägt ab jetzt ${hut.akk}.` });
  if (e.rekordNeu?.sitzt) zeilen.push({ id: 'sitzt', bild: <SymbolStern groesse={36} />, titel: 'Neuer Wochenrekord', text: `${e.rekordNeu.sitzt} Aufgaben sitzen jetzt fest.` });
  if (serie >= 3) zeilen.push({ id: 'serie', bild: <SymbolFlamme groesse={36} />, titel: `${serie} richtig in Folge`, text: e.rekordNeu?.serie ? 'So viele wie noch nie' : undefined });
  if (e.altes) zeilen.push({ id: 'altes', bild: <SymbolStern groesse={36} />, titel: `${mitZahl(e.altes, 'alte Aufgabe', 'alte Aufgaben')} mit aufgefrischt` });
  if (!zeilen.length) return null;
  return (
    <ul className="lq-neues" aria-live="polite">
      {zeilen.map((z) => (
        <li key={z.id}>
          <span className="lq-neues-bild" aria-hidden>
            {z.bild}
          </span>
          <div>
            <strong>{z.titel}</strong>
            {z.text && <span>{z.text}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}
