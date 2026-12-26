// Signing in (25.12.2026): class code, name and PIN are three pennants on the way to the castle, and the fox walks on with
// every step. One scene for all of it (WeltSzene.tsx, the same world as in the rounds), so nothing jumps between the steps;
// the wait for the server and „Wir bauen gerade um“ stand in it, too. On a phone the sheet lies under the scene, from an iPad
// on its side on it is a card in the landscape. Before, an own drawing (Landschaft.tsx) in a narrow column.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { QrScanner } from '../../sync/QrScanner';
import { ruhig } from '../figuren/Figur';
import { WELTEN } from '../figuren/welten';
import { codeAus, codeZeichen, namensFarbe, vorname } from '../karte';
import { anmelden, klasseOeffnen, lqText, type KlasseOffen } from '../server';
import { LoeschIcon, Pfeil, ScanIcon } from './icons';
import { Laeufer, Posten } from './RundenSzene';
import type { Sitzung } from './speicher';
import { ton } from './ton';
import { DAVOR, WeltSzene, type WeltGriff } from './WeltSzene';
import { useZurueck } from './zurueck';
import './anmeldung.css';

/** One step of the way in units of the picture, and how far a digit of the PIN carries. */
const STRECKE = 120;
const JE_ZIFFER = 18;
const SCHRITTE = 3;
const LAUF_MS = 700;

export interface StartSeiteProps {
  /** How many of the three steps are done. */
  schritt: number;
  /** Digits typed of the PIN: each one carries the fox a little further. */
  ziffern?: number;
  /** Something went wrong: the fox sighs. */
  trauer?: boolean;
  /** Waiting for the server: the fox keeps hopping on the spot. */
  unterwegs?: boolean;
  /** The camera is open: the sheet needs the room. */
  flach?: boolean;
  children: ReactNode;
}

/** The scene with the fox on his way, and the sheet with what is to do. */
export function StartSeite({ schritt, ziffern = 0, trauer = false, unterwegs = false, flach = false, children }: StartSeiteProps) {
  const blatt = useRef<HTMLElement>(null);
  const szene = useRef<WeltGriff>(null);
  const weg = schritt * STRECKE + ziffern * JE_ZIFFER;
  const [zug, setZug] = useState<{ bewegung?: string; nr: number }>({ bewegung: 'winken', nr: 0 });
  const vorher = useRef(weg);
  useEffect(() => {
    const weiter = weg > vorher.current;
    vorher.current = weg;
    if (!weiter || ruhig()) return;
    setZug((v) => ({ bewegung: 'rennen', nr: v.nr + 1 }));
    szene.current?.wirf({ art: 'staub', n: 5, x: -10, y: 0, winkel: -160, faecher: 34, tempo: 80, r: 6, farben: [WELTEN.wiese.wegLinie, WELTEN.wiese.weg], leben: 0.6, schwer: -30 });
    const u = window.setTimeout(() => setZug((v) => ({ nr: v.nr + 1 })), LAUF_MS + 150);
    return () => window.clearTimeout(u);
  }, [weg]);
  const anteil = Math.min(1, weg / (SCHRITTE * STRECKE));
  const bewegung = trauer ? 'stolpern' : unterwegs ? 'rennen' : zug.bewegung;
  return (
    <main className={`lq-app lqa-seite${schritt ? ' ist-weiter' : ''}${flach ? ' ist-flach' : ''}`} style={{ '--lauf': `${LAUF_MS}ms` } as React.CSSProperties}>
      <WeltSzene
        ref={szene}
        welt="wiese"
        className="lqa-szene"
        stand={[0.3, 0.2]}
        hoch={250}
        weg={weg}
        laenge={SCHRITTE * STRECKE}
        blatt={blatt}
        // The castle on the hill, larger with every step; on a wide screen left of the card.
        ziel={(weit) => ({ x: (weit > 300 ? 108 : Math.min(weit - 56, 168)) - 14 * anteil, y: -34 + 12 * anteil, k: 0.5 + 0.18 * anteil })}
        amWeg={Array.from({ length: SCHRITTE }, (_, i) => (
          <Posten key={i} x={DAVOR + (i + 1) * STRECKE - 44} da={i < schritt} letzter={i === SCHRITTE - 1} />
        ))}
        davor={
          <div className="lqa-titel">
            <h1 className="lqa-logo">Lernquest</h1>
            <p>Üben. Spielen. Stärker werden.</p>
          </div>
        }
      >
        {() => (
          <div className="lqr-laeufer">
            <Laeufer bewegung={bewegung} nr={zug.nr + (trauer ? 1000 : 0)} />
          </div>
        )}
      </WeltSzene>
      <section className="lqa-blatt" ref={blatt}>
        {children}
      </section>
    </main>
  );
}

