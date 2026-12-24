// The head of a round as a scene (24.12.2026): the child's hero runs through the region's world, a stretch of the way for
// every exercise done for good, towards the region's landmark. The question lies on a sheet over the lower edge of the
// scene and leaves it whatever height the exercise does not need. While the child thinks, everything stands still but the
// breath. Before (23.12.2026, RundenWeg.tsx), a strip of 84 px with a small picture of the hero that slid along a bar.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { FUCHS, FigurBild } from '../figuren';
import { ruhig } from '../figuren/Figur';
import { SymbolFlamme, SymbolZiel } from '../figuren/symbole';
import { P } from '../figuren/stil';
import { WELTEN, type WeltId } from '../figuren/welten';
import type { Avatar } from '../teile';
import { KopfBild } from './avatar';
import { RUHIG, spiele } from './feder';
import { Herzen } from './Held';
import { HeldFigur, nurAlsBild } from './heldVektor';
import { KreuzIcon } from './icons';
import { ton } from './ton';
import { DAVOR, WeltSzene, type WeltGriff } from './WeltSzene';

/** One stretch of the way, in units of the picture, and how long the hero runs for it. */
const strecke = (n: number) => Math.min(150, Math.max(92, 1400 / Math.max(1, n)));
const LAUF_MS = 1050;

export interface RundenSzeneProps {
  welt?: WeltId;
  held?: Avatar;
  n: number;
  fertig: number;
  serie: number;
  herzen: number;
  vonHerzen: number;
  /** Right or wrong once the answer is checked, `null` while the child thinks. */
  ok: boolean | null;
  /** A streak worth a turn in the air at the end of the run. */
  feiern?: boolean;
  /** The sheet with the exercise: it glides together with the scene when the height is shared out anew. */
  blatt: RefObject<HTMLElement | null>;
  onAbbruch: () => void;
}

/** The hero of the round: the child's, or the fox where nobody is signed in. */
export function Laeufer({ held, bewegung, nr }: { held?: Avatar; bewegung?: string; nr: number }) {
  if (held && nurAlsBild(held)) return <KopfBild avatar={{ ...held, hintergrund: '' }} />;
  if (held) return <HeldFigur key={nr} avatar={{ ...held, hintergrund: '' }} animation={bewegung} blick={bewegung ? undefined : [0.5, 0.2]} />;
  // The fox hops along: it has no legs to run with.
  const zug = bewegung === 'rennen' ? 'huepfen' : bewegung === 'stolpern' ? 'seufzen' : bewegung === 'ankommen' ? 'nicken' : bewegung === 'wirbel' ? 'jubeln' : bewegung;
  return <FigurBild key={nr} figur={FUCHS} pose="stehen" animation={zug ?? 'atmen'} danach="atmen" breite={240} />;
}

