// Labor Unterricht: the tools, in two forms to choose from: "Schwebend", a compact bar floating over the page, and
// "Seitenleiste", a rail at the left edge (away from the writing hand) with names under the signs. Since 21.12. the
// bar may be wider (the teacher's word): "Werkzeuge: Alle in der Leiste" gives every tool its own button; the forms
// of 19.12. stay to compare, where text, laser and tape share one place (the tool chosen last, or "Mehr").
// Every tool has its settings: tapped again when it is in the hand, it opens them, each with a picture of what they
// give: the pens' colour, width, smoothing, stabilisation and shapes; the text's colour, face, style and size; the
// laser's kind, colour, size and trail; the eraser's size, what it takes and "Seite leeren"; all about the tape. The
// picture tool (stage 6) opens its choice at once: a picture from the files, a photo, a photo as a new page, the clipboard.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AlignCenter, AlignLeft, Bold, Camera, ClipboardPaste, LassoSelect, Ellipsis, FileImage, Image as BildIcon, ImagePlus, Eraser, Eye, EyeOff, Highlighter, Italic, Laser, LayoutGrid, MoveHorizontal, PanelLeft, PenLine, Redo2, Trash2, Type, Undo2, createLucideIcon, type LucideIcon } from 'lucide-react';
import { Icon } from '../../icons';
import { useVariante } from './useVariante';
import { BAND_BREITE, BAND_FARBEN, BAND_MUSTER, eigeneFarbe, farbWert, inMm, LASER_FARBEN, LASER_GROESSE, LASER_SPUR, laserFarbe, MARKER_FARBEN, MARKER_SPANNE, RADIERER_GROESSE, STIFT_BREITE, STIFT_FARBEN, TEXT_GROESSE, TEXT_SCHRIFTEN, type Werkzeug } from './tinte';
import { BandVorschau, LaserVorschau, MusterBild, RadiererVorschau, StrichVorschau } from './Vorschau';
import { STUFEN } from './textfelder';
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
  /** The tapes on all pages, shut and open. */
  baender: { zu: number; offen: number };
  onAlleBaender(offen: boolean): void;
  /** The page in view: its short name and how many strokes the eraser's "Seite leeren" would take (as the eraser is set). */
  seite: { name: string; striche: number };
  /** Takes them in one step (undone with Rückgängig). */
  onSeiteLeeren(): void;
  /** A picture from the files, a photo, a photo as a new page, or the clipboard (stage 6). */
  onBild?(art: BildQuelleArt): void;
  /** Something copied with the lasso (stage 7), and putting it on the page in view. */
  ablage?: boolean;
  onEinfuegen?(): void;
}

export type BildQuelleArt = 'datei' | 'foto' | 'seite' | 'ablage';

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
  { v: 'lasso', l: 'Lasso', kurz: 'Lasso', icon: LassoSelect },
];

const MENUE: (WerkzeugInfo & { v: ImMenue; text: string })[] = [
  { v: 'text', l: 'Text tippen', kurz: 'Text', icon: Type, text: 'In Lücken, Zellen und Linien' },
  { v: 'laser', l: 'Laserpointer', kurz: 'Laser', icon: Laser, text: 'Zeigen, ohne zu schreiben' },
  { v: 'band', l: 'Abdeckband', kurz: 'Band', icon: Klebeband, text: 'Verdecken, antippen deckt auf' },
  { v: 'bild', l: 'Bild', kurz: 'Bild', icon: BildIcon, text: 'Bilder und Fotos auf die Seite' },
];

const imMenue = (v: Werkzeug): v is ImMenue => MENUE.some((m) => m.v === v);

type Offen = Werkzeug | 'menue';

const NAMEN: Record<Offen, string> = { stift: 'Stift', marker: 'Marker', radierer: 'Radierer', text: 'Text', laser: 'Laserpointer', band: 'Abdeckband', bild: 'Bild', lasso: 'Lasso', menue: 'Weitere Werkzeuge' };

