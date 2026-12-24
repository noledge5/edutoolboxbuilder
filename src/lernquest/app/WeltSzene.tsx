// A region's world as the backdrop of a page (24.12.2026): its strips one behind the other (figuren/panorama.tsx), moved at
// different speeds, in front of them who runs or fights there. The round (RundenSzene.tsx) and every fight (KampfSzene.tsx)
// stand on it. Things inside are placed in units from the point between the hero's feet: x to the right, y up. The scene fits
// itself into the height it has; a sheet below it glides along when that height changes.
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { ruhig } from '../figuren/Figur';
import { BODEN, HIMMEL, himmelVon, PanoramaStreifen, TEMPO, type Streifen } from '../figuren/panorama';
import { WELTEN, type WeltId } from '../figuren/welten';
import { RUHIG, spiele } from './feder';
import type { Teilchenfeld as Feld, Wurf } from './teilchen';
import './szene.css';

/** What lies left of the hero at the start, in units: enough for the widest screen. */
export const DAVOR = 900;

export interface WeltGriff {
  /** Throws pieces (teilchen.ts); places, sizes and speeds in units, y down from the ground. */
  wirf: (...w: Wurf[]) => void;
  /** Where the middle of a page part lies in the scene (null: not there). */
  ort: (el: Element | null | undefined) => [number, number] | null;
  /** Shakes the picture once. */
  stoss: (kraft?: number) => void;
}

