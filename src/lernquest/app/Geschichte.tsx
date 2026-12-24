// The story „Der Nebel des Vergessens“ (quests.ts; 23.12.2026): one chapter as talk, a round of three known exercises,
// talk, … A scene's answers move the story on: the fog over the stage thins with every right one. The nine answers go to
// the server as one normal round of „Wiederholen“, then the chapter is reported for its reward (LernquestApp, `send`).
import { useEffect, useMemo, useRef, useState } from 'react';
import { mitZahl } from '../rules';
import { moebel } from '../moebel';
import { mitThema, PERSONEN, questAufgaben, QUESTS, type PersonId, type Quest, type QuestAufgabe, type Weg, type Zeile } from '../quests';
import { teil } from '../teile';
import type { Paket, Stand } from '../types';
import type { ExtraWiederholen } from '../rules';
import { Nebelgeist } from '../figuren/dorfneu';
import { MoebelBild } from '../figuren/moebel';
import { AvatarBild, TeilBild } from './avatar';
import { Fuchs } from './Fuchs';
import { TruheIcon } from './Held';
import { Jubel } from './Jubel';
import { Runde } from './Runde';
import { sprechen, ton } from './ton';
import { spiele } from './feder';
import './dorfzwei.css';

const nr = (q: Quest) => QUESTS.indexOf(q) + 1;

/** How high someone speaks (MIDI). */
const STIMMLAGE: Record<PersonId, number> = { alma: 62, bruno: 50, lale: 64, noor: 66, juri: 57, runa: 60, nebel: 45, fuchs: 71 };

/** What someone does while saying a line: read from the line itself. */
const geste = (text: string, n: number) => (/!/.test(text) ? (n % 2 ? 'huepfen' : 'hallo') : /\?/.test(text) ? 'umschauen' : /…|leider|fehl|verloren|vergess/i.test(text) ? 'seufzen' : 'nicken');

function Person({ wer, kapitel, geste: g, nr: n }: { wer: PersonId; kapitel: number; geste: string; nr: number }) {
  const p = PERSONEN[wer];
  if (wer === 'fuchs') return <Fuchs key={n} pose="stehen" groesse={190} animation={g === 'umschauen' ? 'nicken' : g === 'hallo' ? 'winken' : g} />;
  if (wer === 'nebel' || !p.avatar) return <Nebelgeist laune={kapitel < 7 ? 'duester' : kapitel < 10 ? 'unsicher' : 'froh'} />;
  return <AvatarBild key={n} avatar={{ ...p.avatar, hintergrund: '' }} lebendig animation={g} className="lqd-person" />;
}

/** A bank of fog, as wide as three stages; it drifts, and with every right answer it draws back a little further. */
const BANK = 'M0 60 C10 30 50 26 66 44 C78 14 130 10 146 36 C160 20 196 18 210 38 C222 12 274 8 292 34 C306 16 344 18 358 40 C370 14 424 12 440 36 C454 20 490 20 504 42 C520 14 566 14 582 38 C594 26 620 30 630 60 V120 H0 Z';

/** The stage: who speaks, the own hero beside them, and the fog that is left. */
function Buehne({ wer, text, nr: n, kapitel, held, jubelt, nebel, ort }: { wer: PersonId; text: string; nr: number; kapitel: number; held: Stand['avatar']; jubelt?: boolean; nebel: number; ort?: string }) {
  const bild = teil(ort);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => void spiele(ref.current, [{ transform: 'translateX(60%) scale(0.94)', opacity: 0 }, { transform: 'none', opacity: 1 }]), [wer]);
  return (
    <div className="lqd-buehne" style={{ ['--nebel' as string]: nebel }}>
      {bild && <TeilBild teil={bild} className="lqd-buehne-ort" />}
      <div className="lqd-buehne-person" ref={ref} key={wer}>
        <Person wer={wer} kapitel={kapitel} geste={geste(text, n)} nr={n} />
      </div>
      <AvatarBild avatar={{ ...held, hintergrund: '' }} className="lqd-buehne-held" lebendig pose={jubelt ? 'jubeln' : undefined} animation={jubelt ? 'jubeln' : undefined} />
      {['hinten', 'mitte', 'vorn', 'oben'].map((x) => (
        <span key={x} className={`lqd-nebel ${x}`} aria-hidden>
          <svg viewBox="0 0 630 120" preserveAspectRatio="none" focusable="false">
            <path d={BANK} />
          </svg>
        </span>
      ))}
    </div>
  );
}

export interface GeschichteProps {
  quest: Quest;
  stand: Stand;
  pakete: Paket[];
  extra?: ExtraWiederholen | null;
  tag: string;
  herzen: number;
  /** The phone's back key, counted by the app. */
  zurueck: number;
  onAbbruch: () => void;
  /** Answers of scenes played when the chapter is left early or is over; they count as repetition either way. */
  onMelden: (ergebnisse: boolean[], leitner: Stand['leitner'], fertig: boolean) => void;
  onTruhe: () => void;
}

