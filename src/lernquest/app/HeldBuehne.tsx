// The hero's own stage on the page „Held“ (24.12.2026): the background the child wears over the whole width, the hero large in
// front of it, alive. What is put on shows in the middle of a move (anzug.ts), its eyes follow the finger. On a phone the
// stage stays in view while dressing and shrinks as the page scrolls. Before, a square of 176 px with a still picture.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ANIMATIONEN, HINTERGRUENDE } from '../figuren';
import { heldRaum } from '../figuren/held';
import { ruhig } from '../figuren/Figur';
import { standardTeil, type Avatar } from '../teile';
import { wechsel, zugFuer, type Wechsel } from './anzug';
import { AvatarBild } from './avatar';
import { brumm, spiele, RUHIG } from './feder';
import { aussehenVon, HeldFigur, itemsVon, nurAlsBild } from './heldVektor';
import { salveAus } from './konfetti';
import { HELD_RUHE, useRuheBewegung } from './lebendig';
import { tonAn } from './speicher';
import './held.css';

/** What the hero does when tapped, in turn. */
const TIPP_BEWEGUNG = ['hallo', 'huepfen', 'jubeln', 'wirbel', 'nicken'];
/** Height of the stage on a phone once the page is scrolled, in px. */
const KLEIN = 148;

