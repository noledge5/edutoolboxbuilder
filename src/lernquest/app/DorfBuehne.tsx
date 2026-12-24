// The village as a stage (24.12.2026): it fills the page „Klasse“ between the bars, and on demand the whole screen – to push
// around and to zoom with one or two fingers, the mouse, the wheel or the buttons. What the class page offers floats on it
// (Dorf.tsx): the sign and the goals top left, the places at the bottom. Numbers in ../dorfblick.ts.
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { begrenzt, blick, scrollNach } from '../dorfblick';
import { P } from '../figuren/stil';
import { SymbolAmboss, SymbolBuch, SymbolHaus, SymbolHeld } from '../figuren/symbole';
import { KreuzIcon } from './icons';
import { ruhigAn } from './speicher';

/** How long the view glides to a place before what is there opens. */
const FAHRT_MS = 420;

/** Four corners pointing outwards. */
const GrossIcon = () => (
  <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
  </svg>
);

/** The row of places at the bottom of the village; `ruft`: why a place calls (a red mark, read out with its name). */
export function DorfOrte({ onHaus, onSchmiede, onQuest, onKlasse, klasse = 'Helden', ruft }: { onHaus?: () => void; onSchmiede?: () => void; onQuest?: () => void; onKlasse?: () => void; klasse?: string; ruft?: { haus: string; quest: string } }) {
  const orte = [
    { name: 'Mein Haus', Symbol: SymbolHaus, tun: onHaus, marke: ruft?.haus },
    { name: 'Schmiede', Symbol: SymbolAmboss, tun: onSchmiede },
    { name: 'Quests', Symbol: SymbolBuch, tun: onQuest, marke: ruft?.quest },
    { name: klasse, Symbol: SymbolHeld, tun: onKlasse },
  ].filter((o) => o.tun);
  if (!orte.length) return null;
  return (
    <nav className="lqd-orte" aria-label="Orte im Dorf">
      {orte.map(({ name, Symbol, tun, marke }) => (
        <button key={name} type="button" onClick={tun}>
          <Symbol groesse={26} />
          {name}
          {marke && (
            <span className="lq-zahl">
              <span aria-hidden>1</span>
              <span className="lq-unsichtbar">, {marke}</span>
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}

/** What the page may ask of its stage. */
export interface DorfBlick {
  /** The view glides to the first thing that matches, then `dann` runs (at once when it is there already). */
  fahre: (wahl: string, dann?: () => void) => void;
}

export function DorfBuehne({
  name,
  bei,
  voll,
  onVoll,
  gesperrt = false,
  oben,
  unten,
  steuer,
  children,
}: {
  /** What the region is called: „Euer Marktflecken“. */
  name: string;
  /** The plot to open at (back from a visit), else the own one. */
  bei?: number | null;
  /** On the whole screen, without the bars of the app. */
  voll: boolean;
  onVoll: (an: boolean) => void;
  /** A sheet lies on top: its Escape is not ours. */
  gesperrt?: boolean;
  /** Top left: the sign and the goals. */
  oben: ReactNode;
  /** At the bottom: a note, the places. */
  unten: ReactNode;
  steuer?: Ref<DorfBlick>;
  /** The map, drawn `breite` units wide; the same function as long as nothing on it changes. */
  children: (breite: number) => ReactNode;
}) {
  const feld = useRef<HTMLDivElement>(null);
  const blatt = useRef<HTMLDivElement>(null);
  const [mass, setMass] = useState(() => blick(window.innerWidth, window.innerHeight));
  const zoom = useRef(mass.start);
  const [z, setZ] = useState(mass.start);
  /** The point of the map in the middle of the stage, kept while its size changes (map units). */
  const mitte = useRef<[number, number] | null>(null);
  const lauf = useRef(0);

  const setze = useCallback((neu: number, px?: number, py?: number) => {
    const f = feld.current;
    const b = blatt.current;
    if (!f || !b) return;
    const x = px ?? f.clientWidth / 2;
    const y = py ?? f.clientHeight / 2;
    const alt = zoom.current;
    const [links, oben] = [scrollNach(f.scrollLeft, x, alt, neu), scrollNach(f.scrollTop, y, alt, neu)];
    zoom.current = neu;
    b.style.width = `${b.dataset.breite ? Number(b.dataset.breite) * neu : 0}px`;
    f.scrollTo({ left: links, top: oben, behavior: 'instant' });
  }, []);

  /** Glides to a zoom step; at once when motion is reduced. */
  const zoomen = useCallback(
    (faktor: number) => {
      const ziel = begrenzt(zoom.current * faktor, mass);
      cancelAnimationFrame(lauf.current);
      setZ(ziel);
      if (ruhigAn()) return setze(ziel);
      const von = zoom.current;
      const start = performance.now();
      const schritt = (t: number) => {
        const k = Math.min(1, (t - start) / 220);
        setze(von * (ziel / von) ** (1 - (1 - k) ** 3));
        if (k < 1) lauf.current = requestAnimationFrame(schritt);
      };
      lauf.current = requestAnimationFrame(schritt);
    },
    [mass, setze],
  );

  /** The place's middle comes to the middle of the stage: at once, or gliding in FAHRT_MS. */
  const hin = useCallback((wahl: string, sanft: boolean, dann?: () => void) => {
    const f = feld.current;
    const el = f?.querySelector(wahl);
    cancelAnimationFrame(lauf.current);
    if (!f || !el) {
      dann?.();
      return false;
    }
    const a = f.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const grenze = (wert: number, max: number) => Math.min(Math.max(0, max), Math.max(0, wert));
    const [x0, y0] = [f.scrollLeft, f.scrollTop];
    const x1 = grenze(x0 + b.left + b.width / 2 - a.left - a.width / 2, f.scrollWidth - f.clientWidth);
    const y1 = grenze(y0 + b.top + b.height / 2 - a.top - a.height / 2, f.scrollHeight - f.clientHeight);
    if (!sanft || ruhigAn() || Math.hypot(x1 - x0, y1 - y0) < 48) {
      f.scrollTo({ left: x1, top: y1, behavior: 'instant' });
      dann?.();
      return true;
    }
    const start = performance.now();
    const schritt = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / FAHRT_MS));
      const e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      f.scrollTo({ left: x0 + (x1 - x0) * e, top: y0 + (y1 - y0) * e, behavior: 'instant' });
      if (k < 1) lauf.current = requestAnimationFrame(schritt);
      else dann?.();
    };
    lauf.current = requestAnimationFrame(schritt);
    return true;
  }, []);
  useImperativeHandle(steuer, () => ({ fahre: (wahl, dann) => void hin(wahl, true, dann) }), [hin]);
  useEffect(() => () => cancelAnimationFrame(lauf.current), []);

  const zurMitte = useCallback(() => {
    const f = feld.current;
    if (!f || !mitte.current) return;
    const [x, y] = mitte.current;
    f.scrollTo({ left: (x + Number(blatt.current?.dataset.breite ?? 0) / 2) * zoom.current - f.clientWidth / 2, top: y * zoom.current - f.clientHeight / 2, behavior: 'instant' });
  }, []);

  // The width of the sheet and the first look: at the plot asked for, the own one, else the square at the bottom.
  useLayoutEffect(() => {
    const f = feld.current;
    const b = blatt.current;
    if (!f || !b) return;
    zoom.current = begrenzt(mitte.current ? zoom.current : mass.start, mass);
    setZ(zoom.current);
    b.style.width = `${mass.breite * zoom.current}px`;
    if (mitte.current) return zurMitte();
    f.scrollTo({ left: (b.offsetWidth - f.clientWidth) / 2, top: b.offsetHeight, behavior: 'instant' });
    if (!(typeof bei === 'number' && hin(`[data-platz="${bei}"]`, false))) hin('[data-ich]', false);
    if (mass.breite * zoom.current - f.clientWidth < 200) f.scrollLeft = (b.offsetWidth - f.clientWidth) / 2;
    // only when the size changes, not with every new plot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mass]);

  // The stage is as large as the page leaves it. Turned, resized or freed of the bars it keeps its middle.
  useLayoutEffect(() => {
    const f = feld.current;
    if (!f) return;
    let alt: [number, number] | null = null;
    const messen = () => {
      const [w, h] = [f.clientWidth, f.clientHeight];
      if (!w || !h || (alt && alt[0] === w && alt[1] === h)) return;
      if (alt) mitte.current = [(f.scrollLeft + alt[0] / 2) / zoom.current - Number(blatt.current?.dataset.breite ?? 0) / 2, (f.scrollTop + alt[1] / 2) / zoom.current];
      alt = [w, h];
      const neu = blick(w, h);
      setMass((m) => (m.breite === neu.breite && m.min === neu.min && m.start === neu.start ? m : neu));
      zurMitte();
    };
    messen();
    if (typeof ResizeObserver === 'undefined') return;
    const waechter = new ResizeObserver(messen);
    waechter.observe(f);
    return () => waechter.disconnect();
  }, [zurMitte]);

  // Two fingers, the wheel with Ctrl and the mouse: listeners of our own, because they must be able to stop the browser.
  useEffect(() => {
    const f = feld.current;
    if (!f) return;
    let griff: { abstand: number; zoom: number } | null = null;
    const lage = (t: TouchList) => {
      const r = f.getBoundingClientRect();
      return { abstand: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), x: (t[0].clientX + t[1].clientX) / 2 - r.left, y: (t[0].clientY + t[1].clientY) / 2 - r.top };
    };
    const beginn = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      cancelAnimationFrame(lauf.current);
      griff = { abstand: Math.max(20, lage(e.touches).abstand), zoom: zoom.current };
    };
    const zug = (e: TouchEvent) => {
      if (!griff || e.touches.length !== 2) return;
      e.preventDefault();
      const l = lage(e.touches);
      setze(begrenzt((griff.zoom * l.abstand) / griff.abstand, mass), l.x, l.y);
    };
    const ende = () => {
      if (!griff) return;
      griff = null;
      setZ(zoom.current);
    };
    const rad = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = f.getBoundingClientRect();
      cancelAnimationFrame(lauf.current);
      setze(begrenzt(zoom.current * Math.exp(-e.deltaY * 0.004), mass), e.clientX - r.left, e.clientY - r.top);
      setZ(zoom.current);
    };
    let maus: { x: number; y: number; links: number; oben: number; gezogen: boolean } | null = null;
    const runter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button === 0) maus = { x: e.clientX, y: e.clientY, links: f.scrollLeft, oben: f.scrollTop, gezogen: false };
    };
    const weiter = (e: PointerEvent) => {
      if (!maus) return;
      const [dx, dy] = [e.clientX - maus.x, e.clientY - maus.y];
      if (!maus.gezogen && Math.hypot(dx, dy) < 5) return;
      maus.gezogen = true;
      f.classList.add('zieht');
      f.scrollTo({ left: maus.links - dx, top: maus.oben - dy, behavior: 'instant' });
    };
    let schlucken = false;
    const hoch = () => {
      schlucken = !!maus?.gezogen;
      maus = null;
      f.classList.remove('zieht');
      if (schlucken) setTimeout(() => (schlucken = false), 0);
    };
    // Letting go after pushing the map is no tap on the house under the mouse.
    const klick = (e: MouseEvent) => {
      if (!schlucken) return;
      e.stopPropagation();
      e.preventDefault();
    };
    f.addEventListener('touchstart', beginn, { passive: true });
    f.addEventListener('touchmove', zug, { passive: false });
    f.addEventListener('touchend', ende);
    f.addEventListener('touchcancel', ende);
    f.addEventListener('wheel', rad, { passive: false });
    f.addEventListener('pointerdown', runter);
    window.addEventListener('pointermove', weiter);
    window.addEventListener('pointerup', hoch);
    f.addEventListener('click', klick, true);
    return () => {
      f.removeEventListener('touchstart', beginn);
      f.removeEventListener('touchmove', zug);
      f.removeEventListener('touchend', ende);
      f.removeEventListener('touchcancel', ende);
      f.removeEventListener('wheel', rad);
      f.removeEventListener('pointerdown', runter);
      window.removeEventListener('pointermove', weiter);
      window.removeEventListener('pointerup', hoch);
      f.removeEventListener('click', klick, true);
    };
  }, [mass, setze]);

  useEffect(() => {
    if (gesperrt) return;
    const taste = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && voll) onVoll(false);
      else if (e.key === '+' || e.key === '=') zoomen(1.35);
      else if (e.key === '-') zoomen(1 / 1.35);
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, [gesperrt, voll, onVoll, zoomen]);

  // Drawn anew only when the village or the width changes, not with every note, sheet or zoom step.
  const bild = useMemo(() => children(mass.breite), [children, mass.breite]);

  return (
    <section className={`lqd-dorf ${voll ? 'ist-voll' : ''}`} style={{ background: P.wasser }}>
      <div className="lqd-feld" ref={feld} tabIndex={0} role="region" aria-label={`${name}, mit den Pfeiltasten verschieben`}>
        <div ref={blatt} data-breite={mass.breite}>
          {bild}
        </div>
      </div>
      <div className="lqd-oben">{oben}</div>
      <div className="lqd-rechts-oben">
        <button type="button" className={voll ? 'lqd-rund' : 'lqd-rund lqd-voll-auf'} aria-label={voll ? 'Vollbild schließen' : undefined} onClick={() => onVoll(!voll)}>
          {voll ? (
            <KreuzIcon />
          ) : (
            <>
              <GrossIcon />
              Vollbild
            </>
          )}
        </button>
        <div className="lqd-zoom" role="group" aria-label="Zoom">
          <button type="button" className="lqd-rund" aria-label="Größer" disabled={z >= mass.max - 0.01} onClick={() => zoomen(1.35)}>
            <span aria-hidden>+</span>
          </button>
          <button type="button" className="lqd-rund" aria-label="Kleiner" disabled={z <= mass.min + 0.01} onClick={() => zoomen(1 / 1.35)}>
            <span aria-hidden>−</span>
          </button>
        </div>
      </div>
      <div className="lqd-unten">{unten}</div>
    </section>
  );
}