export function Geschichte({ quest, stand: standJetzt, pakete, extra, tag, herzen, zurueck, onAbbruch, onMelden, onTruhe }: GeschichteProps) {
  // The place of the chapter: where the first person of its scenes lives, also while the fox or the fog speaks.
  const erste = quest.szenen.flatMap((x) => x.vorher).find((z) => PERSONEN[z.wer].avatar?.hintergrund);
  const ort = erste && PERSONEN[erste.wer].avatar?.hintergrund;
  // The state at the start: the exercises of later scenes must not change when the round is counted.
  const [stand] = useState(standJetzt);
  const kapitel = nr(quest);
  const [szene, setSzene] = useState(0);
  const [phase, setPhase] = useState<'vorher' | 'wahl' | 'runde' | 'nachher' | 'ende' | 'lohn'>('vorher');
  const [zeile, setZeile] = useState(0);
  const [weg, setWeg] = useState<Weg>('ruhig');
  const [ergebnisse, setErgebnisse] = useState<boolean[]>([]);
  const [leitner, setLeitner] = useState<Stand['leitner']>({});
  const [letzte, setLetzte] = useState<boolean[]>([]);
  const [frage, setFrage] = useState(false);
  const s = quest.szenen[szene];
  const paketVon = (st: string) => pakete.find((p) => p.stunde === st);
  const aufgabenFuer = (w: Weg): QuestAufgabe[] => questAufgaben(pakete, stand.leitner, extra, tag, w, new Set(Object.keys(leitner)), `${quest.id}:${szene}`);
  const ruhig = useMemo(() => aufgabenFuer('ruhig'), [szene]); // eslint-disable-line react-hooks/exhaustive-deps
  const [aufgaben, setAufgaben] = useState<QuestAufgabe[]>([]);

  const gehen = () => {
    if (ergebnisse.length && phase !== 'lohn') onMelden(ergebnisse, leitner, false);
    else onAbbruch();
  };
  const fragen = () => (phase === 'lohn' ? onAbbruch() : setFrage(true));
  const start = useRef(zurueck);
  useEffect(() => {
    if (zurueck !== start.current && phase !== 'runde') fragen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zurueck]);

  const losgehen = (w: Weg) => {
    setWeg(w);
    setAufgaben(w === 'ruhig' ? ruhig : aufgabenFuer(w));
    setPhase('runde');
  };
  const nebel = Math.max(0, 1 - (szene * 3 + (phase === 'nachher' ? 3 : 0)) / 9);
  const fertigSein = () => {
    onMelden(ergebnisse, leitner, true);
    ton('truhe');
    setPhase('lohn');
  };

  const gut = letzte.filter(Boolean).length * 2 >= letzte.length;
  const reden: Zeile[] = phase === 'vorher' || phase === 'wahl' ? s.vorher : phase === 'nachher' ? [gut ? s.gut : s.schwer] : quest.ende;
  const jetzt = reden[Math.min(zeile, reden.length - 1)];
  // Whoever speaks murmurs along, each in their own pitch.
  useEffect(() => {
    if (phase !== 'runde' && phase !== 'lohn' && phase !== 'wahl') sprechen(mitThema(jetzt.text, ruhig, paketVon), STIMMLAGE[jetzt.wer]);
  }, [phase, jetzt.text]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'runde')
    return (
      <Runde
        key={`${quest.id}:${szene}:${weg}`}
        uebungen={aufgaben}
        stunde=""
        runde={0}
        stand={stand}
        held={stand.avatar}
        herzen={herzen}
        titel={`${quest.titel} · Szene ${szene + 1} von 3`}
        zurueck={zurueck}
        paketVon={paketVon}
        onAbbruch={gehen}
        onFertig={(_st, _r, e, l) => {
          setErgebnisse([...ergebnisse, ...e]);
          setLeitner({ ...leitner, ...l });
          setLetzte(e);
          setZeile(0);
          setPhase('nachher');
          ton('fertig');
        }}
      />
    );

  if (phase === 'lohn') {
    const t = quest.teil ? teil(quest.teil) : undefined;
    const m = moebel(quest.moebel);
    const da = !!standJetzt.quests?.includes(quest.id);
    const richtig = ergebnisse.filter(Boolean).length;
    return (
      <main className="lq-app lqd-seite lqd-lohn">
        <Jubel stark />
        <Buehne wer={erste?.wer ?? 'fuchs'} text="!" nr={1} kapitel={kapitel} held={stand.avatar} jubelt nebel={0} ort={ort} />
        <span className="lq-kicker">Kapitel {kapitel} geschafft</span>
        <h1>{quest.titel}</h1>
        <p className="lq-untertitel">
          {richtig} von {ergebnisse.length} beim ersten Versuch gewusst
        </p>
        <div className="lqd-lohn-reihe">
          <span className="lqd-lohn-stueck">
            <TruheIcon />
            <b>1 Truhe</b>
          </span>
          {t && (
            <span className="lqd-lohn-stueck">
              <TeilBild teil={t} avatar={stand.avatar} className="lqd-lohn-bild" />
              <b>{t.name}</b>
              <small>für deinen Helden</small>
            </span>
          )}
          {m && (
            <span className="lqd-lohn-stueck">
              <MoebelBild id={m.id} />
              <b>{m.name}</b>
              <small>für dein Haus</small>
            </span>
          )}
        </div>
        <p className="lq-klein lq-mitte" role="status">
          {da ? 'Alles ist bei dir angekommen.' : 'Deine Belohnung kommt an, sobald du Internet hast.'}
        </p>
        <p className="lq-klein lq-mitte">{kapitel < QUESTS.length ? 'Morgen geht die Geschichte weiter.' : 'Du hast das Dorf vor dem Vergessen gerettet!'}</p>
        <div className="lq-platz" />
        {da && standJetzt.truhen > 0 && (
          <button type="button" className="lq-knopf lq-gold" onClick={onTruhe}>
            Truhe öffnen
          </button>
        )}
        <button type="button" className={`lq-knopf ${da && standJetzt.truhen > 0 ? 'lq-hell' : ''}`} onClick={onAbbruch}>
          Zur Karte
        </button>
      </main>
    );
  }

  const letzteZeile = zeile >= reden.length - 1;
  const weiter = () => {
    ton('tipp');
    if (!letzteZeile) return setZeile(zeile + 1);
    if (phase === 'vorher') return s.wahl ? setPhase('wahl') : losgehen('ruhig');
    setZeile(0);
    if (phase === 'nachher') {
      if (szene < 2) {
        setSzene(szene + 1);
        setPhase('vorher');
      } else setPhase('ende');
      return;
    }
    fertigSein();
  };

  return (
    <main className="lq-app lqd-seite lqd-geschichte">
      <div className="lqd-kopf">
        <button type="button" className="lq-x" aria-label="Geschichte verlassen" onClick={fragen}>
          <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <div>
          <span className="lq-kicker">Kapitel {kapitel}</span>
          <h1>{quest.titel}</h1>
        </div>
        <ol className="lqd-szenen" aria-label={`Szene ${szene + 1} von 3`}>
          {[0, 1, 2].map((i) => (
            <li key={i} className={i < szene || phase === 'ende' ? 'fertig' : i === szene ? 'jetzt' : ''} />
          ))}
        </ol>
      </div>
      <Buehne wer={jetzt.wer} text={jetzt.text} nr={szene * 100 + (phase === 'nachher' ? 50 : phase === 'ende' ? 70 : 0) + zeile} kapitel={kapitel} held={stand.avatar} nebel={phase === 'ende' ? 0 : nebel} ort={ort} />
      <div className="lqd-rede" key={`${szene}${phase}${zeile}`} aria-live="polite">
        <strong>
          {PERSONEN[jetzt.wer].name} <small>{PERSONEN[jetzt.wer].rolle}</small>
        </strong>
        <p>{mitThema(jetzt.text, ruhig, paketVon)}</p>
        {phase === 'nachher' && (
          <p className="lqd-einheit">
            {letzte.map((r, i) => (
              <i key={i} className={r ? 'an' : ''} aria-hidden />
            ))}
            {letzte.filter(Boolean).length} von {letzte.length} {s.einheit} sind zurück.
          </p>
        )}
      </div>
      <div className="lq-platz" />
      {frage ? (
        <div className="lq-dorf-knoepfe lqd-frage" role="alertdialog" aria-label="Geschichte verlassen?">
          <p>{ergebnisse.length ? `Deine ${mitZahl(ergebnisse.length, 'Antwort zählt', 'Antworten zählen')} schon. Das Kapitel beginnt beim nächsten Mal von vorn.` : 'Das Kapitel wartet auf dich.'}</p>
          <button type="button" className="lq-knopf" onClick={() => setFrage(false)}>
            Weiterspielen
          </button>
          <button type="button" className="lq-knopf lq-hell" onClick={gehen}>
            Verlassen
          </button>
        </div>
      ) : phase === 'wahl' && s.wahl ? (
        <div className="lqd-wahl">
          <strong>{s.wahl.frage}</strong>
          <button type="button" className="lq-knopf lq-gold" onClick={() => losgehen('mutig')}>
            {s.wahl.mutig}
            <small>mutig: deine schwersten Aufgaben</small>
          </button>
          <button type="button" className="lq-knopf" onClick={() => losgehen('ruhig')}>
            {s.wahl.ruhig}
            <small>ruhig: was gerade dran ist</small>
          </button>
        </div>
      ) : (
        <button type="button" className="lq-knopf" onClick={weiter}>
          {!letzteZeile ? 'Weiter' : phase === 'vorher' && !s.wahl ? 'Erinnern!' : phase === 'ende' ? 'Belohnung holen' : 'Weiter'}
        </button>
      )}
    </main>
  );
}
