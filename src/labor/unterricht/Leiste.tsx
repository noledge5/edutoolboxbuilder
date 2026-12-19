// Labor Unterricht: the tools, in two forms to choose from: "Schwebend", a compact bar floating over the page, and
// "Seitenleiste", a rail at the left edge (away from the writing hand) with names under the signs. At most eight
// controls are visible, because the beamer shows everything; colour and width open from the chosen pen itself.
import { useEffect, useRef, useState } from 'react';
import { Eraser, Highlighter, Laser, LayoutGrid, MoveHorizontal, PanelLeft, PenLine, Redo2, Type, Undo2, type LucideIcon } from 'lucide-react';
import { Icon } from '../../icons';
import { MARKER_FARBEN, STIFT_BREITEN, STIFT_FARBEN, farbWert, type Werkzeug } from './tinte';
import type { StiftEinstellung } from './Flaeche';

interface Props {
  art: 'schwebend' | 'seitenleiste';
  anordnung: 'reihe' | 'buehne';
  stift: StiftEinstellung;
  onStift(s: Partial<StiftEinstellung>): void;
  kannZurueck: boolean;
  kannVor: boolean;
  onZurueck(): void;
  onVor(): void;
  onEinpassen(): void;
  seitenOffen: boolean;
  onSeiten(): void;
}

/** The laser's red (as drawn in zeichnen.ts), shown under its sign like the pens' colours. */
const LASER_ROT = 'rgb(230, 20, 20)';

const WERKZEUGE: { v: Werkzeug; l: string; icon: LucideIcon; kurz: string }[] = [
  { v: 'stift', l: 'Stift', kurz: 'Stift', icon: PenLine },
  { v: 'marker', l: 'Marker', kurz: 'Marker', icon: Highlighter },
  { v: 'radierer', l: 'Radierer', kurz: 'Radierer', icon: Eraser },
  { v: 'text', l: 'Text tippen', kurz: 'Text', icon: Type },
  { v: 'laser', l: 'Laserpointer', kurz: 'Laser', icon: Laser },
];

