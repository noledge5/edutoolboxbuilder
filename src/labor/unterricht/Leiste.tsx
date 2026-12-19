// Labor Unterricht: the tools, in two forms to choose from: "Schwebend", a compact bar floating over the page, and
// "Seitenleiste", a rail at the left edge (away from the writing hand) with names under the signs. At most eight
// controls are visible, because the beamer shows everything (Leitentscheidung 6); what does not fit goes into menus
// (the teacher's word, 19.12.). Pen, marker and eraser stay in the bar; text, laser and tape share one place, in two
// forms to choose from ("Werkzeuge"): it shows the tool chosen last, or a "Mehr" button. Colour, width, smoothing and
// shapes open from the chosen pen itself, the tape's colour and width from its place.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Ellipsis, Eraser, Highlighter, Laser, LayoutGrid, MoveHorizontal, PanelLeft, PenLine, Redo2, Type, Undo2, createLucideIcon, type LucideIcon } from 'lucide-react';
import { Icon } from '../../icons';
import { useVariante } from './useVariante';
import { BAND_BREITEN, BAND_FARBEN, eigeneFarbe, GLAETTUNGEN, MARKER_FARBEN, STIFT_BREITEN, STIFT_FARBEN, farbWert, type Werkzeug } from './tinte';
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
  /** A menu or a pen's choice opened (for the report). */
  onMenue?(): void;
}

/** The laser's red (as drawn in zeichnen.ts), shown under its sign like the pens' colours. */
const LASER_ROT = 'rgb(230, 20, 20)';

/** A strip of tape with torn ends, drawn like Lucide's signs. */
export const Klebeband = createLucideIcon('klebeband', [
  ['path', { d: 'M8.5 20.5 20.5 8.5l-.7-2.3L18 6l-.2-1.8-2.3-.7-12 12 .7 2.3L6 18l.2 1.8z', key: 'band' }],
  ['path', { d: 'm9.5 14.5 5-5', key: 'streifen' }],
]);

type ImMenue = StiftEinstellung['zuletzt'];

interface WerkzeugInfo {
  v: Werkzeug;
  l: string;
  kurz: string;
  icon: LucideIcon;
}

const HAUPT: WerkzeugInfo[] = [
  { v: 'stift', l: 'Stift', kurz: 'Stift', icon: PenLine },
  { v: 'marker', l: 'Marker', kurz: 'Marker', icon: Highlighter },
  { v: 'radierer', l: 'Radierer', kurz: 'Radierer', icon: Eraser },
];

const MENUE: (WerkzeugInfo & { v: ImMenue; text: string })[] = [
  { v: 'text', l: 'Text tippen', kurz: 'Text', icon: Type, text: 'In Lücken, Zellen und Linien' },
  { v: 'laser', l: 'Laserpointer', kurz: 'Laser', icon: Laser, text: 'Zeigen, ohne zu schreiben' },
  { v: 'band', l: 'Abdeckband', kurz: 'Band', icon: Klebeband, text: 'Verdecken, antippen deckt auf' },
];

const imMenue = (v: Werkzeug): v is ImMenue => MENUE.some((m) => m.v === v);

type Offen = 'stift' | 'marker' | 'menue';

