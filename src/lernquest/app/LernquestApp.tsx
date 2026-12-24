// Lernquest for the children (…/lernquest/#<Klassencode>): sign in with the class list and a PIN, then the world map
// (subject → module regions → lesson stations), rounds of short exercises, experience, stars, the weekly goal and
// „Wiederholen“, the hero and the boss fight. Works on a phone held upright first; offline with what was loaded last.
// `#beamer=<id>` (with `&klasse=<code>`) is the teacher's projector view of a boss fight (teacher keys from this device,
// see Boss.tsx); the class code lets it show a QR code to sign in.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { QrScanner } from '../../sync/QrScanner';
import type { abenteuerLage } from '../abenteuer';
import { BOSSE } from '../boss';
import { ausbauHinweis, HAUS_MIT_ARTIKEL, HAUS_STUFEN, zeltLeer, type Dorf } from '../dorf';
import { eventLaeuft, eventPakete, readEvent } from '../event';
import { SymbolBuch, SymbolHaus, SymbolHeld, SymbolKarte, SymbolKlasse, SymbolStufe, SymbolWiederholen } from '../figuren/symbole';
import { weltVon } from '../figuren/welten';
import { beamerAusHash, codeAus, faecherVon, MEILENSTEIN_GROESSE, MEILENSTEIN_GUT, namensFarbe, regionenVon, vorname, waechterBesiegt, type Region } from '../karte';
import { useVariante } from '../labor/useVariante';
import { eingestreut, zumEinstreuen } from '../lehren';
import { readPaket } from '../paketLesen';
import { gemischterTest, probeAusUrl } from '../probe';
import {
  abzeichenWerte,
  geschafft,
  heldenstufe,
  heute,
  heuteDran,
  imUmbau,
  karteKey,
  laengsteSerie,
  mitZahl,
  morgenDran,
  naechsteRunde,
  neueAbzeichen,
  readExtra,
  rundeAnwenden,
  rundenFazit,
  rundenStufen,
  rundenZahl,
  rundeVon,
  sterneVon,
  tagNummer,
  trainingAnwenden,
  trainingKarten,
  WDH_RUNDE,
  wdhPortion,
  ZEIT_LIMIT_STANDARD,
  zeitUebrig,
} from '../rules';
import { meilensteinErreicht, neueRekorde, neuSitzend, rekordeNach, SATZ_ERGEBNIS, waehleSatz, wochenzieleGesamt, type ErgebnisArt } from '../selbst';
import { abmelden, anmelden, bossOffen, dorf as dorfLaden, klasseOeffnen, LqError, lqText, meinStand, questMelden, rundeMelden, trainingMelden, waechterMelden, willkommen, type BossOffen, type KlasseAnsicht, type KlasseOffen } from '../server';
import { naechsterSchritt, tagesWeg, type Lage } from '../tagesweg';
import { bonusMit } from '../talente';
import { HERZEN } from '../teile';
import type { Paket, Stand } from '../types';
import { Advent } from './Advent';
import { AvatarBild } from './avatar';
import { BossBild, useLangsam } from './BossBild';
import type { DorfBox as DorfBoxArt } from './Dorf';
import { ErgebnisSeite } from './Ergebnis';
import { KlassenAufgabeBox } from './Fortschritt';
import { Fuchs, FuchsHut, FuchsSagt } from './Fuchs';
import { GutscheineSeite } from './Gutscheine';
import { HeldSeite, KlasseSeite, LadenSeite, Meldung as MeldungText, TruheIcon, type Aktion } from './Held';
import { HilfeSeite } from './Hilfe';
import { LoeschIcon, Pfeil, ScanIcon } from './icons';
import { ansage, KartenSeite, schrittTun, type KartenKnopf, type KartenTun } from './KartenSeite';
import { Kopf } from './Kopf';
import { Landschaft } from './Landschaft';
import { Runde, type RundenUebung } from './Runde';
import { insDorf, type Meilenstein, type Screen } from './screen';
import {
  allesWeg,
  hilfeGesehen,
  ladeDaten,
  ladeHausHinweis,
  ladeMeilensteine,
  ladeRekorde,
  ladeSaetze,
  ladeSitzung,
  ladeWarteschlange,
  merkeHausHinweis,
  merkeHilfe,
  merkeRekorde,
  merkeSatz,
  merkeWiederholt,
  ruhigAn,
  speichereDaten,
  speichereMeilenstein,
  speichereSitzung,
  speichereWarteschlange,
  wiederholtHeute,
  type Daten,
  type Meldung,
  type Sitzung,
} from './speicher';
import { ton } from './ton';
import { UebenSeite } from './Ueben';
import { vollbildAus } from './vollbild';
import { useZurueck } from './zurueck';

