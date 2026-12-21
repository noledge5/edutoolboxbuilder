// Labor Unterricht, stage 5: the text boxes of one page (textfelder.ts). In the text tool each box is a real field
// (keyboard, hardware keyboard, Scribble) with a small bar above it while it has the focus: a handle to move it, its
// size, and delete (two taps). With the other tools the text only shows, and the pencil writes ink over it. The boxes
// lie in the page in page units times the page's scale, so they move and zoom with it.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type SyntheticEvent } from 'react';
import { ALargeSmall, GripVertical, Trash2 } from 'lucide-react';
import { Icon } from '../../icons';
import { naechsteStufe, STUFEN, stufePx, type Stufe, type Textfeld } from './textfelder';
import { FELDER_EREIGNIS, springe } from './Felder';
import { farbWert } from './tinte';

interface Props {
  seite: string;
  felder: Textfeld[] | undefined;
  tippen: boolean;
  /** Page units to CSS pixels in the page as laid out. */
  massstab: number;
  /** The page's size in page units: boxes stay on it. */
  b: number;
  h: number;
  korrektur?: boolean;
  onAendern(seite: string, id: string, teil: Partial<Omit<Textfeld, 'id'>>): void;
  onWeg(seite: string, id: string): void;
  /** The size chosen for a box becomes the one for new boxes. */
  onStufe(s: Stufe): void;
}

/** Keeps the focus in the box while a button of its bar is pressed. */
const halten = (e: SyntheticEvent) => e.preventDefault();

/** A zero-width space: an empty last line still counts for the size. */
const LEER = String.fromCharCode(0x200b);

function taste(e: KeyboardEvent<HTMLTextAreaElement>) {
  if (e.nativeEvent.isComposing) return;
  const el = e.currentTarget;
  if (e.key === 'Tab') {
    e.preventDefault();
    springe(el, e.shiftKey ? -1 : 1);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    el.blur();
  }
}

