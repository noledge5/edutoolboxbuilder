// A round: every exercise once, then the missed ones again until they sit (`nachAntwort`). Only the first try of an
// exercise counts for the result, hearts and the repetition boxes; the second meeting is there to learn it. Leaving a
// round that has answers asks first, so a slip of the finger (or the phone's back key) does not throw them away.
import { naechsterSatz, SATZ_FALSCH, SATZ_RICHTIG } from '../selbst';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties } from 'react';
import { fastRichtig, fehlgriffHinweis, heute, istRichtig, karteKey, karteNach, loesungText, nachAntwort, serieMeilenstein, tagesLast, tagNummer, type Antwort } from '../rules';
import { zumLegen } from '../formate';
import { emojisVorladen } from '../emoji';
import { mitStuetze, verwechslung } from '../lehren';
import type { Avatar } from '../teile';
import type { Paket, Stand, Uebung } from '../types';
import { trefferNach } from './angriff';
import type { KampfSzeneProps } from './KampfSzene';
import { WeltSzene } from './WeltSzene';
import { KopfBild } from './avatar';
import { Fuchs } from './Fuchs';
import { SymbolStern } from '../figuren/symbole';
import { useVariante } from '../labor/useVariante';
import { Jubel } from './Jubel';
import type { WeltId } from '../figuren/welten';
import { waechterLeben } from '../karte';
import { WaechterLeiste } from './Waechter';
import { GluehbirneIcon, HilfeKarten, Tipp } from './Hilfe';
import { abgang, brumm, spiele } from './feder';
import { HeldBild, nurAlsBild } from './heldVektor';
import { konfettiHolen } from './konfetti';
import { Combo, RundenSzene, SzenenKopf } from './RundenSzene';
import { ruhigAn, tonAn } from './speicher';
import { ton } from './ton';
import { Rich, UebungView, Vorlesen } from './Uebungen';
import { nachDemPruefen, vorleseTexteVon } from '../stimme';
import { tonVorladen, vorlesen } from './vorlesen';

export interface RundenUebung {
  u: Uebung;
  stunde: string;
  alt?: boolean;
}

export interface RundeProps {
  /** The exercises with the lesson each one is from (a round of „Wiederholen“ mixes lessons). `alt`: one of an earlier
   *  station mixed into this station's round (lehren.ts); it costs no heart and does not count for the round. */
  uebungen: RundenUebung[];
  stunde: string;
  runde: number;
  stand: Stand;
  /** Hearts at the start (3 + bonus): a first-try mistake costs one; they are worth coins, none left ends nothing. */
  herzen: number;
  /** Above the exercise: „Station 3 · Himmelsrichtungen“ or „Wiederholen“. */
  titel: string;
  /** The child's hero, who reacts to the answers; absent in the open exercises (nobody is signed in). */
  held?: Avatar;
  /** False for a test: every exercise once, mistakes do not come again (the test offers them afterwards). */
  wieder?: boolean;
  /** Counts up when the phone's back key is pressed: the round then asks before it goes. */
  zurueck?: number;
  onAbbruch: () => void;
  /** `ergebnisse` are the first tries, in the order of `uebungen` without those marked `alt`; `leitner` holds all. */
  onFertig: (stunde: string, runde: number, ergebnisse: boolean[], leitner: Stand['leitner']) => void;
  /** The package of an exercise (its language and pictures). */
  paketVon?: (stunde: string) => Paket | undefined;
  /** The introduction (a station's first round): every tip is open from the start, the child is led through. */
  gefuehrt?: boolean;
  /** The Meilenstein: the world of the region's guard, fought with the first tries (Solo-Boss, 28.11.2026). */
  gegner?: WeltId;
  /** The region's world: the scene at the top (RundenSzene.tsx); a meadow without one. */
  welt?: WeltId;
}

/** The fight comes with the first Meilenstein (it is not in the start bundle); without a network the world stands there alone. */
const KampfSzene = lazy<ComponentType<KampfSzeneProps>>(() =>
  import('./KampfSzene').then(
    (m) => ({ default: m.KampfSzene }),
    () => ({ default: ({ welt, blatt, className, davor }: KampfSzeneProps) => <WeltSzene welt={welt} blatt={blatt} className={className} davor={davor} children={() => null} /> }),
  ),
);