/** The tabs of the bar from left to right (the direction a page slides in). */
const TAB_REIHE = ['karte', 'ueben', 'held', 'klasse'];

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
/** The treasure chamber (24.12.2026); fetched ahead as soon as a chest waits. */
const truheHolen = () => import('./Truhe');
const TruheSeite = spaeter(async () => (await truheHolen()).TruheSeite, <main className="lq-app lq-nacht" aria-busy />);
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
      <div className="lq-pin" role="status" aria-label={`${pin.length} von 4 Ziffern`}>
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
  const [klasseInfo, setKlasseInfo] = useState<KlasseAnsicht | null>(null);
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

  // The story and the hero's path: their texts come after the start (../abenteuer.ts).
  const [abenteuerVon, setAbenteuerVon] = useState<{ lage: typeof abenteuerLage } | null>(null);
  const mitAbenteuer = !!daten?.stand.quests || daten?.stand.pfad !== undefined;
  useEffect(() => {
    if (mitAbenteuer) void import('../abenteuer').then((m) => setAbenteuerVon({ lage: m.abenteuerLage }), () => {});
  }, [mitAbenteuer]);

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
    else if (screen.kind === 'zimmer' || (screen.kind === 'schmiede' && screen.zurueck === 'klasse')) setScreen(insDorf(screen));
    else if (screen.kind === 'klasse' && screen.blatt) setScreen({ ...screen, blatt: undefined, zelt: undefined });
    else if (screen.kind === 'klasse' && screen.voll) setScreen({ ...screen, voll: false });
    else if (screen.kind === 'schmiede' || screen.kind === 'pfad') setScreen({ kind: screen.zurueck });
    else if (screen.kind === 'laden' || screen.kind === 'gutscheine') setScreen({ kind: 'held' });
    else if (screen.kind === 'truhe') setScreen({ kind: screen.zurueck });
    else setScreen({ kind: 'karte' });
  });

  // The browser's full screen ends with the big village (and stays for the visits and the smithy opened from it).
  const imVollbild = (screen.kind === 'klasse' || screen.kind === 'zimmer' || screen.kind === 'schmiede') && !!screen.voll;
  useEffect(() => {
    if (!imVollbild) vollbildAus();
  }, [imVollbild]);

  const stand = daten?.stand;
  const allePakete = useMemo(() => Object.values(daten?.pakete ?? {}), [daten]);
  // A class event (src/lernquest/event.ts): while it runs, the child sees only its stations, on the map and in „Wiederholen“.
  const heuteTag = heute();
  const event = daten?.event && eventLaeuft(daten.event, heuteTag) ? daten.event : null;
  const pakete = useMemo(() => eventPakete(allePakete, daten?.event, heuteTag), [allePakete, daten?.event, heuteTag]);

  // A boss fight of the class: asked for every 15 s while the child is on the map, hero or class pages.
  const [boss, setBoss] = useState<BossOffen | null>(null);
  const schauNachBoss = ['karte', 'ueben', 'held', 'klasse', 'ergebnis'].includes(screen.kind);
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
  // Paket 1 of the Duolingo study on the child's side (docs/lernquest-duolingo.md), chosen in the Varianten-Labor on 06.12.2026.
  const fuchsSaetze = useVariante('fuchs-saetze', 'wachstum');
  const wechseln = (s: Screen, richtung: 'vor' | 'zurueck' | 'hinein' | 'heraus' = 'vor') => {
    if (typeof document.startViewTransition !== 'function' || ruhigAn() || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setScreen(s);
    document.documentElement.dataset.lqRichtung = richtung;
    document.startViewTransition(() => flushSync(() => setScreen(s)));
  };

  /** Into a round: it opens as a circle out of the place the child tapped (22.12.2026). */
  const hinein = (s: Screen) => {
    ton('auf');
    const w = document.documentElement;
    w.style.setProperty('--tipp-x', `${letzterTipp.x}px`);
    w.style.setProperty('--tipp-y', `${letzterTipp.y}px`);
    wechseln(s, 'hinein');
  };

  /** Out of it again: the circle closes where the station was, or in the middle. */
  const heraus = (s: Screen) => {
    ton('zu');
    wechseln(s, 'heraus');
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
  const truheWartet = !!stand && stand.truhen > 0;
  useEffect(() => {
    if (!truheWartet) return;
    // After the map has come up, so it does not take anything from the start.
    const u = window.setTimeout(() => void truheHolen().catch(() => {}), 1500);
    return () => window.clearTimeout(u);
  }, [truheWartet]);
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
      verpasst: screen.kind === 'runde' ? screen.uebungen.filter((x) => !x.alt).filter((_, i) => ergebnisse[i] === false).map((x) => x.u) : [],
      altes: stunde ? Object.keys(leitner).filter((k) => !k.startsWith(`${stunde}/`)).length : 0,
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

  /** Every exercise the child has, by the key of its card. */
  const alleKarten = (von = pakete) => new Map<string, RundenUebung>(von.flatMap((p) => p.uebungen.map((u): [string, RundenUebung] => [karteKey(p.stunde, u.id), { u, stunde: p.stunde }])));

  /** A round of „Wiederholen“: what is due today, or only `nur` (a fading station, the node on the path). */
  const wiederholen = (nur?: string[], menge = WDH_RUNDE) => {
    const karten = alleKarten();
    const due = (nur ?? heuteDran(stand.leitner, [...karten.keys()], daten?.extra, heute(), wiederholtHeute(heute()), wdhPortion(stand.tage, heute()))).filter((k) => karten.has(k)).slice(0, menge);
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
    const karten = alleKarten();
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
    const runModul = daten.pakete[screen.stunde]?.modul;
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
        onAbbruch={() => heraus({ kind: 'karte' })}
        onFertig={(st, r, e, l) => {
          if (screen.training) return trainingFertig(e);
          // A round of „Wiederholen“ (not the Meilenstein or the welcome, also sent without a lesson): counts for the daily limit.
          // Old exercises mixed into a station's round are repetitions as well.
          if (!screen.meilenstein && !screen.willkommen) merkeWiederholt(heute(), Object.keys(l).filter((k) => !st || !k.startsWith(`${st}/`)).length);
          fertig(st, r, e, l, screen.meilenstein);
          if (screen.willkommen) setScreen({ kind: 'willkommen', schritt: 'truhe' });
        }}
        paketVon={(st) => daten.pakete[st]}
        gefuehrt={!!screen.stunde && screen.runde === 0 && !screen.meilenstein && !screen.willkommen}
        gegner={screen.meilenstein?.welt}
        welt={runModul ? weltVon(runModul.id, runModul.nummer).id : undefined}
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
        onAbbruch={() => heraus({ kind: 'karte' })}
        onTruhe={() => hinein({ kind: 'truhe', zurueck: 'karte' })}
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
  /** From the second round on, one or two exercises of earlier stations of the subject are mixed in (lehren.ts). */
  const rundeStarten = (p: Paket, r: number) => {
    const andere = alleKarten(pakete.filter((x) => x.fach === p.fach && x.stunde !== p.stunde));
    const alte = zumEinstreuen(stand.leitner, [...andere.keys()], heute(), r).map((k) => ({ ...andere.get(k)!, alt: true }));
    hinein({ kind: 'runde', nr: Date.now(), stunde: p.stunde, runde: r, uebungen: eingestreut<RundenUebung>(rundeVon(p.uebungen, r).map((u) => ({ u, stunde: p.stunde })), alte) });
  };

  const karten = pakete.flatMap((p) => p.uebungen.map((u) => karteKey(p.stunde, u.id)));
  // At most WDH_TAG a day (less what was repeated today), so it never piles up; everything on the page counts from this.
  const schonHeute = wiederholtHeute(heute());
  const dran = heuteDran(stand.leitner, karten, daten.extra, heute(), schonHeute, wdhPortion(stand.tage, heute()));
  const dueCount = dran.length;
  const morgen = morgenDran(stand.leitner, karten, daten.extra, heute());
  // „Wiederholen sofort“ from the teacher today: said so on the page.
  const extraHeute = !!daten.extra && heute() >= daten.extra.ab && heute() <= daten.extra.bis;

  const abenteuer = abenteuerVon?.lage(stand, heuteTag);
  // What could come next, for the map and for the result of a round („Dein Weg heute“, tagesweg.ts).
  const faecher = faecherVon(pakete);
  const aktiv = faecher.includes(fach) ? fach : (faecher[0] ?? '');
  const meilensteine = ladeMeilensteine();
  const dranSet = new Set(dran);
  // During an event no Meilenstein: it would test only the event's stations of a region and count for the whole region.
  const regionenIn = (f: string) => regionenVon(pakete, f, stand, dranSet).map((r) => (event ? { ...r, meilenstein: false } : r));
  const regionen = regionenIn(aktiv);
  const alleRegionen = [...regionen, ...faecher.filter((f) => f !== aktiv).flatMap(regionenIn)];
  // Cards the child could train (box 1–2, of stations it has).
  const schwer = trainingKarten(stand.leitner, new Set(karten), '', 1000).length;
  const lage: Lage = {
    stand,
    tag: heuteTag,
    regionen: alleRegionen,
    pakete: daten.pakete,
    dran: dueCount,
    schonHeute,
    schwer,
    geschichte: abenteuer?.quest?.titel,
    besiegt: new Set(alleRegionen.map((r) => r.id).filter((id) => waechterBesiegt(id, stand.waechter, meilensteine[id]))),
  };
  const tun: KartenTun = {
    station: (p) => starte(p, naechste(p)),
    wiederholen,
    training: trainieren,
    waechter: meilensteinStarten,
    geschichte: () => abenteuer?.quest && hinein({ kind: 'geschichte', quest: abenteuer.quest, nr: Date.now() }),
    ueben: () => zuTab({ kind: 'ueben', ansicht: 'heute' }, 'ueben'),
  };

  if (screen.kind === 'ergebnis') {
    const p = daten.pakete[screen.stunde];
    const offeneRunde = p ? Array.from({ length: rundenZahl(p.uebungen.length) }, (_, i) => i).find((i) => !geschafft(stand.bestwerte[p.stunde]?.[i])) : undefined;
    const ms = screen.meilenstein;
    const msRegion = ms && alleRegionen.find((r) => r.id === ms.id);
    const schritt = naechsterSchritt(lage);
    return (
      <ErgebnisSeite
        screen={screen}
        stand={stand}
        paket={p}
        pakete={Object.values(daten.pakete)}
        nochmal={() => (screen.training ? trainieren() : msRegion ? meilensteinStarten(msRegion) : p ? starte(p, screen.runde) : setScreen({ kind: 'karte' }))}
        naechsteRunde={p && offeneRunde !== undefined ? () => starte(p, offeneRunde) : undefined}
        weiter={schritt.art === 'warten' ? undefined : { text: `Weiter: ${ansage(schritt, () => 'Wächter').titel}`, los: () => schrittTun(schritt, lage, tun) }}
        tagFertig={tagesWeg(stand.aufgaben, heuteTag).fertig === 3}
        onTruhe={() => hinein({ kind: 'truhe', zurueck: 'karte' })}
        onKarte={() => heraus({ kind: 'karte' })}
      />
    );
  }

  const tab = screen.kind === 'held' || screen.kind === 'laden' || screen.kind === 'gutscheine' || screen.kind === 'pfad' || (screen.kind === 'schmiede' && screen.zurueck === 'held') ? 'held' : screen.kind === 'klasse' || screen.kind === 'zimmer' || screen.kind === 'schmiede' ? 'klasse' : screen.kind === 'ueben' ? 'ueben' : 'karte';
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
  const bossOeffnen = () => boss && hinein({ kind: 'boss', id: boss.id });
  const marke = (n: number, text: string) =>
    n > 0 && (
      <span className="lq-zahl">
        <span aria-hidden>{n}</span>
        <span className="lq-unsichtbar">{text}</span>
      </span>
    );
  const reiter = (ziel: string, name: string, Bild: typeof SymbolKarte, s: Screen, mehr?: React.ReactNode) => (
    <button type="button" className={tab === ziel ? 'an' : ''} aria-current={tab === ziel ? 'page' : undefined} onClick={() => zuTab(s, ziel)}>
      {tab === ziel && <span className="lq-tab-pille" aria-hidden />}
      <Bild groesse={30} />
      {name}
      {mehr}
    </button>
  );
  const leiste = (
    <nav className="lq-leiste" aria-label="Hauptmenü">
      {reiter('karte', 'Karte', SymbolKarte, { kind: 'karte' })}
      {reiter('ueben', 'Üben', SymbolWiederholen, { kind: 'ueben', ansicht: 'heute' }, marke(dueCount, ` ${dueCount === 1 ? 'Aufgabe' : 'Aufgaben'} zum Wiederholen`))}
      {reiter('held', 'Held', SymbolHeld, { kind: 'held' }, marke(stand.truhen, ` ${stand.truhen === 1 ? 'Truhe' : 'Truhen'} bereit`))}
      {reiter('klasse', 'Klasse', SymbolKlasse, { kind: 'klasse' }, marke(umzug ? 1 : 0, ' Platz im Dorf ist frei für dich'))}
    </nav>
  );
  /** `dorf`: the village fills the page between the bars, `voll`: without them. */
  const rahmen = (seite: React.ReactNode, art?: 'dorf' | 'voll') => (
    <main className={`lq-app lq-mit-leiste ${art ? 'lq-ist-dorf' : ''}`}>
      {art !== 'voll' && <Kopf daten={daten} offline={offline} onSignOut={abmeldenFragen} />}
      {boss && (
        <button type="button" className="lq-boss-band" onClick={bossOeffnen}>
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
      {art !== 'voll' && leiste}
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
            <HeldSeite daten={daten} aktion={aktion} setStand={setStand} onTruhe={() => hinein({ kind: 'truhe', zurueck: 'held' })} onLaden={(wo) => wechseln({ kind: 'laden', ...wo })} onGutscheine={() => wechseln({ kind: 'gutscheine' })} />
          </div>
        </main>
      );
    }
    return rahmen(<HeldSeite key={screen.fach ?? ''} startFach={screen.fach} daten={daten} aktion={aktion} setStand={setStand} onTruhe={() => hinein({ kind: 'truhe', zurueck: 'held' })} onLaden={(wo) => wechseln({ kind: 'laden', ...wo })} onGutscheine={() => wechseln({ kind: 'gutscheine' })} onPfad={() => wechseln({ kind: 'pfad', zurueck: 'held' })} onSchmiede={() => wechseln({ kind: 'schmiede', platz: dorfInfo?.haeuser?.ich ?? null, zurueck: 'held' })} />);
  }
  if (screen.kind === 'pfad') {
    return rahmen(<HeldenpfadSeite stand={stand} aktion={aktion} setStand={setStand} onZurueck={() => wechseln({ kind: screen.zurueck }, 'zurueck')} onTruhe={() => hinein({ kind: 'truhe', zurueck: 'held' })} />);
  }
  if (screen.kind === 'schmiede') {
    return rahmen(<SchmiedeSeite stand={stand} aktion={aktion} setStand={setStand} platz={screen.platz} zurueck={screen.zurueck === 'held' ? 'Zum Helden' : 'Zum Dorf'} onZurueck={() => wechseln(screen.zurueck === 'klasse' ? insDorf(screen) : { kind: 'held' }, 'zurueck')} />);
  }
  if (screen.kind === 'zimmer') {
    return rahmen(<HausInnenSeite key={screen.platz} platz={screen.platz} stand={stand} pakete={Object.values(daten.pakete)} aktion={aktion} setStand={setStand} onZurueck={() => wechseln(insDorf(screen), 'zurueck')} />);
  }
  if (screen.kind === 'gutscheine') {
    return rahmen(<GutscheineSeite daten={daten} aktion={aktion} setStand={setStand} onZurueck={() => wechseln({ kind: 'held' }, 'zurueck')} />);
  }
  if (screen.kind === 'laden') {
    return rahmen(<LadenSeite start={screen.slot} daten={daten} aktion={aktion} setStand={setStand} onZurueck={() => wechseln({ kind: 'held', fach: screen.fach }, 'zurueck')} />);
  }
  if (screen.kind === 'ueben') {
    const hier = regionen.find((r) => r.stationen.some((s) => s.zustand === 'aktuell')) ?? regionen.at(-1);
    return rahmen(
      <UebenSeite
        ansicht={screen.ansicht}
        setAnsicht={(ansicht) => setScreen({ kind: 'ueben', ansicht })}
        kind={sitzung.kind}
        stand={stand}
        welt={hier ? weltVon(hier.id, hier.nummer).id : 'wiese'}
        pakete={pakete}
        dran={dueCount}
        morgen={morgen}
        schonHeute={schonHeute}
        extraHeute={extraHeute}
        schwer={schwer}
        wiederholen={() => wiederholen()}
        trainieren={trainieren}
        onTruhe={() => hinein({ kind: 'truhe', zurueck: 'karte' })}
        abenteuer={stand.quests && <AbenteuerKarten stand={stand} tag={heuteTag} onQuest={(quest) => hinein({ kind: 'geschichte', quest, nr: Date.now() })} onPfad={() => wechseln({ kind: 'pfad', zurueck: 'held' })} />}
      />,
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
        klasse={daten.klasse}
        zuletzt={klasseInfo}
        onAnsicht={setKlasseInfo}
        aufgabe={<KlassenAufgabeBox stand={stand} />}
        dorf={(seite) => (
          <DorfBox
            {...seite}
            aktion={aktion}
            stand={stand}
            setStand={setStand}
            zuletzt={dorfInfo}
            onDorf={setDorfInfo}
            bei={screen.bei}
            voll={screen.voll}
            onVoll={(voll) => setScreen({ ...screen, voll })}
            blatt={screen.blatt}
            onBlatt={(blatt) => setScreen({ ...screen, blatt, zelt: undefined })}
            zeltStart={screen.zelt}
            onZimmer={(platz) => hinein({ kind: 'zimmer', platz, voll: screen.voll })}
            onSchmiede={(platz) => hinein({ kind: 'schmiede', platz, zurueck: 'klasse', voll: screen.voll })}
            onQuest={(quest) => hinein({ kind: 'geschichte', quest, nr: Date.now() })}
          />
        )}
      />,
      dorfInfo?.an ? (screen.voll ? 'voll' : 'dorf') : undefined,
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
        onWeiter={() => (dann !== undefined ? starte(p, dann, true) : setScreen({ kind: 'karte' }))}
        onZurueck={() => setScreen({ kind: 'karte' })}
      />
    );
  }

  // „Jetzt eine Runde spielen“ in the Advent calendar: the next step of the day.
  const adventRunde = () => {
    const schritt = naechsterSchritt(lage);
    if (schritt.art !== 'warten') schrittTun(schritt, lage, tun);
  };
  const knoepfe: KartenKnopf[] = [];
  if (abenteuer?.quest) knoepfe.push({ id: 'geschichte', text: `Kapitel ${abenteuer.kapitel}`, lang: `Geschichte, Kapitel ${abenteuer.kapitel}: ${abenteuer.quest.titel}`, bild: <SymbolBuch groesse={38} />, tun: tun.geschichte });
  if (abenteuer?.belohnungen) knoepfe.push({ id: 'pfad', text: 'Pfad', lang: `Heldenpfad: ${mitZahl(abenteuer.belohnungen, 'Belohnung wartet', 'Belohnungen warten')}`, bild: <SymbolStufe groesse={38} />, zahl: abenteuer.belohnungen, tun: () => wechseln({ kind: 'pfad', zurueck: 'karte' }) });
  if (umzug) knoepfe.push({ id: 'dorf', text: 'Zelt', lang: 'Dein Platz im Dorf ist frei: Stell dein Zelt auf', bild: <SymbolHaus groesse={38} />, zahl: 1, tun: () => setScreen({ kind: 'klasse', blatt: 'haus', zelt: true }) });
  else if (ausbau !== null && ausbau === ausbauZeigen) knoepfe.push({ id: 'dorf', text: 'Ausbau', lang: `Dein Haus kann wachsen: ${HAUS_MIT_ARTIKEL[ausbau]} für ${HAUS_STUFEN[ausbau].preis} Münzen`, bild: <SymbolHaus groesse={38} />, tun: () => setScreen({ kind: 'klasse', blatt: 'haus' }) });

  return (
    <main className="lq-app lq-mit-leiste lq-ist-karte">
      <Kopf daten={daten} offline={offline} onSignOut={abmeldenFragen} extra={<Advent tage={stand.tage} tag={heuteTag} kind={`${daten.klasse}/${daten.name}`} onRunde={adventRunde} />} />
      <KartenSeite
        lage={lage}
        stand={stand}
        pakete={daten.pakete}
        faecher={faecher}
        fach={aktiv}
        setFach={setFach}
        regionen={regionen}
        meilensteine={meilensteine}
        event={event}
        eventPaketeListe={pakete}
        boss={boss}
        onBoss={bossOeffnen}
        knoepfe={knoepfe}
        onTruhe={() => hinein({ kind: 'truhe', zurueck: 'karte' })}
        tun={tun}
        inhalt={inhalt}
      />
      {leiste}
    </main>
  );
}

function Initiale({ name, gross = false }: { name: string; gross?: boolean }) {
  return (
    <span className={`lq-ini ${gross ? 'gross' : ''}`} style={{ background: namensFarbe(name) }} aria-hidden>
      {name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}