export function Leiste(p: Props) {
  const [offen, setOffen] = useState<Offen | null>(null);
  const [anker, setAnker] = useState<{ x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const rail = p.art === 'seitenleiste';
  const form = useVariante('werkzeuge') === 'mehr' ? 'mehr' : 'zuletzt';

  // a choice closes on a tap elsewhere and with Esc
  useEffect(() => {
    if (!offen) return;
    const weg = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOffen(null);
    };
    const taste = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // only the choice closes, not also a task brought near
      e.stopPropagation();
      setOffen(null);
    };
    document.addEventListener('pointerdown', weg, true);
    document.addEventListener('keydown', taste);
    return () => {
      document.removeEventListener('pointerdown', weg, true);
      document.removeEventListener('keydown', taste);
    };
  }, [offen]);

  // a choice stays on the screen: up or left when it would run past the edge
  useLayoutEffect(() => {
    const el = pop.current;
    if (!el || !anker) return;
    el.style.left = `${anker.x}px`;
    el.style.top = `${anker.y}px`;
    const r = el.getBoundingClientRect();
    const sicht = window.visualViewport;
    const h = sicht?.height ?? window.innerHeight;
    const b = sicht?.width ?? window.innerWidth;
    if (r.bottom > h - 8) el.style.top = `${Math.max(8, h - 8 - r.height)}px`;
    if (r.right > b - 8) el.style.left = `${Math.max(8, b - 8 - r.width)}px`;
  }, [offen, anker, p.stift.werkzeug]);

  const oeffnen = (was: Offen, el: HTMLElement) => {
    if (offen === was) {
      setOffen(null);
      return;
    }
    // beside the button (fixed, so the rail's scrolling cannot cut it off)
    const r = el.getBoundingClientRect();
    setAnker(rail ? { x: r.right + 10, y: r.top } : { x: r.left, y: r.bottom + 10 });
    setOffen(was);
    p.onMenue?.();
  };

  const waehle = (v: Werkzeug, el: HTMLElement) => {
    if (p.stift.werkzeug === v && (v === 'stift' || v === 'marker')) {
      oeffnen(v, el);
      return;
    }
    setOffen(null);
    p.onStift(imMenue(v) ? { werkzeug: v, zuletzt: v } : { werkzeug: v });
  };

  const knopf = (o: { key: string; l: string; kurz: string; icon: LucideIcon; an?: boolean; offen?: boolean; aus?: boolean; onClick(el: HTMLElement): void; farbe?: string; menue?: boolean; gedrueckt?: boolean; mehr?: boolean }) => (
    <button
      key={o.key}
      type="button"
      className={'ul-werkzeug' + (o.an ? ' is-an' : '') + (o.offen ? ' is-offen' : '') + (o.mehr ? ' hat-mehr' : '')}
      aria-label={o.l}
      title={o.l}
      aria-pressed={o.gedrueckt}
      aria-haspopup={o.menue ? 'true' : undefined}
      aria-expanded={o.menue ? offen === (o.key === 'platz' ? 'menue' : o.key) : undefined}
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

  // the place of text, laser and tape
  const imPlatz = imMenue(p.stift.werkzeug) ? MENUE.find((m) => m.v === p.stift.werkzeug)! : null;
  const letztes = MENUE.find((m) => m.v === p.stift.zuletzt) ?? MENUE[0];
  const zeigt = imPlatz ?? (form === 'zuletzt' ? letztes : null);
  const strichFarbe = (v: Werkzeug) =>
    v === 'stift' ? farbWert('stift', p.stift.stiftFarbe) : v === 'marker' ? farbWert('marker', p.stift.markerFarbe) : v === 'laser' ? LASER_ROT : v === 'band' ? farbWert('band', p.stift.bandFarbe) : undefined;
  const platz = knopf({
    key: 'platz',
    l: zeigt ? (imPlatz ? `${zeigt.l} (weitere Werkzeuge)` : zeigt.l) : 'Mehr Werkzeuge',
    kurz: zeigt ? zeigt.kurz : 'Mehr',
    icon: zeigt ? zeigt.icon : Ellipsis,
    an: !!imPlatz,
    gedrueckt: !!imPlatz,
    menue: true,
    mehr: true,
    farbe: zeigt ? strichFarbe(zeigt.v) : undefined,
    onClick: (el) => {
      // the tool in the place is chosen with one tap; tapped again (or "Mehr") the menu opens
      if (zeigt && !imPlatz) {
        setOffen(null);
        p.onStift({ werkzeug: zeigt.v, zuletzt: zeigt.v });
      } else oeffnen('menue', el);
    },
  });

  return (
    <div ref={box} className={`ul-leiste is-${p.art}`} role="toolbar" aria-label="Werkzeuge" aria-orientation={rail ? 'vertical' : 'horizontal'} data-werkzeuge={form}>
      <div className="ul-gruppe">
        {HAUPT.map((w) =>
          knopf({
            key: w.v,
            l: w.l,
            kurz: w.kurz,
            icon: w.icon,
            an: p.stift.werkzeug === w.v,
            gedrueckt: p.stift.werkzeug === w.v,
            menue: w.v === 'stift' || w.v === 'marker',
            farbe: strichFarbe(w.v),
            onClick: (el) => waehle(w.v, el),
          }),
        )}
        {platz}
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
      {offen && (
        <div ref={pop} className={`ul-wahl is-${offen}`} role="group" aria-label={offen === 'menue' ? 'Weitere Werkzeuge' : offen === 'marker' ? 'Marker' : 'Stift'} style={anker ? { left: anker.x, top: anker.y } : undefined}>
          {offen === 'menue' ? <Menue p={p} schliessen={() => setOffen(null)} /> : <StiftWahl p={p} art={offen} />}
        </div>
      )}
    </div>
  );
}

function Abschnitt({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div className="ul-wahl-abschnitt">
      <div className="ul-wahl-titel">{titel}</div>
      {children}
    </div>
  );
}

/** A row of options, one of them chosen. */
function Auswahl<T extends string>({ name, optionen, jetzt, onWahl, klasse = 'ul-segment' }: { name: string; optionen: { v: T; l: string; inhalt?: ReactNode }[]; jetzt: string; onWahl(v: T): void; klasse?: string }) {
  return (
    <div className={klasse} role="radiogroup" aria-label={name}>
      {optionen.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={o.v === jetzt} aria-label={o.inhalt ? o.l : undefined} title={o.l} className={(klasse === 'ul-segment' ? 'ul-segment-knopf' : 'ul-breite') + (o.v === jetzt ? ' is-an' : '')} onClick={() => onWahl(o.v)}>
          {o.inhalt ?? o.l}
        </button>
      ))}
    </div>
  );
}