export function RundenSzene({ welt = 'wiese', held, n, fertig, serie, herzen, vonHerzen, ok, feiern = false, blatt, onAbbruch }: RundenSzeneProps) {
  const w = WELTEN[welt] ?? WELTEN.wiese;
  const szene = useRef<WeltGriff>(null);
  const laeufer = useRef<HTMLDivElement>(null);

  /** How far the hero has come (follows `fertig`, after a stumble a little later) and what he is doing. */
  const [ort, setOrt] = useState(fertig);
  const [zug, setZug] = useState<{ bewegung?: string; nr: number }>({ nr: 0 });
  const uhren = useRef<number[]>([]);
  const nach = (ms: number, f: () => void) => uhren.current.push(window.setTimeout(f, ms));
  const machen = (bewegung?: string) => setZug((v) => ({ bewegung, nr: v.bewegung === bewegung ? v.nr + 1 : v.nr }));

  const staub = (viel: number, winkel = -160) => szene.current?.wirf({ art: 'staub', n: viel, x: -10, y: 0, winkel, faecher: 34, tempo: 90, r: 7, farben: [w.wegLinie, w.weg], leben: 0.6, schwer: -30 });

  // He comes running in when the round begins.
  useEffect(() => {
    if (ruhig()) return;
    machen('rennen');
    ton('schritte');
    spiele(laeufer.current, [{ transform: 'translateX(-240px)' }, { transform: 'none' }], RUHIG, { duration: 720, easing: 'cubic-bezier(0.3, 0.4, 0.5, 1)' });
    nach(680, () => {
      machen('ankommen');
      staub(5, -20);
    });
    nach(1450, () => machen());
    return () => uhren.current.forEach((u) => window.clearTimeout(u));
    // once per round
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const laeuft = useRef(false);
  const los = (bis: number, froh: boolean) => {
    setOrt(bis);
    if (ruhig()) return;
    laeuft.current = true;
    machen('rennen');
    ton('schritte');
    staub(6);
    nach(LAUF_MS * 0.45, () => staub(4));
    nach(LAUF_MS - 60, () => {
      laeuft.current = false;
      machen(froh ? 'wirbel' : bis >= n ? 'jubeln' : 'ankommen');
      staub(5, -20);
    });
    nach(LAUF_MS + 1100, () => !laeuft.current && machen());
  };
  // An answer: right, and he runs on; wrong, and he stumbles (and goes on where the exercise does not come again).
  const vorher = useRef(ok);
  useEffect(() => {
    if (ok === vorher.current) return;
    vorher.current = ok;
    if (ok === null) return;
    uhren.current.forEach((u) => window.clearTimeout(u));
    uhren.current = [];
    laeuft.current = false;
    if (ok) {
      if (fertig > ort) los(fertig, feiern);
      else machen('huepfen');
    } else {
      machen('stolpern');
      nach(420, () => {
        staub(7, -90);
        ton('landen');
      });
      nach(1250, () => (fertig > ort ? los(fertig, false) : machen()));
    }
    // The answer alone starts a move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok]);

  const s = strecke(n);
  const anteil = ort / Math.max(1, n);
  const posten = useMemo(() => Array.from({ length: n }, (_, i) => i + 1), [n]);
  return (
    <WeltSzene
      ref={szene}
      welt={w.id}
      className="lq-fortschritt"
      style={{ '--lauf': `${LAUF_MS}ms` } as CSSProperties}
      weg={ort * s}
      laenge={n * s}
      blatt={blatt}
      // The landmark at the end of the way: small on the horizon, beside the hero when he is there.
      ziel={(weit) => ({ x: weit - 70 + (150 - weit + 70) * anteil, y: -30 + 17 * anteil, k: 0.42 + 0.44 * anteil })}
      amWeg={posten.map((i) => (
        <Posten key={i} x={DAVOR + i * s - 44} da={i <= ort} letzter={i === n} />
      ))}
      davor={
        <>
          {serie >= 3 && ok && (
            <span className="lqr-wind" aria-hidden key={serie}>
              <i />
              <i />
              <i />
              <i />
            </span>
          )}
          <SzenenKopf n={n} fertig={fertig} herzen={herzen} vonHerzen={vonHerzen} onAbbruch={onAbbruch} />
          <Combo serie={serie} />
        </>
      }
    >
      {() => (
        <div className="lqr-laeufer" ref={laeufer}>
          <Laeufer held={held} bewegung={zug.bewegung} nr={zug.nr} />
        </div>
      )}
    </WeltSzene>
  );
}

/** What is always in reach over the scene: out, how far, hearts. */
export function SzenenKopf({ n, fertig, herzen, vonHerzen, onAbbruch }: { n: number; fertig: number; herzen: number; vonHerzen: number; onAbbruch: () => void }) {
  return (
    <div className="lqr-kopf">
      <button type="button" className="lq-x" aria-label="Runde beenden" onClick={onAbbruch}>
        <KreuzIcon />
      </button>
      <span className="lqr-strecke">
        <span className="lq-balken" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={fertig} aria-label="Fortschritt in der Runde">
          <span style={{ width: `${(100 * fertig) / Math.max(1, n)}%` }} />
        </span>
        <span className="lqr-fahne" aria-hidden>
          <SymbolZiel groesse={30} />
        </span>
      </span>
      <Herzen voll={herzen} von={vonHerzen} />
    </div>
  );
}

/** The combo (27.11.2026): from two right answers in a row a flame with the count; it pops at every one more. */
export function Combo({ serie }: { serie: number }) {
  if (serie < 2) return null;
  return (
    <span key={serie} className="lq-combo" role="img" aria-label={`${serie} richtig in Folge`}>
      <SymbolFlamme groesse={18} />
      <b>{serie}</b>
    </span>
  );
}

/** A post by the way for every exercise: its pennant goes up when the hero has passed it; the last one is the goal. */
export function Posten({ x, da, letzter }: { x: number; da: boolean; letzter: boolean }) {
  return (
    <g transform={`translate(${x.toFixed(1)} -9) scale(${letzter ? 1.5 : 1})`} className={`lqr-posten${da ? ' da' : ''}`}>
      <ellipse cx={3} cy={0} rx={9} ry={2.4} fill={P.schatten} opacity={0.2} />
      <path d="M0 0 V-38" stroke={P.lederTief} strokeWidth={4} strokeLinecap="round" />
      <g className="lqr-wimpel">
        <path d="M2 -38 L25 -31 L2 -22 Z" fill={letzter ? P.rot : P.gold} />
        <path d="M2 -30 L25 -31 L2 -22 Z" fill={letzter ? P.rotTief : P.goldTief} opacity={0.7} />
      </g>
      <circle cy={-40} r={3} fill={P.gold} />
    </g>
  );
}