function Box({ f, p }: { f: Textfeld; p: Props }) {
  const [fokus, setFokus] = useState(false);
  const [loeschen, setLoeschen] = useState(false);
  /** While the handle is dragged: where the box is, before it is kept. */
  const [zug, setZug] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ id: number; cx: number; cy: number; x: number; y: number; s: number } | null>(null);
  /** Where the dragged box is now (the state may lag a move behind when the pointer lifts). */
  const jetzt = useRef<{ x: number; y: number } | null>(null);
  /** The bar below the box (near the top of the view) or to the right (near the right edge). */
  const [lage, setLage] = useState({ unten: false, rechts: false });
  const kasten = useRef<HTMLDivElement>(null);
  const aktuell = useRef({ f, p });
  aktuell.current = { f, p };
  const px = stufePx(f.stufe);
  const x = zug?.x ?? f.x;
  const y = zug?.y ?? f.y;
  const m = p.massstab;

  useEffect(() => {
    if (!fokus) setLoeschen(false);
  }, [fokus]);

  // a field came or went (the input bar looks again, and lets go of a box deleted while it had the focus); a box that
  // goes away empty (its page out of view) is taken away
  useEffect(() => {
    window.dispatchEvent(new Event(FELDER_EREIGNIS));
    return () => {
      window.dispatchEvent(new Event(FELDER_EREIGNIS));
      // only when it is really gone (React's strict mode takes a new box away and puts it back at once)
      window.setTimeout(() => {
        const { f: fj, p: pj } = aktuell.current;
        if (!fj.text.trim() && !document.querySelector(`.ul-textfeld[data-frei="${fj.id}"]`)) pj.onWeg(pj.seite, fj.id);
      }, 0);
    };
  }, []);

  /** Where the bar goes: above the box, unless that is under the bar of tools or past the right edge. */
  const leisteLegen = () => {
    const r = kasten.current?.getBoundingClientRect();
    const v = kasten.current?.closest('.ul-flaeche')?.getBoundingClientRect();
    if (!r || !v) return;
    setLage({ unten: r.top - v.top < 130, rechts: r.left + 240 > v.right });
  };

  const griffRunter = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const seite = e.currentTarget.closest('.ul-seite');
    // CSS pixels on the screen per page unit, with the camera's zoom
    const s = seite ? seite.getBoundingClientRect().width / p.b : m;
    start.current = { id: e.pointerId, cx: e.clientX, cy: e.clientY, x: f.x, y: f.y, s: s || 1 };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // synthetic pointers: their moves still come
    }
  };
  const griffWeiter = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const st = start.current;
    if (!st || st.id !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const nx = Math.min(Math.max(0, st.x + (e.clientX - st.cx) / st.s), Math.max(0, p.b - px * 2.4));
    const ny = Math.min(Math.max(0, st.y + (e.clientY - st.cy) / st.s), Math.max(0, p.h - px * 1.3));
    jetzt.current = { x: nx, y: ny };
    setZug(jetzt.current);
  };
  const griffHoch = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const st = start.current;
    if (!st || st.id !== e.pointerId) return;
    e.stopPropagation();
    start.current = null;
    const z = jetzt.current;
    jetzt.current = null;
    if (z) p.onAendern(p.seite, f.id, { x: Math.round(z.x * 10) / 10, y: Math.round(z.y * 10) / 10 });
    setZug(null);
    requestAnimationFrame(leisteLegen);
  };

  const stil = { left: x * m, top: y * m, fontSize: px * m, maxWidth: Math.max(px * 2.4, p.b - x) * m, ...(f.farbe ? { '--ul-getippt': farbWert('stift', f.farbe) } : {}) } as CSSProperties;
  const kurz = f.text.trim().replace(/\s+/g, ' ');
  const label = kurz ? `Textfeld: ${kurz.length > 30 ? kurz.slice(0, 30) + '…' : kurz}` : 'Neues Textfeld';
  const name = (STUFEN.find((s) => s.v === f.stufe) ?? STUFEN[1]).l;
  if (!p.tippen) {
    if (!f.text.trim()) return null;
    return (
      <div className={`ul-textfeld is-${f.stufe}`} style={stil} data-frei={f.id}>
        <div className="ul-getippt is-frei">{f.text}</div>
      </div>
    );
  }
  return (
    <div
      ref={kasten}
      className={`ul-textfeld is-${f.stufe}` + (fokus ? ' is-fokus' : '') + (zug ? ' is-zieht' : '') + (f.text ? '' : ' is-leer')}
      style={stil}
      data-frei={f.id}
    >
      {/* the text again, invisible: it gives the box its size, the field fills it */}
      <div className="ul-textfeld-mass" aria-hidden="true">
        {f.text + LEER}
      </div>
      <textarea
        className="ul-eingabe is-frei"
        value={f.text}
        rows={1}
        aria-label={label}
        data-seite={p.seite}
        data-frei={f.id}
        spellCheck={p.korrektur}
        autoComplete="off"
        autoCapitalize={p.korrektur ? 'sentences' : 'off'}
        autoCorrect={p.korrektur ? 'on' : 'off'}
        enterKeyHint="enter"
        onKeyDown={taste}
        onFocus={() => {
          setFokus(true);
          leisteLegen();
        }}
        onBlur={(e) => {
          setFokus(false);
          // left empty: the box goes
          if (!e.currentTarget.value.trim()) p.onWeg(p.seite, f.id);
        }}
        onChange={(e) => p.onAendern(p.seite, f.id, { text: e.target.value })}
      />
      {fokus && (
        <div className={'ul-textfeld-leiste' + (lage.unten ? ' is-unten' : '') + (lage.rechts ? ' is-rechts' : '')} role="toolbar" aria-label="Textfeld bearbeiten">
          <button
            type="button"
            className="ul-textfeld-knopf is-griff"
            aria-label="Textfeld verschieben"
            title="Verschieben: ziehen"
            onMouseDown={halten}
            onPointerDown={griffRunter}
            onPointerMove={griffWeiter}
            onPointerUp={griffHoch}
            onPointerCancel={griffHoch}
          >
            <Icon icon={GripVertical} size={18} />
          </button>
          <button
            type="button"
            className="ul-textfeld-knopf is-stufe"
            aria-label={`Größe: ${name}`}
            title="Größe wechseln"
            onPointerDown={halten}
            onMouseDown={halten}
            onClick={() => {
              const s = naechsteStufe(f.stufe);
              p.onAendern(p.seite, f.id, { stufe: s });
              p.onStufe(s);
            }}
          >
            <Icon icon={ALargeSmall} size={18} />
            <span>{name}</span>
          </button>
          <button
            type="button"
            className={'ul-textfeld-knopf is-weg' + (loeschen ? ' is-sicher' : '')}
            aria-label={loeschen ? 'Wirklich löschen?' : 'Textfeld löschen'}
            onPointerDown={halten}
            onMouseDown={halten}
            onClick={() => {
              if (!loeschen) return setLoeschen(true);
              p.onWeg(p.seite, f.id);
            }}
          >
            <Icon icon={Trash2} size={18} />
            {loeschen && <span>Löschen?</span>}
          </button>
        </div>
      )}
    </div>
  );
}

export function TextfeldEbene(p: Props) {
  if (!p.felder?.length) return null;
  return (
    <>
      {p.felder.map((f) => (
        <Box key={f.id} f={f} p={p} />
      ))}
    </>
  );
}