export interface WeltSzeneProps {
  welt: WeltId;
  /** How far the way has run past, in units, and how far it goes at most. */
  weg?: number;
  laenge?: number;
  /** Where the hero stands, in parts of the width (narrow screens, wide ones), and the height in units that must fit. */
  stand?: readonly [number, number];
  hoch?: number;
  /** So many units must fit to the right of the hero, too (a boss is broad, a phone narrow). */
  breitMin?: number;
  /** The region's landmark: its place, how large. */
  ziel?: (weit: number) => { x: number; y: number; k: number };
  blatt?: RefObject<HTMLElement | null>;
  /** Drawn on the way itself (runs past with it). */
  amWeg?: ReactNode;
  /** Who stands in the scene; gets how far one sees to the right of the hero, in units. */
  children: (weit: number) => ReactNode;
  /** Page parts over the scene, in px. */
  davor?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export const WeltSzene = forwardRef<WeltGriff, WeltSzeneProps>(function WeltSzene({ welt, weg = 0, laenge = 0, stand = [0.3, 0.36], hoch = 196, breitMin = 0, ziel, blatt, amWeg, children, davor, className, style }, griff) {
  const w = WELTEN[welt] ?? WELTEN.wiese;
  const buehne = useRef<HTMLElement>(null);
  const wurzel = useRef<HTMLDivElement>(null);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const feld = useRef<Feld | null>(null);
  const k = useRef(1);
  const x0 = useRef(110);
  const [weit, setWeit] = useState(400);
  const [schmal, breit] = stand;
  // The scale, the hero's place and how far one sees ahead. A new height: scene and sheet glide to it together.
  useLayoutEffect(() => {
    const [b, r] = [buehne.current, wurzel.current];
    if (!b || !r) return;
    let vorher = 0;
    const messen = () => {
      const [bw, h] = [b.clientWidth, b.clientHeight];
      if (!bw || !h) return;
      const alt = k.current;
      x0.current = Math.round(bw < 700 ? Math.max(Math.min(92, bw * 0.3), bw * schmal) : bw * breit);
      const passt = Math.min(h / hoch, breitMin ? (bw - x0.current) / breitMin : 9);
      k.current = Math.round(Math.min(2.4, Math.max(0.4, passt)) * 1000) / 1000;
      b.style.setProperty('--k', String(k.current));
      b.style.setProperty('--x0', `${x0.current}px`);
      const neu = Math.ceil((bw - x0.current) / k.current / 20) * 20;
      setWeit((v) => (neu === v ? v : neu));
      if (vorher && Math.abs(vorher - h) > 3) {
        const um = vorher - h;
        spiele(r, [{ transform: `translateY(${um}px) scale(${alt})` }, { transform: `scale(${k.current})` }], RUHIG);
        spiele(blatt?.current, [{ transform: `translateY(${um}px)` }, { transform: 'none' }], RUHIG);
      }
      vorher = h;
    };
    messen();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(messen);
    ro.observe(b);
    return () => ro.disconnect();
  }, [hoch, breitMin, schmal, breit, blatt]);

  // Dust, sparks and splinters come after the page itself: nothing waits for them.
  useEffect(() => {
    if (ruhig()) return;
    let zu = false;
    void import('./teilchen').then((m) => {
      if (!zu && leinwand.current) feld.current = new m.Teilchenfeld(leinwand.current);
    });
    return () => {
      zu = true;
      feld.current?.weg();
      feld.current = null;
    };
  }, []);

  useImperativeHandle(
    griff,
    () => ({
      wirf: (...wuerfe) => {
        const boden = (buehne.current?.clientHeight ?? 0) - BODEN * k.current;
        const s = k.current;
        feld.current?.wirf(...wuerfe.map((x) => ({ ...x, x: x0.current + x.x * s, y: boden + x.y * s, r: x.r * s, tempo: x.tempo * s, breite: x.breite && x.breite * s, schwer: x.schwer == null ? undefined : x.schwer * s, grund: x.grund == null ? null : boden + x.grund * s })));
      },
      ort: (el) => {
        const [b, r] = [buehne.current, el?.getBoundingClientRect()];
        if (!b || !r?.width) return null;
        // the projector's stage is scaled as a whole
        const s = b.getBoundingClientRect();
        const f = s.width / b.clientWidth || 1;
        return [((r.left + r.width / 2 - s.left) / f - x0.current) / k.current, ((r.top + r.height / 2 - s.bottom) / f + BODEN * k.current) / k.current];
      },
      stoss: (kraft = 5) => {
        if (ruhig()) return;
        wurzel.current?.animate?.([[0, 0], [-0.4, 1], [0.7, -0.6], [-0.5, 0.35], [0.25, -0.2], [0, 0]].map(([x, y]) => ({ transform: `translate(${x * kraft}px, ${y * kraft}px)` })), { duration: 340, easing: 'ease-out', composite: 'add' });
      },
    }),
    [],
  );

  const lang = Math.ceil((DAVOR + laenge * TEMPO.davor + weit + 200) / 100) * 100;
  const z = ziel?.(weit);
  const schicht = (art: Streifen, mehr?: ReactNode) => (
    <Schicht art={art} welt={w.id} lang={lang} x={weg}>
      {mehr}
    </Schicht>
  );
  return (
    <header className={`lqr-szene${className ? ` ${className}` : ''}`} ref={buehne} style={{ '--himmel': himmelVon(w.id), ...style } as CSSProperties}>
      <div className="lqr-wurzel" ref={wurzel} aria-hidden>
        {schicht('wolken')}
        {schicht('fern')}
        {schicht('mitte')}
        {z && (
          <span className="lqr-ziel" style={{ transform: `translate(${z.x.toFixed(1)}px, ${z.y.toFixed(1)}px) scale(${z.k.toFixed(3)})` }}>
            <svg width={280} height={220} viewBox="-140 -200 280 220" overflow="visible" focusable="false">
              {w.wahrzeichen()}
            </svg>
          </span>
        )}
        {schicht('weg', amWeg)}
        {children(weit)}
        {schicht('davor')}
      </div>
      <canvas className="lqr-teilchen" ref={leinwand} aria-hidden />
      {davor}
    </header>
  );
});

function Schicht({ art, welt, lang, x, children }: { art: Streifen; welt: WeltId; lang: number; x: number; children?: ReactNode }) {
  const bild = useMemo(() => <PanoramaStreifen welt={welt} art={art} b={lang} ab={DAVOR} />, [welt, art, lang]);
  return (
    <svg className={`lqr-schicht ${art}`} style={{ left: -DAVOR, transform: `translateX(${(-x * TEMPO[art]).toFixed(1)}px)` }} width={lang} height={HIMMEL + BODEN} viewBox={`0 ${-HIMMEL} ${lang} ${HIMMEL + BODEN}`} focusable="false">
      {bild}
      {children}
    </svg>
  );
}
