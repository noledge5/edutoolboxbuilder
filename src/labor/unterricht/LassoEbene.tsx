// Labor Unterricht, stage 7: what the lasso took on one page (lasso.ts). A dashed frame lies round it: dragging inside
// moves everything together (finger, pencil or mouse), the corner at the bottom right scales it about the top left.
// While it moves, the pictures and text boxes are only shifted with CSS (no render per move) and the page's strokes are
// drawn moved by the surface (onLive); when the pointer lifts, the change is kept (onWandel). A bar above it: colour,
// copy, cut, duplicate, delete (two taps). Never the hand: a contact as large as a palm goes to the page, and the
// pencil coming down while a finger moves the selection puts it back.
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type SyntheticEvent } from 'react';
import { Copy, CopyPlus, Palette, Scissors, Trash2 } from 'lucide-react';
import { Icon } from '../../icons';
import { umriss as bildUmriss, type Bild } from './bilder';
import type { Rechteck } from './geometrie';
import { eckWandel, rahmenGewandelt, rahmenUm, wandelX, wandelY, type Auswahl, type Wandel } from './lasso';
import { Deckel } from './Deckel';
import { HANDBALLEN_GROESSE } from './schiedsrichter';
import { farbWert, STIFT_FARBEN, type Strich } from './tinte';
import type { Textfeld } from './textfelder';

/** Whether a press goes to the selection's frame rather than to the page (never the hand). */
export function nimmtLasso(e: PointerEvent): boolean {
  if (e.pointerType === 'touch' && Math.max(e.width || 0, e.height || 0) > HANDBALLEN_GROESSE) return false;
  const ziel = e.target as Element | null;
  return !!ziel?.closest?.('.ul-lasso [data-lasso-griff]');
}

export interface LassoAktionen {
  wandel(seite: string, t: Wandel): void;
  farbe(v: string): void;
  kopieren(): void;
  ausschneiden(): void;
  doppel(): void;
  weg(): void;
}

interface Props {
  seite: string;
  wahl: Auswahl;
  striche: Strich[] | undefined;
  bilder: Bild[] | undefined;
  felder: Textfeld[] | undefined;
  /** Page units to CSS pixels in the page as laid out. */
  massstab: number;
  /** The page's width in page units. */
  b: number;
  aktionen: LassoAktionen;
  /** The change while it is made (null: none any more), for the strokes drawn by the surface. */
  onLive(t: Wandel | null): void;
}

interface Zug {
  art: 'schieben' | 'ecke';
  id: number;
  typ: string;
  x0: number;
  y0: number;
  /** CSS pixels on the screen per page unit. */
  s: number;
  start: Rechteck;
  bewegt: boolean;
}

/** Keeps a press on the bar from reaching the page. */
const halten = (e: SyntheticEvent) => e.preventDefault();
/** Room round the frame (CSS pixels): the frame does not lie on the ink. */
const RAND = 6;

