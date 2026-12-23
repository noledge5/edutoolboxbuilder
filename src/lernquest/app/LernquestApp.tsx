// Lernquest for the children (…/lernquest/#<Klassencode>): sign in with the class list and a PIN, then the world map
// (subject → module regions → lesson stations), rounds of short exercises, experience, stars, the weekly goal and
// „Wiederholen“, the hero and the boss fight. Works on a phone held upright first; offline with what was loaded last.
// `#beamer=<id>` (with `&klasse=<code>`) is the teacher's projector view of a boss fight (teacher keys from this device,
// see Boss.tsx); the class code lets it show a QR code to sign in.
import { Advent } from './Advent';
import { clipFuerWoche } from './clips';
import { WochenVideo } from './WochenVideo';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { QrScanner } from '../../sync/QrScanner';
import { beamerAusHash, codeAus, faecherVon, fuchsHinweis, MEILENSTEIN_GROESSE, MEILENSTEIN_GUT, waechterBesiegt, waechterLeben, namensFarbe, regionenVon, regionName, vorname, wochenTage, type Region, type Station } from '../karte';
import {
  heldenstufe,
  heute,
  zeitUebrig,
  ZEIT_LIMIT_STANDARD,
  karteKey,
  naechsteRunde,
  rundeAnwenden,
  aufgabenVon,
  AUFGABE_MUENZEN,
  AUFGABEN_BONUS,
  TAGESAUFGABEN,
  tagesStand,
  rundenFazit,
  rundenStufen,
  rundenZahl,
  sternZiele,
  sterneVon,
  geschafft,
  rundeVon,
  rundenGeschafft,
  WDH_RUNDE,
  heuteDran,
  wdhPortion,
  imUmbau,
  morgenDran,
  readExtra,
  STERNE_JE_TRUHE,
  titel,
  woche,
  wochenStart,
  WOCHENZIEL,
  tagNummer,
  laengsteSerie,
  merksatz,
  LADEN_AB,
  abzeichenWerte,
  neueAbzeichen,
  mitZahl,
  trainingAnwenden,
  trainingKarten,
  TRAINING_AB,
  type Abzeichen,
} from '../rules';
import { abmelden, anmelden, bossOffen, dorf as dorfLaden, klasseOeffnen, LqError, lqText, meinStand, questMelden, rundeMelden, trainingMelden, waechterMelden, willkommen, type BossOffen, type KlasseOffen } from '../server';
import { BOSSE } from '../boss';
import { BossBild, useLangsam } from './BossBild';
import { readPaket } from '../paketLesen';
import { SELTENHEITEN, HERZEN } from '../teile';
import { bonusMit } from '../talente';
import type { Quest } from '../quests';
import type { Paket, Stand, Uebung } from '../types';
import { HeldSeite, KlasseIcon, KlasseSeite, LadenSeite, Meldung as MeldungText, Muenzen, SeitenKopf, TruheIcon, TruheSeite, type Aktion, type Fach, type LadenSlot } from './Held';
import { ladeRekorde, merkeRekorde, ladeSaetze, merkeSatz } from './speicher';
import { allesWeg, ladeDaten, ladeHausHinweis, merkeHausHinweis, ladeMeilensteine, ladeSitzung, ladeWarteschlange, setzeTon, speichereDaten, speichereMeilenstein, speichereSitzung, speichereWarteschlange, hilfeGesehen, merkeHilfe, merkeWiederholt, wiederholtHeute, ruhigAn, setzeRuhig, tonAn, type Daten, type Meldung, type Sitzung } from './speicher';
import { ton } from './ton';
import { Jubel } from './Jubel';
import { WissenKarte } from './Wissen';
import { AbzeichenNeu } from './Abzeichen';
import { Rich } from './Uebungen';
import { PfadHeld, StationsRing, StationsSterne } from './KartenNeu';
import { GluehbirneIcon, HilfeSeite } from './Hilfe';
import { HakenIcon, KreuzIcon, Runde } from './Runde';
import { useZurueck } from './zurueck';
import type { DorfBox as DorfBoxArt } from './Dorf';
import { GutscheineSeite, TicketIcon } from './Gutscheine';
import { gemischterTest, probeAusUrl } from '../probe';
import { AUSSCHNITT_KOPF, AvatarBild } from './avatar';
import { useVariante } from '../labor/useVariante';
import { Fuchs, FuchsHut, FuchsSagt } from './Fuchs';
import { DuGegenDich, IchKann, KannListe, WochenHuete, WochenZusage } from './Selbst';
import { kannDerRegion, kannListe, meilensteinErreicht, meilensteinNeu, neueRekorde, neuSitzend, rekordeNach, SATZ_ERGEBNIS, waehleSatz, wochenzieleGesamt, type ErgebnisArt } from '../selbst';
import { Landschaft } from './Landschaft';
import { Landkarte } from './Landkarte';
import { EventBanner } from './EventBanner';
import { eventFortschritt, eventLaeuft, eventPakete, readEvent } from '../event';
import { EVENT_FARBEN } from '../figuren/fest';
import { WAECHTER_NAMEN } from '../figuren/waechter';
import { weltVon, type WeltId } from '../figuren/welten';
import { WaechterBild } from './Waechter';
import { ausbauHinweis, HAUS_MIT_ARTIKEL, HAUS_STUFEN, zeltLeer, type Dorf } from '../dorf';
import { ZELT_RUNDE } from '../zelt';
import { SymbolAufgaben, SymbolHeld, SymbolKarte, SymbolKlasse, SymbolMuenze, SymbolOffline, SymbolStufe, SymbolWiederholen, SymbolZahnrad } from '../figuren/symbole';
import { MenueBlatt } from './Menue';
import { flushSync } from 'react-dom';
import { auftritt, spiele } from './feder';
import { FUCHS_ZUEGE, HELD_ZUEGE, Kitzeln } from './Kitzeln';
import { salveAus } from './konfetti';
import { Zaehler } from './Zaehler';
import type { Wegpunkt } from './Landkarte';

/** The tabs of the bar from left to right (the direction a page slides in). */
const TAB_REIHE = ['karte', 'aufgaben', 'wiederholen', 'held', 'klasse'];

export type Screen =
  | { kind: 'karte' }
  | { kind: 'station'; stunde: string }
  /** Stufe E: the station's help cards („So geht's“); `dann`: the round to start after them. */
  | { kind: 'hilfe'; stunde: string; dann?: number }
  | { kind: 'wiederholen' }
  /** `fach`: the place of the wardrobe to open (back from the shop). */
  | { kind: 'held'; willkommen?: boolean; fach?: Fach }
  /** Stufe D, Teil 2: the welcome of a new child (hero, mini round, first chest). */
  | { kind: 'willkommen'; schritt: 'start' | 'truhe' }
  /** `slot`: the place to open; `fach`: the wardrobe place to go back to. */
  | { kind: 'laden'; slot?: LadenSlot; fach?: Fach }
  | { kind: 'gutscheine' }
  | { kind: 'truhe'; zurueck: 'held' | 'karte' }
  | { kind: 'klasse'; zelt?: boolean; haus?: boolean }
  /** Dorf 2.0 (23.12.2026): inside the house on this plot (the own one or a classmate's). */
  | { kind: 'zimmer'; platz: number }
  /** `platz`: the own plot, whose room must not be melted down. */
  | { kind: 'schmiede'; platz: number | null; zurueck: 'held' | 'klasse' }
  | { kind: 'pfad'; zurueck: 'held' | 'karte' }
  /** A chapter of the story; `nr` as for a round. */
  | { kind: 'geschichte'; quest: Quest; nr: number }
  /** The day's learning time is over (teacher 17.11.2026). */
  | { kind: 'zeitAus' }
  /** Stufe E, Teil 5: today's tasks and the week (week goal, class task). */
  | { kind: 'aufgaben'; ansicht: 'heute' | 'woche' }
  | { kind: 'boss'; id: string }
  | {
      kind: 'runde';
      stunde: string;
      runde: number;
      uebungen: { u: Uebung; stunde: string }[];
      /** Counts the rounds started, so the same round played again starts fresh. */
      nr: number;
      /** The mixed test at the end of a region (sent as „Wiederholen“). */
      meilenstein?: Meilenstein;
      /** The mini round of the welcome (sent as „Wiederholen“, so no station gets a best from three questions). */
      willkommen?: boolean;
      /** Training (28.11.2026): the hardest cards without rewards; only the learning time is sent. */
      training?: boolean;
    }
  | {
      kind: 'ergebnis';
      stunde: string;
      /** The round played, to play it again after a weak result. */
      runde: number;
      richtig: number;
      gesamt: number;
      /** Right or wrong per exercise, in order, for the row of dots. */
      ergebnisse: boolean[];
      /** The exercises missed at the first try, for „Das nimmst du mit“ (27.11.2026). */
      verpasst?: Uebung[];
      /** The hero level reached with this round, 0 when it stayed (27.11.2026). */
      aufstieg?: number;
      /** Badges that reached a new tier with this round (27.11.2026). */
      abzeichenNeu?: { id: Abzeichen['id']; stufe: number }[];
      plus: number;
      muenzenPlus: number;
      /** Stufe D: coins for daily tasks done with this round, and their ids. */
      aufgabenPlus: number;
      aufgabenNeu: string[];
      truhenPlus: number;
      punktePlus: number;
      /** A repetition (round „Wiederholen“ or a station round done before): a third of experience and coins. */
      wiederholung: boolean;
      sterneVorher: number;
      sterneJetzt: number;
      /** New stars counted toward chests, and the stars toward the next chest after this round. */
      sternePlus: number;
      sterneRest: number;
      /** Stufe D, Teil 2: this round reached the class task of the week (a chest for everyone who took part). */
      klassenGeschafft?: boolean;
      meilenstein?: Meilenstein;
      /** The server's answer to a won Meilenstein: the guard's chest (first win per region), added while this shows. */
      waechterTruhe?: boolean;
      /** A training round: no experience, coins or stars to show. */
      training?: boolean;
      /** Paket 1 (Varianten-Labor 06.12.2026): records beaten with this round, the fox's sentence after it, and the
       *  weeks with the goal reached so far (for the hats). */
      rekordNeu?: { serie?: number; sitzt?: number };
      fuchsSatz?: string;
      wochenziele?: number;
    };

interface Meilenstein {
  id: string;
  titel: string;
  /** The world of the region: its guard is fought in the Meilenstein (Solo-Boss, 28.11.2026). */
  welt: WeltId;
}