/** In English: the sentence a child hears after checking a gap or word order. */
/** Formats that check themselves with the last tap (no „Prüfen“). */
const prueftSelbst = (u: Uebung) => u.art === 'paare' || u.art === 'punkt';
/** Formats that show the solution on the exercise itself once it is checked; the others get „Richtig wäre: …“. */
const loesungSichtbar = (u: Uebung) => prueftSelbst(u) || u.art === 'bild' || u.art === 'richtigfalsch';

export function Runde({ uebungen: gestellt, stunde, runde, stand, herzen, titel: kicker, held, wieder = true, zurueck = 0, onAbbruch, onFertig, paketVon, gefuehrt = false, gegner, welt }: RundeProps) {
  /** A new word is laid with letters, a known one typed (formate.ts); a test always asks it typed. Decided once, so the
   *  round does not change under the child when its answers arrive. */
  const [uebungen] = useState(() => gestellt.map((x) => (wieder && !stand.leitner[karteKey(x.stunde, x.u.id)] ? { ...x, u: zumLegen(x.u) } : x)));
  /** Exercise indexes in the order played; a missed one is appended. */
  const [reihe, setReihe] = useState(() => uebungen.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [antwort, setAntwort] = useState<Antwort | null>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  /** The first tries in the order of `uebungen`, the mixed-in ones too. */
  const [ergebnisse, setErgebnisse] = useState<boolean[]>([]);
  /** The last wrong answer to each exercise, for the help at the third try. */
  const [daneben, setDaneben] = useState<Record<number, Antwort>>({});
  const [warum, setWarum] = useState(false);
  const [leitner, setLeitner] = useState<Stand['leitner']>({});
  const [serie, setSerie] = useState(0);
  const [frage, setFrage] = useState(false);
  const [hilfeAuf, setHilfeAuf] = useState(false);
  const [versuch] = useState(() => Date.now().toString(36));
  const n = uebungen.length;
  const roh = uebungen[reihe[pos]];
  const nochmal = pos >= n;
  // Missed twice: the third time comes with help (fewer answers to choose from, letters to lay, the tip open).
  const dritte = reihe.slice(0, pos).filter((i) => i === reihe[pos]).length >= 2;
  const item = useMemo(() => (roh && dritte ? { ...roh, u: mitStuetze(roh.u, daneben[reihe[pos]] ?? null) } : roh), [roh, dritte, daneben, reihe, pos]);
  const paket = item && paketVon?.(item.stunde);
  const englisch = paket?.lang === 'en';
  const hoerSatz = englisch && item ? nachDemPruefen(gestellt[reihe[pos]]?.u ?? item.u) : '';
  // The recordings of the whole round load at the start, so every speaker and the sentence after „Prüfen“ play at once.
  useEffect(() => {
    konfettiHolen();
    emojisVorladen(uebungen.map((x) => x.u));
    tonVorladen(uebungen.flatMap((x) => vorleseTexteVon(x.u, paketVon?.(x.stunde)?.lang ?? 'de')));
    // once per round
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After „Prüfen“ the feedback grows over the lower answers on small phones (found by the Aufgaben-Werkstatt, 04.12.2026):
  // the page glides up just so far that the answers sit right above it, so the child can compare its answer with the
  // solution. The footer is sticky, so everything was reachable by scrolling, but children do not know that.
  const fussRef = useRef<HTMLElement>(null);
  const blatt = useRef<HTMLElement>(null);
  /** The scene showed enough of the hero when the answer was checked. */
  const [zuSehen, setZuSehen] = useState(false);
  // Varianten-Labor (04.12.2026): how the answers move above the feedback, and an extra for „Richtig“
  const gleiten = useVariante('antworten-gleiten', 'gleiten');
  // Varianten-Labor (06.12.2026, Paket 1): the heading after an answer varies and praises the practice (selbst.ts).
  const saetze = useVariante('fuchs-saetze', 'wachstum');
  const [satz, setSatz] = useState<string | null>(null);
  const funken = useVariante('richtig-funken', 'held');
  useEffect(() => {
    if (ok === null || gleiten === 'aus') return;
    const id = requestAnimationFrame(() => {
      const fuss = fussRef.current;
      const aufgabe = document.querySelector('.lq-uebung');
      if (!fuss || !aufgabe) return;
      // Where the footer will rest: it is still springing up (below), and that much must not count.
      const hub = typeof DOMMatrixReadOnly === 'undefined' ? 0 : new DOMMatrixReadOnly(getComputedStyle(fuss).transform).m42;
      const ueber = aufgabe.getBoundingClientRect().bottom - (fuss.getBoundingClientRect().top - hub);
      const still = ruhigAn() || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (ueber > 0) window.scrollBy({ top: ueber + 12, behavior: still || gleiten === 'springen' ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(id);
  }, [ok, pos, gleiten]);

  // The answer card springs up from the bottom edge (22.12.2026).
  useEffect(() => {
    if (ok === null) return;
    spiele(fussRef.current, [{ transform: 'translateY(46%)' }, { transform: 'none' }], { steif: 380, daempfung: 27 });
  }, [ok, pos]);

  const abbrechen = () => (ergebnisse.length ? setFrage(true) : onAbbruch());
  const erstes = useRef(zurueck);
  useEffect(() => {
    if (zurueck !== erstes.current) abbrechen();
    // Only the back key counts up; `abbrechen` reads the newest answers on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zurueck]);

  const pruefen = (a = antwort) => {
    if (!a || ok !== null || !item) return;
    setZuSehen((blatt.current?.getBoundingClientRect().top ?? 0) > 150);
    const right = istRichtig(item.u, a);
    if (saetze === 'wachstum') setSatz((alt) => naechsterSatz(right ? SATZ_RICHTIG : SATZ_FALSCH, alt));
    // A run of right answers climbs the scale, so a streak can be heard (22.12.2026).
    ton(right ? (!nochmal && serieMeilenstein(serie + 1) ? 'serie' : 'richtig') : 'falsch', right && !nochmal ? serie : 0);
    brumm(right ? 14 : [28, 60, 28], tonAn());
    // Right in the tap, not later: an iPad lets a page speak only then.
    if (hoerSatz && tonAn()) vorlesen(hoerSatz);
    setOk(right);
    if (!right) setDaneben({ ...daneben, [reihe[pos]]: a });
    if (wieder) setReihe(nachAntwort(reihe, pos, right));
    if (nochmal) return;
    setSerie(right ? serie + 1 : 0);
    setErgebnisse([...ergebnisse, right]);
    const key = karteKey(item.stunde, item.u.id);
    setLeitner({ ...leitner, [key]: karteNach(leitner[key] ?? stand.leitner[key], right, tagNummer(heute()), tagesLast({ ...stand.leitner, ...leitner })) });
  };

  // Keyboard (27.11.2026, iPads with a keyboard and the teacher's Mac): 1–9 picks the n-th answer, Enter checks or goes on.
  // Typing into a field is left alone; a focused button keeps its own Enter.
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const ziel = e.target as HTMLElement | null;
      if (!item || frage || hilfeAuf || e.metaKey || e.ctrlKey || e.altKey) return;
      if (ziel && (ziel.tagName === 'INPUT' || ziel.tagName === 'TEXTAREA' || ziel.isContentEditable)) return;
      if (e.key === 'Enter') {
        if (ziel?.tagName === 'BUTTON') return;
        if (ok === null && antwort && !prueftSelbst(item.u)) {
          e.preventDefault();
          pruefen();
        } else if (ok !== null) {
          e.preventDefault();
          weiter();
        }
        return;
      }
      if (ok === null && /^[1-9]$/.test(e.key)) {
        const knoepfe = [...document.querySelectorAll<HTMLButtonElement>('.lq-uebung :is(.lq-option, .lq-bild, .lq-rf button, .lq-kacheln .lq-kachel, .lq-gruppe-kopf, .lq-wortteil)')].filter(
          (k) => !k.disabled && !k.classList.contains('weg'),
        );
        const k = knoepfe[Number(e.key) - 1];
        if (k) {
          e.preventDefault();
          k.click();
        }
      }
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  });

  const weiter = () => {
    if (pos + 1 >= reihe.length) return onFertig(stunde, runde, ergebnisse.filter((_, i) => !uebungen[i].alt), leitner);
    abgang(blatt.current?.querySelector<HTMLElement>('.lq-uebung:not(.lq-abgang)') ?? null);
    setPos(pos + 1);
    setAntwort(null);
    setOk(null);
    setWarum(false);
  };

  if (!item) {
    return (
      <main className="lq-app lq-ergebnis">
        <p>Hier gibt es gerade nichts zu tun.</p>
        <button type="button" className="lq-knopf" onClick={onAbbruch}>
          Zurück
        </button>
      </main>
    );
  }

  // The bar fills with what is done for good: right answers, and missed exercises that will not come again.
  const kommtWieder = ok === false && reihe.length > pos + 1 && reihe.indexOf(reihe[pos], pos + 1) > 0;
  const offen = new Set(reihe.slice(pos + (ok === null || kommtWieder ? 0 : 1))).size;
  const fehler = ergebnisse.filter((x, i) => !x && !uebungen[i].alt).length;
  const treffer = ergebnisse.filter(Boolean).length;
  const verwechselt = ok === false ? verwechslung(item.u, antwort, paket?.uebungen ?? uebungen.map((x) => x.u)) : null;
  const feiern = ok === true && !nochmal && serieMeilenstein(serie);
  const kopf = (
    <>
      <SzenenKopf n={n} fertig={n - offen} herzen={Math.max(0, herzen - fehler)} vonHerzen={herzen} onAbbruch={abbrechen} />
      <Combo serie={serie} />
    </>
  );
  return (
    <main className="lq-app lq-spiel">
      {gegner ? (
        <Suspense
          fallback={
            <WeltSzene welt={gegner} blatt={blatt} className="lq-fortschritt kampf" davor={kopf}>
              {() => null}
            </WeltSzene>
          }
        >
          <KampfSzene
            welt={gegner}
            feind={{ art: 'waechter', welt: gegner }}
            held={held}
            leben={Math.max(0, waechterLeben(n) - treffer)}
            von={waechterLeben(n)}
            schlag={ok === null ? null : { nr: pos, art: ok ? (nochmal || treffer > waechterLeben(n) ? 'jubel' : 'treffer') : nochmal || treffer >= waechterLeben(n) ? 'daneben' : 'angriff' }}
            blatt={blatt}
            className="lq-fortschritt kampf"
            davor={kopf}
          />
        </Suspense>
      ) : (
        <RundenSzene welt={welt} held={held} n={n} fertig={n - offen} serie={serie} herzen={Math.max(0, herzen - fehler)} vonHerzen={herzen} ok={ok} feiern={feiern} blatt={blatt} onAbbruch={abbrechen} />
      )}
      <section className="lqr-blatt" ref={blatt} aria-label="Aufgabe">
        {gegner && <WaechterLeiste welt={gegner} leben={waechterLeben(n)} treffer={treffer} fehler={fehler} nach={trefferNach(held?.werkzeug)} />}
        <div className="lq-runde-zeile">
          <span className="lq-kicker">{dritte ? 'Noch einmal, mit Hilfe' : nochmal ? 'Noch einmal: das war vorhin falsch' : item.alt ? 'Kennst du das noch?' : kicker}</span>
          {!!paket?.hilfe?.length && (
            <button type="button" className="lq-hilfe-knopf" onClick={() => setHilfeAuf(true)} aria-label="Hilfe: So geht’s">
              <GluehbirneIcon />
              <span>Hilfe</span>
            </button>
          )}
        </div>
        <UebungView
          key={pos}
          u={item.u}
          seed={`${item.u.id}:${versuch}:${pos}`}
          locked={ok !== null}
          lang={paket?.lang}
          bilder={paket?.bilder}
          onEnter={() => pruefen()}
          onChange={(a) => {
            setAntwort(a);
            if (a && prueftSelbst(item.u)) pruefen(a);
          }}
        />
        {item.u.tipp && ok === null && <Tipp key={`tipp-${pos}`} text={item.u.tipp} offen={dritte || (gefuehrt && !nochmal && !item.alt)} />}
      </section>
      <footer ref={fussRef} className={`lq-fuss ${ok === true ? 'ok' : ok === false ? 'nein' : prueftSelbst(item.u) ? 'leer' : ''}`} aria-live="polite">
        {ok === true && funken === 'sterne' && (
          <span className="lq-funken" aria-hidden>
            {[0, 60, 120, 180, 240, 300].map((w) => (
              <span key={w} style={{ '--w': `${w}deg` } as CSSProperties}>
                <SymbolStern groesse={22} />
              </span>
            ))}
          </span>
        )}
        {ok === true && funken === 'konfetti' && <Jubel />}
        {ok !== null && (
          <div className="lq-rueckmeldung">
            {/* Right: the hero runs on in the scene; where that is small or scrolled away, he cheers here (or the fox, without a
                hero). Wrong: the fox comforts. */}
            {/* A streak of 3, 5, 10 … gets its own moment: a gold badge, a ring, a higher jump (27.11.2026). */}
            {(!ok || !zuSehen) && (
              <span className={`lq-rueck-figur ${ok ? 'freut' : 'troestet'}${feiern ? ' feiert' : ''}`} aria-hidden>
                {ok && held && !nurAlsBild(held) ? (
                  <HeldBild avatar={held} pose="jubeln" animation={feiern ? 'huepfen' : 'jubeln'} ohneHintergrund ausschnitt="20 0 200 200" />
                ) : ok && held ? (
                  <KopfBild avatar={{ ...held, mund: 'lachen' }} />
                ) : (
                  <Fuchs pose={ok ? 'jubeln' : 'troesten'} groesse={104} />
                )}
              </span>
            )}
            <div className="lq-rueck-text">
              {feiern ? (
                <strong className="lq-serie-marke lq-serie-neu">{serie} in Folge!</strong>
              ) : (
                <strong>{ok ? (nochmal ? 'Jetzt sitzt es!' : serie >= 3 ? `${serie} in Folge!` : saetze === 'wachstum' && satz ? satz : 'Richtig!') : saetze === 'wachstum' && satz ? satz : 'Nicht ganz.'}</strong>
              )}
              {!ok && fehlgriffHinweis(item.u, antwort) && <span>{fehlgriffHinweis(item.u, antwort)}</span>}
              {!ok && fastRichtig(item.u, antwort) > 0 && <span>Fast! Nur {fastRichtig(item.u, antwort) === 1 ? 'ein Buchstabe' : 'zwei Buchstaben'} anders.</span>}
              {!ok && !loesungSichtbar(item.u) && (
                <span>
                  Richtig wäre: <Rich text={loesungText(item.u)} />
                </span>
              )}
              {verwechselt && (
                <span className="lq-verwechselt">
                  <Rich text={verwechselt} />
                </span>
              )}
              {(!ok || warum) && item.u.erklaerung && (
                <span className="lq-erklaerung">
                  <Rich text={item.u.erklaerung} />
                </span>
              )}
              {/* A right answer can be a lucky one: the reason is one tap away, never in the way. */}
              {ok && !warum && item.u.erklaerung && (
                <button type="button" className="lq-warum" onClick={() => setWarum(true)}>
                  Warum stimmt das?
                </button>
              )}
              {kommtWieder && <span className="lq-klein">Die Aufgabe kommt am Ende nochmal.</span>}
              {hoerSatz && <Vorlesen text={hoerSatz} />}
            </div>
          </div>
        )}
        {ok === null ? (
          // Pairs and places check themselves with the last tap: a „Prüfen“ that never wakes up would only puzzle.
          !prueftSelbst(item.u) ? (
            <button type="button" className="lq-knopf" disabled={!antwort} onClick={() => pruefen()}>
              Prüfen
            </button>
          ) : null
        ) : (
          <button type="button" className="lq-knopf" onClick={weiter} autoFocus>
            Weiter
          </button>
        )}
      </footer>
      {hilfeAuf && paket?.hilfe && (
        <div className="lq-dialog-grund" role="dialog" aria-modal="true" aria-label="So geht’s">
          <div className="lq-dialog lq-hilfe-dialog">
            <h2>So geht’s</h2>
            <HilfeKarten karten={paket.hilfe} />
            <button type="button" className="lq-knopf" autoFocus onClick={() => setHilfeAuf(false)}>
              Weiter üben
            </button>
          </div>
        </div>
      )}
      {frage && (
        <div className="lq-dialog-grund" role="dialog" aria-modal="true" aria-labelledby="lq-ende-titel">
          <div className="lq-dialog">
            <h2 id="lq-ende-titel">Runde beenden?</h2>
            <p>Was du in dieser Runde schon beantwortet hast, zählt dann nicht.</p>
            <button type="button" className="lq-knopf" autoFocus onClick={() => setFrage(false)}>
              Weiterspielen
            </button>
            <button type="button" className="lq-knopf lq-hell" onClick={onAbbruch}>
              Runde beenden
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