export function Leiste(p: Props) {
  const [wahl, setWahl] = useState<'stift' | 'marker' | null>(null);
  const [anker, setAnker] = useState<{ x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const rail = p.art === 'seitenleiste';

  // the choice closes on a tap elsewhere and with Esc
  useEffect(() => {
    if (!wahl) return;
    const weg = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setWahl(null);
    };
    const taste = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // only the choice closes, not also a task brought near
      e.stopPropagation();
      setWahl(null);
    };
    document.addEventListener('pointerdown', weg, true);
    document.addEventListener('keydown', taste);
    return () => {
      document.removeEventListener('pointerdown', weg, true);
      document.removeEventListener('keydown', taste);
    };
  }, [wahl]);

  const werkzeug = (v: Werkzeug, el: HTMLElement) => {
    if (p.stift.werkzeug === v && (v === 'stift' || v === 'marker')) {
      // the choice opens beside the pen (fixed, so the rail's scrolling cannot cut it off)
      const r = el.getBoundingClientRect();
      setAnker(rail ? { x: r.right + 10, y: r.top } : { x: r.left, y: r.bottom + 10 });
      setWahl(wahl === v ? null : v);
    } else {
      setWahl(null);
      p.onStift({ werkzeug: v });
    }
  };

  const knopf = (o: { key: string; l: string; kurz: string; icon: LucideIcon; an?: boolean; offen?: boolean; aus?: boolean; onClick(el: HTMLElement): void; farbe?: string; mehr?: boolean; gedrueckt?: boolean }) => (
    <button
      key={o.key}
      type="button"
      className={'ul-werkzeug' + (o.an ? ' is-an' : '') + (o.offen ? ' is-offen' : '')}
      aria-label={o.l}
      title={o.l}
      aria-pressed={o.gedrueckt}
      aria-haspopup={o.mehr ? 'true' : undefined}
      aria-expanded={o.mehr ? wahl === o.key : undefined}
      disabled={o.aus}
      onClick={(e) => o.onClick(e.currentTarget)}
      data-werkzeug={o.key}
    >
      <span className="ul-werkzeug-zeichen">
        <Icon icon={o.icon} size={22} />
        {o.farbe && <span className="ul-farbstrich" style={{ background: o.farbe }} aria-hidden="true" />}
      </span>
      {rail && <span className="ul-werkzeug-name">{o.kurz}</span>}
    </button>
  );

  const farben = wahl === 'marker' ? MARKER_FARBEN : STIFT_FARBEN;
  const farbeJetzt = wahl === 'marker' ? p.stift.markerFarbe : p.stift.stiftFarbe;

  return (
    <div ref={box} className={`ul-leiste is-${p.art}`} role="toolbar" aria-label="Werkzeuge" aria-orientation={rail ? 'vertical' : 'horizontal'}>
      <div className="ul-gruppe">
        {WERKZEUGE.map((w) =>
          knopf({
            key: w.v,
            l: w.l,
            kurz: w.kurz,
            icon: w.icon,
            an: p.stift.werkzeug === w.v,
            gedrueckt: p.stift.werkzeug === w.v,
            mehr: w.v === 'stift' || w.v === 'marker',
            farbe: w.v === 'stift' ? farbWert('stift', p.stift.stiftFarbe) : w.v === 'marker' ? farbWert('marker', p.stift.markerFarbe) : w.v === 'laser' ? LASER_ROT : undefined,
            onClick: (el) => werkzeug(w.v, el),
          }),
        )}
      </div>
      <div className="ul-gruppe">
        {knopf({ key: 'zurueck', l: 'Rückgängig', kurz: 'Rückgängig', icon: Undo2, aus: !p.kannZurueck, onClick: () => p.onZurueck() })}
        {knopf({ key: 'vor', l: 'Wiederholen', kurz: 'Wiederholen', icon: Redo2, aus: !p.kannVor, onClick: () => p.onVor() })}
      </div>
      <div className="ul-gruppe is-ende">
        {knopf({ key: 'einpassen', l: 'Breite einpassen', kurz: 'Einpassen', icon: MoveHorizontal, onClick: () => p.onEinpassen() })}
        {knopf({
          key: 'seiten',
          l: p.anordnung === 'reihe' ? 'Seiten' : 'Übersicht',
          kurz: p.anordnung === 'reihe' ? 'Seiten' : 'Übersicht',
          icon: p.anordnung === 'reihe' ? PanelLeft : LayoutGrid,
          offen: p.seitenOffen,
          gedrueckt: p.seitenOffen,
          onClick: () => p.onSeiten(),
        })}
      </div>
      {wahl && (
        <div className={`ul-wahl is-${wahl}`} role="group" aria-label={wahl === 'marker' ? 'Marker' : 'Stift'} style={anker ? { left: anker.x, top: anker.y } : undefined}>
          <div className="ul-wahl-reihe" role="radiogroup" aria-label="Farbe">
            {farben.map((f) => (
              <button
                key={f.v}
                type="button"
                role="radio"
                aria-checked={f.v === farbeJetzt}
                aria-label={f.l}
                title={f.l}
                className={'ul-farbe' + (f.v === farbeJetzt ? ' is-an' : '')}
                onClick={() => {
                  p.onStift(wahl === 'marker' ? { markerFarbe: f.v } : { stiftFarbe: f.v });
                  setWahl(null);
                }}
              >
                <span style={{ background: f.wert }} />
              </button>
            ))}
          </div>
          {wahl === 'stift' && (
            <div className="ul-wahl-reihe" role="radiogroup" aria-label="Breite">
              {STIFT_BREITEN.map((b) => (
                <button
                  key={b.v}
                  type="button"
                  role="radio"
                  aria-checked={b.v === p.stift.stiftBreite}
                  aria-label={b.l}
                  title={b.l}
                  className={'ul-breite' + (b.v === p.stift.stiftBreite ? ' is-an' : '')}
                  onClick={() => {
                    p.onStift({ stiftBreite: b.v });
                    setWahl(null);
                  }}
                >
                  <span style={{ height: Math.round(b.wert * 1.1), background: farbWert('stift', p.stift.stiftFarbe) }} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