const codeFromUrl = () => {
  const h = location.hash.replace(/^#\/?/, '');
  return /^[0-9A-Za-z]{8}$/.test(h) ? h.toUpperCase() : '';
};

const beamerFromUrl = () => beamerAusHash(location.hash);

/** While a part of the app is on its way. */
const Moment = () => (
  <main className="lq-app lq-login">
    <p className="lq-meldung" aria-busy>
      Lädt …
    </p>
  </main>
);

/** A page that is fetched when it is opened. The wait is bounded right here: a boundary further out would hide the whole app
 *  meanwhile, and the back key's bookkeeping (zurueck.ts) with it. */
function spaeter<P extends object>(holen: () => Promise<ComponentType<P>>, warten: React.ReactNode = <Moment />) {
  const Seite = lazy(async () => ({ default: await holen() })) as unknown as ComponentType<P>;
  return (p: P) => (
    <Suspense fallback={warten}>
      <Seite {...p} />
    </Suspense>
  );
}

// Not needed by a child who opens the map, so they come only when they are (22.12.2026): the boss fight with the projector,
// and the open exercises of a public link. A running fight fetches its part before the child taps the band.
const bossHolen = () => import('./Boss');
const BossKind = spaeter(async () => (await bossHolen()).BossKind);
const BossBeamer = spaeter(async () => (await bossHolen()).BossBeamer);
const ProbeApp = spaeter(async () => (await import('./Probe')).ProbeApp);
/** The village with its drawings (23.12.2026: with quests and furniture it would weigh on the start). */
const DorfBox = spaeter<Parameters<typeof DorfBoxArt>[0]>(async () => (await import('./Dorf')).DorfBox, null);
const HausInnenSeite = spaeter(async () => (await import('./HausInnen')).HausInnenSeite);
const SchmiedeSeite = spaeter(async () => (await import('./Schmiede')).SchmiedeSeite);
const HeldenpfadSeite = spaeter(async () => (await import('./Heldenpfad')).HeldenpfadSeite);
const Geschichte = spaeter(async () => (await import('./Geschichte')).Geschichte);
/** The cards on the map come quietly: no „Lädt …“ in the middle of the page. */
const AbenteuerKarten = spaeter(async () => (await import('./Abenteuer')).AbenteuerKarten, null);

export function LernquestApp() {
  return (
    <Suspense fallback={<Moment />}>
      <Start />
    </Suspense>
  );
}

/** Where the child touched last, for the circle a round opens from. */
const letzterTipp = { x: 0, y: 0 };
if (typeof window !== 'undefined')
  window.addEventListener(
    'pointerdown',
    (e) => {
      letzterTipp.x = e.clientX;
      letzterTipp.y = e.clientY;
    },
    { passive: true },
  );

/** The parts of the result come in one after the other; the buttons are there at once. */
function ErgebnisAuftritt() {
  useEffect(() => auftritt(document.querySelectorAll('.lq-ergebnis > :not(.lq-ergebnis-paar, .lq-sterne, .lq-ergebnis-knoepfe, .lq-platz, .lq-video-grund)'), 60, 120), []);
  return null;
}

function Start() {
  // Open exercises from a public link: no sign-in, no server (`probe.ts`).
  const probe = probeAusUrl();
  if (probe) return <ProbeApp id={probe} />;
  const beamer = beamerFromUrl();
  if (beamer) return <BossBeamer id={beamer.id} klasse={beamer.klasse} />;
  return <KinderApp />;
}

function Umbau() {
  return (
    <main className="lq-app lq-start lq-umbau">
      <div className="lq-start-bild">
        <Landschaft className="lq-start-landschaft" />
        <div className="lq-start-titel">
          <h1 className="lq-logo">Lernquest</h1>
        </div>
        <Fuchs pose="denken" groesse={150} className="lq-start-fuchs" />
      </div>
      <div className="lq-start-unten">
        <h2>Wir bauen gerade um</h2>
        <p>Eine neue Lernquest ist bald fertig. Dein Held, deine Sterne und deine Münzen bleiben gespeichert.</p>
      </div>
    </main>
  );
}

function KinderApp() {
  const [sitzung, setSitzung] = useState<Sitzung | null>(ladeSitzung);
  const [daten, setDaten] = useState<Daten | null>(ladeDaten);
  const [hinweis, setHinweis] = useState('');
  // Varianten-Labor (06.12.2026, Paket 1): the fox wears a hat from the 1st, 5th, 10th and 25th weekly goal on.
  const huete = useVariante('wochen-meilenstein', 'hut');
  const hut = huete === 'hut' && sitzung && daten ? (meilensteinErreicht(wochenzieleGesamt(ladeRekorde(sitzung.kind)?.wochen, daten.stand.tage).length)?.hut ?? null) : null;

  const signOut = useCallback((msg = '') => {
    const s = ladeSitzung();
    if (s) void abmelden(s.token).catch(() => {});
    allesWeg();
    setSitzung(null);
    setDaten(null);
    setHinweis(msg);
  }, []);

  if (!sitzung) {
    return (
      <Anmeldung
        hinweis={hinweis}
        onDone={(s) => {
          speichereSitzung(s);
          setSitzung(s);
          setHinweis('');
        }}
      />
    );
  }
  return (
    <FuchsHut.Provider value={hut}>
      <Spiel sitzung={sitzung} daten={daten} setDaten={setDaten} onSignOut={signOut} />
    </FuchsHut.Provider>
  );
}

// — Sign in —

function Anmeldung({ hinweis, onDone }: { hinweis: string; onDone: (s: Sitzung) => void }) {
  const [code, setCode] = useState(codeFromUrl);
  const [klasse, setKlasse] = useState<KlasseOffen | null>(null);
  const [kind, setKind] = useState<{ id: string; name: string } | null>(null);
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState(hinweis);
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState(false);

  const open = useCallback(async (c: string) => {
    setBusy(true);
    setMsg('');
    try {
      setKlasse(await klasseOeffnen(c));
    } catch (e) {
      setMsg(lqText(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (code.length === 8 && !klasse) void open(code);
    // Only for a code from the link on the first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tryPin = async (p: string) => {
    if (!kind) return;
    setBusy(true);
    try {
      const r = await anmelden(code, kind.id, p);
      if (r.ok) return onDone({ code, kind: kind.id, name: kind.name, token: r.token });
      ton('falsch');
      setPin('');
      setMsg(r.gesperrt ? 'Das Konto ist jetzt gesperrt. Deine Lehrkraft kann es wieder freigeben.' : `Falsche PIN. Noch ${r.rest} ${r.rest === 1 ? 'Versuch' : 'Versuche'}.`);
    } catch (e) {
      setPin('');
      setMsg(lqText(e));
    } finally {
      setBusy(false);
    }
  };

  const digit = (d: string) => {
    if (busy || pin.length >= 4) return;
    ton('tipp');
    const p = pin + d;
    setPin(p);
    if (p.length === 4) void tryPin(p);
  };

  const zurueck = () => {
    if (kind) {
      setKind(null);
      setPin('');
    } else setKlasse(null);
    setMsg('');
  };
  // The phone's back key: PIN → names → class code, like the arrow.
  useZurueck(!!klasse, zurueck);
  const back = (
    <button type="button" className="lq-zurueck" aria-label="Zurück" onClick={zurueck}>
      <Pfeil />
    </button>
  );

  const fehler = msg && (
    <p className="lq-meldung" role="alert">
      {msg}
    </p>
  );

  if (!klasse) {
    return (
      <main className="lq-app lq-start">
        <div className="lq-start-bild">
          <Landschaft className="lq-start-landschaft" />
          <div className="lq-start-titel">
            <h1 className="lq-logo">Lernquest</h1>
            <p className="lq-tagline">Üben. Spielen. Stärker werden.</p>
          </div>
          <Fuchs pose={msg ? 'troesten' : 'winken'} groesse={150} className="lq-start-fuchs" />
        </div>
        <div className="lq-start-unten">
          {scan ? (
            <div className="lq-scan">
              <QrScanner
                onText={(t) => {
                  const c = codeAus(t);
                  if (!c) return;
                  setScan(false);
                  setCode(c);
                  void open(c);
                }}
                onError={(m) => {
                  setScan(false);
                  setMsg(m);
                }}
              />
              <button type="button" className="lq-knopf lq-hell" onClick={() => setScan(false)}>
                Abbrechen
              </button>
            </div>
          ) : (
            <button type="button" className="lq-knopf" onClick={() => setScan(true)}>
              <ScanIcon />
              Klassen-QR scannen
            </button>
          )}
          <div className="lq-oder">
            <span />
            oder Klassencode
            <span />
          </div>
          <form
            className="lq-code-form"
            onSubmit={(e) => {
              e.preventDefault();
              void open(code);
            }}
          >
            <label htmlFor="lq-code">Klassencode von deiner Lehrkraft</label>
            <input
              id="lq-code"
              className="lq-code"
              value={code}
              maxLength={9}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) =>
                setCode(
                  e.target.value
                    .toUpperCase()
                    .replace(/[^0-9A-Z]/g, '')
                    .slice(0, 8),
                )
              }
              placeholder="z. B. K7QF9MXA"
            />
            <button className="lq-knopf lq-hell" disabled={code.length !== 8 || busy} aria-busy={busy}>
              {busy ? 'Einen Moment …' : 'Weiter'}
            </button>
          </form>
          {fehler}
        </div>
      </main>
    );
  }

  if (!kind) {
    return (
      <main className="lq-app lq-namen-seite">
        <div className="lq-titelzeile">
          {back}
          <span className="lq-kicker">{klasse.name}</span>
        </div>
        <FuchsSagt pose="winken">
          <h2>Wer bist du?</h2>
          <p>Tippe auf deinen Namen.</p>
        </FuchsSagt>
        <div className="lq-namen">
          {klasse.kinder.map((k) => (
            <button
              key={k.id}
              type="button"
              className="lq-name"
              onClick={() => {
                setKind(k);
                setMsg('');
              }}
            >
              <Initiale name={k.name} />
              {k.name}
            </button>
          ))}
        </div>
        <p className="lq-klein lq-mitte">Dein Name fehlt? Sag deiner Lehrkraft Bescheid.</p>
        {fehler}
      </main>
    );
  }

  return (
    <main className="lq-app lq-pin-seite">
      {back}
      <FuchsSagt pose={msg ? 'troesten' : 'stehen'}>
        <h2>Hallo {vorname(kind.name)}!</h2>
        <p>Gib deine 4-stellige PIN ein.</p>
      </FuchsSagt>
      <div className="lq-pin" aria-live="polite" aria-label={`${pin.length} von 4 Ziffern`}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={i < pin.length ? 'voll' : ''} />
        ))}
      </div>
      {fehler}
      {busy && (
        <p className="lq-klein lq-mitte" role="status">
          Einen Moment …
        </p>
      )}
      <div className="lq-platz" />
      <div className="lq-ziffern" aria-busy={busy}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((d, i) =>
          d === '' ? (
            <span key={i} />
          ) : (
            <button key={i} type="button" className="lq-ziffer" disabled={busy} aria-label={d === '⌫' ? 'Löschen' : d} onClick={() => (d === '⌫' ? setPin(pin.slice(0, -1)) : digit(d))}>
              {d === '⌫' ? <LoeschIcon /> : d}
            </button>
          ),
        )}
      </div>
      <p className="lq-klein lq-mitte">PIN vergessen? Deine Lehrkraft kann sie neu setzen.</p>
    </main>
  );
}

// — Playing —

interface SpielProps {
  sitzung: Sitzung;
  daten: Daten | null;
  setDaten: (d: Daten) => void;
  onSignOut: (msg?: string) => void;
}