export function LassoEbene(p: Props) {
  const box = useRef<HTMLDivElement>(null);
  const umrissRef = useRef<HTMLDivElement>(null);
  const zug = useRef<Zug | null>(null);
  const jetzt = useRef<Wandel | null>(null);
  const [live, setLive] = useState<Wandel | null>(null);
  const [loeschen, setLoeschen] = useState(false);
  const [farben, setFarben] = useState(false);
  /** The text boxes as laid out (page units): their size comes from their text. */
  const [kaesten, setKaesten] = useState<Record<string, Rechteck>>({});
  const [lage, setLage] = useState<{ art: 'oben' | 'unten' | 'innen'; y: number; dx: number }>({ art: 'oben', y: 0, dx: 0 });
  const aktuell = useRef(p);
  aktuell.current = p;

  const ids = new Set(p.wahl.striche);
  const striche = (p.striche ?? []).filter((s) => ids.has(s.id));
  const bilder = (p.bilder ?? []).filter((b) => p.wahl.bilder.includes(b.id));
  const r0 = rahmenUm(striche, [...bilder.map(bildUmriss), ...p.wahl.textfelder.flatMap((id) => (kaesten[id] ? [kaesten[id]] : []))]);
  const r = r0 && live ? rahmenGewandelt(r0, live) : r0;

  // the text boxes measured where they are laid out (offsets: the CSS shift while moving does not count)
  useLayoutEffect(() => {
    const seite = box.current?.closest('.ul-seite');
    if (!seite) return;
    const neu: Record<string, Rechteck> = {};
    for (const id of p.wahl.textfelder) {
      const el = seite.querySelector<HTMLElement>(`.ul-textfeld[data-frei="${CSS.escape(id)}"]`);
      if (el) neu[id] = { x: el.offsetLeft / p.massstab, y: el.offsetTop / p.massstab, b: el.offsetWidth / p.massstab, h: el.offsetHeight / p.massstab };
    }
    setKaesten((alt) => (JSON.stringify(alt) === JSON.stringify(neu) ? alt : neu));
  });

  // the bar stays in view: above the frame (clear of the bar of tools), else below it, else inside it at the top
  useLayoutEffect(() => {
    const u = umrissRef.current?.getBoundingClientRect();
    const v = umrissRef.current?.closest('.ul-flaeche')?.getBoundingClientRect();
    const leiste = umrissRef.current?.querySelector('.ul-lasso-leiste')?.getBoundingClientRect();
    if (!u || !v) return;
    const hoch = (leiste?.height ?? 50) + 16;
    const art = u.top - v.top >= 96 + hoch ? 'oben' : v.bottom - u.bottom >= hoch + 24 ? 'unten' : 'innen';
    const y = art === 'innen' ? Math.min(Math.max(8, v.top + 100 - u.top), Math.max(8, u.height - hoch)) : 0;
    const halb = (leiste?.width ?? 400) / 2 + 8;
    const mitte = u.left + u.width / 2;
    const dx = Math.min(Math.max(mitte, v.left + halb), v.right - halb) - mitte;
    setLage((alt) => (alt.art === art && Math.abs(alt.y - y) < 1 && Math.abs(alt.dx - dx) < 1 ? alt : { art, y, dx }));
  });

  // another selection: the questions go
  const schluessel = [...p.wahl.striche, ...p.wahl.textfelder, ...p.wahl.bilder].join(',');
  useEffect(() => {
    setLoeschen(false);
    setFarben(false);
  }, [schluessel]);
  useEffect(() => {
    if (!loeschen) return;
    const t = setTimeout(() => setLoeschen(false), 3000);
    return () => clearTimeout(t);
  }, [loeschen]);

  /** Pictures and text boxes shifted with CSS while the selection moves (`translate` and `scale` leave a picture's turn alone). */
  const verschieben = (t: Wandel | null) => {
    const seite = box.current?.closest('.ul-seite');
    if (!seite) return;
    const m = aktuell.current.massstab;
    for (const b of aktuell.current.bilder ?? []) {
      if (!aktuell.current.wahl.bilder.includes(b.id)) continue;
      const el = seite.querySelector<HTMLElement>(`.ul-bild[data-bild="${CSS.escape(b.id)}"]`);
      if (!el) continue;
      const cx = b.x + b.b / 2;
      const cy = b.y + b.h / 2;
      el.style.translate = t ? `${(wandelX(t, cx) - cx) * m}px ${(wandelY(t, cy) - cy) * m}px` : '';
      el.style.scale = t && t.f !== 1 ? String(t.f) : '';
    }
    for (const f of aktuell.current.felder ?? []) {
      if (!aktuell.current.wahl.textfelder.includes(f.id)) continue;
      const el = seite.querySelector<HTMLElement>(`.ul-textfeld[data-frei="${CSS.escape(f.id)}"]`);
      if (!el) continue;
      el.style.transformOrigin = t ? '0 0' : '';
      el.style.translate = t ? `${(wandelX(t, f.x) - f.x) * m}px ${(wandelY(t, f.y) - f.y) * m}px` : '';
      el.style.scale = t && t.f !== 1 ? String(t.f) : '';
    }
  };

  /** The move ends: what it did is kept, or (`behalten` false) everything goes back. */
  const fertig = (behalten: boolean) => {
    const z = zug.current;
    const t = jetzt.current;
    zug.current = null;
    jetzt.current = null;
    verschieben(null);
    setLive(null);
    aktuell.current.onLive(null);
    if (behalten && z && t) aktuell.current.aktionen.wandel(aktuell.current.seite, t);
  };
  const fertigRef = useRef(fertig);
  fertigRef.current = fertig;

  // a pointer that lifts where the frame does not hear it still ends the move; the pencil coming down while a finger
  // moves the selection: that finger was the hand, everything goes back
  useEffect(() => {
    const hoch = (e: PointerEvent) => {
      if (zug.current?.id === e.pointerId) fertigRef.current(e.type === 'pointerup');
    };
    const stift = (e: PointerEvent) => {
      if (e.pointerType === 'pen' && zug.current?.typ === 'touch') fertigRef.current(false);
    };
    window.addEventListener('pointerup', hoch);
    window.addEventListener('pointercancel', hoch);
    window.addEventListener('pointerdown', stift, true);
    return () => {
      window.removeEventListener('pointerup', hoch);
      window.removeEventListener('pointercancel', hoch);
      window.removeEventListener('pointerdown', stift, true);
      // the layer goes in the middle of a move: what was done is kept
      if (zug.current) fertigRef.current(true);
    };
  }, []);

  const runter = (e: ReactPointerEvent<HTMLElement>, art: Zug['art']) => {
    if (!nimmtLasso(e.nativeEvent) || !r0) return;
    e.preventDefault();
    e.stopPropagation();
    if (zug.current) return;
    const seite = e.currentTarget.closest('.ul-seite')?.getBoundingClientRect();
    const s = seite && seite.width ? seite.width / p.b : p.massstab;
    zug.current = { art, id: e.pointerId, typ: e.pointerType, x0: e.clientX, y0: e.clientY, s: s || 1, start: r0, bewegt: art === 'ecke' };
    setLoeschen(false);
    setFarben(false);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // synthetic pointers: their moves still come to this element
    }
  };

  const weiter = (e: ReactPointerEvent<HTMLElement>) => {
    const z = zug.current;
    if (!z || z.id !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const dx = (e.clientX - z.x0) / z.s;
    const dy = (e.clientY - z.y0) / z.s;
    if (!z.bewegt && Math.hypot(e.clientX - z.x0, e.clientY - z.y0) < 3) return;
    z.bewegt = true;
    const t: Wandel = z.art === 'schieben' ? { dx, dy, f: 1, ox: 0, oy: 0 } : eckWandel(z.start, { x: z.start.x + z.start.b + dx, y: z.start.y + z.start.h + dy });
    jetzt.current = t;
    verschieben(t);
    setLive(t);
    p.onLive(t);
  };

  const ende = (e: ReactPointerEvent<HTMLElement>) => {
    if (zug.current?.id !== e.pointerId) return;
    e.stopPropagation();
    fertig(e.type === 'pointerup' || e.type === 'lostpointercapture');
  };
  const griffe = { onPointerMove: weiter, onPointerUp: ende, onPointerCancel: ende, onLostPointerCapture: ende };

  if (!r) return null;
  const m = p.massstab;
  const rahmen = { left: r.x * m - RAND, top: r.y * m - RAND, width: r.b * m + 2 * RAND, height: r.h * m + 2 * RAND };
  const farbe = striche.find((s) => s.art === 'stift')?.farbe;
  const knopf = (klasse: string, icon: typeof Copy, text: string, onClick: () => void, extra: { label?: string; an?: boolean } = {}) => (
    <button type="button" className={`ul-lasso-knopf ${klasse}` + (extra.an ? ' is-an' : '')} aria-label={extra.label ?? text} aria-pressed={klasse === 'is-farbe' ? farben : undefined} onPointerDown={halten} onMouseDown={halten} onClick={onClick}>
      <Icon icon={icon} size={18} />
      <span>{text}</span>
    </button>
  );
  return (
    <div ref={box} className={'ul-lasso' + (live ? ' is-zieht' : '')} data-lasso-seite={p.seite}>
      <div className="ul-lasso-rahmen" data-lasso-griff="" style={rahmen} onPointerDown={(e) => runter(e, 'schieben')} {...griffe}>
        <div className="ul-lasso-ecke" data-lasso-griff="" title="Größer oder kleiner: ziehen" onPointerDown={(e) => runter(e, 'ecke')} {...griffe} />
      </div>
      <Deckel seite={p.seite}>
      <div ref={umrissRef} className="ul-lasso-umriss" style={rahmen}>
        {!live && (
          <div className={`ul-lasso-leiste is-${lage.art}`} role="toolbar" aria-label="Auswahl bearbeiten" style={{ translate: `calc(-50% + ${Math.round(lage.dx)}px) 0`, ...(lage.art === 'innen' ? { top: Math.round(lage.y) } : {}) }}>
            <div className="ul-lasso-knoepfe">
              <button type="button" className={'ul-lasso-knopf is-farbe' + (farben ? ' is-an' : '')} aria-label="Farbe" aria-expanded={farben} onPointerDown={halten} onMouseDown={halten} onClick={() => setFarben((o) => !o)}>
                <Icon icon={Palette} size={18} />
                <span>Farbe</span>
                {farbe && <i className="ul-lasso-punkt" style={{ background: farbWert('stift', farbe) }} aria-hidden="true" />}
              </button>
              {knopf('is-kopieren', Copy, 'Kopieren', () => p.aktionen.kopieren())}
              {knopf('is-ausschneiden', Scissors, 'Ausschneiden', () => p.aktionen.ausschneiden())}
              {knopf('is-doppel', CopyPlus, 'Duplizieren', () => p.aktionen.doppel())}
              {knopf('is-weg' + (loeschen ? ' is-sicher' : ''), Trash2, loeschen ? 'Löschen?' : 'Löschen', () => (loeschen ? p.aktionen.weg() : setLoeschen(true)), { label: loeschen ? 'Wirklich löschen?' : 'Auswahl löschen' })}
            </div>
            {farben && (
              <div className="ul-lasso-farben" role="radiogroup" aria-label="Farbe der Auswahl">
                {STIFT_FARBEN.map((f) => (
                  <button
                    key={f.v}
                    type="button"
                    role="radio"
                    aria-checked={farbe === f.v}
                    aria-label={f.l}
                    title={f.l}
                    data-farbe={f.v}
                    className={'ul-farbe' + (farbe === f.v ? ' is-an' : '')}
                    onPointerDown={halten}
                    onMouseDown={halten}
                    onClick={() => {
                      setFarben(false);
                      p.aktionen.farbe(f.v);
                    }}
                  >
                    <span style={{ background: f.wert }} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      </Deckel>
    </div>
  );
}