export function Leiste(p: Props) {
  const [offen, setOffen] = useState<Offen | null>(null);
  const [anker, setAnker] = useState<{ x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const rail = p.art === 'seitenleiste';
  const variante = useVariante('werkzeuge');
  const form = variante === 'mehr' || variante === 'zuletzt' ? variante : 'einzeln';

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

  // a choice stays on the screen: up or left when it would run past the edge, also when it grows (a slider or a
  // switch that comes with an option)
  useLayoutEffect(() => {
    const el = pop.current;
    if (!el || !anker) return;
    const platzieren = () => {
      el.style.left = `${anker.x}px`;
      el.style.top = `${anker.y}px`;
      const r = el.getBoundingClientRect();
      const sicht = window.visualViewport;
      const h = sicht?.height ?? window.innerHeight;
      const b = sicht?.width ?? window.innerWidth;
      if (r.bottom > h - 8) el.style.top = `${Math.max(8, h - 8 - r.height)}px`;
      if (r.right > b - 8) el.style.left = `${Math.max(8, b - 8 - r.width)}px`;
    };
    platzieren();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(platzieren);
    ro.observe(el);
    return () => ro.disconnect();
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
    // every tool in the hand opens its settings when tapped again
    if (p.stift.werkzeug === v) {
      oeffnen(v, el);
      return;
    }
    setOffen(null);
    p.onStift(imMenue(v) ? { werkzeug: v, zuletzt: v } : { werkzeug: v });
    // the picture tool does nothing without a picture: where they come from shows at once
    if (v === 'bild') oeffnen('bild', el);
  };

  const knopf = (o: { key: string; l: string; kurz: string; icon: LucideIcon; an?: boolean; offen?: boolean; aus?: boolean; onClick(el: HTMLElement): void; farbe?: string; dicke?: number; menue?: boolean; gedrueckt?: boolean; mehr?: boolean }) => (
    <button
      key={o.key}
      type="button"
      className={'ul-werkzeug' + (o.an ? ' is-an' : '') + (o.offen ? ' is-offen' : '') + (o.mehr || (o.an && o.menue) ? ' hat-mehr' : '')}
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
        {o.farbe && <span className="ul-farbstrich" style={{ background: o.farbe, ...(o.dicke ? { height: o.dicke } : {}) }} aria-hidden="true" />}
      </span>
      {rail && <span className="ul-werkzeug-name">{o.kurz}</span>}
    </button>
  );

  // a source of pictures chosen: the choice closes (the file picker or the camera comes over it)
  const mitBild: Props = {
    ...p,
    onBild: (art) => {
      setOffen(null);
      p.onBild?.(art);
    },
  };

  // the place of text, laser and tape
  const imPlatz = imMenue(p.stift.werkzeug) ? MENUE.find((m) => m.v === p.stift.werkzeug)! : null;
  const letztes = MENUE.find((m) => m.v === p.stift.zuletzt) ?? MENUE[0];
  const zeigt = imPlatz ?? (form === 'zuletzt' ? letztes : null);
  const strichFarbe = (v: Werkzeug) =>
    v === 'stift'
      ? farbWert('stift', p.stift.stiftFarbe)
      : v === 'marker'
        ? farbWert('marker', p.stift.markerFarbe)
        : v === 'laser'
          ? laserFarbe(p.stift.laserFarbe)
          : v === 'band'
            ? farbWert('band', p.stift.bandFarbe)
            : v === 'text'
              ? farbWert('stift', p.stift.textFarbe)
              : undefined;
  const werkzeugKnopf = (w: WerkzeugInfo) =>
    knopf({
      key: w.v,
      l: w.l,
      kurz: w.kurz,
      icon: w.icon,
      an: p.stift.werkzeug === w.v,
      gedrueckt: p.stift.werkzeug === w.v,
      menue: true,
      farbe: strichFarbe(w.v),
      // the colour bar under the pen shows its width too
      dicke: w.v === 'stift' ? Math.round(2 + (4 * (p.stift.stiftBreite - STIFT_BREITE.min)) / (STIFT_BREITE.max - STIFT_BREITE.min)) : undefined,
      onClick: (el) => waehle(w.v, el),
    });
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
        {HAUPT.map(werkzeugKnopf)}
        {form === 'einzeln' ? MENUE.map(werkzeugKnopf) : platz}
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
        <div ref={pop} className={`ul-wahl is-${offen}`} role="group" aria-label={NAMEN[offen]} style={anker ? { left: anker.x, top: anker.y } : undefined}>
          {offen === 'menue' ? <Menue p={mitBild} /> : <Einstellungen p={mitBild} v={offen} />}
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

/** Inner width of a choice (its width less the padding), for the pictures in it. */
const INNEN = 280;

/** "0,63 mm": a width on the printed sheet. */
const mmText = (einheiten: number) => {
  const mm = inMm(einheiten);
  return `${mm.toLocaleString('de-DE', { maximumFractionDigits: mm < 1 ? 2 : 1, minimumFractionDigits: mm < 1 ? 2 : 1 })} mm`;
};
const prozentText = (v: number) => (v <= 0 ? 'Aus' : `${Math.round(v)} %`);

/**
 * A slider with its name and value above it. `kurve` > 1 gives the low end more room (fine widths), and the value
 * is rounded to `stellen` decimals.
 */
function Regler({ name, wert, min, max, onWert, text, kurve = 1, stellen = 0 }: { name: string; wert: number; min: number; max: number; onWert(v: number): void; text(v: number): string; kurve?: number; stellen?: number }) {
  // 100 steps: an arrow key, VoiceOver or Switch Control moves it one step, and every step changes the value
  const pos = Math.round(100 * Math.pow(Math.min(1, Math.max(0, (wert - min) / (max - min))), 1 / kurve));
  const f = 10 ** stellen;
  return (
    <label className="ul-regler">
      <span className="ul-regler-kopf">
        <span>{name}</span>
        <output>{text(wert)}</output>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={pos}
        aria-label={name}
        aria-valuetext={text(wert)}
        style={{ '--anteil': `${pos}%` } as CSSProperties}
        onChange={(e) => onWert(Math.round((min + (max - min) * Math.pow(Number(e.target.value) / 100, kurve)) * f) / f)}
      />
    </label>
  );
}

function Schalter({ an, titel, text, onWechsel }: { an: boolean; titel: string; text: string; onWechsel(): void }) {
  return (
    <button type="button" role="switch" aria-checked={an} className="ul-schalter-zeile" onClick={onWechsel}>
      <span>
        <b>{titel}</b>
        <small>{text}</small>
      </span>
      <span className="ul-kippe" aria-hidden="true" />
    </button>
  );
}

/** Colour, width, smoothing, stabilisation and shapes of the pen or the marker, with the line they give. */
function StiftWahl({ p, art }: { p: Props; art: 'stift' | 'marker' }) {
  const s = p.stift;
  const stabilArt = useVariante('stabil') === 'nachlauf' ? 'nachlauf' : 'schnur';
  const marker = art === 'marker';
  const farbe = marker ? s.markerFarbe : s.stiftFarbe;
  const breite = marker ? s.markerBreite : s.stiftBreite;
  const glaettung = marker ? s.markerGlaettung : s.glaettung;
  const stabil = marker ? s.markerStabil : s.stabil;
  const sp = marker ? MARKER_SPANNE : STIFT_BREITE;
  return (
    <>
      <StrichVorschau art={art} farbe={farbe} breite={breite} glaettung={glaettung} stabil={stabil} stabilArt={stabilArt} breitePx={INNEN} />
      <Abschnitt titel="Farbe">
        {marker ? (
          <Farben name="Farbe" farben={MARKER_FARBEN} jetzt={s.markerFarbe} onWahl={(v) => p.onStift({ markerFarbe: v })} />
        ) : (
          <Farben name="Farbe" farben={STIFT_FARBEN} jetzt={s.stiftFarbe} onWahl={(v) => p.onStift({ stiftFarbe: v })} eigene />
        )}
      </Abschnitt>
      <div className="ul-wahl-abschnitt ul-regler-gruppe">
        <Regler name="Stärke" wert={breite} min={sp.min} max={sp.max} kurve={2} stellen={3} text={mmText} onWert={(v) => p.onStift(marker ? { markerBreite: v } : { stiftBreite: v })} />
        <Regler name="Glättung" wert={glaettung} min={0} max={100} text={prozentText} onWert={(v) => p.onStift(marker ? { markerGlaettung: v } : { glaettung: v })} />
        <Regler name="Stabilisierung" wert={stabil} min={0} max={100} text={prozentText} onWert={(v) => p.onStift(marker ? { markerStabil: v } : { stabil: v })} />
      </div>
      <Schalter an={s.formen} titel="Formen gerade ziehen" text="Am Ende den Stift kurz halten" onWechsel={() => p.onStift({ formen: !s.formen })} />
    </>
  );
}

/** The settings of a tool. */
function Einstellungen({ p, v }: { p: Props; v: Werkzeug }) {
  if (v === 'stift' || v === 'marker') return <StiftWahl p={p} art={v} />;
  if (v === 'radierer') return <RadiererWahl p={p} />;
  if (v === 'text') return <TextWahl p={p} />;
  if (v === 'laser') return <LaserWahl p={p} />;
  if (v === 'bild') return <BildWahl p={p} />;
  if (v === 'lasso') return <LassoWahl p={p} />;
  return <BandWahl p={p} />;
}

/** Text, laser and tape in one place ("Zuletzt benutzt", "Mehr-Knopf"); below, the settings of the one in the hand. */
function Menue({ p }: { p: Props }) {
  const s = p.stift;
  const gewaehlt = imMenue(s.werkzeug);
  return (
    <>
      <div className={'ul-menue-liste' + (gewaehlt ? ' is-knapp' : '')} role="radiogroup" aria-label="Werkzeug">
        {MENUE.map((m) => (
          <button
            key={m.v}
            type="button"
            role="radio"
            aria-checked={s.werkzeug === m.v}
            className={'ul-menue-eintrag' + (s.werkzeug === m.v ? ' is-an' : '')}
            data-werkzeug={m.v}
            onClick={() => p.onStift({ werkzeug: m.v, zuletzt: m.v })}
          >
            <Icon icon={m.icon} size={22} />
            <span>
              <b>{gewaehlt ? m.kurz : m.l}</b>
              {!gewaehlt && <small>{m.text}</small>}
            </span>
          </button>
        ))}
      </div>
      {gewaehlt && <Einstellungen p={p} v={s.werkzeug} />}
    </>
  );
}

/** A button that is on or off (bold, italic), with a sign. */
function Kippe({ an, name, icon, onWechsel, radio }: { an: boolean; name: string; icon: LucideIcon; onWechsel(): void; radio?: boolean }) {
  return (
    <button type="button" className={'ul-segment-knopf ul-kippknopf' + (an ? ' is-an' : '')} role={radio ? 'radio' : undefined} aria-checked={radio ? an : undefined} aria-pressed={radio ? undefined : an} aria-label={name} title={name} onClick={onWechsel}>
      <Icon icon={icon} size={18} />
    </button>
  );
}

/** How typed text looks: a gap of the sheet with a word in it, then colour, face, style, size and the keyboard. */
function TextWahl({ p }: { p: Props }) {
  const s = p.stift;
  const schrift = TEXT_SCHRIFTEN.find((f) => f.v === s.textSchrift) ?? TEXT_SCHRIFTEN[0];
  const stil: CSSProperties = {
    color: farbWert('stift', s.textFarbe),
    fontFamily: schrift.v === 'blatt' ? undefined : schrift.css,
    fontWeight: s.textFett ? 700 : 500,
    fontStyle: s.textKursiv ? 'italic' : 'normal',
    fontSize: `${(15 * s.textGroesse) / 100}px`,
    textAlign: s.textMitte ? 'center' : 'left',
  };
  return (
    <>
      <div className="ul-vorschau ul-textvorschau" aria-hidden="true">
        <span>Glas B mit</span>
        <span className="ul-textvorschau-luecke">
          <span style={stil}>Folie</span>
        </span>
        <span>abdecken.</span>
      </div>
      <Abschnitt titel="Farbe">
        <Farben name="Farbe des Texts" farben={STIFT_FARBEN} jetzt={s.textFarbe} onWahl={(v) => p.onStift({ textFarbe: v })} eigene />
      </Abschnitt>
      <Abschnitt titel="Schrift">
        <Auswahl
          name="Schrift"
          optionen={TEXT_SCHRIFTEN.map((f) => ({ v: f.v, l: f.l, inhalt: <span style={{ fontFamily: f.v === 'blatt' ? undefined : f.css }}>{f.l}</span> }))}
          jetzt={s.textSchrift}
          onWahl={(v) => p.onStift({ textSchrift: v })}
        />
      </Abschnitt>
      <Abschnitt titel="Stil">
        <div className="ul-segment ul-stilreihe">
          <Kippe an={s.textFett} name="Fett" icon={Bold} onWechsel={() => p.onStift({ textFett: !s.textFett })} />
          <Kippe an={s.textKursiv} name="Kursiv" icon={Italic} onWechsel={() => p.onStift({ textKursiv: !s.textKursiv })} />
          <span className="ul-segment-trenner" aria-hidden="true" />
          <span className="ul-stil-gruppe" role="radiogroup" aria-label="Ausrichtung">
            <Kippe radio an={!s.textMitte} name="Linksbündig" icon={AlignLeft} onWechsel={() => p.onStift({ textMitte: false })} />
            <Kippe radio an={s.textMitte} name="Zentriert" icon={AlignCenter} onWechsel={() => p.onStift({ textMitte: true })} />
          </span>
        </div>
      </Abschnitt>
      <div className="ul-wahl-abschnitt ul-regler-gruppe">
        <Regler name="Größe" wert={s.textGroesse} min={TEXT_GROESSE.min} max={TEXT_GROESSE.max} text={(v) => `${Math.round(v)} %`} onWert={(v) => p.onStift({ textGroesse: Math.round(v / 5) * 5 })} />
      </div>
      <Abschnitt titel="Neue Textfelder">
        <Auswahl name="Größe neuer Textfelder" optionen={STUFEN.map((x) => ({ v: x.v, l: x.l }))} jetzt={s.textfeldStufe} onWahl={(v) => p.onStift({ textfeldStufe: v })} />
      </Abschnitt>
      <p className="ul-wahl-hinweis">Eine freie Stelle antippen: Dort kommt ein Textfeld hin.</p>
      <Schalter an={s.textKorrektur} titel="Autokorrektur" text="Rechtschreibung prüfen und Wörter ergänzen" onWechsel={() => p.onStift({ textKorrektur: !s.textKorrektur })} />
    </>
  );
}

const sekunden = (ms: number) => (ms <= 0 ? 'Aus' : `${(ms / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`);

/** The laser: a dot with a trail or a spotlight, its colour, size and how long the trail stays. */
function LaserWahl({ p }: { p: Props }) {
  const s = p.stift;
  const spot = s.laserArt === 'spot';
  return (
    <>
      <LaserVorschau art={s.laserArt} farbe={s.laserFarbe} groesse={s.laserGroesse} spur={s.laserSpur} breitePx={INNEN} />
      <Abschnitt titel="Art">
        <Auswahl
          name="Art des Lasers"
          optionen={[
            { v: 'punkt', l: 'Punkt mit Spur' },
            { v: 'spot', l: 'Spotlight' },
          ]}
          jetzt={s.laserArt}
          onWahl={(v) => p.onStift({ laserArt: v })}
        />
      </Abschnitt>
      <Abschnitt titel="Farbe">
        <Farben name="Farbe des Lasers" farben={LASER_FARBEN} jetzt={s.laserFarbe} onWahl={(v) => p.onStift({ laserFarbe: v })} />
      </Abschnitt>
      <div className="ul-wahl-abschnitt ul-regler-gruppe">
        <Regler name={spot ? 'Größe des Lichts' : 'Größe'} wert={s.laserGroesse} min={LASER_GROESSE.min} max={LASER_GROESSE.max} text={(v) => `${Math.round((v / LASER_GROESSE.std) * 100)} %`} onWert={(v) => p.onStift({ laserGroesse: Math.round(v * 2) / 2 })} />
        {!spot && <Regler name="Spur" wert={s.laserSpur} min={LASER_SPUR.min} max={LASER_SPUR.max} kurve={1.5} text={sekunden} onWert={(v) => p.onStift({ laserSpur: Math.round(v / 50) * 50 })} />}
      </div>
    </>
  );
}

/** The eraser: its size, what it takes, and clearing the page in view (asked twice; Rückgängig brings it back). */
function RadiererWahl({ p }: { p: Props }) {
  const s = p.stift;
  const [sicher, setSicher] = useState(false);
  const n = p.seite.striche;
  const was = s.radiererNur === 'stift' ? 'Stift' : s.radiererNur === 'marker' ? 'Marker' : null;
  // the question goes away by itself
  useEffect(() => {
    if (!sicher) return;
    const t = setTimeout(() => setSicher(false), 3000);
    return () => clearTimeout(t);
  }, [sicher]);
  return (
    <>
      <RadiererVorschau groesse={s.radiererGroesse} nur={s.radiererNur} breitePx={INNEN} />
      <div className="ul-wahl-abschnitt ul-regler-gruppe">
        <Regler name="Größe" wert={s.radiererGroesse} min={RADIERER_GROESSE.min} max={RADIERER_GROESSE.max} kurve={1.5} text={(v) => `${Math.round(v * 2)} px`} onWert={(v) => p.onStift({ radiererGroesse: Math.round(v) })} />
      </div>
      <Abschnitt titel="Radiert">
        <Auswahl
          name="Was der Radierer nimmt"
          optionen={[
            { v: 'alles', l: 'Alles' },
            { v: 'stift', l: 'Nur Stift' },
            { v: 'marker', l: 'Nur Marker' },
          ]}
          jetzt={s.radiererNur}
          onWahl={(v) => p.onStift({ radiererNur: v })}
        />
      </Abschnitt>
      {s.radiererNur === 'alles' && <Schalter an={s.radiererBaender} titel="Abdeckband mit radieren" text="Geschlossene Bänder gehen mit weg" onWechsel={() => p.onStift({ radiererBaender: !s.radiererBaender })} />}
      <div className="ul-wahl-abschnitt">
        <div className="ul-wahl-titel">Diese Seite</div>
        <button
          type="button"
          className={'ul-knopf-klein ul-knopf-gefahr' + (sicher ? ' is-sicher' : '')}
          disabled={!n}
          onClick={() => {
            if (!sicher) {
              setSicher(true);
              return;
            }
            setSicher(false);
            p.onSeiteLeeren();
          }}
        >
          <Icon icon={Trash2} size={18} />
          {sicher ? `Wirklich ${n} löschen?` : n ? (was ? `${was} auf ${p.seite.name} löschen (${n})` : `${p.seite.name} leeren (${n})`) : was ? `Kein ${was} auf ${p.seite.name}` : `${p.seite.name} ist leer`}
        </button>
        <small className="ul-wahl-hinweis">{s.radiererNur === 'alles' && s.radiererBaender ? 'Abdeckbänder gehen mit. ' : ''}Rückgängig holt alles zurück.</small>
      </div>
    </>
  );
}

/** Where a picture comes from (stage 6); the paste button only where the browser can read the clipboard. */
function BildWahl({ p }: { p: Props }) {
  const ablage = typeof navigator !== 'undefined' && typeof navigator.clipboard?.read === 'function';
  const knopf = (art: BildQuelleArt, icon: LucideIcon, text: string) => (
    <button type="button" className="ul-knopf-klein ul-bild-quelle" data-bild-quelle={art} onClick={() => p.onBild?.(art)}>
      <Icon icon={icon} size={18} />
      {text}
    </button>
  );
  return (
    <>
      <div className="ul-wahl-abschnitt">
        <div className="ul-wahl-titel">Bild einfügen</div>
        <div className="ul-bild-quellen">
          {knopf('datei', FileImage, 'Bild aus Dateien')}
          {knopf('foto', Camera, 'Foto aufnehmen')}
          {ablage && knopf('ablage', ClipboardPaste, 'Aus der Zwischenablage')}
        </div>
      </div>
      <div className="ul-wahl-abschnitt">
        <div className="ul-wahl-titel">Neue Seite</div>
        {knopf('seite', ImagePlus, 'Foto als neue Seite')}
        <small className="ul-wahl-hinweis">Die Schulbuchseite fotografieren und darauf schreiben, wie unter der Dokumentenkamera.</small>
      </div>
      <p className="ul-wahl-hinweis">Bild antippen: ziehen verschiebt, die Ecke macht es größer, der Kreis darüber dreht es. Einfügen geht auch mit ⌘V und durch Hineinziehen.</p>
    </>
  );
}

/** The lasso: paste what was copied; how it works. */
function LassoWahl({ p }: { p: Props }) {
  return (
    <>
      <div className="ul-wahl-abschnitt">
        <div className="ul-wahl-titel">Einfügen</div>
        <button type="button" className="ul-knopf-klein ul-lasso-einfuegen" disabled={!p.ablage} onClick={() => p.onEinfuegen?.()}>
          <Icon icon={ClipboardPaste} size={18} />
          {p.ablage ? 'Einfügen' : 'Noch nichts kopiert'}
        </button>
      </div>
      <p className="ul-wahl-hinweis">Einkreisen, was du verschieben willst: Striche, Textfelder und Bilder. Im Rahmen ziehen verschiebt, die Ecke macht es größer. Darüber: Farbe, Kopieren, Ausschneiden, Duplizieren, Löschen. Tippen daneben lässt los.</p>
    </>
  );
}

/** Everything about the tape. */
function BandWahl({ p }: { p: Props }) {
  const s = p.stift;
  const flaeche = s.bandForm === 'flaeche';
  return (
    <>
      <BandVorschau farbe={s.bandFarbe} breite={s.bandBreite} muster={s.bandMuster} flaeche={flaeche} breitePx={INNEN} />
      <Abschnitt titel="Form">
        <Auswahl
          name="Form des Bands"
          optionen={[
            { v: 'streifen', l: 'Streifen' },
            { v: 'flaeche', l: 'Fläche' },
          ]}
          jetzt={s.bandForm}
          onWahl={(v) => p.onStift({ bandForm: v })}
        />
      </Abschnitt>
      <Abschnitt titel="Farbe">
        <Farben name="Farbe des Bands" farben={BAND_FARBEN} jetzt={s.bandFarbe} onWahl={(v) => p.onStift({ bandFarbe: v })} eigene />
      </Abschnitt>
      <Abschnitt titel="Muster">
        <div className="ul-muster" role="radiogroup" aria-label="Muster des Bands">
          {BAND_MUSTER.map((m) => (
            <button key={m.v} type="button" role="radio" aria-checked={s.bandMuster === m.v} aria-label={m.l} title={m.l} className={'ul-muster-knopf' + (s.bandMuster === m.v ? ' is-an' : '')} onClick={() => p.onStift({ bandMuster: m.v })}>
              <MusterBild farbe={s.bandFarbe} muster={m.v} />
              <span>{m.l}</span>
            </button>
          ))}
        </div>
      </Abschnitt>
      {!flaeche && (
        <>
          <div className="ul-wahl-abschnitt ul-regler-gruppe">
            <Regler name="Breite" wert={s.bandBreite} min={BAND_BREITE.min} max={BAND_BREITE.max} kurve={1.6} stellen={3} text={mmText} onWert={(v) => p.onStift({ bandBreite: v })} />
          </div>
          <Schalter an={s.bandEinrasten} titel="Gerade einrasten" text="Waagerecht, senkrecht und schräg im 45°-Winkel" onWechsel={() => p.onStift({ bandEinrasten: !s.bandEinrasten })} />
        </>
      )}
      {p.baender.zu + p.baender.offen > 0 && (
        <div className="ul-wahl-abschnitt">
          <div className="ul-wahl-titel">Alle Bänder ({p.baender.zu + p.baender.offen})</div>
          <div className="ul-knopf-reihe">
            <button type="button" className="ul-knopf-klein" disabled={!p.baender.zu} onClick={() => p.onAlleBaender(true)}>
              <Icon icon={Eye} size={18} />
              Alle aufdecken
            </button>
            <button type="button" className="ul-knopf-klein" disabled={!p.baender.offen} onClick={() => p.onAlleBaender(false)}>
              <Icon icon={EyeOff} size={18} />
              Alle zudecken
            </button>
          </div>
        </div>
      )}
    </>
  );
}
