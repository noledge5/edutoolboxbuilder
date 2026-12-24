// A stage in depth (24.12.2026): picture layers that lie on top of each other in one coordinate system and move against each
// other. Each layer is an SVG of its own in the same units (a frame of 360 × 460 that stands on the bottom edge), drawn far
// beyond the frame, so one scene fills a phone, an iPad and the projector. A page that covers the lower part of its stage
// sets `--unten`: the frame is then as large as fits above it. Things that are pages (a picture, a name) stand at a place of the
// same system (`Stelle`). `--e` is one unit in px. Motion only by transform and opacity; styles: buehne.css.
import { createContext, forwardRef, useContext, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { ruhig } from '../figuren/Figur';
import { Teilchenfeld, VORGABE, type Wurf } from './teilchen';
import './buehne.css';

interface Rahmen {
  b: number;
  h: number;
  /** What the stage shows in units: x and y of its top left corner, width, height. */
  sicht: [number, number, number, number];
}
const RahmenKontext = createContext<Rahmen>({ b: 360, h: 460, sicht: [0, 0, 360, 460] });
/** The layers reach so many units over the edges of the stage (to the sides, up and down): for a shake, a look round and a
 *  camera that goes up close to somebody at the side. */
const RAND = [60, 40] as const;

export interface BuehneGriff {
  /** Throws pieces; places in units of the stage, sizes and speeds too. */
  wirf: (...w: Wurf[]) => void;
  /** Shakes the picture once, `kraft` in units. */
  stoss: (kraft?: number) => void;
  /** The camera goes `nah` times as close to a place and stays there until the next call. The place keeps its place on the
   *  screen or moves to `ziel`. `grund`: the scale it starts from, standing on the bottom edge. */
  kamera: (nah: number, o?: { ort?: [number, number]; ziel?: [number, number]; grund?: number; ms?: number; kurve?: string }) => void;
  /** How many times larger the scene may stand to fill the whole stage (more than 1 when `--unten` keeps a part free). */
  voll: (frei?: number) => number;
  /** px per unit. */
  e: () => number;
}

export interface BuehneProps extends HTMLAttributes<HTMLDivElement> {
  b?: number;
  h?: number;
  children: ReactNode;
  /** Page parts over the stage that do not move with the camera. */
  davor?: ReactNode;
}

export const Buehne = forwardRef<BuehneGriff, BuehneProps>(function Buehne({ b = 360, h = 460, children, davor, className, style, ...rest }, griff) {
  const el = useRef<HTMLDivElement>(null);
  const mass = useRef<HTMLDivElement>(null);
  const kamera = useRef<HTMLDivElement>(null);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const feld = useRef<Teilchenfeld | null>(null);
  /** Where the camera is or is on its way to: scale and shift in units, from the middle of the lower edge. */
  const blick = useRef({ s: 1, x: 0, y: 0 });
  const [{ e, w: breit, h: hoch }, setMasse] = useState({ e: 1, w: b, h });
  const eRef = useRef(1);
  eRef.current = e;
  const sicht = useMemo<Rahmen['sicht']>(() => [b / 2 - breit / e / 2, h - hoch / e, breit / e, hoch / e], [b, h, e, breit, hoch]);
  const rahmen = useMemo<Rahmen>(() => ({ b, h, sicht }), [b, h, sicht]);
  useLayoutEffect(() => {
    const [d, m] = [el.current, mass.current];
    if (!d || !m) return;
    const messen = () => {
      const neu = Math.round(Math.min(m.clientWidth / b, m.clientHeight / h) * 1000) / 1000;
      if (neu > 0) setMasse((alt) => (alt.e === neu && alt.w === d.clientWidth && alt.h === d.clientHeight ? alt : { e: neu, w: d.clientWidth, h: d.clientHeight }));
    };
    messen();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(messen);
    ro.observe(d);
    ro.observe(m);
    return () => {
      ro.disconnect();
      feld.current?.weg();
    };
  }, [b, h]);

  useImperativeHandle(griff, () => ({
    e: () => eRef.current,
    wirf: (...w) => {
      const c = leinwand.current;
      const d = el.current;
      if (!c || !d) return;
      feld.current ??= new Teilchenfeld(c);
      // Units → px of the canvas, which begins where the stage begins and reaches further down, as the camera sees them.
      const { s, x: bx, y: by } = blick.current;
      const k = eRef.current * s;
      const x0 = d.clientWidth / 2 + bx * eRef.current - (b / 2) * k;
      const y0 = d.clientHeight + by * eRef.current - h * k;
      feld.current.wirf(...w.map((x) => ({ ...x, x: x0 + x.x * k, y: y0 + x.y * k, r: x.r * k, tempo: x.tempo * k, breite: x.breite && x.breite * k, schwer: (x.schwer ?? VORGABE[x.art].schwer) * k, grund: x.grund == null ? null : y0 + x.grund * k })));
    },
    stoss: (kraft = 5) => {
      if (ruhig()) return;
      const s = kraft * eRef.current;
      kamera.current?.animate?.([[0, 0], [-0.4, 1], [0.7, -0.6], [-0.5, 0.35], [0.25, -0.2], [0, 0]].map(([x, y]) => ({ transform: `translate(${x * s}px, ${y * s}px)` })), { duration: 340, easing: 'ease-out', composite: 'add' });
    },
    kamera: (nah, { ort = [b / 2, h], ziel = ort, grund = 1, ms = 600, kurve = 'cubic-bezier(0.3, 0, 0.2, 1)' } = {}) => {
      const k = kamera.current;
      if (!k || ruhig()) return;
      // Always the same functions in the same order, so one view glides into the next without a jump.
      const weg = (i: 0 | 1, um: number) => grund * (ziel[i] - um - nah * (ort[i] - um));
      const v = { s: nah * grund, x: weg(0, b / 2), y: weg(1, h) };
      blick.current = v;
      k.style.transition = `transform ${ms}ms ${kurve}`;
      k.style.transform = `translate(calc(var(--e) * ${v.x.toFixed(2)}), calc(var(--e) * ${v.y.toFixed(2)})) scale(${v.s.toFixed(4)})`;
    },
    voll: (frei = 0) => {
      const d = el.current;
      return d && d.clientWidth > 0 ? Math.max(1, Math.min(d.clientWidth / b, (d.clientHeight - frei) / h) / eRef.current) : 1;
    },
  }), [b, h]);

  // A mouse looks round the scene a little; fingers have other things to do.
  const schauen = (ev: PointerEvent<HTMLDivElement>) => {
    if (ev.pointerType !== 'mouse' || ruhig()) return;
    const r = ev.currentTarget.getBoundingClientRect();
    ev.currentTarget.style.setProperty('--blick-x', (((ev.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    ev.currentTarget.style.setProperty('--blick-y', (((ev.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  };
  return (
    <div {...rest} ref={el} className={`lqb-buehne${className ? ` ${className}` : ''}`} style={{ ...style, ['--e' as string]: `${e}px`, ['--e-rand-x' as string]: RAND[0], ['--e-rand-y' as string]: RAND[1] } as CSSProperties} onPointerMove={schauen}>
      <RahmenKontext.Provider value={rahmen}>
        <div className="lqb-mass" ref={mass} />
        <div className="lqb-rahmen">
          <div className="lqb-kamera" ref={kamera}>
            {children}
          </div>
        </div>
        <canvas className="lqb-teilchen" ref={leinwand} aria-hidden />
        {davor}
      </RahmenKontext.Provider>
    </div>
  );
});

/** One picture layer. `tiefe`: how far it follows the look of a mouse, in units (far things little, near ones much, against it). */
export function Ebene({ tiefe = 0, className, style, children }: { tiefe?: number; className?: string; style?: CSSProperties; children: ReactNode }) {
  const [x, y, b, h] = useContext(RahmenKontext).sicht;
  return (
    <svg className={`lqb-ebene${className ? ` ${className}` : ''}`} style={{ ['--tiefe' as string]: tiefe, ...style } as CSSProperties} viewBox={[x - RAND[0], y - RAND[1], b + 2 * RAND[0], h + 2 * RAND[1]].map((n) => n.toFixed(2)).join(' ')} preserveAspectRatio="xMidYMax meet" aria-hidden focusable="false">
      {children}
    </svg>
  );
}

/** A box of the page at a place of the stage: `x`, `y` its middle (or its foot with `fuss`), `b` × `h` its size, in units. */
export const Stelle = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { x: number; y: number; b: number; h?: number; fuss?: boolean }>(function Stelle({ x, y, b: breit, h: hoch = breit, fuss = false, className, style, ...rest }, ref) {
  const { b, h } = useContext(RahmenKontext);
  return (
    <div
      {...rest}
      ref={ref}
      className={`lqb-stelle${className ? ` ${className}` : ''}`}
      style={{
        left: `calc(50% + var(--e) * ${x - breit / 2 - b / 2})`,
        bottom: `calc(var(--e) * ${h - y - (fuss ? 0 : hoch / 2)})`,
        width: `calc(var(--e) * ${breit})`,
        height: `calc(var(--e) * ${hoch})`,
        ...style,
      }}
    />
  );
});