/** The class is being rebuilt (the teacher's switch, 20.11.2026). */
export function Umbau() {
  return (
    <StartSeite schritt={0}>
      <div className="lqa-schritt ist-mitte">
        <h2>Wir bauen gerade um</h2>
        <p>Eine neue Lernquest ist bald fertig. Dein Held, deine Sterne und deine Münzen bleiben gespeichert.</p>
      </div>
    </StartSeite>
  );
}

const codeFromUrl = () => {
  const h = location.hash.replace(/^#\/?/, '');
  return /^[0-9A-Za-z]{8}$/.test(h) ? codeZeichen(h) : '';
};

const TASTEN = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

export function Anmeldung({ hinweis, onDone }: { hinweis: string; onDone: (s: Sitzung) => void }) {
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
  const loeschen = () => !busy && setPin((p) => p.slice(0, -1));

  // The PIN from a keyboard, too (laptop, iPad with keys).
  const taste = useRef<(e: KeyboardEvent) => void>(() => {});
  taste.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (/^[0-9]$/.test(e.key)) digit(e.key);
    else if (e.key === 'Backspace') loeschen();
  };
  useEffect(() => {
    if (!kind) return;
    const hoere = (e: KeyboardEvent) => taste.current(e);
    window.addEventListener('keydown', hoere);
    return () => window.removeEventListener('keydown', hoere);
  }, [kind]);

  const zurueck = () => {
    if (kind) {
      setKind(null);
      setPin('');
    } else setKlasse(null);
    setMsg('');
  };
  // The phone's back key: PIN → names → class code, like the arrow.
  useZurueck(!!klasse, zurueck);

  const fehler = msg && (
    <p className="lq-meldung" role="alert">
      {msg}
    </p>
  );
  const kopf = (titel: string, text: string) => (
    <div className="lqa-kopf">
      <button type="button" className="lq-zurueck" aria-label="Zurück" onClick={zurueck}>
        <Pfeil />
      </button>
      <div>
        <h2>{titel}</h2>
        <p>{text}</p>
      </div>
    </div>
  );

  return (
    <StartSeite schritt={kind ? 2 : klasse ? 1 : 0} ziffern={pin.length} trauer={!!msg} flach={scan && !klasse}>
      {!klasse ? (
        <div className="lqa-schritt" key="code">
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
          <form
            className="lq-code-form"
            onSubmit={(e) => {
              e.preventDefault();
              void open(code);
            }}
          >
            <label htmlFor="lq-code">Oder gib den Klassencode ein</label>
            <input id="lq-code" className="lq-code" value={code} maxLength={9} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={(e) => setCode(codeZeichen(e.target.value).slice(0, 8))} placeholder="K7QF9MXA" aria-describedby="lq-code-hilfe" />
            <p id="lq-code-hilfe">8 Zeichen, du bekommst ihn von deiner Lehrkraft</p>
            <button className="lq-knopf lq-hell" disabled={code.length !== 8 || busy} aria-busy={busy}>
              {busy ? 'Einen Moment …' : 'Weiter'}
            </button>
          </form>
          {fehler}
        </div>
      ) : !kind ? (
        <div className="lqa-schritt" key="name">
          {kopf('Wer bist du?', `Klasse ${klasse.name.replace(/^Klasse\s+/i, '')}`)}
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
          <p className="lqa-hilfe">Dein Name fehlt? Sag deiner Lehrkraft Bescheid.</p>
          {fehler}
        </div>
      ) : (
        <div className="lqa-schritt ist-pin" key="pin">
          {kopf(`Hallo ${vorname(kind.name)}!`, 'Gib deine 4-stellige PIN ein')}
          <div className={`lq-pin${busy ? ' prueft' : ''}`} role="status" aria-label={busy ? 'Einen Moment …' : `${pin.length} von 4 Ziffern`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i < pin.length ? 'voll' : ''} />
            ))}
          </div>
          {/* Always there, so the keys never move under a finger. */}
          <div className="lqa-fehler">{fehler}</div>
          <div className="lq-ziffern" aria-busy={busy}>
            {TASTEN.map((d, i) =>
              d === '' ? (
                <span key={i} />
              ) : (
                <button key={i} type="button" className="lq-ziffer" disabled={busy} aria-label={d === '⌫' ? 'Löschen' : d} onClick={() => (d === '⌫' ? loeschen() : digit(d))}>
                  {d === '⌫' ? <LoeschIcon /> : d}
                </button>
              ),
            )}
          </div>
          <p className="lqa-hilfe">PIN vergessen? Deine Lehrkraft kann sie neu setzen.</p>
        </div>
      )}
    </StartSeite>
  );
}

/** A child's sign before there is a hero: the first letter on its own colour. */
function Initiale({ name }: { name: string }) {
  return (
    <span className="lq-ini" style={{ background: namensFarbe(name) }} aria-hidden>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
