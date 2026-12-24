// The village on the whole screen (wish of the teacher, 24.12.2026): the same map (figuren/dorf.tsx) with the sea around
// it, to push around and to zoom – with one or two fingers, the mouse, the wheel or the buttons –, a row of places to jump
// to and the houses of the class to visit. Opened from the box on the class page (Dorf.tsx); numbers in ../dorfblick.ts.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { hausName, type HausPlatz } from '../dorf';
import { begrenzt, blick, scrollNach } from '../dorfblick';
import { HausEinzeln } from '../figuren/haeuser';
import { P } from '../figuren/stil';
import { SymbolAmboss, SymbolBuch, SymbolHaus, SymbolHeld } from '../figuren/symbole';
import { readAussen } from '../moebel';
import { KreuzIcon } from './icons';
import { ruhigAn } from './speicher';
import { ton } from './ton';

/** Pictures of the houses need this much room (map units, the plot centre at 0, 0). */
const HAUS_RAHMEN = '-62 -126 124 164';

/** The row of places: over the village on the whole screen it goes there, on the class page it goes in. */
export function DorfOrte({ onHaus, onSchmiede, onQuest, onBesuchen, liste }: { onHaus?: () => void; onSchmiede?: () => void; onQuest?: () => void; onBesuchen?: () => void; liste?: boolean }) {
  const orte = [
    { name: 'Mein Haus', Symbol: SymbolHaus, tun: onHaus },
    { name: 'Schmiede', Symbol: SymbolAmboss, tun: onSchmiede },
    { name: 'Quests', Symbol: SymbolBuch, tun: onQuest },
    { name: 'Besuchen', Symbol: SymbolHeld, tun: onBesuchen },
  ].filter((o) => o.tun);
  if (!orte.length) return null;
  return (
    <nav className="lqd-gross-orte" aria-label="Orte im Dorf">
      {orte.map(({ name, Symbol, tun }) => (
        <button key={name} type="button" onClick={tun} {...(name === 'Besuchen' && liste !== undefined ? { 'aria-expanded': liste, 'aria-controls': 'lqd-nachbarn' } : {})}>
          <Symbol groesse={26} />
          {name}
        </button>
      ))}
    </nav>
  );
}

