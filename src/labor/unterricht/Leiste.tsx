// Labor Unterricht: the tools, in two forms to choose from: "Schwebend", a compact bar floating over the page, and
// "Seitenleiste", a rail at the left edge (away from the writing hand) with names under the signs. At most eight
// controls are visible, because the beamer shows everything (Leitentscheidung 6); what does not fit goes into menus
// (the teacher's word, 19.12.). Pen, marker and eraser stay in the bar; text, laser and tape share one place, in two
// forms to choose from ("Werkzeuge"): it shows the tool chosen last, or a "Mehr" button. Colour, width, smoothing,
// stabilisation and shapes open from the chosen pen itself, with a picture of the line they give (sliders: wish of
// 19.12.); everything about the tape from its place.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, Ellipsis, Eraser, Eye, EyeOff, Highlighter, Laser, LayoutGrid, MoveHorizontal, PanelLeft, PenLine, Redo2, Type, Undo2, createLucideIcon, type LucideIcon } from 'lucide-react';
import { Icon } from '../../icons';
import { useVariante } from './useVariante';
import { BAND_BREITE, BAND_FARBEN, BAND_MUSTER, eigeneFarbe, farbWert, inMm, MARKER_FARBEN, MARKER_SPANNE, STIFT_BREITE, STIFT_FARBEN, type Werkzeug } from './tinte';
import { BandVorschau, MusterBild, StrichVorschau } from './Vorschau';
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

  const knopf = (o: { key: string; l: string; kurz: string; icon: LucideIcon; an?: boolean; offen?: boolean; aus?: boolean; onClick(el: HTMLElement): void; farbe?: string; dicke?: number; menue?: boolean; gedrueckt?: boolean; mehr?: boolean }) => (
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
        {o.farbe && <span className="ul-farbstrich" style={{ background: o.farbe, ...(o.dicke ? { height: o.dicke } : {}) }} aria-hidden="true" />}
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
            // the colour bar under the pen shows its width too
            dicke: w.v === 'stift' ? Math.round(2 + (4 * (p.stift.stiftBreite - STIFT_BREITE.min)) / (STIFT_BREITE.max - STIFT_BREITE.min)) : undefined,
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

/** Text, laser and tape; with the tape chosen, everything about it. */
function Menue({ p, schliessen }: { p: Props; schliessen(): void }) {
  const s = p.stift;
  const band = s.werkzeug === 'band';
  const flaeche = s.bandForm === 'flaeche';
  return (
    <>
      <div className={'ul-menue-liste' + (band ? ' is-knapp' : '')} role="radiogroup" aria-label="Werkzeug">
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
              // the tape's settings show at once; the others need nothing more
              if (m.v !== 'band') schliessen();
            }}
          >
            <Icon icon={m.icon} size={22} />
            <span>
              <b>{band ? m.kurz : m.l}</b>
              {!band && <small>{m.text}</small>}
            </span>
            {s.werkzeug === m.v && !band && <Icon icon={Check} size={18} />}
          </button>
        ))}
      </div>
      {band && (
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
      )}
    </>
  );
}