function Farben({ name, farben, jetzt, onWahl, eigene }: { name: string; farben: { v: string; l: string; wert: string }[]; jetzt: string; onWahl(v: string): void; eigene?: boolean }) {
  const istEigen = eigeneFarbe(jetzt);
  return (
    <div className="ul-farben" role="radiogroup" aria-label={name}>
      {farben.map((f) => (
        <button key={f.v} type="button" role="radio" aria-checked={f.v === jetzt} aria-label={f.l} title={f.l} className={'ul-farbe' + (f.v === jetzt ? ' is-an' : '')} onClick={() => onWahl(f.v)}>
          <span style={{ background: f.wert }} />
        </button>
      ))}
      {eigene && (
        // the system's colour picker, under a swatch of every colour (or the colour of its own once chosen)
        <label className={'ul-farbe is-eigen' + (istEigen ? ' is-an' : '')} title="Eigene Farbe">
          <span style={istEigen ? { background: jetzt } : undefined} />
          <input type="color" aria-label="Eigene Farbe" value={istEigen ? jetzt : '#2a63c8'} onChange={(e) => onWahl(e.target.value.toLowerCase())} />
        </label>
      )}
    </div>
  );
}

/** Colour, width, smoothing and shapes of the pen or the marker. */
function StiftWahl({ p, art }: { p: Props; art: 'stift' | 'marker' }) {
  const s = p.stift;
  return (
    <>
      <Abschnitt titel="Farbe">
        {art === 'stift' ? (
          <Farben name="Farbe" farben={STIFT_FARBEN} jetzt={s.stiftFarbe} onWahl={(v) => p.onStift({ stiftFarbe: v })} eigene />
        ) : (
          <Farben name="Farbe" farben={MARKER_FARBEN} jetzt={s.markerFarbe} onWahl={(v) => p.onStift({ markerFarbe: v })} />
        )}
      </Abschnitt>
      {art === 'stift' && (
        <Abschnitt titel="Breite">
          <Auswahl
            name="Breite"
            klasse="ul-breiten"
            optionen={STIFT_BREITEN.map((b) => ({ v: b.v, l: b.l, inhalt: <span style={{ height: Math.round(b.wert * 1.1), background: farbWert('stift', s.stiftFarbe) }} /> }))}
            jetzt={s.stiftBreite}
            onWahl={(v) => p.onStift({ stiftBreite: v })}
          />
        </Abschnitt>
      )}
      <Abschnitt titel="Glättung">
        <Auswahl name="Glättung" optionen={GLAETTUNGEN} jetzt={s.glaettung} onWahl={(v) => p.onStift({ glaettung: v })} />
      </Abschnitt>
      <button type="button" role="switch" aria-checked={s.formen} className="ul-schalter-zeile" onClick={() => p.onStift({ formen: !s.formen })}>
        <span>
          <b>Formen gerade ziehen</b>
          <small>Am Ende den Stift kurz halten</small>
        </span>
        <span className="ul-kippe" aria-hidden="true" />
      </button>
    </>
  );
}

/** Text, laser and tape; with the tape chosen, its colour and width. */
function Menue({ p, schliessen }: { p: Props; schliessen(): void }) {
  const s = p.stift;
  return (
    <>
      <div className="ul-menue-liste" role="radiogroup" aria-label="Werkzeug">
        {MENUE.map((m) => (
          <button
            key={m.v}
            type="button"
            role="radio"
            aria-checked={s.werkzeug === m.v}
            className={'ul-menue-eintrag' + (s.werkzeug === m.v ? ' is-an' : '')}
            data-werkzeug={m.v}
            onClick={() => {
              p.onStift({ werkzeug: m.v, zuletzt: m.v });
              // the tape's colour and width show at once; the others need nothing more
              if (m.v !== 'band') schliessen();
            }}
          >
            <Icon icon={m.icon} size={22} />
            <span>
              <b>{m.l}</b>
              <small>{m.text}</small>
            </span>
            {s.werkzeug === m.v && <Icon icon={Check} size={18} />}
          </button>
        ))}
      </div>
      {s.werkzeug === 'band' && (
        <>
          <Abschnitt titel="Farbe des Bands">
            <Farben name="Farbe des Bands" farben={BAND_FARBEN} jetzt={s.bandFarbe} onWahl={(v) => p.onStift({ bandFarbe: v })} />
          </Abschnitt>
          <Abschnitt titel="Breite des Bands">
            <Auswahl name="Breite des Bands" optionen={BAND_BREITEN} jetzt={s.bandBreite} onWahl={(v) => p.onStift({ bandBreite: v })} />
          </Abschnitt>
        </>
      )}
    </>
  );
}