export function DorfGross({
  stufe,
  notiz,
  zu,
  ich,
  haeuser = [],
  orte = false,
  gesperrt = false,
  mitListe = false,
  onPlatz,
  onZu,
  children,
}: {
  /** „Dorf“, „Marktflecken“ … */
  stufe: string;
  /** What a tapped place says. */
  notiz?: string;
  /** The plot to open at (back from a visit), else the own one. */
  zu?: number | null;
  ich?: number | null;
  haeuser?: HausPlatz[];
  /** Smithy and notice board are there. */
  orte?: boolean;
  /** A dialog lies on top: its Escape is not ours. */
  gesperrt?: boolean;
  /** Opens with „Wen möchtest du besuchen?“. */
  mitListe?: boolean;
  onPlatz?: (platz: number) => void;
  onZu: () => void;
  /** The map, drawn `breite` units wide. */
  children: (breite: number) => ReactNode;
}) {
  const feld = useRef<HTMLDivElement>(null);
  const blatt = useRef<HTMLDivElement>(null);
  const schliessen = useRef<HTMLButtonElement>(null);
  const [mass, setMass] = useState(() => blick(window.innerWidth, window.innerHeight));
  const zoom = useRef(mass.start);
  const [z, setZ] = useState(mass.start);
  const [liste, setListe] = useState(mitListe);
  /** The point of the map in the middle of the screen, kept while the screen turns (map units). */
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

  const hin = useCallback((wahl: string, sanft = true) => {
    const f = feld.current;
    const el = f?.querySelector(wahl);
    if (!f || !el) return false;
    const a = f.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    f.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2, top: b.top + b.height / 2 - a.top - a.height / 2, behavior: sanft && !ruhigAn() ? 'smooth' : 'instant' });
    return true;
  }, []);

  // The width of the sheet and the first look: at the plot asked for, the own one, else the square at the bottom.
  useLayoutEffect(() => {
    const f = feld.current;
    const b = blatt.current;
    if (!f || !b) return;
    zoom.current = begrenzt(mitte.current ? zoom.current : mass.start, mass);
    setZ(zoom.current);
    b.style.width = `${mass.breite * zoom.current}px`;
    if (mitte.current) {
      const [x, y] = mitte.current;
      f.scrollTo({ left: (x + mass.breite / 2) * zoom.current - f.clientWidth / 2, top: y * zoom.current - f.clientHeight / 2, behavior: 'instant' });
      return;
    }
    f.scrollTo({ left: (b.offsetWidth - f.clientWidth) / 2, top: b.offsetHeight, behavior: 'instant' });
    if (!(typeof zu === 'number' && hin(`[data-platz="${zu}"]`, false))) hin('[data-ich]', false);
    if (mass.breite * zoom.current - f.clientWidth < 200) f.scrollLeft = (b.offsetWidth - f.clientWidth) / 2;
    // only when the screen changes, not with every new plot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mass]);

  // A turned or resized screen keeps its middle.
  useEffect(() => {
    const neu = () => {
      const f = feld.current;
      if (!f) return;
      const b = Number(blatt.current?.dataset.breite ?? 0);
      mitte.current = [(f.scrollLeft + f.clientWidth / 2) / zoom.current - b / 2, (f.scrollTop + f.clientHeight / 2) / zoom.current];
      setMass(blick(window.innerWidth, window.innerHeight));
    };
    window.addEventListener('resize', neu);
    return () => window.removeEventListener('resize', neu);
  }, []);

  // The page below rests: not scrolled, not reachable by keyboard or screen reader.
  useEffect(() => {
    const wurzel = document.getElementById('root');
    const vorher = document.activeElement as HTMLElement | null;
    wurzel?.setAttribute('inert', '');
    schliessen.current?.focus({ preventScroll: true });
    return () => {
      wurzel?.removeAttribute('inert');
      vorher?.focus?.({ preventScroll: true });
      cancelAnimationFrame(lauf.current);
    };
  }, []);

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
      if (e.key === 'Escape') {
        if (liste) setListe(false);
        else onZu();
      } else if (e.key === '+' || e.key === '=') zoomen(1.35);
      else if (e.key === '-') zoomen(1 / 1.35);
    };
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  }, [gesperrt, liste, onZu, zoomen]);

  const nachbarn = onPlatz ? haeuser.map((h, i) => ({ ...h, i })).filter((h) => h.i !== ich && h.stufe !== null && h.name) : [];
  const sprung = (wahl: string) => () => {
    ton('auf');
    setListe(false);
    hin(wahl);
  };

  return createPortal(
    <div className="lqd-gross" role="dialog" aria-modal="true" aria-label={`Unser ${stufe} im Vollbild`} style={{ background: P.wasser }}>
      <div className="lqd-gross-feld" ref={feld} tabIndex={0} role="region" aria-label="Dorfkarte, mit den Pfeiltasten verschieben">
        <div ref={blatt} data-breite={mass.breite}>
          {children(mass.breite)}
        </div>
      </div>
      <p className="lqd-gross-titel">
        <b>Unser Dorf</b>
        <span>{stufe}</span>
      </p>
      <button ref={schliessen} type="button" className="lqd-gross-knopf lqd-gross-zu" aria-label="Vollbild schließen" onClick={onZu}>
        <KreuzIcon />
      </button>
      <div className="lqd-gross-zoom" role="group" aria-label="Zoom">
        <button type="button" className="lqd-gross-knopf" aria-label="Größer" disabled={z >= mass.max - 0.01} onClick={() => zoomen(1.35)}>
          <span aria-hidden>+</span>
        </button>
        <button type="button" className="lqd-gross-knopf" aria-label="Kleiner" disabled={z <= mass.min + 0.01} onClick={() => zoomen(1 / 1.35)}>
          <span aria-hidden>−</span>
        </button>
      </div>
      <div className="lqd-gross-unten">
        {notiz && (
          <p className="lqd-notiz" role="status">
            {notiz}
          </p>
        )}
        {liste && (
          <section className="lqd-gross-liste" id="lqd-nachbarn" aria-label="Wen möchtest du besuchen?">
            <h2>Wen möchtest du besuchen?</h2>
            <ul>
              {nachbarn.map((h) => (
                <li key={h.i}>
                  <button type="button" onClick={() => onPlatz?.(h.i)}>
                    <svg viewBox={HAUS_RAHMEN} aria-hidden>
                      <HausEinzeln stufe={h.stufe!} aussehen={h.aussehen} platz={h.i} aussen={readAussen(h.aussen)} />
                    </svg>
                    <b>{h.name}</b>
                    <small>{hausName(h.stufe)}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <DorfOrte
          onHaus={typeof ich === 'number' ? sprung('[data-ich]') : undefined}
          onSchmiede={orte ? sprung('[data-ort="schmiede"]') : undefined}
          onQuest={orte ? sprung('[data-ort="quest"]') : undefined}
          onBesuchen={nachbarn.length > 0 ? () => setListe((l) => !l) : undefined}
          liste={liste}
        />
      </div>
    </div>,
    document.body,
  );
}