/** The background filling the stage: the ground stays at the bottom, the sky is cut. A new one comes up over the old one. */
export function Grund({ id }: { id: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const [alt, setAlt] = useState(id);
  useLayoutEffect(() => {
    if (alt === id) return;
    const a = spiele(el.current, [{ transform: 'translateY(100%)' }, { transform: 'none' }], RUHIG);
    if (!a) return setAlt(id);
    a.onfinish = () => setAlt(id);
    return () => a.cancel();
  }, [id, alt]);
  const bild = (x: string) => (
    <svg viewBox="0 0 240 240" preserveAspectRatio="xMidYMax slice" aria-hidden focusable="false">
      {HINTERGRUENDE.find((h) => h.id === x)?.zeichnung(0)}
    </svg>
  );
  return (
    <span className="lq-hb-grund" aria-hidden>
      {alt !== id && <span className="lq-hb-bild">{bild(alt)}</span>}
      <span ref={el} key={id} className="lq-hb-bild">
        {bild(id)}
      </span>
    </span>
  );
}

/** Its eyes go where the finger is, and back to the child after a moment. */
function useBlick(el: React.RefObject<HTMLElement | null>): readonly [number, number] | undefined {
  const [blick, setBlick] = useState<readonly [number, number]>();
  useEffect(() => {
    if (ruhig()) return;
    let uhr = 0;
    const hin = (e: PointerEvent) => {
      const r = el.current?.getBoundingClientRect();
      if (!r?.width) return;
      const x = (e.clientX - (r.left + r.width / 2)) / 160;
      const y = (e.clientY - (r.top + r.height * 0.35)) / 160;
      const n = Math.max(1, Math.hypot(x, y));
      setBlick([Math.round((x / n) * 10) / 10, Math.round((y / n) * 10) / 10]);
      window.clearTimeout(uhr);
      uhr = window.setTimeout(() => setBlick(undefined), 1500);
    };
    document.addEventListener('pointerdown', hin, { passive: true });
    return () => {
      window.clearTimeout(uhr);
      document.removeEventListener('pointerdown', hin);
    };
  }, [el]);
  return blick;
}

/** Shows `avatar` a little later than it changes: in the middle of the move that fits what changed. */
function useAnzug(avatar: Avatar, held: React.RefObject<HTMLElement | null>, dies?: Wechsel) {
  const [gezeigt, setGezeigt] = useState(avatar);
  /** `nr` counts repeats of the same move, so it starts over; a different one blends in from the one before. */
  const [zug, setZug] = useState<{ bewegung?: string; nr: number }>({ nr: 0 });
  const letzter = useRef(avatar);
  const gemeint = useRef(dies);
  gemeint.current = dies;
  const uhren = useRef<number[]>([]);
  useEffect(() => () => uhren.current.forEach((u) => window.clearTimeout(u)), []);
  useEffect(() => {
    const a = ANIMATIONEN[zug.bewegung ?? ''];
    if (!a || a.wiederholen === 'immer') return;
    const u = window.setTimeout(() => setZug((v) => ({ nr: v.nr })), a.dauer * a.wiederholen * 1000 + 60);
    return () => window.clearTimeout(u);
  }, [zug]);
  const machen = (bewegung: string) => setZug((v) => ({ bewegung, nr: v.bewegung === bewegung ? v.nr + 1 : v.nr }));
  useEffect(() => {
    const was = wechsel(letzter.current, avatar, gemeint.current);
    letzter.current = avatar;
    uhren.current.forEach((u) => window.clearTimeout(u));
    uhren.current = [];
    if (!was || ruhig()) return setGezeigt(avatar);
    const z = zugFuer(was, avatar);
    const nach = (ms: number, f: () => void) => (ms ? void uhren.current.push(window.setTimeout(f, ms)) : f());
    nach(z.ab, () => machen(z.bewegung));
    nach(z.zeigen, () => {
      setGezeigt(avatar);
      if (z.funken) salveAus(held.current, 18, true);
    });
  }, [avatar, held]);
  return { gezeigt, zug, machen };
}

/** `schild`: what the sign at the top says. `kulisse`: a scene in the 240 × 240 of the backgrounds instead of the hero's own
 *  one. `mitte`: where he stands, in parts of the width. `was`: the place that is being changed, if several change at once. */
export function HeldBuehne({ avatar, schild, kulisse, mitte = 0.52, was, children }: { avatar: Avatar; schild: ReactNode; kulisse?: ReactNode; mitte?: number; was?: Wechsel; children?: ReactNode }) {
  const buehne = useRef<HTMLDivElement>(null);
  const held = useRef<HTMLSpanElement>(null);
  const tipp = useRef(0);
  const { gezeigt, zug, machen } = useAnzug(avatar, held, was);
  const ruhe = useRuheBewegung(HELD_RUHE);
  const blick = useBlick(held);

  // Scrolled, the stage gives its room to the parts: the page pushes it up as far as `KLEIN`, the hero shrinks on its feet.
  useLayoutEffect(() => {
    const el = buehne.current;
    const rolle = el?.closest<HTMLElement>('.lq-inhalt');
    if (!el || !rolle) return;
    let bild = 0;
    const setzen = () => {
      bild = 0;
      const hoch = el.offsetHeight;
      const zu = hoch > KLEIN ? Math.min(1, Math.max(0, rolle.scrollTop / (hoch - KLEIN))) : 0;
      el.style.setProperty('--mass', (1 - zu * (1 - KLEIN / hoch)).toFixed(3));
      el.style.setProperty('--zu', zu.toFixed(2));
      el.style.setProperty('--weg', `${Math.round(zu * (hoch - KLEIN))}px`);
    };
    const rollen = () => {
      bild ||= requestAnimationFrame(setzen);
    };
    setzen();
    rolle.addEventListener('scroll', rollen, { passive: true });
    return () => {
      cancelAnimationFrame(bild);
      rolle.removeEventListener('scroll', rollen);
    };
  }, []);

  const beruehren = () => {
    brumm(8, tonAn());
    machen(TIPP_BEWEGUNG[tipp.current++ % TIPP_BEWEGUNG.length]);
  };
  // Tall hats and high hair: the hero gets smaller until they fit under the edge.
  const oben = heldRaum(aussehenVon(gezeigt).frisur, itemsVon(gezeigt)).oben;
  const hoehe = Math.round(Math.min(80, (91 * 240) / (232 - oben)));
  const grund = gezeigt.hintergrund || standardTeil('hintergrund')?.id || 'wiese';
  return (
    <div ref={buehne} className={`lq-hb${kulisse ? ' mit-kulisse' : ''}`} style={{ '--klein': `${KLEIN}px` } as CSSProperties}>
      {kulisse ? (
        <span className="lq-hb-grund" aria-hidden>
          <svg viewBox="0 0 240 240" preserveAspectRatio="xMaxYMax slice" focusable="false">
            {kulisse}
          </svg>
        </span>
      ) : (
        !nurAlsBild(gezeigt) && <Grund id={grund} />
      )}
      <button type="button" className="lq-hb-knopf" onClick={beruehren} aria-label="Held antippen">
        <span ref={held} className="lq-hb-held" style={{ height: `${hoehe}%`, left: `${mitte * 100}%` }}>
          {nurAlsBild(gezeigt) ? <AvatarBild avatar={gezeigt} className="lq-hb-gemalt" /> : <HeldFigur key={zug.nr} avatar={gezeigt} animation={zug.bewegung ?? ruhe} blick={blick} />}
        </span>
      </button>
      <div className="lq-hb-schild">{schild}</div>
      {children}
    </div>
  );
}
