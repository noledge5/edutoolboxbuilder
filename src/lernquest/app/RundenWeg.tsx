// The head of a round (23.12.2026): a strip of the map. The child's hero walks the region's path to the flag, a step for
// every exercise done for good; the colours are those of the region's world (figuren/welten.tsx), so the round looks like
// the place it was started from. Leaving stands left, the hearts right; a streak burns beside the hero.
import { useEffect, useRef, type CSSProperties } from 'react';
import { SymbolFlamme, SymbolZiel } from '../figuren/symbole';
import { WELTEN, type WeltId } from '../figuren/welten';
import type { Avatar } from '../teile';
import { KopfBild } from './avatar';
import { spiele } from './feder';
import { Herzen } from './Held';
import { HeldBild, nurAlsBild } from './heldVektor';
import { KreuzIcon } from './icons';

export function RundenWeg({ welt = 'wiese', held, n, fertig, serie, herzen, vonHerzen, onAbbruch }: { welt?: WeltId; held?: Avatar; n: number; fertig: number; serie: number; herzen: number; vonHerzen: number; onAbbruch: () => void }) {
  const w = WELTEN[welt] ?? WELTEN.wiese;
  const figur = useRef<HTMLSpanElement>(null);
  const vorher = useRef(fertig);
  // Two hops on the way to the next place.
  useEffect(() => {
    if (fertig > vorher.current) spiele(figur.current, [{ transform: 'translateY(-14px) rotate(-6deg)' }, { transform: 'none' }], { steif: 260, daempfung: 9 }, { delay: 90, fill: 'none' });
    vorher.current = fertig;
  }, [fertig]);
  const stand = `${(100 * fertig) / Math.max(1, n)}%`;
  return (
    <header className="lq-fortschritt" style={{ '--boden': w.boden, '--boden-tief': w.bodenTief, '--flecken': w.flecken, '--pfad': w.weg, '--pfad-rand': w.wegRand, '--pfad-linie': w.wegLinie } as CSSProperties}>
      <svg className="lq-weg-land" viewBox="0 0 1600 84" preserveAspectRatio="xMidYMax slice" aria-hidden focusable="false">
        <path d={`M0 0 H1600 V74 ${WELLE} Z`} fill="var(--boden-tief)" transform="translate(0 6)" />
        <path d={`M0 0 H1600 V74 ${WELLE} Z`} fill="var(--boden)" />
        {[120, 520, 760, 900, 1240, 1500].map((x, i) => (
          <ellipse key={x} cx={x} cy={i % 2 ? 58 : 16} rx={96} ry={13} fill="var(--flecken)" opacity={0.55} />
        ))}
      </svg>
      <button type="button" className="lq-x" aria-label="Runde beenden" onClick={onAbbruch}>
        <KreuzIcon />
      </button>
      <span className={`lq-weg${held ? '' : ' ohne-held'}`}>
        <span className="lq-balken" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={fertig} aria-label="Fortschritt in der Runde">
          <span style={{ width: stand }} />
        </span>
        <span className="lq-weg-ziel" aria-hidden>
          <SymbolZiel groesse={36} />
        </span>
        <span className="lq-weg-held" style={{ '--stand': fertig / Math.max(1, n) } as CSSProperties}>
          {held && (
            <span ref={figur} className="lq-weg-kopf" aria-hidden>
              {nurAlsBild(held) ? <KopfBild avatar={{ ...held, hintergrund: '' }} /> : <HeldBild avatar={held} ohneHintergrund ausschnitt="40 10 160 216" />}
            </span>
          )}
          {/* The combo (27.11.2026): from two right answers in a row a flame with the count; it pops at every one more. */}
          {serie >= 2 && (
            <span key={serie} className="lq-combo" role="img" aria-label={`${serie} richtig in Folge`}>
              <SymbolFlamme groesse={18} />
              <b>{serie}</b>
            </span>
          )}
        </span>
      </span>
      <Herzen voll={herzen} von={vonHerzen} />
    </header>
  );
}

/** The lower edge of the strip, from right to left: soft hills like the edge of a region on the map. */
const WELLE = 'C1500 84 1440 66 1330 70 C1220 74 1180 82 1060 76 C960 71 900 66 800 72 C700 78 640 82 540 75 C440 68 380 68 270 74 C160 80 90 80 0 72';