function Spiel({ sitzung, daten, setDaten, onSignOut }: SpielProps) {
  const [screen, setScreenRoh] = useState<Screen>({ kind: 'karte' });
  const [offline, setOffline] = useState(false);
  const [fach, setFach] = useState('');
  const datenRef = useRef(daten);
  datenRef.current = daten;
  /** Every new round passes here: after the day's learning time none starts (the welcome round always does). */
  const setScreen = useCallback((s: Screen) => {
    const d = datenRef.current;
    setScreenRoh(((s.kind === 'runde' && !s.willkommen) || s.kind === 'geschichte') && d && zeitUebrig(d.stand, heute()) === 0 ? { kind: 'zeitAus' } : s);
  }, []);

  const store = useCallback(
    (d: Daten) => {
      datenRef.current = d;
      speichereDaten(d);
      setDaten(d);
    },
    [setDaten],
  );

  const fail = useCallback(
    (e: unknown) => {
      if (e instanceof LqError && (e.code === 'sitzung' || e.code === 'gesperrt')) onSignOut(lqText(e));
      else if (e instanceof TypeError) setOffline(true);
    },
    [onSignOut],
  );

  /** The send going on: a second call waits for it, so no round is sent twice. */
  const sending = useRef<Promise<void> | null>(null);

  /** `laden`, for `flush` (defined below it). */
  const ladenRef = useRef<() => Promise<void>>(async () => {});
  /** Sends rounds played offline; the server's Spielstand wins after the last one. A round the server refused (a
   *  lesson locked or a class event started since the last load) loads the class's state at once, so the map shows
   *  what is open now; not when `laden` itself sends (`nachladen` false). */
  const flush = useCallback((nachladen = true): Promise<void> => {
    const run = async () => {
      await sending.current?.catch(() => {});
      if ((await send()) && nachladen) void ladenRef.current();
    };
    const p = run();
    sending.current = p;
    return p;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sitzung.token, store, fail]);

  /** True when the server refused a round. */
  const send = async (): Promise<boolean> => {
    let verworfen = false;
    let queue = ladeWarteschlange();
    while (queue.length) {
      const m = queue[0];
      try {
        if (m.training) {
          // Training: only the learning time (a server before 20261209 drops it).
          const s = await trainingMelden(sitzung.token, m.sekunden);
          queue = queue.slice(1);
          speichereWarteschlange(queue);
          const d = datenRef.current;
          if (!queue.length && d && s) store({ ...d, stand: s });
          continue;
        }
        if (m.gemeldet && m.quest) {
          // The chapter's round is in; now its reward (once per chapter, the server decides).
          const q = await questMelden(sitzung.token, m.quest, m.richtig, m.gesamt);
          queue = queue.slice(1);
          speichereWarteschlange(queue);
          const d = datenRef.current;
          if (!queue.length && d) store({ ...d, stand: q.stand });
          continue;
        }
        if (m.gemeldet && m.waechter) {
          // The round is in; now the guard's chest (first win per region). Refusals come back as no chest.
          const w = await waechterMelden(sitzung.token, m.waechter, m.richtig, m.gesamt);
          queue = queue.slice(1);
          speichereWarteschlange(queue);
          const d = datenRef.current;
          if (!queue.length && d && w.stand) store({ ...d, stand: w.stand });
          if (w.truhe) setScreenRoh((s) => (s.kind === 'ergebnis' && s.meilenstein?.id === m.waechter ? { ...s, truhenPlus: s.truhenPlus + 1, waechterTruhe: true } : s));
          continue;
        }
        const r = await rundeMelden(sitzung.token, m.stunde, m.runde, m.richtig, m.gesamt, m.leitner, m.sekunden);
        // A won Meilenstein or a story chapter stays in the queue, marked as sent, until its reward is asked for.
        queue = m.waechter || m.quest ? [{ ...m, gemeldet: true }, ...queue.slice(1)] : queue.slice(1);
        speichereWarteschlange(queue);
        const d = datenRef.current;
        if (!queue.length && d) store({ ...d, stand: r.stand });
      } catch (e) {
        // A round of a lesson locked meanwhile, or after the day's learning time (played on a second device): the
        // server refuses it, it is dropped.
        if (e instanceof LqError && (e.code === 'ungueltig' || e.code === 'zeit')) {
          queue = queue.slice(1);
          speichereWarteschlange(queue);
          verworfen = true;
          continue;
        }
        fail(e);
        return verworfen;
      }
    }
    return verworfen;
  };

  const laden = useCallback(async () => {
    try {
      await flush(false);
      const d = datenRef.current;
      const r = await meinStand(sitzung.token, d?.seit ?? null);
      const pakete: Record<string, Paket> = {};
      for (const s of r.stunden) if (d?.pakete[s]) pakete[s] = d.pakete[s];
      for (const p of r.pakete) {
        const paket = readPaket(p.daten);
        if (paket) pakete[p.stunde] = paket;
      }
      const stand = ladeWarteschlange().length && d ? d.stand : r.stand;
      store({ name: r.name, klasse: r.klasse, stand, pakete, seit: r.jetzt, extra: readExtra(r.extra), event: readEvent(r.event) });
      setOffline(false);
    } catch (e) {
      fail(e);
    }
  }, [sitzung.token, flush, store, fail]);
  useEffect(() => {
    ladenRef.current = laden;
  }, [laden]);

  useEffect(() => {
    void laden();
    const again = () => document.visibilityState === 'visible' && void laden();
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      window.removeEventListener('online', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, [laden]);

  /** Coins, chests and parts change only on the server: rounds waiting on this device go first, offline nothing. */
  const aktion: Aktion = useCallback(
    async (f) => {
      await flush();
      if (ladeWarteschlange().length) throw new TypeError('offline');
      try {
        const r = await f(sitzung.token);
        setOffline(false);
        return r;
      } catch (e) {
        fail(e);
        throw e;
      }
    },
    [flush, fail, sitzung.token],
  );
  // The fox invites to the village (28.11.2026): once per visit, whether the class has houses and the own plot is still
  // empty. Asked quietly: offline or without a village the fox simply says what it always says.
  const [dorfInfo, setDorfInfo] = useState<Dorf | null>(null);
  const umzugGefragt = useRef(false);
  useEffect(() => {
    if (screen.kind !== 'karte' || umzugGefragt.current || !daten) return;
    umzugGefragt.current = true;
    dorfLaden(sitzung.token).then(setDorfInfo, () => {});
  }, [screen.kind, daten, sitzung.token]);
  const umzug = zeltLeer(dorfInfo);
  // „Dein Haus kann wachsen!“ (28.11.2026): the next house stage is affordable now (coins and hero level). Said once per
  // stage (remembered on the device), so the fox does not keep pulling the child away from learning.
  const ausbau = daten ? ausbauHinweis(dorfInfo, { muenzen: daten.stand.muenzen, heldenstufe: heldenstufe(daten.stand.xp).stufe }) : null;
  const [ausbauZeigen, setAusbauZeigen] = useState<number | null>(null);
  useEffect(() => {
    if (ausbau === null || ladeHausHinweis(sitzung.kind) === ausbau) return;
    merkeHausHinweis(sitzung.kind, ausbau);
    setAusbauZeigen(ausbau);
  }, [ausbau, sitzung.kind]);

  const setStand = useCallback(
    (s: Stand) => {
      const d = datenRef.current;
      if (d) store({ ...d, stand: s });
    },
    [store],
  );

  /** Presses of the phone's back key during a round (the round asks before it goes). */
  const [zurueckTaste, setZurueckTaste] = useState(0);
  useZurueck(screen.kind !== 'karte', () => {
    if (screen.kind === 'runde' || screen.kind === 'geschichte') setZurueckTaste((t) => t + 1);
    else if (screen.kind === 'zimmer') setScreen({ kind: 'klasse' });
    else if (screen.kind === 'schmiede' || screen.kind === 'pfad') setScreen({ kind: screen.zurueck });
    else if (screen.kind === 'laden' || screen.kind === 'gutscheine') setScreen({ kind: 'held' });
    else if (screen.kind === 'truhe') setScreen({ kind: screen.zurueck });
    else setScreen({ kind: 'karte' });
  });

  const stand = daten?.stand;
  const allePakete = useMemo(() => Object.values(daten?.pakete ?? {}), [daten]);
  // A class event (src/lernquest/event.ts): while it runs, the child sees only its stations, on the map and in „Wiederholen“.
  const heuteTag = heute();
  const event = daten?.event && eventLaeuft(daten.event, heuteTag) ? daten.event : null;
  const pakete = useMemo(() => eventPakete(allePakete, daten?.event, heuteTag), [allePakete, daten?.event, heuteTag]);

  // A boss fight of the class: asked for every 15 s while the child is on the map, hero or class pages.
  const [boss, setBoss] = useState<BossOffen | null>(null);
  const schauNachBoss = ['karte', 'station', 'wiederholen', 'held', 'klasse', 'ergebnis'].includes(screen.kind);
  useEffect(() => {
    if (!schauNachBoss) return;
    let weg = false;
    const frag = () =>
      document.visibilityState === 'visible' &&
      void bossOffen(sitzung.token)
        .then((b) => !weg && setBoss(b))
        .catch(() => {});
    frag();
    const t = window.setInterval(frag, 15_000);
    document.addEventListener('visibilitychange', frag);
    return () => {
      weg = true;
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', frag);
    };
  }, [schauNachBoss, sitzung.token]);

  // One page slides into the next by the direction of the tab (decided in the Varianten-Labor 05.12.2026, „Schieben“).
  // View Transitions; where the browser has none, or with "Bewegung reduzieren", the page just changes.
  // Varianten-Labor (05.12.2026): where the card „Nächste Truhe“ stands – map and tasks, only the tasks (on the map only
  // while a chest waits), only the map.
  const truhePlatz = useVariante('truhe-platz', 'beide');
  // The rounds of a station as a ring on its button; tapping starts the next round (decided in the Varianten-Labor
  // 06.12.2026, „Ring, sofort los“; the teacher: „eher so ein Kreis auf dem gleichen Symbol, der sich füllt, als ein
  // extra Untermenü“). `seite`: the station's own page with its rounds, as until 05.12.
  const stationRing = useVariante('station-ring', 'ring');
  // Paket 1 of the Duolingo study on the child's side (docs/lernquest-duolingo.md), chosen in the Varianten-Labor on 06.12.2026.
  const ichKann = useVariante('ich-kann', 'sieg');
  const selbstV = useVariante('selbst-vergleich', 'karte-ergebnis');
  const zusageV = useVariante('wochen-zusage', 'zusagen');
  const fuchsSaetze = useVariante('fuchs-saetze', 'wachstum');
  const huete = useVariante('wochen-meilenstein', 'hut');
  /** Where a station's own page was: with the ring the map (there is no station page then). */
  const zurStation = (stunde: string): Screen => (stationRing === 'seite' ? { kind: 'station', stunde } : { kind: 'karte' });
  const wechseln = (s: Screen, richtung: 'vor' | 'zurueck' | 'hinein' = 'vor') => {
    if (typeof document.startViewTransition !== 'function' || ruhigAn() || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setScreen(s);
    document.documentElement.dataset.lqRichtung = richtung;
    document.startViewTransition(() => flushSync(() => setScreen(s)));
  };

  /** Into a round: it opens as a circle out of the place the child tapped (22.12.2026). */
  const hinein = (s: Screen) => {
    const w = document.documentElement;
    w.style.setProperty('--tipp-x', `${letzterTipp.x}px`);
    w.style.setProperty('--tipp-y', `${letzterTipp.y}px`);
    wechseln(s, 'hinein');
  };

  // A new page starts at its top, the map at the current station (not where the page before was scrolled to).
  const inhalt = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = inhalt.current;
    if (!el) return;
    el.scrollTo?.(0, 0);
    // The current station goes to the middle only when it is not fully in view from the top (its name under it too),
    // and only inside the content: scrollIntoView moved the page a little even when the station was in view (the card on
    // top of the map was cut) and could move the whole page on phones.
    const ziel = screen.kind === 'karte' ? el.querySelector<HTMLElement>('.lq-knoten.aktuell') : null;
    if (ziel) {
      const a = el.getBoundingClientRect();
      const b = ziel.getBoundingClientRect();
      if (b.top < a.top || b.bottom + 48 > a.bottom) el.scrollTo?.(0, b.top - a.top - (a.height - b.height) / 2);
    }
    // Also once the first data is there (the map appears only then).
  }, [screen, !daten]);

  // Stufe D, Teil 2: a new child (no experience, welcome not done, a station unlocked) starts with the welcome, once
  // per opening of the app. Servers before 20261125 send no `willkommen`: then never.
  const willkommenGezeigt = useRef(false);
  const neuesKind = !!stand && stand.willkommen === false && stand.xp === 0 && pakete.length > 0;
  useEffect(() => {
    if (neuesKind && !willkommenGezeigt.current && screen.kind === 'karte') {
      willkommenGezeigt.current = true;
      setScreen({ kind: 'willkommen', schritt: 'start' });
    }
  }, [neuesKind, screen.kind]);
  const [willkommenMsg, setWillkommenMsg] = useState('');

  useEffect(() => {
    if (boss) void bossHolen().catch(() => {});
  }, [boss]);
  const langsam = useLangsam(!daten && !offline);
  if (!daten || !stand) {
    return (
      <main className="lq-app lq-login">
        <h1 className="lq-logo">Lernquest</h1>
        <p className="lq-meldung" aria-busy={!offline}>
          {offline ? 'Keine Verbindung zum Server. Prüfe das Internet.' : langsam ? 'Das dauert länger als sonst.' : 'Lädt …'}
        </p>
        {(offline || langsam) && (
          <button type="button" className="lq-knopf" onClick={() => void laden()}>
            Nochmal
          </button>
        )}
      </main>
    );
  }
  // The teacher switches each class live (20.11.2026); until then the Umbau page. Rounds waiting on the device still go out (`laden`).
  if (imUmbau(stand)) return <Umbau />;

  /** A round is over: shown at once, sent now or later. */
  const fertig = (stunde: string, runde: number, ergebnisse: boolean[], leitner: Stand['leitner'], meilenstein?: Meilenstein) => {
    const m: Meldung = {
      stunde,
      runde,
      richtig: ergebnisse.filter(Boolean).length,
      gesamt: ergebnisse.length,
      leitner,
      // The round started at `nr` (Date.now()); counted for the day's learning time.
      ...(screen.kind === 'runde' ? { sekunden: (Date.now() - screen.nr) / 1000 } : {}),
      // A won Meilenstein asks the server for the guard's chest after the round (Solo-Boss, 28.11.2026).
      ...(meilenstein && ergebnisse.filter(Boolean).length * 100 >= ergebnisse.length * MEILENSTEIN_GUT ? { waechter: meilenstein.id } : {}),
    };
    const paket = daten.pakete[stunde];
    const vorher = paket ? sterneVon(stand, paket) : 0;
    const bonus = bonusMit(stand.avatar, stand.talente);
    const r = rundeAnwenden(stand, m, heute(), { herzen: HERZEN + bonus.herz, bonusProzent: bonus.muenzen, stufen: paket ? rundenStufen(paket.uebungen) : [] });
    store({ ...daten, stand: r.stand });
    if (meilenstein) speichereMeilenstein(meilenstein.id, Math.round((100 * m.richtig) / m.gesamt));
    speichereWarteschlange([...ladeWarteschlange(), m]);
    void flush();
    ton('fertig');
    // A new hero level rings its own run of bells after the fanfare (27.11.2026).
    if (heldenstufe(r.stand.xp).stufe > heldenstufe(stand.xp).stufe) window.setTimeout(() => ton('aufstieg'), 1300);
    // Paket 1: the device's records against oneself (kept whatever the lab shows), and the fox's sentence after the round.
    const altRekorde = ladeRekorde(sitzung.kind);
    const jetzt = { serie: laengsteSerie(ergebnisse), neuSitzt: neuSitzend(r.stand.leitner) };
    const rekorde = rekordeNach(altRekorde, { ...jetzt, tage: r.stand.tage });
    merkeRekorde(sitzung.kind, rekorde);
    const sieg = !!meilenstein && m.richtig * 100 >= m.gesamt * MEILENSTEIN_GUT;
    const art: ErgebnisArt = meilenstein ? (sieg ? 'sieg' : 'nochNicht') : !stunde ? 'wiederholt' : rundenFazit(m.richtig, m.gesamt);
    const fuchsSatz = fuchsSaetze === 'wachstum' ? waehleSatz(SATZ_ERGEBNIS[art], ladeSaetze(sitzung.kind), tagNummer(heute())) : undefined;
    if (fuchsSatz) merkeSatz(sitzung.kind, fuchsSatz, tagNummer(heute()));
    setScreen({
      kind: 'ergebnis',
      rekordNeu: neueRekorde(altRekorde, jetzt),
      fuchsSatz,
      wochenziele: rekorde.wochen?.length ?? 0,
      stunde,
      runde,
      richtig: m.richtig,
      gesamt: m.gesamt,
      ergebnisse,
      verpasst: screen.kind === 'runde' ? screen.uebungen.filter((_, i) => ergebnisse[i] === false).map((x) => x.u) : [],
      aufstieg: heldenstufe(r.stand.xp).stufe > heldenstufe(stand.xp).stufe ? heldenstufe(r.stand.xp).stufe : 0,
      abzeichenNeu: neueAbzeichen(abzeichenWerte(stand, Object.values(daten.pakete)), abzeichenWerte(r.stand, Object.values(daten.pakete))),
      plus: r.plus,
      muenzenPlus: r.muenzenPlus,
      aufgabenPlus: r.aufgabenPlus,
      aufgabenNeu: r.aufgabenNeu,
      wiederholung: r.wiederholung,
      truhenPlus: r.truhenPlus,
      punktePlus: r.punktePlus,
      sterneVorher: vorher,
      sterneJetzt: paket ? sterneVon(r.stand, paket) : 0,
      sternePlus: r.sternePlus,
      sterneRest: r.stand.sterneRest,
      klassenGeschafft: r.klassenGeschafft,
      meilenstein,
    });
  };

  /** A round of „Wiederholen“: what is due today, or only `nur` (a fading station, the node on the path). */
  const wiederholen = (nur?: string[]) => {
    const karten = new Map<string, { u: Uebung; stunde: string }>();
    for (const p of pakete) for (const u of p.uebungen) karten.set(karteKey(p.stunde, u.id), { u, stunde: p.stunde });
    const due = (nur ?? heuteDran(stand.leitner, [...karten.keys()], daten?.extra, heute(), wiederholtHeute(heute()), wdhPortion(stand.tage, heute()))).filter((k) => karten.has(k)).slice(0, WDH_RUNDE);
    hinein({
      kind: 'runde',
      nr: Date.now(),
      stunde: '',
      runde: 0,
      uebungen: due.map((k) => karten.get(k)!),
    });
  };

  /** Training (28.11.2026): the hardest cards of the stations the child has, mixed; mistakes come again as in every round. */
  const trainieren = () => {
    const karten = new Map<string, { u: Uebung; stunde: string }>();
    for (const p of pakete) for (const u of p.uebungen) karten.set(karteKey(p.stunde, u.id), { u, stunde: p.stunde });
    const auswahl = trainingKarten(stand.leitner, new Set(karten.keys()), String(Date.now()));
    hinein({ kind: 'runde', nr: Date.now(), stunde: '', runde: 0, uebungen: auswahl.map((k) => karten.get(k)!), training: true });
  };

  /** A training round is done: only the learning time counts, here and on the server. */
  const trainingFertig = (ergebnisse: boolean[]) => {
    const sekunden = screen.kind === 'runde' ? (Date.now() - screen.nr) / 1000 : undefined;
    store({ ...daten, stand: trainingAnwenden(stand, sekunden, heute()) });
    speichereWarteschlange([...ladeWarteschlange(), { stunde: '', runde: 0, richtig: ergebnisse.filter(Boolean).length, gesamt: ergebnisse.length, leitner: {}, sekunden, training: true }]);
    void flush();
    ton('fertig');
    const fuchsSatz = fuchsSaetze === 'wachstum' ? waehleSatz(SATZ_ERGEBNIS.training, ladeSaetze(sitzung.kind), tagNummer(heute())) : undefined;
    if (fuchsSatz) merkeSatz(sitzung.kind, fuchsSatz, tagNummer(heute()));
    setScreen({
      kind: 'ergebnis',
      stunde: '',
      runde: 0,
      richtig: ergebnisse.filter(Boolean).length,
      gesamt: ergebnisse.length,
      ergebnisse,
      verpasst: screen.kind === 'runde' ? screen.uebungen.filter((_, i) => ergebnisse[i] === false).map((x) => x.u) : [],
      plus: 0,
      muenzenPlus: 0,
      aufgabenPlus: 0,
      aufgabenNeu: [],
      wiederholung: false,
      truhenPlus: 0,
      punktePlus: 0,
      sterneVorher: 0,
      sterneJetzt: 0,
      sternePlus: 0,
      sterneRest: stand.sterneRest,
      training: true,
      fuchsSatz,
    });
  };

  const meilensteinStarten = (r: Region) => {
    const stationen = r.stationen.flatMap((s) => (s.stunde && daten.pakete[s.stunde] ? [daten.pakete[s.stunde]] : []));
    hinein({ kind: 'runde', nr: Date.now(), stunde: '', runde: 0, uebungen: gemischterTest(stationen, `${r.id}:${Date.now()}`, MEILENSTEIN_GROESSE), meilenstein: { id: r.id, titel: r.titel, welt: weltVon(r.id, r.nummer).id } });
  };

  if (screen.kind === 'runde') {
    return (
      <Runde
        key={`${screen.stunde}:${screen.runde}:${screen.nr}`}
        uebungen={screen.uebungen}
        stunde={screen.stunde}
        runde={screen.runde}
        held={stand.avatar}
        zurueck={zurueckTaste}
        stand={stand}
        herzen={HERZEN + bonusMit(stand.avatar, stand.talente).herz}
        titel={screen.willkommen ? 'Deine erste Runde' : screen.stunde && daten.pakete[screen.stunde] ? `Station ${daten.pakete[screen.stunde].nummer} · ${daten.pakete[screen.stunde].titel}` : screen.meilenstein ? `Wächter · ${screen.meilenstein.titel}` : screen.training ? 'Training · ohne Belohnung' : 'Wiederholen'}
        onAbbruch={() => setScreen(screen.stunde ? zurStation(screen.stunde) : { kind: 'karte' })}
        onFertig={(st, r, e, l) => {
          if (screen.training) return trainingFertig(e);
          // A round of „Wiederholen“ (not the Meilenstein or the welcome, also sent without a lesson): counts for the daily limit.
          if (!screen.stunde && !screen.meilenstein && !screen.willkommen) merkeWiederholt(heute(), Object.keys(l).length);
          fertig(st, r, e, l, screen.meilenstein);
          if (screen.willkommen) setScreen({ kind: 'willkommen', schritt: 'truhe' });
        }}
        paketVon={(st) => daten.pakete[st]}
        gefuehrt={!!screen.stunde && screen.runde === 0 && !screen.meilenstein && !screen.willkommen}
        gegner={screen.meilenstein?.welt}
      />
    );
  }

  if (screen.kind === 'geschichte') {
    return (
      <Geschichte
        key={screen.nr}
        quest={screen.quest}
        stand={stand}
        pakete={pakete}
        extra={daten.extra}
        tag={heute()}
        herzen={HERZEN + bonusMit(stand.avatar, stand.talente).herz}
        zurueck={zurueckTaste}
        onAbbruch={() => setScreen({ kind: 'karte' })}
        onTruhe={() => setScreen({ kind: 'truhe', zurueck: 'karte' })}
        onMelden={(e, l, fertigErzaehlt) => {
          merkeWiederholt(heute(), Object.keys(l).length);
          const m: Meldung = {
            stunde: '',
            runde: 0,
            richtig: e.filter(Boolean).length,
            gesamt: e.length,
            leitner: l,
            sekunden: (Date.now() - screen.nr) / 1000,
            ...(fertigErzaehlt ? { quest: screen.quest.id } : {}),
          };
          const bonus = bonusMit(stand.avatar, stand.talente);
          const r = rundeAnwenden(stand, m, heute(), { herzen: HERZEN + bonus.herz, bonusProzent: bonus.muenzen, stufen: [] });
          // The reward itself comes from the server; until then the board already says „morgen“.
          store({ ...daten, stand: fertigErzaehlt ? { ...r.stand, questTag: heute() } : r.stand });
          speichereWarteschlange([...ladeWarteschlange(), m]);
          void flush();
          if (!fertigErzaehlt) setScreen({ kind: 'karte' });
        }}
      />
    );
  }

  if (screen.kind === 'boss') {
    return (
      <BossKind
        token={sitzung.token}
        id={screen.id}
        klasse={daten.klasse}
        held={daten.stand.avatar}
        fail={fail}
        onFertig={(truhe) => {
          setBoss(null);
          if (truhe) void laden();
          setScreen({ kind: 'karte' });
        }}
        onTruhe={() => {
          setBoss(null);
          void laden().then(() => setScreen({ kind: 'truhe', zurueck: 'karte' }));
        }}
      />
    );
  }

  /** The welcome's mini round: the first three questions of the first station of the first subject, as „Wiederholen“. */
  const miniRunde = () => {
    const erste = faecherVon(pakete)
      .flatMap((f) => regionenVon(pakete, f, stand))
      .flatMap((r) => r.stationen)
      .map((s) => (s.stunde ? daten.pakete[s.stunde] : undefined))
      .find((p): p is Paket => !!p);
    if (erste) setScreen({ kind: 'runde', nr: Date.now(), stunde: '', runde: 0, uebungen: rundeVon(erste.uebungen, 0).slice(0, 3).map((u) => ({ u, stunde: erste.stunde })), willkommen: true });
    else setScreen({ kind: 'karte' });
  };

  if (screen.kind === 'willkommen') {
    const fertigMachen = async (truhe: boolean) => {
      setWillkommenMsg('');
      try {
        setStand(await aktion(willkommen));
        setScreen(truhe ? { kind: 'truhe', zurueck: 'karte' } : { kind: 'karte' });
      } catch (e) {
        setWillkommenMsg(lqText(e));
      }
    };
    if (screen.schritt === 'truhe') {
      return (
        <main className="lq-app lq-willkommen">
          <TruheIcon />
          <h1>Erste Runde geschafft!</h1>
          <p className="lq-untertitel">Als Willkommen bekommst du deine erste Truhe. Darin steckt ein Teil für deinen Helden oder Münzen.</p>
          <MeldungText text={willkommenMsg} nochmal={() => void fertigMachen(true)} />
          <div className="lq-platz" />
          <button type="button" className="lq-knopf lq-gold" onClick={() => void fertigMachen(true)}>
            Truhe öffnen
          </button>
        </main>
      );
    }
    return (
      <main className="lq-app lq-willkommen">
        <AvatarBild avatar={stand.avatar} className="lq-willkommen-held" lebendig animation="hallo" />
        <h1>Hallo {vorname(daten.name)}!</h1>
        <p className="lq-untertitel">Willkommen bei Lernquest. In zwei Minuten bist du startklar:</p>
        <ol className="lq-willkommen-schritte">
          <li>Bau deinen Helden.</li>
          <li>Spiel eine Mini-Runde mit drei Fragen.</li>
          <li>Öffne deine erste Truhe.</li>
        </ol>
        {/* The fox who guides through Lernquest greets the new child too (27.11.2026). */}
        <FuchsSagt pose="winken">Ich bin dein Fuchs und zeige dir auf der Karte, was als Nächstes dran ist.</FuchsSagt>
        <MeldungText text={willkommenMsg} />
        <div className="lq-platz" />
        <button type="button" className="lq-knopf" onClick={() => setScreen({ kind: 'held', willkommen: true })}>
          Los geht’s!
        </button>
        <button type="button" className="lq-knopf lq-hell" onClick={() => void fertigMachen(false)}>
          Überspringen
        </button>
      </main>
    );
  }

  if (screen.kind === 'truhe') {
    return (
      <TruheSeite
        daten={daten}
        aktion={aktion}
        setStand={setStand}
        onFertig={(angelegt) => setScreen(angelegt || screen.zurueck === 'held' ? { kind: 'held' } : { kind: 'karte' })}
      />
    );
  }

  const naechste = (p: Paket) => naechsteRunde(stand.bestwerte[p.stunde] ?? [], rundenZahl(p.uebungen.length));
  /** Starts a round; before a station's first round its help cards come once (and the round is the guided one). */
  const starte = (p: Paket, r: number, ohneHilfe = false) => {
    if (r === 0 && !ohneHilfe && p.hilfe?.length && !hilfeGesehen(p.stunde)) {
      merkeHilfe(p.stunde);
      return setScreen({ kind: 'hilfe', stunde: p.stunde, dann: 0 });
    }
    rundeStarten(p, r);
  };
  const rundeStarten = (p: Paket, r: number) => hinein({ kind: 'runde', nr: Date.now(), stunde: p.stunde, runde: r, uebungen: rundeVon(p.uebungen, r).map((u) => ({ u, stunde: p.stunde })) });

  const karten = pakete.flatMap((p) => p.uebungen.map((u) => karteKey(p.stunde, u.id)));
  // At most WDH_TAG a day (less what was repeated today), so it never piles up; everything on the page counts from this.
  const schonHeute = wiederholtHeute(heute());
  const dran = heuteDran(stand.leitner, karten, daten.extra, heute(), schonHeute, wdhPortion(stand.tage, heute()));
  const dueCount = dran.length;
  const morgen = morgenDran(stand.leitner, karten, daten.extra, heute());
  // „Wiederholen sofort“ from the teacher today: said so on the page.
  const extraHeute = !!daten.extra && heute() >= daten.extra.ab && heute() <= daten.extra.bis;

  if (screen.kind === 'ergebnis') {
    const p = daten.pakete[screen.stunde];
    const w = woche(stand.tage);
    const fazit = rundenFazit(screen.richtig, screen.gesamt);
    // „Fast!“ only for a station's round, which can be played again at once; what was missed in „Wiederholen“ comes back by itself.
    const schwach = fazit === 'schwach' && !!p;
    const ms = screen.meilenstein;
    const msGut = !!ms && screen.richtig * 100 >= screen.gesamt * MEILENSTEIN_GUT;
    const titelText = screen.training ? 'Gut geübt!' : ms ? (msGut ? 'Wächter besiegt!' : 'Noch nicht besiegt') : schwach ? 'Fast!' : !screen.stunde ? 'Wiederholt!' : screen.sterneJetzt > 0 && screen.sterneVorher === 0 ? 'Station geschafft!' : fazit === 'perfekt' ? 'Perfekt!' : 'Runde geschafft!';
    const msRegion = ms && regionenVon(pakete, pakete.find((x) => x.modul.id === ms.id)?.fach ?? '', stand).find((r) => r.id === ms.id);
    // What comes next, as the main button: a weak round again, else the station's next open round, else more to repeat.
    const offeneRunde = p ? Array.from({ length: rundenZahl(p.uebungen.length) }, (_, i) => i).find((i) => !geschafft(stand.bestwerte[p.stunde]?.[i])) : undefined;
    const weiter: { text: string; los: () => void } | null =
      screen.training
        ? { text: 'Nochmal üben', los: () => trainieren() }
        : ms && !msGut && msRegion
        ? { text: 'Nochmal kämpfen', los: () => meilensteinStarten(msRegion) }
        : schwach && p
        ? { text: 'Runde nochmal spielen', los: () => starte(p, screen.runde) }
        : p && offeneRunde !== undefined
          ? { text: 'Nächste Runde', los: () => starte(p, offeneRunde) }
          : !screen.stunde && !ms && dueCount > 0
            ? { text: 'Weiter wiederholen', los: () => wiederholen() }
            : null;
    return (
      <main className="lq-app lq-ergebnis">
        <ErgebnisAuftritt />
        {((!schwach && !(ms && !msGut) && (screen.sterneJetzt > screen.sterneVorher || fazit === 'perfekt' || msGut)) || !!screen.aufstieg) && <Jubel stark={fazit === 'perfekt' || msGut || !!screen.aufstieg} />}
        {/* Hero and fox together: they cheer, or after a weak round the fox comforts (27.11.2026). */}
        <div className="lq-ergebnis-paar">
          <Kitzeln zuege={HELD_ZUEGE}>
            {(zug, nr) => (
              <AvatarBild key={nr} avatar={{ ...stand.avatar, hintergrund: '' }} pose={schwach || (ms && !msGut) ? 'denken' : 'jubeln'} animation={zug ?? (schwach || (ms && !msGut) ? 'seufzen' : 'jubeln')} className="lq-ergebnis-held" lebendig />
            )}
          </Kitzeln>
          {/* After the Meilenstein the region's guard stands beside the hero instead of the fox: beaten, or still smug. */}
          {ms ? (
            <span className="lq-ergebnis-fuchs lq-ergebnis-waechter">
              <WaechterBild welt={ms.welt} breite={92} besiegt={msGut} />
            </span>
          ) : (
            <Kitzeln zuege={FUCHS_ZUEGE} className="lq-ergebnis-fuchs">
              {(zug, nr) => <Fuchs key={nr} pose={schwach || (ms && !msGut) ? 'troesten' : 'jubeln'} groesse={92} animation={zug} />}
            </Kitzeln>
          )}
        </div>
        {screen.stunde && <Sterne n={screen.sterneJetzt} vorher={Math.min(screen.sterneVorher, screen.sterneJetzt)} gross />}
        <h1>{titelText}</h1>
        <p className="lq-untertitel">
          {p ? `${p.titel} · ` : ms ? `${ms.titel} · ` : ''}
          {screen.richtig} von {screen.gesamt} beim ersten Versuch richtig
        </p>
        {screen.fuchsSatz && (
          <p className="lq-fuchs-satz">
            <Fuchs pose="stehen" groesse={40} /> {screen.fuchsSatz}
          </p>
        )}
        <ol className="lq-punkte-reihe" aria-hidden>
          {screen.ergebnisse.map((r, i) => (
            <li key={i} className={r ? 'ok' : 'nein'} style={{ animationDelay: `${i * 60}ms` }}>
              {r ? <HakenIcon /> : <KreuzIcon />}
            </li>
          ))}
        </ol>
        {laengsteSerie(screen.ergebnisse) >= 3 && (
          <p className="lq-serie-zeile">
            {/* Varianten-Labor „selbst-vergleich“: a run longer than ever before on this device says so. */}
            <span className="lq-serie-marke">
              {selbstV === 'karte-ergebnis' && screen.rekordNeu?.serie ? 'Neuer Rekord' : 'Beste Serie'}: {laengsteSerie(screen.ergebnisse)} richtig in Folge
            </span>
          </p>
        )}
        {selbstV === 'karte-ergebnis' && !!screen.rekordNeu?.sitzt && (
          <p className="lq-rekord" role="status">
            Neuer Wochenrekord: {screen.rekordNeu.sitzt} Aufgaben sitzen jetzt fest!
          </p>
        )}
        {screen.training ? (
          <p className="lq-klein lq-mitte">Training zählt nicht für Erfahrung und Münzen – dafür sitzt es danach besser. Ob es wirklich sitzt, zeigt dir das Wiederholen.</p>
        ) : (
        <div className="lq-kacheln-ergebnis">
          <div>
            <span>Erfahrung</span>
            <strong className="lq-violett">
              <SymbolStufe groesse={22} />
              <em className="lq-wert">
                +<Zaehler wert={screen.plus} verzoegerung={450} />
                <small className="lq-einheit">EP</small>
              </em>
            </strong>
          </div>
          <div>
            <span>Münzen</span>
            <strong className="lq-gold-zahl">
              <SymbolMuenze groesse={22} />
              <em className="lq-wert">
                +<Zaehler wert={screen.muenzenPlus + screen.aufgabenPlus} verzoegerung={950} klang />
              </em>
            </strong>
          </div>
          <div>
            <span>Woche</span>
            <strong className="lq-gruen">
              {Math.min(w.diese, WOCHENZIEL)} / {WOCHENZIEL}
            </strong>
          </div>
        </div>
        )}
        {!screen.plus && !screen.training && <p className="lq-klein lq-mitte">Für heute gibt es keine Erfahrung mehr – aber Üben zählt trotzdem.</p>}
        {screen.wiederholung && (
          <p className="lq-klein lq-mitte">
            {screen.meilenstein
              ? 'Der Kampf zählt wie Wiederholen: ein Drittel der Erfahrung und Münzen. Der erste Sieg über einen Wächter bringt eine Truhe.'
              : `${screen.stunde ? 'Diese Runde hattest du schon geschafft. ' : ''}Wiederholen gibt ein Drittel der Erfahrung und Münzen.`}
          </p>
        )}
        {screen.stunde && <p className="lq-klein lq-mitte">{sterneHinweis(screen.sternePlus, screen.sterneJetzt, screen.sterneRest)}</p>}
        {!screen.stunde && !screen.training && screen.richtig < screen.gesamt && <p className="lq-klein lq-mitte">Was noch nicht saß, kommt morgen wieder dran.</p>}
        {schwach && <p className="lq-klein lq-mitte">Das sitzt noch nicht. Spiel die Runde gleich nochmal, dann klappt es besser.</p>}
        {ms && (
          <p className="lq-klein lq-mitte">
            {msGut
              ? 'Du kannst die ganze Region. Stark!'
              : `Mit ${waechterLeben(screen.gesamt)} von ${screen.gesamt} richtig beim ersten Versuch fällt er. Übe die Stationen der Region und versuch es nochmal.`}
          </p>
        )}
        {ichKann !== 'aus' &&
          (() => {
            // „Ich kann …“: after the last open round of a station, and after beating the region's guard.
            const liste = ms && msGut ? kannDerRegion(Object.values(daten.pakete), ms.id) : p && !schwach && !screen.wiederholung && offeneRunde === undefined ? (p.kann ?? []) : [];
            return liste.length ? <IchKann titel="Das kannst du jetzt" liste={liste.map((text) => ({ text, ok: true }))} /> : null;
          })()}
        {!!screen.aufstieg && (
          <div className="lq-aufstieg" role="status">
            <span className="lq-stufe-abzeichen lq-aufstieg-abzeichen" aria-hidden>
              <SymbolStufe groesse={56} />
              <b>{screen.aufstieg}</b>
            </span>
            <div>
              <strong>Heldenstufe {screen.aufstieg}!</strong>
              <span>
                Du bist jetzt „{titel(screen.aufstieg)}“.
                {LADEN_AB.indexOf(screen.aufstieg) > 0 && ` Im Laden gibt es jetzt ${SELTENHEITEN[LADEN_AB.indexOf(screen.aufstieg)].name.toLowerCase()}e Teile.`}
              </span>
            </div>
          </div>
        )}
        <AbzeichenNeu neu={screen.abzeichenNeu ?? []} />
        {(() => {
          // keyed by position too: a Meilenstein or a review mixes stations, whose exercise ids may repeat
          const zeilen = (screen.verpasst ?? []).map((u, i) => ({ id: `${i}:${u.id}`, m: merksatz(u) })).filter((z) => z.m);
          return zeilen.length ? (
            <section className="lq-box lq-mitnehmen" aria-labelledby="lq-mitnehmen-titel">
              <h2 id="lq-mitnehmen-titel">Das nimmst du mit</h2>
              <ul>
                {zeilen.map(({ id, m }) => (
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
          ) : null;
        })()}
        {screen.aufgabenNeu.length > 0 && (
          <p className="lq-punkte-plus" role="status">
            <HakenIcon /> {screen.aufgabenNeu.length > 1 ? 'Tagesaufgaben' : 'Tagesaufgabe'} geschafft:{' '}
            {screen.aufgabenNeu.map((id) => TAGESAUFGABEN.find((t) => t.id === id)?.text).join(', ')} · +{screen.aufgabenPlus} Münzen
          </p>
        )}
        {screen.klassenGeschafft && (
          <p className="lq-punkte-plus" role="status">
            <KlasseIcon /> Klassen-Aufgabe geschafft! Alle, die diese Woche Sterne geholt haben, bekommen eine Truhe.
          </p>
        )}
        {/* The weekly goal reached with this round: the clip of the week (05.12.2026), when there are clips. */}
        {screen.punktePlus > 0 && clipFuerWoche(w.geschafft) && <WochenVideo src={clipFuerWoche(w.geschafft)!} woche={w.geschafft} />}
        {screen.punktePlus > 0 && (
          <p className="lq-punkte-plus" role="status">
            <TicketIcon /> +{screen.punktePlus} Klassenpunkte fürs Wochenziel – einlösbar unter „Held“ → „Gutscheine“.
          </p>
        )}
        {huete === 'hut' &&
          screen.punktePlus > 0 &&
          (() => {
            const neu = meilensteinNeu(screen.wochenziele ?? 0);
            return neu ? (
              <div className="lq-hinweis-gold lq-mit-icon lq-hut-neu" role="status">
                <Fuchs pose="jubeln" groesse={84} hut={neu.hut} />
                <div>
                  <strong>{neu.n === 1 ? 'Dein erstes Wochenziel!' : `Dein ${neu.n}. Wochenziel!`}</strong>
                  <span>Dein Fuchs trägt ab jetzt {neu.akk}.</span>
                </div>
              </div>
            ) : null;
          })()}
        {screen.truhenPlus > 0 ? (
          <div className="lq-hinweis-gold lq-mit-icon">
            <TruheIcon />
            <div>
              <strong>{screen.truhenPlus > 1 ? `${screen.truhenPlus} Truhen verdient!` : screen.waechterTruhe ? 'Truhe vom Wächter!' : screen.punktePlus > 0 ? 'Wochenziel erreicht!' : 'Truhe verdient!'}</strong>
              <span>{screen.truhenPlus > 1 ? 'Sie warten beim Helden.' : 'Eine Truhe wartet beim Helden.'}</span>
            </div>
          </div>
        ) : (
          !screen.training && w.diese >= WOCHENZIEL && (
            <div className="lq-hinweis-gold">
              <strong>Wochenziel erreicht!</strong>
              <span>Wochenenden und Ferien setzen nichts zurück.</span>
            </div>
          )
        )}
        <div className="lq-platz" />
        {/* The way on stays at the bottom edge, also when the take-away list makes the page long (27.11.2026). */}
        <div className="lq-ergebnis-knoepfe">
        {screen.truhenPlus > 0 && (
          <button type="button" className="lq-knopf lq-gold" onClick={() => setScreen({ kind: 'truhe', zurueck: 'karte' })}>
            Truhe öffnen
          </button>
        )}
        {weiter && (
          <button type="button" className={`lq-knopf ${screen.truhenPlus > 0 ? 'lq-hell' : ''}`} onClick={weiter.los}>
            {weiter.text}
          </button>
        )}
        {screen.stunde && p && !weiter && screen.sterneJetzt < 3 && (
          <button type="button" className="lq-knopf lq-hell" onClick={() => (stationRing === 'seite' ? setScreen({ kind: 'station', stunde: screen.stunde! }) : starte(p, naechste(p)))}>
            Für mehr Sterne nochmal
          </button>
        )}
        <button type="button" className={`lq-knopf ${weiter || screen.truhenPlus > 0 ? 'lq-hell' : ''}`} onClick={() => setScreen({ kind: 'karte' })}>
          Zur Karte
        </button>
        </div>
      </main>
    );
  }

  const tab = screen.kind === 'wiederholen' ? 'wiederholen' : screen.kind === 'held' || screen.kind === 'laden' || screen.kind === 'gutscheine' || screen.kind === 'pfad' || (screen.kind === 'schmiede' && screen.zurueck === 'held') ? 'held' : screen.kind === 'klasse' || screen.kind === 'zimmer' || screen.kind === 'schmiede' ? 'klasse' : screen.kind === 'aufgaben' ? 'aufgaben' : 'karte';
  /** To a tab of the bar: the page slides from the side the tab lies on. */
  const zuTab = (s: Screen, ziel: string) => wechseln(s, TAB_REIHE.indexOf(ziel) < TAB_REIHE.indexOf(tab) ? 'zurueck' : 'vor');
  /** Sign out after asking; rounds not sent yet would be lost, so that is said. */
  const abmeldenFragen = () => {
    const offen = ladeWarteschlange().length;
    const frage = offen
      ? `Abmelden? ${offen === 1 ? 'Eine Runde ist' : `${offen} Runden sind`} noch nicht gesendet und ginge verloren. Besser erst mit Internet öffnen.`
      : 'Abmelden? Zum Weiterspielen brauchst du wieder Klassencode, Namen und PIN.';
    if (window.confirm(frage)) onSignOut();
  };
  const heuteStand = tagesStand(stand.aufgaben, heute());
  const offeneAufgaben = aufgabenVon(heute()).filter((t) => !heuteStand.erledigt.includes(t.id)).length;
  const rahmen = (seite: React.ReactNode, kopfExtra?: React.ReactNode) => (
    <main className="lq-app lq-mit-leiste">
      <Kopf daten={daten} offline={offline} onSignOut={abmeldenFragen} extra={kopfExtra} />
      {boss && (
        <button type="button" className="lq-boss-band" onClick={() => setScreen({ kind: 'boss', id: boss.id })}>
          <BossBild boss={boss.boss} size={56} />
          <span>
            <strong>Bosskampf läuft!</strong>
            <small>
              {BOSSE[boss.boss]?.name ?? 'Boss'} · {boss.titel}
            </small>
          </span>
          <span className="lq-boss-band-los">Mitmachen</span>
        </button>
      )}
      <div className="lq-inhalt" ref={inhalt}>
        {seite}
      </div>
      <nav className="lq-leiste" aria-label="Hauptmenü">
        <button type="button" className={tab === 'karte' ? 'an' : ''} aria-current={tab === 'karte' ? 'page' : undefined} onClick={() => zuTab({ kind: 'karte' }, 'karte')}>
          {tab === 'karte' && <span className="lq-tab-pille" aria-hidden />}
          <SymbolKarte groesse={28} />
          Karte
        </button>
        <button type="button" className={tab === 'aufgaben' ? 'an' : ''} aria-current={tab === 'aufgaben' ? 'page' : undefined} onClick={() => zuTab({ kind: 'aufgaben', ansicht: 'heute' }, 'aufgaben')}>
          {tab === 'aufgaben' && <span className="lq-tab-pille" aria-hidden />}
          <SymbolAufgaben groesse={28} />
          Aufgaben
          {offeneAufgaben > 0 && <span className="lq-zahl lq-zahl-gruen" aria-label={`${offeneAufgaben} Tagesaufgaben offen`}>{offeneAufgaben}</span>}
        </button>
        <button type="button" className={tab === 'wiederholen' ? 'an' : ''} aria-current={tab === 'wiederholen' ? 'page' : undefined} onClick={() => zuTab({ kind: 'wiederholen' }, 'wiederholen')}>
          {tab === 'wiederholen' && <span className="lq-tab-pille" aria-hidden />}
          <SymbolWiederholen groesse={28} />
          Wiederholen
          {dueCount > 0 && <span className="lq-zahl">{dueCount}</span>}
        </button>
        <button type="button" className={tab === 'held' ? 'an' : ''} aria-current={tab === 'held' ? 'page' : undefined} onClick={() => zuTab({ kind: 'held' }, 'held')}>
          {tab === 'held' && <span className="lq-tab-pille" aria-hidden />}
          <SymbolHeld groesse={28} />
          Held
          {stand.truhen > 0 && (
            <span className="lq-zahl lq-zahl-gold" aria-label={`${stand.truhen} ${stand.truhen === 1 ? 'Truhe' : 'Truhen'} bereit`}>
              {stand.truhen}
            </span>
          )}
        </button>
        <button type="button" className={tab === 'klasse' ? 'an' : ''} aria-current={tab === 'klasse' ? 'page' : undefined} onClick={() => zuTab({ kind: 'klasse' }, 'klasse')}>
          {tab === 'klasse' && <span className="lq-tab-pille" aria-hidden />}
          <SymbolKlasse groesse={28} />
          Klasse
          {umzug && (
            <span className="lq-zahl lq-zahl-gold" aria-label="Im Dorf ist ein Platz für dich frei">
              1
            </span>
          )}
        </button>
      </nav>
    </main>
  );

  if (screen.kind === 'held') {
    if (screen.willkommen) {
      return (
        <main className="lq-app lq-mit-leiste">
          <div className="lq-willkommen-band" role="status">
            <span>
              <strong>Schritt 1 von 3:</strong> Bau deinen Helden – Haut, Frisur, Augen und mehr.
            </span>
            <button type="button" className="lq-knopf" onClick={miniRunde}>
              Fertig, weiter
            </button>
          </div>
          <div className="lq-inhalt" ref={inhalt}>
            <HeldSeite daten={daten} aktion={aktion} setStand={setStand} onTruhe={() => setScreen({ kind: 'truhe', zurueck: 'held' })} onLaden={(wo) => wechseln({ kind: 'laden', ...wo })} onGutscheine={() => wechseln({ kind: 'gutscheine' })} />
          </div>
        </main>
      );
    }
    return rahmen(<HeldSeite key={screen.fach ?? ''} startFach={screen.fach} daten={daten} aktion={aktion} setStand={setStand} onTruhe={() => setScreen({ kind: 'truhe', zurueck: 'held' })} onLaden={(wo) => wechseln({ kind: 'laden', ...wo })} onGutscheine={() => wechseln({ kind: 'gutscheine' })} onPfad={() => wechseln({ kind: 'pfad', zurueck: 'held' })} onSchmiede={() => wechseln({ kind: 'schmiede', platz: dorfInfo?.haeuser?.ich ?? null, zurueck: 'held' })} />);
  }
  if (screen.kind === 'pfad') {
    return rahmen(<HeldenpfadSeite stand={stand} aktion={aktion} setStand={setStand} onZurueck={() => wechseln({ kind: screen.zurueck }, 'zurueck')} onTruhe={() => setScreen({ kind: 'truhe', zurueck: 'held' })} />);
  }
  if (screen.kind === 'schmiede') {
    return rahmen(<SchmiedeSeite stand={stand} aktion={aktion} setStand={setStand} platz={screen.platz} zurueck={screen.zurueck === 'held' ? 'Zum Helden' : 'Zum Dorf'} onZurueck={() => wechseln({ kind: screen.zurueck }, 'zurueck')} />);
  }
  if (screen.kind === 'zimmer') {
    return rahmen(<HausInnenSeite key={screen.platz} platz={screen.platz} stand={stand} aktion={aktion} setStand={setStand} onZurueck={() => wechseln({ kind: 'klasse' }, 'zurueck')} />);
  }
  if (screen.kind === 'gutscheine') {
    return rahmen(<GutscheineSeite daten={daten} aktion={aktion} setStand={setStand} onZurueck={() => wechseln({ kind: 'held' }, 'zurueck')} />);
  }
  if (screen.kind === 'laden') {
    return rahmen(<LadenSeite start={screen.slot} daten={daten} aktion={aktion} setStand={setStand} onZurueck={() => wechseln({ kind: 'held', fach: screen.fach }, 'zurueck')} />);
  }
  if (screen.kind === 'aufgaben') {
    const ansicht = screen.ansicht;
    return rahmen(
      <div className="lq-aufgaben-seite">
        <h1 className="lq-seitentitel">Aufgaben</h1>
        <div className="lq-umschalter lq-aufgaben-reiter" role="group" aria-label="Ansicht">
          {(['heute', 'woche'] as const).map((a) => (
            <button key={a} type="button" className={ansicht === a ? 'an' : ''} aria-pressed={ansicht === a} onClick={() => setScreen({ kind: 'aufgaben', ansicht: a })}>
              {a === 'heute' ? 'Heute' : 'Woche'}
            </button>
          ))}
        </div>
        {ansicht === 'heute' ? (
          <>
            <Tagesaufgaben stand={stand} />
            {truhePlatz !== 'karte' && <TruhenFortschritt rest={stand.sterneRest} truhen={stand.truhen} onOeffnen={() => setScreen({ kind: 'truhe', zurueck: 'karte' })} />}
          </>
        ) : (
          <>
            <Wochenziel tage={stand.tage} />
            {zusageV === 'zusagen' && <WochenZusage kind={sitzung.kind} tage={stand.tage} />}
            {huete === 'hut' && <WochenHuete kind={sitzung.kind} tage={stand.tage} />}
            {selbstV !== 'aus' && <DuGegenDich kind={sitzung.kind} stand={stand} />}
            <KlassenAufgabeBox stand={stand} />
          </>
        )}
      </div>,
    );
  }

  if (screen.kind === 'zeitAus') {
    const limit = stand.zeit ? stand.zeit.limit : ZEIT_LIMIT_STANDARD;
    return rahmen(
      <section className="lq-box lq-zeit-aus" role="status">
        <h1 className="lq-seitentitel">Für heute ist Schluss</h1>
        <p>Du hast heute {limit} Minuten gelernt. Super! Morgen geht es weiter. Deinen Helden und deine Klasse kannst du dir weiter ansehen.</p>
        <button type="button" className="lq-knopf" onClick={() => setScreen({ kind: 'karte' })}>
          Zur Karte
        </button>
      </section>,
    );
  }

  if (screen.kind === 'klasse') {
    return rahmen(
      <KlasseSeite
        aktion={aktion}
        dorfAn={!!dorfInfo?.an}
        aufgabe={<KlassenAufgabeBox stand={stand} />}
        dorf={(mitschueler) => (
          <DorfBox aktion={aktion} stand={stand} setStand={setStand} mitschueler={mitschueler} zeltStart={!!screen.zelt} hausStart={!!screen.haus} onDorf={setDorfInfo} onZimmer={(platz) => hinein({ kind: 'zimmer', platz })} onSchmiede={(platz) => hinein({ kind: 'schmiede', platz, zurueck: 'klasse' })} onQuest={(quest) => hinein({ kind: 'geschichte', quest, nr: Date.now() })} />
        )}
      />,
    );
  }

  if (screen.kind === 'wiederholen') {
    return rahmen(
      <>
      <section className="lq-box lq-wiederholen-box">
        <h2>Wiederholen</h2>
        {dueCount ? (
          <>
            <p>
              {dueCount} {dueCount === 1 ? 'Aufgabe ist' : 'Aufgaben sind'} heute dran.
            </p>
            <button type="button" className="lq-knopf" onClick={() => wiederholen()}>
              Los geht’s!
            </button>
          </>
        ) : schonHeute > 0 ? (
          <p>Für heute genug wiederholt. Weiter geht’s auf der Karte!</p>
        ) : (
          <p>Gerade ist nichts dran. Spiel Stationen auf der Karte – was du dort übst, kommt hier später wieder.</p>
        )}
        {extraHeute && dueCount > 0 && <p className="lq-wdh-hinweis">Deine Lehrkraft hat Aufgaben zum Üben freigegeben, zum Beispiel vor einer Klassenarbeit.</p>}
        {!dueCount && morgen > 0 && <p className="lq-wdh-hinweis">Morgen {morgen === 1 ? 'ist 1 Aufgabe' : `sind ${morgen} Aufgaben`} dran.</p>}
      </section>
      {/* Training (28.11.2026): the hardest cards, as often as the child likes, without rewards. */}
      {(() => {
        const gueltig = new Set(pakete.flatMap((p) => p.uebungen.map((u) => karteKey(p.stunde, u.id))));
        const schwer = trainingKarten(stand.leitner, gueltig, '', 1000).length;
        return (
          <section className="lq-box lq-training-box">
            <h2>Training</h2>
            {schwer >= TRAINING_AB ? (
              <>
                <p>
                  {mitZahl(schwer, 'Aufgabe fällt', 'Aufgaben fallen')} dir noch schwer.{' '}
                  Üben, so oft du willst – ohne Münzen.
                </p>
                <button type="button" className="lq-knopf lq-hell" onClick={trainieren}>
                  Schwere Aufgaben üben
                </button>
              </>
            ) : (
              <p>Gerade fällt dir nichts schwer. Stark!</p>
            )}
          </section>
        );
      })()}
      <WissenKarte pakete={pakete} leitner={stand.leitner} />
      </>,
    );
  }

  if (screen.kind === 'hilfe' && daten.pakete[screen.stunde]?.hilfe?.length) {
    const p = daten.pakete[screen.stunde];
    const dann = screen.dann;
    return (
      <HilfeSeite
        titel={p.titel}
        karten={p.hilfe!}
        knopf={dann !== undefined ? 'Verstanden – los geht’s!' : 'Verstanden'}
        onWeiter={() => (dann !== undefined ? starte(p, dann, true) : setScreen(zurStation(p.stunde)))}
        onZurueck={() => setScreen(zurStation(p.stunde))}
      />
    );
  }

  const paket = screen.kind === 'station' ? daten.pakete[screen.stunde] : undefined;
  if (paket) {
    const runden = rundenZahl(paket.uebungen.length);
    const best = stand.bestwerte[paket.stunde] ?? [];
    const naechsteNr = naechste(paket);
    return rahmen(
      <section className="lq-station">
        <SeitenKopf
          titel={paket.titel}
          titelKlasse=""
          zurueck="Zur Karte"
          onZurueck={() => setScreen({ kind: 'karte' })}
          kicker={`${paket.fach} · ${regionName(paket.modul.id, paket.modul.nummer)} · Station ${paket.nummer}`}
        />
        {!!paket.hilfe?.length && (
          <button type="button" className="lq-knopf lq-hell lq-so-gehts" onClick={() => setScreen({ kind: 'hilfe', stunde: paket.stunde })}>
            <GluehbirneIcon /> So geht’s
          </button>
        )}
        <SterneRegeln best={best} stufen={rundenStufen(paket.uebungen)} n={sterneVon(stand, paket)} />
        <ol className="lq-runden">
          {Array.from({ length: runden }, (_, r) => (
            <li key={r}>
              <button type="button" className={`lq-runde ${geschafft(best[r]) ? 'geschafft' : ''} ${r === naechsteNr ? 'naechste' : ''}`} onClick={() => starte(paket, r)}>
                <span className="lq-runde-nr">{best[r] >= 100 ? '★' : geschafft(best[r]) ? '✓' : r + 1}</span>
                <span>
                  Runde {r + 1}
                  {best[r] > 0 && <small> · bestes Ergebnis {best[r]} %</small>}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="lq-knopf" onClick={() => starte(paket, naechsteNr)}>
          Los geht’s!
        </button>
      </section>,
    );
  }

  // The map.
  const faecher = faecherVon(pakete);
  const aktiv = faecher.includes(fach) ? fach : (faecher[0] ?? '');
  // During an event no Meilenstein: it would test only the event's stations of a region and count for the whole region.
  const regionen = regionenVon(pakete, aktiv, stand, new Set(dran)).map((r) => (event ? { ...r, meilenstein: false } : r));
  /** What a station does when it goes: the current one starts its next round, a faded one is refreshed; the others
   *  open their page (or, with the ring, start their next round too). */
  const los = (s: Station) => {
    const p = s.stunde ? daten.pakete[s.stunde] : undefined;
    if (!p) return;
    if (s.zustand === 'aktuell') starte(p, naechste(p));
    // A faded station is refreshed at once; its rounds stay a tap away on the station page.
    else if (s.zustand === 'erledigt' && s.faellig.length) wiederholen(s.faellig);
    else if (stationRing === 'ring') starte(p, naechste(p));
    else setScreen({ kind: 'station', stunde: p.stunde });
  };
  const tippen = los;
  // Stufe C: what is due in this subject waits as a node on the path, right before the current station (or at the end).
  const fachDran = regionen.flatMap((r) => r.stationen.flatMap((s) => s.faellig));
  const wdhBei = regionen.findIndex((r) => r.stationen.some((s) => s.zustand === 'aktuell'));
  const wdhRegion = wdhBei >= 0 ? wdhBei : regionen.length - 1;
  // „Jetzt eine Runde spielen“ in the Advent calendar: the current station, else what is due, else the first station.
  const adventRunde = () => {
    const s = regionen.flatMap((r) => r.stationen).find((x) => x.zustand === 'aktuell');
    if (s) return los(s);
    if (dueCount > 0) return wiederholen();
    if (pakete[0]) starte(pakete[0], naechste(pakete[0]));
  };
  const meilensteine = ladeMeilensteine();
  // Cards the child could train (box 1–2, of stations it has): with nothing else to do, the fox points there.
  const schwer = trainingKarten(stand.leitner, new Set(pakete.flatMap((p) => p.uebungen.map((u) => karteKey(p.stunde, u.id)))), '', 1000).length;
  const hinweis = fuchsHinweis(regionen, fachDran.length, new Set(regionen.map((r) => r.id).filter((id) => waechterBesiegt(id, stand.waechter, meilensteine[id]))), schwer);
  const wdhKnoten = (
    <>
      <button type="button" className="lq-knoten wdh" aria-label={`Wiederholen: ${mitZahl(fachDran.length, 'Aufgabe', 'Aufgaben')} aus früheren Stationen`} onClick={() => wiederholen(fachDran)}>
        <WiederholenIcon />
      </button>
      <span className="lq-knoten-titel">Wiederholen</span>
      <span className="lq-klein">
        {fachDran.length} {fachDran.length === 1 ? 'Aufgabe' : 'Aufgaben'}
      </span>
    </>
  );

  // From 1024 px (iPad landscape, laptop) two columns: the week goal beside the map; on a phone one after the other.
  return rahmen(
    <div className={`lq-karte-raster${event ? ` ist-event event-${event.art}` : ''}`}>
      {event && <EventBanner event={event} tag={heuteTag} {...eventFortschritt(pakete, stand)} />}
      <aside className="lq-karte-seite">
        <Advent art="band" tage={stand.tage} tag={heuteTag} kind={`${daten.klasse}/${daten.name}`} onRunde={adventRunde} />
        {(truhePlatz !== 'aufgaben' || stand.truhen > 0) && (
          <TruhenFortschritt rest={stand.sterneRest} truhen={stand.truhen} onOeffnen={() => setScreen({ kind: 'truhe', zurueck: 'karte' })} />
        )}
        {stand.quests && <AbenteuerKarten stand={stand} tag={heuteTag} onQuest={(quest) => hinein({ kind: 'geschichte', quest, nr: Date.now() })} onPfad={() => wechseln({ kind: 'pfad', zurueck: 'karte' })} />}
      </aside>
      <div className="lq-karte-haupt">
        {faecher.length > 1 && (
          <nav className="lq-faecher" aria-label="Fächer">
            {faecher.map((f) => (
              <button key={f} type="button" className={f === aktiv ? 'an' : ''} aria-pressed={f === aktiv} onClick={() => setFach(f)}>
                {f}
              </button>
            ))}
          </nav>
        )}
        {!pakete.length && (
          <p className="lq-leer">{event ? 'Für das Event ist gerade keine Station offen. Frag deine Lehrkraft!' : 'Deine Lehrkraft hat noch keine Station freigeschaltet. Schau bald wieder vorbei!'}</p>
        )}
        {umzug ? (
          // 28.11.2026: a free plot in the class village – the fox invites, the button opens the tent quiz.
          <FuchsSagt pose="winken">
            <p>
              <b>Du kannst jetzt ins Dorf ziehen!</b> Dein Platz im Dorf deiner Klasse ist frei. Stell dein Zelt auf: Beantworte {ZELT_RUNDE} Fragen, dann wohnst du dort.
            </p>
            <button type="button" className="lq-knopf lq-umzug-knopf" onClick={() => setScreen({ kind: 'klasse', zelt: true })}>
              Zum Zelt-Quiz
            </button>
          </FuchsSagt>
        ) : ausbauZeigen !== null && ausbauZeigen === ausbau ? (
          <FuchsSagt pose="jubeln">
            <p>
              <b>Dein Haus kann wachsen!</b> Du hast genug Münzen für {HAUS_MIT_ARTIKEL[ausbauZeigen]} ({HAUS_STUFEN[ausbauZeigen].preis} Münzen).
            </p>
            <button type="button" className="lq-knopf lq-umzug-knopf" onClick={() => setScreen({ kind: 'klasse', haus: true })}>
              Zum Haus
            </button>
          </FuchsSagt>
        ) : (
          pakete.length > 0 && (
            <FuchsSagt pose={hinweis.pose}>
              <p>{hinweis.text}</p>
              {hinweis.aktion === 'training' && (
                <button type="button" className="lq-knopf lq-umzug-knopf" onClick={trainieren}>
                  Zum Training
                </button>
              )}
            </FuchsSagt>
          )
        )}
        {regionen.map((r, ri) => {
          const sterne = r.stationen.reduce((n, st) => n + st.sterne, 0);
          const pfad = pfadVon(r, ri === wdhRegion && fachDran.length > 0, !event);
          const punkte: Wegpunkt[] = pfad.map((x) => {
            if (x === 'wdh') return { key: 'wdh', klasse: 'ist-wdh', inhalt: wdhKnoten };
            if (x === 'meilenstein') {
              const best = meilensteine[r.id];
              return {
                key: 'meilenstein',
                klasse: 'ist-meilenstein',
                inhalt: (
                  <>
                    {/* The region's guard waits here (Solo-Boss, 28.11.2026): a lock until every station is done, the guard
                        while it stands, a tick once it is beaten. */}
                    <button
                      type="button"
                      className={`lq-knoten meilenstein${r.meilenstein && !waechterBesiegt(r.id, stand.waechter, best) ? ' mit-waechter' : ''}`}
                      disabled={!r.meilenstein}
                      aria-label={`${WAECHTER_NAMEN[weltVon(r.id, r.nummer).id]}: ${r.titel}`}
                      onClick={() => meilensteinStarten(r)}
                    >
                      {waechterBesiegt(r.id, stand.waechter, best) ? <HakenIcon /> : r.meilenstein ? <WaechterBild welt={weltVon(r.id, r.nummer).id} breite={50} lebendig={false} /> : <SchlossIcon />}
                    </button>
                    <span className="lq-knoten-titel">Wächter</span>
                    <span className="lq-klein">
                      {!r.meilenstein
                        ? 'Wartet, bis alle Stationen geschafft sind.'
                        : waechterBesiegt(r.id, stand.waechter, best)
                          ? best !== undefined
                            ? `Besiegt · bestes Ergebnis ${best} %`
                            : 'Besiegt'
                          : best !== undefined
                            ? `Bestes Ergebnis ${best} % · ab ${MEILENSTEIN_GUT} % fällt er`
                            : `${MEILENSTEIN_GROESSE} gemischte Fragen – besiege ihn!`}
                    </span>
                  </>
                ),
              };
            }
            const st = x;
            const blass = st.zustand === 'erledigt' && st.faellig.length > 0;
            const sp = st.stunde ? daten.pakete[st.stunde] : undefined;
            const runden = sp ? rundenZahl(sp.uebungen.length) : 0;
            const fertig = sp ? rundenGeschafft(stand.bestwerte[sp.stunde], runden) : 0;
            const mitRing = stationRing !== 'seite' && !!sp && runden > 0;
            return {
              key: `s${st.nummer}`,
              klasse: `ist-${st.zustand}${mitRing ? ' mit-ring' : ''}`,
              inhalt: (
                <>
                  {st.zustand === 'aktuell' && <PfadHeld stunde={st.stunde} avatar={stand.avatar} />}
                  {st.zustand !== 'gesperrt' && <StationsSterne stunde={st.stunde} sterne={st.sterne} icon={<SternIcon />} />}
                  <button
                    type="button"
                    className={`lq-knoten ${st.zustand}${blass ? ' faellig' : ''}${mitRing ? ' mit-ring' : ''}`}
                    disabled={st.zustand === 'gesperrt'}
                    aria-label={`${st.zustand === 'gesperrt' ? 'Gesperrt' : st.zustand === 'aktuell' ? 'Station starten' : blass ? 'Auffrischen' : 'Station'}: ${st.titel}${st.zustand === 'gesperrt' ? '' : `, ${st.sterne} von 3 Sternen`}${mitRing ? `, ${fertig} von ${runden} ${runden === 1 ? 'Runde' : 'Runden'} geschafft` : ''}`}
                    onClick={() => tippen(st)}
                  >
                    {mitRing && <StationsRing stunde={sp.stunde} fertig={fertig} runden={runden} />}
                    {blass ? <WiederholenIcon /> : st.zustand === 'erledigt' ? <HakenIcon /> : st.zustand === 'gesperrt' ? <SchlossIcon /> : st.zustand === 'aktuell' ? <SternIcon /> : <span className="lq-knoten-nr">{st.nummer}</span>}
                  </button>
                  <span className="lq-knoten-titel">{st.titel}</span>
                  {blass && <span className="lq-klein">{st.faellig.length} zum Auffrischen</span>}
                </>
              ),
            };
          });
          return (
            <section key={r.id} className="lq-region" aria-label={`${regionName(r.id, r.nummer)}: ${r.titel}`}>
              <Landkarte
                id={r.id}
                nummer={r.nummer}
                mitBoss={pfad.at(-1) === 'meilenstein'}
                wimpel={event ? EVENT_FARBEN[event.art] : undefined}
                weit={stationRing !== 'seite'}
                punkte={punkte}
                kopf={
                  <div className="lq-region-band">
                    <span>
                      {aktiv} · {regionName(r.id, r.nummer)}
                    </span>
                    <h2>{r.titel}</h2>
                    <small className="lq-region-sterne" aria-label={`${sterne} von ${3 * r.stationen.length} Sternen`}>
                      <SternIcon />
                      {sterne} / {3 * r.stationen.length}
                    </small>
                    {r.stationen.some((st) => st.zustand === 'gesperrt') && <p className="lq-klein">Graue Stationen öffnen sich, sobald ihr sie im Unterricht hattet.</p>}
                    {ichKann === 'karte' &&
                      (() => {
                        const liste = kannListe(Object.values(daten.pakete), r.id, stand.bestwerte);
                        return liste.length ? (
                          <details className="lq-ich-kann-band">
                            <summary>
                              Ich kann: {liste.filter((k) => k.ok).length} von {liste.length}
                            </summary>
                            <KannListe liste={liste} />
                          </details>
                        ) : null;
                      })()}
                  </div>
                }
              />
            </section>
          );
        })}
      </div>
    </div>,
    <Advent art="knopf" tage={stand.tage} tag={heuteTag} kind={`${daten.klasse}/${daten.name}`} onRunde={adventRunde} />,
  );
}

/** The nodes on a region's path: its stations, the „Wiederholen“ node before the current one (or at the end), the
 *  Meilenstein last (regions with at least two stations; none during a class event). */
function pfadVon(r: Region, mitWdh: boolean, mitMeilenstein = true): (Station | 'wdh' | 'meilenstein')[] {
  const out: (Station | 'wdh' | 'meilenstein')[] = [...r.stationen];
  if (mitWdh) {
    const i = out.findIndex((s) => s !== 'wdh' && s !== 'meilenstein' && s.zustand === 'aktuell');
    out.splice(i >= 0 ? i : out.length, 0, 'wdh');
  }
  if (mitMeilenstein && r.stationen.length >= 2) out.push('meilenstein');
  return out;
}

/** The line under a station's result: new stars, and how many are missing for the next chest. */
function sterneHinweis(plus: number, jetzt: number, rest: number): string {
  const fehlen = STERNE_JE_TRUHE - rest;
  const bis = `noch ${fehlen} ${fehlen === 1 ? 'Stern' : 'Sterne'} bis zur nächsten Truhe`;
  const neu = `+${plus} ${plus === 1 ? 'Stern' : 'Sterne'}`;
  // Fewer stars left over than came in: they filled a chest.
  if (plus > 0) return rest < plus ? `${neu} – die Truhe ist voll! Noch ${fehlen} bis zur nächsten.` : `${neu} – ${bis}.`;
  if (jetzt === 0) return `Spiel alle Runden für den ersten Stern – ${bis}.`;
  if (jetzt < 3) return `Fehlerfreie Runden bringen mehr Sterne – ${bis}.`;
  return `Alle Sterne geholt – ${bis}.`;
}

/** The stars of a station and what each one needs, ticked when reached (rules in `sternZiele`, rules.ts). `n`: the stars shown. */
function SterneRegeln({ best, stufen, n }: { best: number[]; stufen: readonly number[]; n: number }) {
  const alle = stufen.length;
  const name = ['Kennenlernen', 'Anwenden', 'Meistern'];
  const regeln = sternZiele(stufen).map((z, i) => {
    if (z.art === 'schnitt') return `${name[i]}: im Schnitt 80 % richtig`;
    if (z.art === 'fehlerfrei') return `${name[i]}: jede Runde einmal ohne Fehler (${best.slice(0, alle).filter((b) => b >= 100).length} von ${alle})`;
    const k = z.runden.length;
    const was = k === alle ? (alle === 1 ? 'die Runde' : `alle ${alle} Runden`) : k === 1 ? `Runde ${z.runden[0] + 1}` : `Runde ${z.runden.slice(0, -1).map((r) => r + 1).join(', ')} und ${z.runden[k - 1] + 1}`;
    return `${name[i]}: ${was} mit 60 % schaffen${k > 1 ? ` (${z.runden.filter((r) => geschafft(best[r])).length} von ${k})` : ''}`;
  });
  return (
    <div className="lq-sterne-regeln">
      <Sterne n={n} gross />
      <ul>
        {regeln.map((text, i) => (
          <li key={i} className={i < n ? 'an' : ''}>
            <span aria-hidden>{i < n ? <HakenIcon /> : <SternIcon />}</span>
            {text}
            <span className="lq-unsichtbar">{i < n ? ' – geschafft' : ''}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Stars toward the next chest (je 3 eine Truhe), and the chests waiting. */
function TruhenFortschritt({ rest, truhen, onOeffnen }: { rest: number; truhen: number; onOeffnen: () => void }) {
  const fehlen = STERNE_JE_TRUHE - rest;
  // Varianten-Labor (05.12.2026): with a chest waiting, „Nächste Truhe · Noch 3 Sterne“ beside „Öffnen“ says two things at
  // once; „bereit“ names the waiting chest first and the stars for the one after it below.
  const bereit = useVariante('truhe-bereit', 'zaehlen') === 'bereit' && truhen > 0;
  return (
    <section className={`lq-box lq-truhen-fortschritt${bereit ? ' bereit' : ''}`}>
      <span className="lq-truhen-icon">
        <TruheIcon />
      </span>
      <div>
        <h2>{bereit ? (truhen > 1 ? `${truhen} Truhen bereit!` : 'Truhe bereit!') : 'Nächste Truhe'}</h2>
        <span className="lq-sterne" aria-label={`${rest} von ${STERNE_JE_TRUHE} Sternen, noch ${fehlen}`}>
          {Array.from({ length: STERNE_JE_TRUHE }, (_, i) => (
            <span key={i} className={i < rest ? 'an' : ''} aria-hidden>
              <SternIcon />
            </span>
          ))}
        </span>
        <span className="lq-klein">
          {bereit ? 'Danach noch' : 'Noch'} {fehlen} {fehlen === 1 ? 'Stern' : 'Sterne'}
        </span>
      </div>
      {truhen > 0 && (
        <button type="button" className="lq-knopf lq-gold lq-klein-knopf" onClick={onOeffnen}>
          {truhen > 1 && !bereit ? `${truhen} öffnen` : 'Öffnen'}
        </button>
      )}
    </section>
  );
}

/** `vorher`: the stars before this round. Each star won since flies in by itself, rings a step higher than the one before
 *  and bursts (22.12.2026); without it all stars just stand there. */
export function Sterne({ n, vorher = n, gross = false }: { n: number; vorher?: number; gross?: boolean }) {
  const reihe = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const uhren: number[] = [];
    for (let i = vorher; i < n; i++) {
      const stern = reihe.current?.children[i];
      const ab = 420 + (i - vorher) * 340;
      spiele(stern, [{ opacity: 0, transform: 'translateY(-60px) scale(2.6) rotate(-50deg)' }, { opacity: 1, transform: 'none' }], { steif: 360, daempfung: 21 }, { delay: ab });
      uhren.push(
        window.setTimeout(() => {
          ton('stern', i - vorher);
          salveAus(stern ?? null, 22, true);
        }, ab + 130),
      );
    }
    return () => uhren.forEach((t) => window.clearTimeout(t));
  }, [n, vorher]);
  return (
    <span ref={reihe} className={`lq-sterne ${gross ? 'gross' : ''}`} aria-label={`${n} von 3 Sternen`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < n ? 'an' : ''} aria-hidden>
          <SternIcon />
        </span>
      ))}
    </span>
  );
}

function Initiale({ name, gross = false }: { name: string; gross?: boolean }) {
  return (
    <span className={`lq-ini ${gross ? 'gross' : ''}`} style={{ background: namensFarbe(name) }} aria-hidden>
      {name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Stufe D: today's three tasks, the same for the whole class; the server pays them with the round. */
function Tagesaufgaben({ stand }: { stand: Stand }) {
  const tag = heute();
  const a = tagesStand(stand.aufgaben, tag);
  const liste = aufgabenVon(tag);
  const fertig = liste.filter((t) => a.erledigt.includes(t.id)).length;
  return (
    <section className="lq-box lq-tagesaufgaben">
      <div className="lq-zeile-zwischen">
        <h2>Tagesaufgaben</h2>
        <strong>{fertig === 3 ? 'Alle geschafft!' : `${fertig} von 3`}</strong>
      </div>
      <ul>
        {liste.map((t) => {
          const ok = a.erledigt.includes(t.id);
          const n = Math.min(t.ziel, a.zaehler[t.zaehler] ?? 0);
          return (
            <li key={t.id} className={ok ? 'ok' : ''}>
              <span className="lq-aufgabe-icon" aria-hidden="true">
                {ok ? <HakenIcon /> : <AufgabeIcon art={t.zaehler} />}
              </span>
              <span className="lq-aufgabe-text">
                {t.text}
                {ok && <span className="lq-unsichtbar"> (geschafft)</span>}
                <span className="lq-aufgabe-balken" aria-hidden="true">
                  <span style={{ width: `${(100 * (ok ? t.ziel : n)) / t.ziel}%` }} />
                </span>
                <small>
                  {ok ? t.ziel : n} / {t.ziel}
                </small>
              </span>
              {/* With a coin, so it says what it is (decided in the Varianten-Labor 05.12.2026; before a bare „+15“). */}
              <small className="lq-gold-zahl lq-mit-muenze">
                <SymbolMuenze groesse={20} />+{AUFGABE_MUENZEN}
                <span className="lq-unsichtbar"> Münzen</span>
              </small>
            </li>
          );
        })}
      </ul>
      <span className="lq-klein">Alle drei: +{AUFGABEN_BONUS} Münzen extra. Morgen gibt es neue.</span>
    </section>
  );
}

/** Stufe D, Teil 2: the class collects new stars together this week; only the sum, no ranking. */
function KlassenAufgabeBox({ stand }: { stand: Stand }) {
  const a = stand.klassenAufgabe;
  if (!a) return null;
  // A new week since the last answer of the server: nothing collected yet.
  const neu = a.woche !== wochenStart(heute());
  const sterne = neu ? 0 : a.sterne;
  const geschafft = !neu && (a.geschafft || sterne >= a.ziel);
  const eigene = neu ? 0 : (stand.sterneWoche ?? 0);
  return (
    <section className="lq-box lq-klassenaufgabe">
      <div className="lq-zeile-zwischen">
        <h2>Klassen-Aufgabe</h2>
        <strong>{geschafft ? 'Geschafft!' : `${sterne} von ${mitZahl(a.ziel, 'Stern', 'Sternen')}`}</strong>
      </div>
      <div className="lq-balken" role="progressbar" aria-label="Sterne der Klasse diese Woche" aria-valuemin={0} aria-valuemax={a.ziel} aria-valuenow={Math.min(sterne, a.ziel)}>
        <span style={{ width: `${Math.min(100, (100 * sterne) / a.ziel)}%` }} />
      </div>
      <span className="lq-klein">
        {geschafft
          ? eigene > 0
            ? 'Ihr habt es zusammen geschafft – deine Truhe wartet beim Helden.'
            : 'Ihr habt es geschafft! Hol dir einen Stern, dann bekommst du auch eine Truhe.'
          : `Sammelt diese Woche zusammen Sterne. Geschafft gibt es eine Truhe für alle, die mitgemacht haben.${eigene > 0 ? ` Von dir: ${eigene}.` : ''}`}
      </span>
    </section>
  );
}

function Wochenziel({ tage }: { tage: string[] }) {
  const w = woche(tage);
  return (
    <section className="lq-box lq-wochenziel">
      <div className="lq-zeile-zwischen">
        <h2>Wochenziel</h2>
        <strong>{w.diese >= WOCHENZIEL ? 'Wochenziel erreicht!' : `${w.diese} von ${WOCHENZIEL} Tagen`}</strong>
      </div>
      <div className="lq-tage">
        {wochenTage(tage, heute()).map((d) => (
          <span key={d.tag} className={`${d.gelernt ? 'ok' : ''} ${d.heute ? 'heute' : ''}`} aria-label={`${d.label}${d.gelernt ? ', gelernt' : ''}${d.heute ? ', heute' : ''}`}>
            {d.label}
          </span>
        ))}
      </div>
      <span className="lq-klein">Wochenenden und Ferien setzen nichts zurück.</span>
    </section>
  );
}

function Kopf({ daten, offline, onSignOut, extra }: { daten: Daten; offline: boolean; onSignOut: () => void; extra?: React.ReactNode }) {
  const [menu, setMenu] = useState(false);
  // The menu (decided in the Varianten-Labor 05.12.2026): a gear at the right of the top bar (the hero picture opens it
  // too) and a sheet from below with hero, level, switches and "Abmelden" – before, a small list behind the picture.
  const menuZu = useCallback(() => setMenu(false), []);
  const [tonOn, setTonOn] = useState(tonAn);
  const [ruhigOn, setRuhigOn] = useState(ruhigAn);
  const h = heldenstufe(daten.stand.xp);
  return (
    <header className="lq-kopf">
      <button type="button" className="lq-avatar" aria-label="Menü" aria-expanded={menu} aria-haspopup="dialog" onClick={() => setMenu(!menu)}>
        <AvatarBild avatar={daten.stand.avatar} ausschnitt={AUSSCHNITT_KOPF} className="lq-avatar-bild" />
      </button>
      {/* One status row (Oberfläche neu, 27.11.2026): level badge with its experience bar, coins, offline. */}
      <div className="lq-stats">
        <span
          className="lq-stat lq-stat-stufe"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={h.noetig}
          aria-valuenow={h.drin}
          aria-label={`Heldenstufe ${h.stufe}, ${titel(h.stufe)}: ${h.drin} von ${h.noetig} Erfahrung bis Stufe ${h.stufe + 1}`}
        >
          <span className="lq-stufe-abzeichen" aria-hidden>
            <SymbolStufe groesse={32} />
            <b>{h.stufe}</b>
          </span>
          <span className="lq-xp" aria-hidden>
            <span style={{ width: `${(100 * h.drin) / h.noetig}%` }} />
          </span>
        </span>
        <Muenzen n={daten.stand.muenzen} zaehlen />
        {extra}
        {offline && (
          <span className="lq-stat lq-stat-offline" role="status" title="Offline – deine Runden werden später gesendet.">
            <SymbolOffline groesse={28} />
            <span className="lq-unsichtbar">Offline – deine Runden werden später gesendet.</span>
          </span>
        )}
      </div>
      <button type="button" className="lq-zahnrad" aria-label="Menü und Einstellungen" aria-expanded={menu} aria-haspopup="dialog" onClick={() => setMenu(!menu)}>
        <SymbolZahnrad groesse={30} />
      </button>
      {menu && (
        <MenueBlatt
          daten={daten}
          tonAn={tonOn}
          setTon={(an) => {
            setzeTon(an);
            setTonOn(an);
          }}
          ruhigAn={ruhigOn}
          setRuhig={(an) => {
            setzeRuhig(an);
            setRuhigOn(an);
          }}
          onSignOut={onSignOut}
          onClose={menuZu}
        />
      )}
    </header>
  );
}

// — Icons (as in the prototype, drawn here so no icon set is needed) —

const svg = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const Pfeil = () => (
  <svg {...svg}>
    <path d="m15 5-7 7 7 7" />
  </svg>
);
const ScanIcon = () => (
  <svg {...svg} width={22} height={22}>
    <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 12h8" />
  </svg>
);
const LoeschIcon = () => (
  <svg {...svg} width={28} height={28} strokeWidth={2.2}>
    <path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7Z" />
    <path d="m12 9 6 6M18 9l-6 6" />
  </svg>
);
const SchlossIcon = () => (
  <svg {...svg} width={28} height={28}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </svg>
);
export const SternIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path fill="currentColor" d="m12 2.5 2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6L2.5 9.3l6.6-.8Z" />
  </svg>
);
const WiederholenIcon = () => (
  <svg {...svg} strokeWidth={2.2}>
    <path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" />
  </svg>
);

/** The tab of today's tasks: a list with a tick. */

/** A small picture per kind of daily task (what it counts). */
function AufgabeIcon({ art }: { art: string }) {
  const p: Record<string, React.ReactNode> = {
    geschafft: <path d="M6 21V4m0 1h11l-2.5 4L17 13H6" />,
    fehlerfrei: (
      <>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="12" cy="12" r="0.8" />
      </>
    ),
    wdh: <path d="M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4" />,
    runden: <path d="M8 5v14l11-7Z" />,
    richtig: <path d="m4.5 12.5 5 5L20 7" />,
    sterne: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" />,
    neu: <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6Zm0 0v14m6-12v14" />,
  };
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {p[art] ?? p.richtig}
    </svg>
  );
}
