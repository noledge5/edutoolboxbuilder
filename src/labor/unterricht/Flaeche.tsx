// Labor Unterricht: the surface the teacher writes on. The pages lie on a layer that the camera moves (a CSS transform,
// so scrolling and zooming stay on the graphics card); during a pinch the layer is only scaled, when the fingers lift
// the pages are laid out again at the new size, so text and PDFs are sharp again. Ink is drawn on canvases over the
// view from the strokes themselves, so it is sharp at every zoom. One finger scrolls with momentum, two zoom around
// their midpoint, the pencil writes; the hand is ignored (schiedsrichter.ts).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { EyeOff } from 'lucide-react';
import { Icon } from '../../icons';
import type { Doc } from '../../model/types';
import {
  ABSTAND,
  aktuelleSeite,
  anordnen,
  aufgabeHeranholen,
  ausrollen,
  begrenze,
  begrenzt,
  breiteZoom,
  gleich,
  hoeheZoom,
  inhaltVon,
  mitGummi,
  rechteckAufBildschirm,
  schwungSchritt,
  seiteAn,
  sichtbar,
  ueberstand,
  zoomeUm,
  zuWelt,
  zweiFinger,
  zwischen,
  type Kamera,
  type Lage,
  type Punkt,
  type Rand,
  type Rechteck,
} from './geometrie';
import type { Messung } from './messung';
import { detailAusschnitt, MAX_FLAECHE } from './pdfmass';
import { Schiedsrichter, type ZeigerTyp } from './schiedsrichter';
import type { Eingaben, Stelle } from './eingaben';
import { platzFuer, type Stufe, type Textfeld, type Textfelder } from './textfelder';
import { TextfeldEbene } from './TextfeldEbene';
import type { Bild, Bilder } from './bilder';
import { BildEbene, nimmtBild, type BildQuelle } from './BildEbene';
import { LassoEbene, nimmtLasso, type LassoAktionen } from './LassoEbene';
import { auswaehlen, strichGewandelt, type Auswahl, type Wandel } from './lasso';
import { Felder } from './Felder';
import { BlattInhalt, FotoInhalt, PdfInhalt, TafelVorlage, Verdeckt, type PdfQuelle } from './SeitenInhalt';
import type { Seite } from './seiten';
import type { Ansicht, StiftWahl } from './speicher';
import { formErkennen, formPunkte, linieRichten, type Form } from './formen';
import { BAND_MIN, bandAn, laserFarbe, punkt, streamlineVon, strichId, trifftWeg, type BandMuster, type Strich, type Tinte } from './tinte';
import { Glaetter, glaettungPx, Stabilisierer, type StabilArt } from './glaetten';
import { useVariante } from './useVariante';
import { stiftStatus } from './wache';
import { leeren, zeichneLaser, zeichneNass, zeichneRadierer, zeichneTrocken, type LaserPunkt, type Schnur } from './zeichnen';

export interface FlaecheSteuer {
  einpassen(): void;
  zeigeSeite(id: string): void;
  /** Whether the page is (mostly) in view, or will be when a running move ends. */
  siehtSeite(id: string): boolean;
  scrollen(dy: number): void;
  /** Back from "Aufgabe heranholen"; false when no task was brought near. */
  zurueck(): boolean;
  zoom(): { z: number; fit: number };
  /** Moves the view so that a field is in view, above `unten` pixels at the bottom (keyboard, input bar). */
  zeigeFeld(el: Element, unten: number): void;
  /** The part of a page in view (page units), inside the free edges; null when (almost) none of it is. */
  sichtAufSeite(id: string): Rechteck | null;
}

export type StiftEinstellung = StiftWahl;

interface Props {
  doc: Doc;
  /** Blocks are marked by their ids (an own sheet), not by their position (the example). */
  blockNachId: boolean;
  seiten: Seite[];
  anordnung: 'reihe' | 'buehne';
  aktuell: string;
  onAktuell(id: string): void;
  onBlaettern(richtung: 1 | -1): void;
  tinte: Tinte;
  aufgedeckt: Set<string>;
  onAufdecken(id: string, an: boolean): void;
  stift: StiftEinstellung;
  finger: boolean;
  onStrich(seite: string, s: Strich): void;
  onRadiert(seite: string, ids: string[]): void;
  /** A tape tapped: open it, or shut it again. */
  onBand(seite: string, id: string): void;
  onStiftGesehen(): void;
  eingaben: Eingaben;
  onText(seite: string, stelle: string, text: string): void;
  onStellen(seite: string, stellen: Stelle[]): void;
  /** Text boxes anywhere on a page (stage 5). */
  textfelder: Textfelder;
  onTextfeldNeu(seite: string, f: Textfeld): void;
  onTextfeldAendern(seite: string, id: string, teil: Partial<Omit<Textfeld, 'id'>>): void;
  onTextfeldWeg(seite: string, id: string): void;
  onTextfeldStufe(s: Stufe): void;
  /** Pictures on the pages and the one taken with the tool "Bild" (stage 6). */
  bilder: Bilder;
  bildWahl: { seite: string; id: string } | null;
  onBildWahl(w: { seite: string; id: string } | null): void;
  onBildAendern(seite: string, id: string, teil: Partial<Omit<Bild, 'id' | 'datei'>>): void;
  onBildWeg(seite: string, id: string): void;
  onBildDoppel(seite: string, id: string): void;
  onBildEbene(seite: string, id: string, wohin: 'vorn' | 'hinten'): void;
  onBildErsetzen(seite: string, id: string): void;
  /** What the lasso took (stage 7), and what it can do with it. */
  lassoWahl: { seite: string; wahl: Auswahl } | null;
  onLassoWahl(w: { seite: string; wahl: Auswahl } | null): void;
  lassoAktionen: LassoAktionen;
  bildQuelle: BildQuelle;
  messung: Messung;
  quelle: PdfQuelle;
  rand: Rand;
  start: Ansicht | null;
  onAnsicht(a: Ansicht): void;
  onZoom(z: number, fit: number): void;
  steuer: RefObject<FlaecheSteuer | null>;
}

/** Movement before a finger scrolls (px); a little more once a pencil was seen, so a resting hand does not nudge. */
const SCHWELLE = 8;
/** A tap: short and still. */
const TIPP_MS = 350;
/** Holding the pencil this long without moving at the end of a stroke makes it a clean shape (ms). */
const HALTEN_MS = 550;
/** Movement (screen pixels) that still counts as holding still: a hand holding the pencil drifts a little. */
const HALTEN_PX = 5;
/** Snapping of a tape: level, upright and every 45°, when the strip is this close (radians). */
const EINRASTEN = (6 * Math.PI) / 180;

/** A tape's end, snapped to level, upright or 45° from its start when it is close; otherwise where it is. */
function einrasten(ax: number, ay: number, p: Punkt): Punkt {
  const l = Math.hypot(p.x - ax, p.y - ay);
  if (l < 1) return p;
  const w = Math.atan2(p.y - ay, p.x - ax);
  const ziel = Math.round(w / (Math.PI / 4)) * (Math.PI / 4);
  if (Math.abs(w - ziel) > EINRASTEN) return p;
  return { x: ax + Math.cos(ziel) * l, y: ay + Math.sin(ziel) * l };
}

/** Radius of the eraser (screen pixels). */
/** Zoom range: down to a whole page, up to five times "Breite einpassen". */
const MAX_FAKTOR = 5;

interface Zeiger {
  typ: ZeigerTyp;
  x: number;
  y: number;
  t0: number;
  x0: number;
  y0: number;
  /** A task number under the pointer when it came down. */
  nummer: Element | null;
  /** A field to type in under a finger (text tool): a tap focuses it, a move scrolls. */
  feld: HTMLElement | null;
  /** The pencil in a field: the browser has it (Scribble), the referee only knows that it is down. */
  nativ?: boolean;
  /** Cancelled, or ended by something else (a late second finger, the page going away): no tap, so no tape flips. */
  abgebrochen?: boolean;
  /** It came down while the view was gliding: it stopped a flick, it is no tap (stage 5: no text box). */
  stoppte?: boolean;
  /** Another finger was down with it (a two-finger tap or pinch): no text box. */
  mehrere?: boolean;
}

interface LaufenderStrich {
  zeiger: number;
  lage: Lage;
  art: 'stift' | 'marker' | 'band';
  farbe: string;
  breite: number;
  druck: boolean;
  glatt: number;
  /** What is drawn and kept: the points after stabilisation, evened out (glaetten.ts). */
  punkte: number[];
  /** The points after stabilisation, before the smoothing. */
  roh: number[];
  glaetter: Glaetter;
  stab: Stabilisierer;
  /** Where the pencil last was (screen) and how hard it pressed: the line is brought there when it lifts. */
  zuletzt: { q: Punkt; druck: number };
  /** The string from the line's tip to the pencil, while stabilisation holds the line back. */
  schnur: Schnur | null;
  muster?: BandMuster;
  flaeche?: boolean;
  vorher: number[];
  /** A press on a task number or a tape (and every press with the tape tool): only writes once it moves. */
  wartet: boolean;
  /** The tape under the press: a tap opens or shuts it. */
  band: string | null;
  /** Where the pencil was last seen moving (screen), for holding still. */
  ruhig: Punkt | null;
  /** The clean shape it became when the pencil was held still. */
  form: Form | null;
}

type Geste =
  | { art: 'schieben'; start: Kamera; p0: Punkt; bewegt: boolean; seit: number; proben: { t: number; x: number; y: number }[]; nummer: Element | null; zeiger: number }
  | { art: 'zoomen'; start: Kamera; m0: Punkt; m: Punkt; d0: number; a: number; b: number; seit: number };

const pageTyp = (t: string): ZeigerTyp => (t === 'pen' ? 'pen' : t === 'mouse' ? 'mouse' : 'touch');

export function Flaeche(p: Props) {
  const props = useRef(p);
  props.current = p;
  // how the stabilisation holds the line back (the teacher chooses under "Stabilisierung")
  const stabilArt = useRef<StabilArt>('schnur');
  stabilArt.current = useVariante('stabil') === 'nachlauf' ? 'nachlauf' : 'schnur';
  const huelle = useRef<HTMLDivElement>(null);
  const inhalt = useRef<HTMLDivElement>(null);
  const deckel = useRef<HTMLDivElement>(null);
  const cMarker = useRef<HTMLCanvasElement>(null);
  const cStift = useRef<HTMLCanvasElement>(null);
  const cNass = useRef<HTMLCanvasElement>(null);
  const cLaser = useRef<HTMLCanvasElement>(null);

  const [zc, setZc] = useState(1);
  const zcRef = useRef(1);
  const k = useRef<Kamera>({ z: 1, x: 0, y: 0 });
  const [ansicht, setAnsicht] = useState<Rechteck | null>(null);
  const ansichtRef = useRef<Rechteck>({ x: 0, y: 0, b: 1, h: 1 });
  const dprRef = useRef(1);
  const [dpr, setDpr] = useState(1);
  const [zuSehen, setZuSehen] = useState<number[]>([]);
  /** The loop being drawn with the lasso (page units of its page), and the change of a selection being moved. */
  const lassoZug = useRef<{ zeiger: number; seite: string; punkte: number[] } | null>(null);
  const [schleife, setSchleife] = useState<{ seite: string; punkte: number[] } | null>(null);
  const lassoLive = useRef<{ seite: string; t: Wandel; ids: Set<string> } | null>(null);
  const zuSehenRef = useRef('');
  const [details, setDetails] = useState<Record<string, Rechteck>>({});

  const seitenNach = useMemo(() => new Map(p.seiten.map((s) => [s.id, s])), [p.seiten]);
  // the pointer handlers are attached once; they read the pages through this ref (a PDF can be added later)
  const seitenRef = useRef(seitenNach);
  seitenRef.current = seitenNach;
  // in the row the current page only follows the scrolling; the layout must not change with it
  const buehnenSeite = p.anordnung === 'buehne' ? p.aktuell : '';
  const lagen = useMemo(() => anordnen(p.seiten, p.anordnung, buehnenSeite), [p.seiten, p.anordnung, buehnenSeite]);
  const lagenRef = useRef(lagen);

  const schiri = useRef(new Schiedsrichter());
  // with the text and the picture tool a finger always scrolls and taps, it never writes
  schiri.current.finger = p.finger && p.stift.werkzeug !== 'text' && p.stift.werkzeug !== 'bild';
  const zeiger = useRef(new Map<number, Zeiger>());
  /** Pointers on a picture being moved (stage 6), with their type: BildEbene has them, and meanwhile the surface does nothing. */
  const bildZeiger = useRef(new Map<number, string>());
  const strich = useRef<LaufenderStrich | null>(null);
  const radierer = useRef<{ zeiger: number; lage: Lage; weg: Set<string>; letzter: Punkt | null; pos: Punkt } | null>(null);
  /** The laser's trail, whether the pencil is down, and when it was lifted (the light fades from then). */
  const laser = useRef<{ spur: LaserPunkt[]; unten: boolean; zeiger: number | null; los?: number }>({ spur: [], unten: false, zeiger: null });
  const geste = useRef<Geste | null>(null);
  const lauf = useRef<number | null>(null);
  /** Where a running camera move goes (a resize in between keeps that place, not the one passed on the way). */
  const fahrtZiel = useRef<Kamera | null>(null);
  const heran = useRef<{ ziel: Element; vorher: Kamera } | null>(null);
  const eingepasst = useRef(true);
  const trockenAlt = useRef(true);
  const frame = useRef<number | null>(null);
  const zeichenSchleife = useRef<{ letzte: number } | null>(null);
  const ruheTimer = useRef<number | null>(null);
  const festTimer = useRef<number | null>(null);
  const bereit = useRef(false);

  // — the frame —

  const grenzen = useCallback(() => {
    const a = ansichtRef.current;
    const { rand } = props.current;
    const fit = breiteZoom(a, rand, 794);
    const hoechste = Math.max(...lagenRef.current.map((l) => l.r.h), 1);
    const ganz = hoeheZoom(a, rand, props.current.anordnung === 'buehne' ? hoechste : 1123);
    return { fit, zMin: Math.min(fit, ganz) * 0.9, zMax: fit * MAX_FAKTOR };
  }, []);

  const inhaltBox = () => inhaltVon(lagenRef.current);

  const malen = useCallback(() => {
    frame.current = null;
    const kam = k.current;
    const a = ansichtRef.current;
    const z = zcRef.current;
    const s = kam.z / z;
    const d = dprRef.current;
    const ruhig = Math.abs(s - 1) < 1e-6;
    const x = ruhig ? Math.round(kam.x * d) / d : kam.x;
    const y = ruhig ? Math.round(kam.y * d) / d : kam.y;
    if (inhalt.current) inhalt.current.style.transform = `translate(${x}px, ${y}px)${ruhig ? '' : ` scale(${s})`}`;
    if (deckel.current) deckel.current.style.transform = `translate(${x}px, ${y}px)${ruhig ? '' : ` scale(${s})`}`;
    const kk = { z: kam.z, x, y };
    const l = lagenRef.current;
    // pages in view and one on each side are drawn, the rest let go
    const idx = sichtbar(l, kk, a, 1);
    const key = idx.map((i) => l[i].id).join('|');
    if (key !== zuSehenRef.current) {
      zuSehenRef.current = key;
      setZuSehen(idx);
    }
    const { aufgedeckt, tinte } = props.current;
    if (trockenAlt.current) {
      trockenAlt.current = false;
      const imBlick = sichtbar(l, kk, a, 0)
        .map((i) => l[i])
        .filter((lg) => seitenRef.current.get(lg.id)?.art !== 'loesung' || aufgedeckt.has(lg.id))
        .map((lg) => {
          // strokes the lasso is moving are drawn where they are going
          const ll = lassoLive.current;
          const striche = ll && ll.seite === lg.id ? (tinte[lg.id] ?? []).map((s) => (ll.ids.has(s.id) ? strichGewandelt(s, ll.t) : s)) : (tinte[lg.id] ?? []);
          return { r: lg.r, striche, weg: radierer.current?.lage.id === lg.id ? radierer.current.weg : undefined };
        });
      const m = cMarker.current?.getContext('2d');
      const st = cStift.current?.getContext('2d');
      if (m) zeichneTrocken(m, imBlick, 'marker', kk, a, d);
      // a tape coming off or going on wants the next frame too
      if (st && zeichneTrocken(st, imBlick, 'stift', kk, a, d)) {
        trockenAlt.current = true;
        planen();
      }
    }
    const nass = cNass.current?.getContext('2d');
    const s0 = strich.current;
    if (nass) {
      if (s0 && !s0.wartet) zeichneNass(nass, s0, s0.lage.r, kk, d, s0.vorher, s0.form ? null : s0.schnur);
      else if (radierer.current) zeichneRadierer(nass, radierer.current.pos.x, radierer.current.pos.y, props.current.stift.radiererGroesse, d);
    }
    const ls = cLaser.current?.getContext('2d');
    if (ls && laser.current.spur.length) {
      const st = props.current.stift;
      const weiter = zeichneLaser(ls, laser.current.spur, performance.now(), d, laser.current.unten, { art: st.laserArt, farbe: laserFarbe(st.laserFarbe), groesse: st.laserGroesse, spur: st.laserSpur }, laser.current.los);
      if (!weiter && !laser.current.unten) laser.current.spur = [];
      else planen();
    }
    // frame times while drawing
    const zs = zeichenSchleife.current;
    if (zs) {
      const jetzt = performance.now();
      props.current.messung.bild(jetzt - zs.letzte);
      zs.letzte = jetzt;
      planen();
    }
    // the current page in the row
    if (props.current.anordnung === 'reihe') {
      const i = aktuelleSeite(l, kk, a);
      if (i >= 0 && l[i].id !== props.current.aktuell) props.current.onAktuell(l[i].id);
    }
    const g = grenzen();
    props.current.onZoom(kam.z, g.fit);
  }, [grenzen]);

  const planen = useCallback(() => {
    if (frame.current === null) frame.current = requestAnimationFrame(() => malenRef.current());
  }, []);
  const malenRef = useRef(malen);
  malenRef.current = malen;

  const trockenNeu = useCallback(() => {
    trockenAlt.current = true;
    planen();
  }, [planen]);

  /** The view has come to rest: sharp pictures of PDF pages, and the place is kept. */
  const ruhe = useCallback(() => {
    if (ruheTimer.current) clearTimeout(ruheTimer.current);
    ruheTimer.current = window.setTimeout(() => {
      ruheTimer.current = null;
      if (geste.current || lauf.current !== null) return;
      const kam = k.current;
      const a = ansichtRef.current;
      const l = lagenRef.current;
      const neu: Record<string, Rechteck> = {};
      if (Math.abs(kam.z - zcRef.current) < 1e-6)
        for (const i of sichtbar(l, kam, a, 0)) {
          const lg = l[i];
          if (seitenRef.current.get(lg.id)?.art !== 'pdf') continue;
          const r = detailAusschnitt(rechteckAufBildschirm(kam, lg.r), a);
          if (r) neu[lg.id] = r;
        }
      setDetails((alt) => (JSON.stringify(alt) === JSON.stringify(neu) ? alt : neu));
      // where the view stands, for "Weiter, wo du warst"
      const i = Math.max(0, aktuelleSeite(l, kam, a));
      const lg = l[i];
      if (lg) {
        const oben = zuWelt(kam, { x: 0, y: props.current.rand.oben }).y;
        props.current.onAnsicht({ seite: lg.id, y: Math.round(oben - lg.r.y), faktor: kam.z / grenzen().fit, eingepasst: eingepasst.current });
      }
    }, 140);
  }, [grenzen]);

  /** Lays the pages out at the camera's zoom (sharp again after a pinch). */
  const festigen = useCallback(() => {
    if (Math.abs(k.current.z - zcRef.current) > 1e-6) {
      zcRef.current = k.current.z;
      setZc(k.current.z);
      setDetails({});
    }
    ruhe();
  }, [ruhe]);

  const setze = useCallback(
    (neu: Kamera) => {
      k.current = neu;
      trockenAlt.current = true;
      planen();
    },
    [planen],
  );

  const halt = useCallback(() => {
    if (lauf.current !== null) cancelAnimationFrame(lauf.current);
    lauf.current = null;
    fahrtZiel.current = null;
  }, []);

  /** A camera move with ease-out; at the end the pages are laid out at the new zoom. */
  const fahre = useCallback(
    (ziel: Kamera, ms = 300) => {
      halt();
      const von = k.current;
      if (gleich(von, ziel)) {
        setze(ziel);
        festigen();
        return;
      }
      const reduziert = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const t0 = performance.now();
      fahrtZiel.current = ziel;
      const schritt = () => {
        const t = reduziert ? 1 : Math.min(1, (performance.now() - t0) / ms);
        setze(zwischen(von, ziel, ausrollen(t), ansichtRef.current));
        if (t < 1) lauf.current = requestAnimationFrame(schritt);
        else {
          lauf.current = null;
          fahrtZiel.current = null;
          setze(ziel);
          festigen();
        }
      };
      lauf.current = requestAnimationFrame(schritt);
    },
    [festigen, halt, setze],
  );

  /** Into range: zoom between its limits, content in view. */
  const eingefangen = useCallback(
    (kam: Kamera, anker?: Punkt) => {
      const g = grenzen();
      const a = ansichtRef.current;
      const z = begrenzt(kam.z, g.zMin, g.zMax);
      const kz = z === kam.z ? kam : zoomeUm(kam, anker ?? { x: a.b / 2, y: a.h / 2 }, z);
      return begrenze(kz, inhaltBox(), a, props.current.rand, props.current.anordnung === 'buehne');
    },
    [grenzen],
  );

  /** A flick: the view glides on and slows down; past the end it stops and springs back. */
  const schwung = useCallback(
    (v: Punkt) => {
      halt();
      let t = performance.now();
      let tempo = v;
      const schritt = () => {
        const jetzt = performance.now();
        const dt = Math.min(32, jetzt - t);
        t = jetzt;
        let { k: neu, v: nv } = schwungSchritt(k.current, tempo, dt);
        const u = ueberstand(neu, inhaltBox(), ansichtRef.current, props.current.rand, props.current.anordnung === 'buehne');
        // past the end: brake hard
        if (u.x) nv = { ...nv, x: nv.x * 0.6 };
        if (u.y) nv = { ...nv, y: nv.y * 0.6 };
        neu = mitGummi(neu, inhaltBox(), ansichtRef.current, props.current.rand, props.current.anordnung === 'buehne');
        tempo = nv;
        setze(neu);
        if (Math.hypot(nv.x, nv.y) > 0.02) lauf.current = requestAnimationFrame(schritt);
        else {
          lauf.current = null;
          const ziel = eingefangen(k.current);
          if (!gleich(ziel, k.current)) fahre(ziel, 260);
          else festigen();
        }
      };
      lauf.current = requestAnimationFrame(schritt);
    },
    [eingefangen, fahre, festigen, halt, setze],
  );

  // — tools —

  const lokal = (e: PointerEvent | WheelEvent | { clientX: number; clientY: number }): Punkt => {
    const r = huelle.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const aufSeite = (lg: Lage, q: Punkt) => {
    const w = zuWelt(k.current, q);
    return { x: w.x - lg.r.x, y: w.y - lg.r.y };
  };

  const beschreibbar = (lg: Lage | null) => {
    if (!lg) return false;
    const s = seitenRef.current.get(lg.id);
    return !!s && (s.art !== 'loesung' || props.current.aufgedeckt.has(lg.id));
  };

  /**
   * A new text box where the tap was, typed into at once: it is rendered and focused within the tap's own handler, so
   * the iPad brings its keyboard (it does not for a focus that comes later).
   */
  const textfeldHin = (e: PointerEvent) => {
    const q = lokal(e);
    const lg = seiteAn(lagenRef.current, zuWelt(k.current, q));
    if (!beschreibbar(lg)) return;
    const pt = aufSeite(lg!, q);
    if (pt.x < 0 || pt.y < 0 || pt.x > lg!.r.b || pt.y > lg!.r.h) return;
    const stufe = props.current.stift.textfeldStufe;
    const id = 'tf' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    flushSync(() => props.current.onTextfeldNeu(lg!.id, { id, ...platzFuer(pt.x, pt.y, stufe, lg!.r.b, lg!.r.h), stufe, text: '' }));
    huelle.current?.querySelector<HTMLTextAreaElement>(`.ul-eingabe[data-frei="${id}"]`)?.focus({ preventScroll: true });
    props.current.messung.textfeld();
  };

  const druckVon = (e: PointerEvent) => (e.pointerType === 'pen' ? (e.pressure > 0 ? Math.max(0.05, e.pressure) : 0.5) : 0.5);

  const heranholen = useCallback(
    (nummer: Element) => {
      const block = nummer.closest('.ul-block');
      const el = huelle.current;
      if (!block || !el) return;
      if (heran.current?.ziel === block) {
        const vorher = heran.current.vorher;
        heran.current = null;
        eingepasst.current = Math.abs(vorher.z - grenzen().fit) < 1e-3;
        fahre(eingefangen(vorher), 320);
        return;
      }
      const r = block.getBoundingClientRect();
      const v = el.getBoundingClientRect();
      const a0 = zuWelt(k.current, { x: r.left - v.left, y: r.top - v.top });
      const a1 = zuWelt(k.current, { x: r.right - v.left, y: r.bottom - v.top });
      const welt = { x: a0.x, y: a0.y, b: a1.x - a0.x, h: a1.y - a0.y };
      const ziel = begrenze(aufgabeHeranholen(welt, ansichtRef.current, props.current.rand, 16, grenzen().zMax), inhaltBox(), ansichtRef.current, props.current.rand, props.current.anordnung === 'buehne');
      heran.current = { ziel: block, vorher: heran.current?.vorher ?? k.current };
      eingepasst.current = false;
      fahre(ziel, 340);
    },
    [eingefangen, fahre, grenzen],
  );

  /** The lasso lifted: it takes what its loop went round on that page; a loop too small (a tap) lets go. */
  const lassoFertig = (seite: string, punkte: number[]) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < punkte.length; i += 2) {
      x0 = Math.min(x0, punkte[i]);
      x1 = Math.max(x1, punkte[i]);
      y0 = Math.min(y0, punkte[i + 1]);
      y1 = Math.max(y1, punkte[i + 1]);
    }
    if (punkte.length < 6 || (x1 - x0 < 8 && y1 - y0 < 8)) {
      props.current.onLassoWahl(null);
      return;
    }
    const z = zcRef.current;
    const el = huelle.current?.querySelector(`.ul-seite[data-seite="${CSS.escape(seite)}"]`);
    const felder = [...(el?.querySelectorAll<HTMLElement>('.ul-textfeld[data-frei]') ?? [])].map((f) => ({ id: f.dataset.frei!, x: f.offsetLeft / z, y: f.offsetTop / z, b: f.offsetWidth / z, h: f.offsetHeight / z }));
    props.current.onLassoWahl({ seite, wahl: auswaehlen(punkte, props.current.tinte[seite] ?? [], felder, props.current.bilder[seite] ?? []) });
  };
  const lassoLiveSetzen = (seite: string, ids: string[], t: Wandel | null) => {
    lassoLive.current = t ? { seite, t, ids: new Set(ids) } : null;
    trockenAlt.current = true;
    planen();
  };

  const strichBeginnen = (e: PointerEvent, q: Punkt, typ: ZeigerTyp, nummer: Element | null) => {
    const { stift } = props.current;
    const w = zuWelt(k.current, q);
    if (stift.werkzeug === 'laser') {
      laser.current = { spur: [...laser.current.spur, { x: q.x, y: q.y, t: performance.now() }], unten: true, zeiger: e.pointerId };
      planen();
      return;
    }
    if (stift.werkzeug === 'lasso') {
      // the lasso: a loop on one page (stage 7); it takes what it goes round when it lifts
      const lg = seiteAn(lagenRef.current, w);
      if (!beschreibbar(lg)) {
        props.current.onLassoWahl(null);
        return;
      }
      const pt = aufSeite(lg!, q);
      lassoZug.current = { zeiger: e.pointerId, seite: lg!.id, punkte: [pt.x, pt.y] };
      setSchleife({ seite: lg!.id, punkte: [pt.x, pt.y] });
      return;
    }
    if (stift.werkzeug === 'text' || stift.werkzeug === 'bild') return;
    const lg = seiteAn(lagenRef.current, w);
    if (!beschreibbar(lg)) return;
    if (stift.werkzeug === 'radierer') {
      radierer.current = { zeiger: e.pointerId, lage: lg!, weg: new Set(), letzter: null, pos: q };
      radieren(q);
      return;
    }
    const art = stift.werkzeug === 'marker' ? 'marker' : stift.werkzeug === 'band' ? 'band' : 'stift';
    const pt = aufSeite(lg!, q);
    const druck = art === 'band' ? 1 : druckVon(e);
    const marker = art === 'marker';
    // smoothing and stabilisation are felt on the screen, so they are given in screen pixels and taken into page
    // units at this zoom
    const glaettung = art === 'band' ? 0 : marker ? stift.markerGlaettung : stift.glaettung;
    const stabil = art === 'band' ? 0 : marker ? stift.markerStabil : stift.stabil;
    const erster = [...punkt(pt.x, pt.y, druck)];
    // a press of the tape tool on a tape: a tap opens or shuts it. Pen and marker write on tapes as on paper (dots too);
    // a finger's tap flips tapes with every tool (gesteEnde)
    const band = art === 'band' ? bandAn(props.current.tinte[lg!.id] ?? [], pt.x, pt.y, 4 / k.current.z) : null;
    strich.current = {
      zeiger: e.pointerId,
      lage: lg!,
      art,
      farbe: art === 'marker' ? stift.markerFarbe : art === 'band' ? stift.bandFarbe : stift.stiftFarbe,
      breite: marker ? stift.markerBreite : art === 'band' ? stift.bandBreite : stift.stiftBreite,
      druck: typ === 'pen' && art !== 'band',
      glatt: art === 'band' ? 0 : streamlineVon(glaettung),
      punkte: erster,
      roh: erster.slice(),
      glaetter: new Glaetter(glaettungPx(glaettung) / k.current.z),
      stab: new Stabilisierer(stabilArt.current, stabil, q.x, q.y, e.timeStamp),
      zuletzt: { q, druck },
      schnur: null,
      ...(art === 'band' ? { muster: stift.bandMuster, ...(stift.bandForm === 'flaeche' ? { flaeche: true } : {}) } : {}),
      vorher: [],
      // a click or a tap (also with the pencil, report 18.12.) on a task number brings the task near, one of the tape tool
      // on a tape opens or shuts it; it only writes once it moves. A tape is laid only by moving.
      wartet: !!nummer || !!band || art === 'band',
      band: band?.id ?? null,
      ruhig: q,
      form: null,
    };
    if (cNass.current) cNass.current.style.mixBlendMode = art === 'marker' ? 'multiply' : 'normal';
    zeichenSchleife.current = { letzte: performance.now() };
    planen();
  };

  const radieren = (q: Punkt) => {
    const r = radierer.current;
    if (!r) return;
    const pt = aufSeite(r.lage, q);
    const { radiererGroesse, radiererNur, radiererBaender } = props.current.stift;
    const rad = radiererGroesse / k.current.z;
    const von = r.letzter ?? pt;
    let neu = false;
    for (const s of props.current.tinte[r.lage.id] ?? []) {
      // an open tape is only an outline: erasing what lies under it leaves it
      if (r.weg.has(s.id) || (s.art === 'band' && s.offen)) continue;
      // only the pen's or the marker's strokes; tapes only with "alles" and the switch on
      if (radiererNur !== 'alles' ? s.art !== radiererNur : s.art === 'band' && !radiererBaender) continue;
      if (trifftWeg(s, von.x, von.y, pt.x, pt.y, rad)) {
        r.weg.add(s.id);
        neu = true;
      }
    }
    r.letzter = pt;
    r.pos = q;
    if (neu) trockenAlt.current = true;
    planen();
  };

  const strichWeiter = (e: PointerEvent) => {
    const roh = e.getCoalescedEvents?.() ?? [];
    const alle = roh.length ? roh : [e];
    if (e.pointerType === 'pen') {
      props.current.messung.bewegung(alle.length);
      props.current.messung.stift(e as PointerEvent & { altitudeAngle?: number });
    }
    if (laser.current.zeiger === e.pointerId) {
      for (const c of alle) {
        const q = lokal(c);
        laser.current.spur.push({ x: q.x, y: q.y, t: performance.now() });
      }
      // only what the trail still shows (up to 3 s), and never more than 1200 points
      const spur = laser.current.spur;
      const alt = performance.now() - Math.max(props.current.stift.laserSpur, 300) - 100;
      let weg = 0;
      while (weg < spur.length - 1 && (spur[weg].t < alt || spur.length - weg > 1200)) weg++;
      if (weg) spur.splice(0, weg);
      planen();
      return;
    }
    if (radierer.current?.zeiger === e.pointerId) {
      for (const c of alle) radieren(lokal(c));
      return;
    }
    const s = strich.current;
    if (!s || s.zeiger !== e.pointerId) return;
    if (s.wartet) {
      const z = zeiger.current.get(e.pointerId);
      if (z && Math.hypot(e.clientX - z.x0, e.clientY - z.y0) < 4) return;
      s.wartet = false;
    }
    if (s.art === 'band') {
      // a tape is a straight strip from where it began to the pencil (snapping to level, upright and 45° when it is
      // close), or an area from corner to corner
      let pt = aufSeite(s.lage, lokal(e));
      if (!s.flaeche && props.current.stift.bandEinrasten) pt = einrasten(s.punkte[0], s.punkte[1], pt);
      s.punkte = [...s.punkte.slice(0, 3), ...punkt(pt.x, pt.y, 1)];
      planen();
      return;
    }
    if (s.form) {
      // held into a shape: a line's end still follows the pencil, the other shapes stay as they are
      if (s.form.art === 'linie') {
        const pt = aufSeite(s.lage, lokal(e));
        s.form = linieRichten(s.form.x0, s.form.y0, pt.x, pt.y);
        s.punkte = formPunkte(s.form, s.punkte[2]);
        planen();
      }
      return;
    }
    for (const c of alle) {
      const qc = lokal(c);
      const d = druckVon(c);
      s.zuletzt = { q: qc, druck: d };
      const spitze = s.stab.weiter(qc.x, qc.y, c.timeStamp);
      if (!spitze) continue;
      const pt = aufSeite(s.lage, spitze);
      s.roh.push(...punkt(pt.x, pt.y, d));
    }
    s.punkte = s.glaetter.punkte(s.roh);
    if (!s.stab.aus) {
      const a = aufSeite(s.lage, { x: s.stab.x, y: s.stab.y });
      const b = aufSeite(s.lage, s.zuletzt.q);
      s.schnur = { ax: a.x, ay: a.y, bx: b.x, by: b.y };
    }
    // holding still at the end makes a clean shape (and a stabilised line catches up): the wait begins again
    // whenever the pencil moves on
    const q = lokal(e);
    if ((props.current.stift.formen || !s.stab.aus) && (!s.ruhig || Math.hypot(q.x - s.ruhig.x, q.y - s.ruhig.y) > HALTEN_PX)) {
      s.ruhig = q;
      if (haltenTimer.current) clearTimeout(haltenTimer.current);
      haltenTimer.current = window.setTimeout(() => formen(s), HALTEN_MS);
    }
    const vorher: number[] = [];
    // the predicted points run ahead of the pencil; a stabilised line must not jump ahead of itself (a smoothed one
    // ends at the pencil, so they still fit there)
    const pred = s.stab.aus ? (e.getPredictedEvents?.() ?? []) : [];
    for (const c of pred.slice(0, 2)) {
      const pt = aufSeite(s.lage, lokal(c));
      vorher.push(pt.x, pt.y, druckVon(c));
    }
    s.vorher = vorher;
    planen();
  };

  const strichEnde = (id: number, abbrechen = false) => {
    if (laser.current.zeiger === id) {
      laser.current.unten = false;
      laser.current.zeiger = null;
      laser.current.los = performance.now();
      planen();
      return;
    }
    const r = radierer.current;
    if (r?.zeiger === id) {
      radierer.current = null;
      if (cNass.current) leeren(cNass.current.getContext('2d')!);
      if (r.weg.size) props.current.onRadiert(r.lage.id, [...r.weg]);
      else trockenNeu();
      return;
    }
    const s = strich.current;
    if (!s || s.zeiger !== id) return;
    strich.current = null;
    zeichenSchleife.current = null;
    if (haltenTimer.current) clearTimeout(haltenTimer.current);
    haltenTimer.current = null;
    if (s.wartet) {
      // a click or tap on a tape opens or shuts it; on a task number it brings the task near
      if (cNass.current) leeren(cNass.current.getContext('2d')!);
      const z = zeiger.current.get(id);
      if (abbrechen) return;
      if (s.band) {
        // only a real tap: short, not cancelled
        if (!z || z.abgebrochen || performance.now() - z.t0 >= TIPP_MS) return;
        props.current.onBand(s.lage.id, s.band);
        props.current.messung.bandAuf();
      } else if (z?.nummer) heranholen(z.nummer);
      return;
    }
    const kurzesBand =
      s.art === 'band' &&
      (s.punkte.length < 6 ||
        (s.flaeche ? Math.abs(s.punkte[3] - s.punkte[0]) < BAND_MIN || Math.abs(s.punkte[4] - s.punkte[1]) < BAND_MIN / 2 : Math.hypot(s.punkte[3] - s.punkte[0], s.punkte[4] - s.punkte[1]) < BAND_MIN));
    if (abbrechen || !s.punkte.length || kurzesBand) {
      if (cNass.current) leeren(cNass.current.getContext('2d')!);
      return;
    }
    if (s.art === 'band') {
      props.current.messung.band();
      const neu: Strich = { id: strichId(), art: 'band', farbe: s.farbe, breite: s.breite, punkte: s.punkte, druck: false, glatt: 0 };
      if (s.muster && s.muster !== 'streifen') neu.muster = s.muster;
      if (s.flaeche) {
        neu.flaeche = true;
        // an area is as wide as it is high (for the box around it); its corners are its points
        neu.breite = Math.max(BAND_MIN, Math.abs(s.punkte[4] - s.punkte[1]));
      }
      props.current.onStrich(s.lage.id, neu);
      nassLeeren.current = true;
      return;
    }
    if (!s.form) {
      // the line's tip catches up with where the pencil lifted
      for (const q of s.stab.einholen(s.zuletzt.q.x, s.zuletzt.q.y)) {
        const pt = aufSeite(s.lage, q);
        s.roh.push(...punkt(pt.x, pt.y, s.zuletzt.druck));
      }
      s.punkte = s.glaetter.punkte(s.roh).map((n) => Math.round(n * 100) / 100);
    }
    props.current.onStrich(s.lage.id, { id: strichId(), art: s.art, farbe: s.farbe, breite: s.breite, punkte: s.punkte, druck: s.druck, glatt: s.glatt });
    // the wet stroke stays until the dry canvas has it (useLayoutEffect on the ink), so nothing flickers
    nassLeeren.current = true;
  };
  const nassLeeren = useRef(false);
  const haltenTimer = useRef<number | null>(null);
  /** When the pencil last touched a field or left it (Scribble). */
  const stiftImFeld = useRef(-Infinity);

  /** The pencil was held still: the stroke becomes the clean shape it means, if it means one. */
  const formen = (s: LaufenderStrich) => {
    haltenTimer.current = null;
    if (strich.current !== s || s.wartet || s.form || s.art === 'band') return;
    // held still, the line catches up with the pencil first (stabilisation lets it lag), so the shape is judged on
    // all of it
    if (!s.stab.aus) {
      for (const q of s.stab.einholen(s.zuletzt.q.x, s.zuletzt.q.y)) {
        const pt = aufSeite(s.lage, q);
        s.roh.push(...punkt(pt.x, pt.y, s.zuletzt.druck));
      }
      s.punkte = s.glaetter.punkte(s.roh);
      s.schnur = null;
      planen();
    }
    if (!props.current.stift.formen) return;
    const f = formErkennen(s.punkte);
    if (!f) return;
    let druck = 0;
    for (let k = 2; k < s.punkte.length; k += 3) druck += s.punkte[k];
    druck = Math.min(0.8, Math.max(0.3, druck / (s.punkte.length / 3)));
    s.form = f;
    s.punkte = formPunkte(f, druck);
    s.druck = true;
    // sharp corners: the shape is followed exactly
    s.glatt = 0;
    s.vorher = [];
    s.schnur = null;
    props.current.messung.form(f.art);
    planen();
  };

  const fingerStrichZurueck = (id: number) => {
    if (strich.current?.zeiger === id) {
      if (haltenTimer.current) clearTimeout(haltenTimer.current);
      haltenTimer.current = null;
      strich.current = null;
      zeichenSchleife.current = null;
      if (cNass.current) leeren(cNass.current.getContext('2d')!);
    }
    if (radierer.current?.zeiger === id) {
      radierer.current = null;
      if (cNass.current) leeren(cNass.current.getContext('2d')!);
      trockenNeu();
    }
    if (laser.current.zeiger === id) {
      laser.current.zeiger = null;
      laser.current.unten = false;
      laser.current.los = performance.now();
    }
  };

  // — gestures —

  /** The tape on top under a point on the screen, with its page: a finger's tap opens or shuts it, whatever the tool. */
  const bandUnter = (q: Punkt): { seite: string; id: string } | null => {
    const lg = seiteAn(lagenRef.current, zuWelt(k.current, q));
    if (!beschreibbar(lg)) return null;
    const pt = aufSeite(lg!, q);
    const b = bandAn(props.current.tinte[lg!.id] ?? [], pt.x, pt.y, 6 / k.current.z);
    return b ? { seite: lg!.id, id: b.id } : null;
  };

  const gesteBeginnen = () => {
    const ids = schiri.current.geste;
    const z = zeiger.current;
    if (ids.length >= 2) {
      const a = z.get(ids[0])!;
      const b = z.get(ids[1])!;
      const alt = geste.current;
      geste.current = {
        art: 'zoomen',
        start: k.current,
        m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        d0: Math.hypot(a.x - b.x, a.y - b.y),
        a: ids[0],
        b: ids[1],
        seit: alt?.seit ?? performance.now(),
      };
      heran.current = null;
      props.current.messung.zweiFinger();
    } else if (ids.length === 1) {
      const a = z.get(ids[0])!;
      const alt = geste.current;
      geste.current = { art: 'schieben', start: k.current, p0: { x: a.x, y: a.y }, bewegt: alt?.art === 'zoomen', seit: alt?.seit ?? performance.now(), proben: [], nummer: alt ? null : a.nummer, zeiger: ids[0] };
    } else geste.current = null;
  };

  const gesteWeiter = () => {
    const g = geste.current;
    if (!g) return;
    const z = zeiger.current;
    const box = inhaltBox();
    const a = ansichtRef.current;
    const { rand } = props.current;
    if (g.art === 'zoomen') {
      const pa = z.get(g.a);
      const pb = z.get(g.b);
      if (!pa || !pb) return;
      const lim = grenzen();
      g.m = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
      const neu = zweiFinger(g.start, g.m0, g.d0, g.m, Math.hypot(pa.x - pb.x, pa.y - pb.y), lim.zMin, lim.zMax);
      eingepasst.current = false;
      setze(mitGummi(neu, box, a, rand, props.current.anordnung === 'buehne'));
      return;
    }
    const pz = z.get(g.zeiger);
    if (!pz) return;
    const dx = pz.x - g.p0.x;
    const dy = pz.y - g.p0.y;
    if (!g.bewegt) {
      const schwelle = props.current.messung.stiftGesehen ? SCHWELLE + 4 : SCHWELLE;
      if (Math.hypot(dx, dy) < schwelle) return;
      g.bewegt = true;
      g.p0 = { x: pz.x, y: pz.y };
      g.start = k.current;
      return;
    }
    g.proben.push({ t: performance.now(), x: pz.x, y: pz.y });
    if (g.proben.length > 12) g.proben.shift();
    setze(mitGummi({ z: g.start.z, x: g.start.x + dx, y: g.start.y + dy }, box, a, rand, props.current.anordnung === 'buehne'));
  };

  const gesteEnde = () => {
    const g = geste.current;
    geste.current = null;
    if (!g) return;
    if (g.art === 'schieben') {
      const pz = zeiger.current.get(g.zeiger);
      if (!g.bewegt) {
        const tipp = !!pz && !pz.abgebrochen && performance.now() - pz.t0 < TIPP_MS;
        const band = tipp ? bandUnter(pz) : null;
        if (band) {
          props.current.onBand(band.seite, band.id);
          props.current.messung.bandAuf();
          festigen();
        } else if (g.nummer && tipp) heranholen(g.nummer);
        else festigen();
        return;
      }
      const jetzt = performance.now();
      const proben = g.proben.filter((x) => jetzt - x.t < 100);
      const p0 = proben[0];
      const p1 = proben[proben.length - 1];
      const v = p0 && p1 && p1.t > p0.t ? { x: (p1.x - p0.x) / (p1.t - p0.t), y: (p1.y - p0.y) / (p1.t - p0.t) } : { x: 0, y: 0 };
      // on the stage a sideways swipe turns the page when the page fits the width
      if (props.current.anordnung === 'buehne' && pz) {
        const dx = pz.x - g.p0.x;
        const dy = pz.y - g.p0.y;
        const passt = inhaltBox().b * k.current.z <= ansichtRef.current.b - 2 * props.current.rand.seite + 1;
        if (passt && Math.abs(dx) > 1.4 * Math.abs(dy) && (Math.abs(dx) > 90 || Math.abs(v.x) > 0.6)) {
          fahre(eingefangen(k.current), 160);
          props.current.onBlaettern(dx < 0 ? 1 : -1);
          return;
        }
      }
      if (Math.hypot(v.x, v.y) > 0.12) schwung(v);
      else {
        const ziel = eingefangen(k.current);
        if (!gleich(ziel, k.current)) fahre(ziel, 260);
        else festigen();
      }
      return;
    }
    // after zooming: back into range around where the fingers were last, then sharp
    const ziel = eingefangen(k.current, g.m);
    if (!gleich(ziel, k.current)) fahre(ziel, 240);
    else festigen();
  };

  // — pointer events —

  useEffect(() => {
    const el = huelle.current!;
    const runter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const ziel = e.target as Element;
      // a picture taken with the tool "Bild": its layer moves it; the surface neither writes nor scrolls while it is
      // held, and a hand that was already down lets go of the view
      if (nimmtBild(e) || nimmtLasso(e)) {
        bildZeiger.current.set(e.pointerId, e.pointerType);
        for (const z of zeiger.current.values()) {
          z.nummer = null;
          z.abgebrochen = true;
        }
        // a glide stops before the layer takes where the page is
        halt();
        if (geste.current) {
          geste.current = null;
          festigen();
        }
        return;
      }
      // the pencil comes down while a finger moves a picture: that finger was the hand (BildEbene puts the picture back)
      if (e.pointerType === 'pen') for (const [id, typ] of bildZeiger.current) if (typ === 'touch') bildZeiger.current.delete(id);
      if (bildZeiger.current.size) return;
      // a field: the pencil (Scribble) and the mouse go to it; a finger scrolls from it, and focuses it with a tap
      const feld = e.pointerType === 'touch' ? ziel.closest<HTMLElement>('.ul-eingabe') : null;
      if (e.pointerType === 'pen' && ziel.closest('.ul-eingabe')) {
        // the pencil writes into the field itself (Scribble); the referee still has to know it is down, so the hand
        // resting on the glass meanwhile neither scrolls nor taps
        stiftImFeld.current = performance.now();
        zeiger.current.set(e.pointerId, { typ: 'pen', x: 0, y: 0, x0: e.clientX, y0: e.clientY, t0: performance.now(), nummer: null, feld: null, nativ: true });
        const u = schiri.current.runter({ id: e.pointerId, typ: 'pen', zeit: performance.now(), groesse: 0 });
        if (u.beenden) {
          // a hand that touched down just before moved the view: back, and the gesture ends
          const g = geste.current;
          geste.current = null;
          halt();
          if (g && u.gesteZurueck) setze(g.start);
          if (g) festigen();
        }
        stiftStatus.unten = true;
        props.current.onStiftGesehen();
        return;
      }
      if (!feld && ziel.closest('button, a, input, textarea, select, [role="toolbar"]')) return;
      // not on a field: the browser would not focus it then (no compatibility mouse events)
      if (!feld) e.preventDefault();
      const typ = pageTyp(e.pointerType);
      const q = lokal(e);
      const nummer = feld ? null : ziel.closest('.ws-num');
      const finger = [...zeiger.current.values()].filter((z) => z.typ === 'touch');
      const mehrere = typ === 'touch' && finger.length > 0;
      if (mehrere) for (const z of finger) z.mehrere = true;
      zeiger.current.set(e.pointerId, { typ, x: q.x, y: q.y, x0: e.clientX, y0: e.clientY, t0: performance.now(), nummer, feld, stoppte: lauf.current !== null, mehrere });
      const u = schiri.current.runter({ id: e.pointerId, typ, zeit: performance.now(), groesse: typ === 'touch' ? Math.max(e.width || 0, e.height || 0) : 0 });
      if (typ === 'touch') props.current.messung.beruehrung(Math.max(e.width || 0, e.height || 0));
      if (u.gross) props.current.messung.verworfen(Math.max(e.width || 0, e.height || 0));
      if (u.mitGeste !== undefined) {
        // the thumb that came down first joins the pinch
        try {
          el.setPointerCapture(u.mitGeste);
        } catch {
          // its moves arrive here anyway
        }
      }
      if (u.fingerZurueck !== undefined) fingerStrichZurueck(u.fingerZurueck);
      if (u.fingerEnde !== undefined) {
        // a late second finger: the first finger's line stays as far as it got (no tap on a task number any more)
        const z0 = zeiger.current.get(u.fingerEnde);
        if (z0) {
          z0.nummer = null;
          z0.abgebrochen = true;
        }
        strichEnde(u.fingerEnde, false);
      }
      if (u.beenden) {
        const g = geste.current;
        geste.current = null;
        halt();
        // the hand touched down just before the pencil: whatever it moved goes back
        if (g && u.gesteZurueck) setze(g.start);
        if (g) festigen();
      }
      if (u.rolle === 'aus') return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // synthetic pointers cannot always be captured; their moves still arrive here
      }
      if (u.rolle === 'stift' || u.rolle === 'finger') {
        halt();
        if (typ === 'pen') {
          stiftStatus.unten = true;
          props.current.messung.stift(e as PointerEvent & { altitudeAngle?: number });
          props.current.onStiftGesehen();
        }
        strichBeginnen(e, q, typ, nummer);
        return;
      }
      // a finger stops a flick, like on iOS
      halt();
      gesteBeginnen();
    };
    const bewegt = (e: PointerEvent) => {
      const z = zeiger.current.get(e.pointerId);
      if (!z || z.nativ || bildZeiger.current.size) return;
      const q = lokal(e);
      z.x = q.x;
      z.y = q.y;
      const rolle = schiri.current.rolle(e.pointerId);
      const lz = lassoZug.current;
      if (lz && lz.zeiger === e.pointerId) {
        const lg = lagenRef.current.find((l) => l.id === lz.seite);
        if (!lg) return;
        const alle = e.getCoalescedEvents?.();
        for (const c of alle?.length ? alle : [e]) {
          const pt = aufSeite(lg, lokal(c));
          const n = lz.punkte.length;
          if (Math.hypot(pt.x - lz.punkte[n - 2], pt.y - lz.punkte[n - 1]) >= 2) lz.punkte.push(pt.x, pt.y);
        }
        setSchleife({ seite: lz.seite, punkte: [...lz.punkte] });
        return;
      }
      if (rolle === 'stift' || rolle === 'finger') strichWeiter(e);
      else if (rolle === 'geste') gesteWeiter();
    };
    const hoch = (e: PointerEvent) => {
      if (bildZeiger.current.delete(e.pointerId)) return;
      const z = zeiger.current.get(e.pointerId);
      if (!z) return;
      if (z.nativ) {
        stiftImFeld.current = performance.now();
        stiftStatus.unten = false;
        stiftStatus.hoch = performance.now();
        schiri.current.hoch(e.pointerId, performance.now());
        zeiger.current.delete(e.pointerId);
        return;
      }
      // text tool: a finger's tap on a field focuses it (the keyboard comes, as in a tap's own handler); a finger's tap
      // or a click beside lets go. Never the hand (the referee turned it away), never while the pencil writes in a field.
      const rolle0 = schiri.current.rolle(e.pointerId);
      // the picture tool: a tap (a finger or the pencil, still within 8 px) takes the picture under it, or lets go of the
      // one taken where there is none (never the hand)
      if (props.current.stift.werkzeug === 'bild' && e.type === 'pointerup' && !z.abgebrochen && !z.stoppte && !z.mehrere && performance.now() - z.t0 < TIPP_MS && Math.hypot(e.clientX - z.x0, e.clientY - z.y0) < 8 && (z.typ !== 'touch' || rolle0 === 'geste')) {
        const bild = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches('.ul-bild[data-bild]')) as HTMLElement | undefined;
        const seite = bild?.closest<HTMLElement>('.ul-seite')?.dataset.seite;
        props.current.onBildWahl(bild && seite ? { seite, id: bild.dataset.bild! } : null);
      }
      // the lasso: a finger's tap beside lets go of what it took
      if (props.current.stift.werkzeug === 'lasso' && e.type === 'pointerup' && z.typ === 'touch' && rolle0 === 'geste' && !z.abgebrochen && !z.stoppte && !z.mehrere && performance.now() - z.t0 < TIPP_MS && Math.hypot(e.clientX - z.x0, e.clientY - z.y0) < 8) props.current.onLassoWahl(null);
      if (props.current.stift.werkzeug === 'text' && e.type === 'pointerup' && performance.now() - z.t0 < TIPP_MS && Math.hypot(e.clientX - z.x0, e.clientY - z.y0) < 10) {
        const offen = document.activeElement as HTMLElement | null;
        const finger = z.typ === 'touch' && rolle0 === 'geste';
        const nachSchrift = performance.now() - stiftImFeld.current < 1500;
        if (z.feld) {
          if (finger && offen !== z.feld) z.feld.focus({ preventScroll: true });
        } else if ((finger || z.typ === 'mouse' || z.typ === 'pen') && !nachSchrift && offen?.classList.contains('ul-eingabe')) offen.blur();
        // nothing being typed in: a tap where there is no field puts a text box there (stage 5); not when it stopped a
        // flick, came with another finger, moved, or was on a tape (that opens or shuts it)
        else if ((finger || z.typ === 'mouse' || z.typ === 'pen') && !nachSchrift && !z.nummer && !z.stoppte && !z.mehrere && Math.hypot(e.clientX - z.x0, e.clientY - z.y0) < 6 && !bandUnter(lokal(e))) textfeldHin(e);
      }
      const rolle = schiri.current.rolle(e.pointerId);
      const lz = lassoZug.current;
      if (lz && lz.zeiger === e.pointerId) {
        lassoZug.current = null;
        setSchleife(null);
        if (e.type === 'pointerup') lassoFertig(lz.seite, lz.punkte);
      } else if (rolle === 'stift' || rolle === 'finger') strichEnde(e.pointerId, false);
      if (z.typ === 'pen') {
        stiftStatus.unten = false;
        stiftStatus.hoch = performance.now();
      }
      if (rolle === 'geste') {
        const blieb = schiri.current.geste.filter((id) => id !== e.pointerId);
        if (blieb.length) {
          schiri.current.hoch(e.pointerId, performance.now());
          zeiger.current.delete(e.pointerId);
          // one finger stays: it goes on scrolling from here
          gesteBeginnen();
          return;
        }
        gesteEnde();
      }
      schiri.current.hoch(e.pointerId, performance.now());
      zeiger.current.delete(e.pointerId);
    };
    const abbruch = (e: PointerEvent) => {
      // a pencil line that the browser cancels is kept as far as it got; a cancelled touch is no tap
      const z = zeiger.current.get(e.pointerId);
      if (z) {
        z.nummer = null;
        z.feld = null;
        z.abgebrochen = true;
      }
      const g = geste.current;
      if (g?.art === 'schieben' && g.zeiger === e.pointerId) g.nummer = null;
      hoch(e);
    };
    const verloren = (e: PointerEvent) => {
      // the capture went without a pointerup (after a pointerup the pointer is already gone, so this does nothing)
      if (zeiger.current.has(e.pointerId)) abbruch(e);
    };
    // a pointer on a picture that lifts outside the surface: the surface is free again
    const bildLos = (e: PointerEvent) => {
      bildZeiger.current.delete(e.pointerId);
    };
    // the page lost the focus (another app, a system dialog): no pointer will come up any more, so all let go
    const allesLos = () => {
      bildZeiger.current.clear();
      if (!zeiger.current.size) return;
      for (const [id, z] of zeiger.current) {
        z.nummer = null;
        z.abgebrochen = true;
        const rolle = schiri.current.rolle(id);
        if (rolle === 'stift' || rolle === 'finger') strichEnde(id, false);
      }
      zeiger.current.clear();
      schiri.current.vergessen();
      stiftStatus.unten = false;
      const g = geste.current;
      geste.current = null;
      if (g) {
        const ziel = eingefangen(k.current);
        if (!gleich(ziel, k.current)) fahre(ziel, 240);
        else festigen();
      }
    };
    const versteckt = () => {
      if (document.visibilityState === 'hidden') allesLos();
    };
    // the browser must not take touches for itself (selection, magnifier, Scribble, its own zoom)
    const beruehrt = (e: TouchEvent) => {
      if (!(e.target as Element).closest('button, a, input, textarea, select')) e.preventDefault();
    };
    const geste0 = (e: Event) => e.preventDefault();
    let festRad: number | null = null;
    const rad = (e: WheelEvent) => {
      e.preventDefault();
      halt();
      const q = lokal(e);
      const faktor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? ansichtRef.current.h : 1;
      if (e.ctrlKey || e.metaKey) {
        // pinch on the trackpad (Chrome sends it as ctrl + wheel)
        const lim = grenzen();
        const z = begrenzt(k.current.z * Math.exp((-e.deltaY * faktor) / 160), lim.zMin, lim.zMax);
        eingepasst.current = false;
        heran.current = null;
        setze(begrenze(zoomeUm(k.current, q, z), inhaltBox(), ansichtRef.current, props.current.rand, props.current.anordnung === 'buehne'));
      } else {
        const dx = (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * faktor;
        const dy = (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * faktor;
        setze(begrenze({ ...k.current, x: k.current.x - dx, y: k.current.y - dy }, inhaltBox(), ansichtRef.current, props.current.rand, props.current.anordnung === 'buehne'));
      }
      if (festRad) clearTimeout(festRad);
      festRad = window.setTimeout(() => {
        festRad = null;
        festigen();
      }, 160);
    };
    // Safari on the Mac: pinch on the trackpad as gesture events (on the iPad the fingers come as pointers instead)
    let safariStart: Kamera | null = null;
    const sGesteStart = (e: Event) => {
      e.preventDefault();
      if (zeiger.current.size) return;
      safariStart = k.current;
    };
    const sGeste = (e: Event) => {
      e.preventDefault();
      const ge = e as Event & { scale?: number; clientX?: number; clientY?: number };
      if (!safariStart || !ge.scale) return;
      const lim = grenzen();
      const q = lokal({ clientX: ge.clientX ?? 0, clientY: ge.clientY ?? 0 });
      eingepasst.current = false;
      setze(begrenze(zoomeUm(safariStart, q, begrenzt(safariStart.z * ge.scale, lim.zMin, lim.zMax)), inhaltBox(), ansichtRef.current, props.current.rand, props.current.anordnung === 'buehne'));
    };
    const sGesteEnde = (e: Event) => {
      e.preventDefault();
      if (!safariStart) return;
      safariStart = null;
      festigen();
    };
    el.addEventListener('pointerdown', runter);
    el.addEventListener('pointermove', bewegt);
    el.addEventListener('pointerup', hoch);
    el.addEventListener('pointercancel', abbruch);
    el.addEventListener('lostpointercapture', verloren);
    window.addEventListener('pointerup', bildLos, true);
    window.addEventListener('pointercancel', bildLos, true);
    window.addEventListener('blur', allesLos);
    document.addEventListener('visibilitychange', versteckt);
    el.addEventListener('touchstart', beruehrt, { passive: false });
    el.addEventListener('touchmove', beruehrt, { passive: false });
    el.addEventListener('wheel', rad, { passive: false });
    el.addEventListener('gesturestart', sGesteStart);
    el.addEventListener('gesturechange', sGeste);
    el.addEventListener('gestureend', sGesteEnde);
    el.addEventListener('contextmenu', geste0);
    return () => {
      el.removeEventListener('pointerdown', runter);
      el.removeEventListener('pointermove', bewegt);
      el.removeEventListener('pointerup', hoch);
      el.removeEventListener('pointercancel', abbruch);
      el.removeEventListener('lostpointercapture', verloren);
      window.removeEventListener('pointerup', bildLos, true);
      window.removeEventListener('pointercancel', bildLos, true);
      window.removeEventListener('blur', allesLos);
      document.removeEventListener('visibilitychange', versteckt);
      el.removeEventListener('touchstart', beruehrt);
      el.removeEventListener('touchmove', beruehrt);
      el.removeEventListener('wheel', rad);
      el.removeEventListener('gesturestart', sGesteStart);
      el.removeEventListener('gesturechange', sGeste);
      el.removeEventListener('gestureend', sGesteEnde);
      el.removeEventListener('contextmenu', geste0);
      if (festRad) clearTimeout(festRad);
    };
    // the handlers read everything through refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // — size of the view and the canvases —

  useLayoutEffect(() => {
    const el = huelle.current!;
    const messen = () => {
      const b = el.clientWidth;
      const h = el.clientHeight;
      if (!b || !h) return;
      const roh = window.devicePixelRatio || 1;
      // the canvases cover the view; iOS draws none above 16.7 million pixels
      const d = Math.min(roh, Math.sqrt(MAX_FLAECHE / (b * h)));
      dprRef.current = d;
      for (const c of [cMarker.current, cStift.current, cNass.current, cLaser.current]) {
        if (!c) continue;
        c.width = Math.round(b * d);
        c.height = Math.round(h * d);
        c.style.width = `${b}px`;
        c.style.height = `${h}px`;
      }
      const alt = ansichtRef.current;
      const neu = { x: 0, y: 0, b, h };
      ansichtRef.current = neu;
      setDpr(roh);
      setAnsicht(neu);
      if (!bereit.current) return;
      // keep the place: the same page at the top; fitted stays fitted (during a camera move: the place it was going to)
      const kam = fahrtZiel.current ?? k.current;
      const lg = lagenRef.current[Math.max(0, aktuelleSeite(lagenRef.current, kam, alt))];
      const oben = zuWelt(kam, { x: 0, y: props.current.rand.oben }).y;
      const g = grenzen();
      const z = eingepasst.current ? g.fit : begrenzt(kam.z, g.zMin, g.zMax);
      const ziel = lg ? { z, x: kam.x, y: props.current.rand.oben - oben * z } : { ...kam, z };
      halt();
      setze(eingefangen(ziel));
      festigen();
    };
    messen();
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // — the free edge at the top changed (other bar, safe area): what was at the top moves along —

  const obenAlt = useRef(p.rand.oben);
  useLayoutEffect(() => {
    const d = p.rand.oben - obenAlt.current;
    obenAlt.current = p.rand.oben;
    if (!d || !bereit.current) return;
    const kam = fahrtZiel.current ?? k.current;
    halt();
    setze(eingefangen({ ...kam, y: kam.y + d }));
    festigen();
  }, [p.rand.oben, eingefangen, festigen, halt, setze]);

  // — layout: first view, page turned on the stage, arrangement switched, PDF added —

  const vorige = useRef<{ lagen: Lage[]; anordnung: string; aktuell: string } | null>(null);
  useLayoutEffect(() => {
    if (!ansicht) return;
    const alt = vorige.current;
    const altLagen = lagenRef.current;
    lagenRef.current = lagen;
    vorige.current = { lagen, anordnung: p.anordnung, aktuell: p.aktuell };
    const g = grenzen();
    const { rand } = p;
    const a = ansichtRef.current;
    const oben = (lg: Lage, y: number, z: number, x?: number): Kamera => ({ z, x: x ?? 0, y: rand.oben - (lg.r.y + y) * z });
    let ziel: Kamera;
    if (!alt) {
      // first view: where the teacher was, or the first page fitted to the width
      const s = p.start;
      const lg = s ? lagen.find((l) => l.id === s.seite) : undefined;
      if (s && lg) {
        eingepasst.current = s.eingepasst;
        ziel = oben(lg, s.y, s.eingepasst ? g.fit : begrenzt(s.faktor * g.fit, g.zMin, g.zMax));
      } else {
        eingepasst.current = true;
        ziel = oben(lagen[0], 0, g.fit);
      }
      bereit.current = true;
    } else if (p.anordnung === 'buehne' && alt.anordnung === 'buehne' && alt.aktuell !== p.aktuell) {
      // another page on the stage: fitted, from the top
      eingepasst.current = true;
      heran.current = null;
      ziel = oben(lagen[0], 0, g.fit);
    } else {
      // keep the place: the same page at the same height, the same zoom
      const kam = k.current;
      const i = aktuelleSeite(altLagen, kam, a);
      const altLg = altLagen[Math.max(0, i)];
      const neuLg = altLg && lagen.find((l) => l.id === altLg.id);
      const y = altLg ? zuWelt(kam, { x: 0, y: rand.oben }).y - altLg.r.y : 0;
      const z = eingepasst.current ? g.fit : kam.z;
      ziel = neuLg ? oben(neuLg, Math.max(-rand.oben / z, y), z, kam.x) : { ...kam, z };
    }
    halt();
    geste.current = null;
    setze(eingefangen(ziel));
    festigen();
    trockenNeu();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lagen, ansicht === null]);

  // pages laid out anew at the committed zoom: the layer's transform must match in the same frame
  useLayoutEffect(() => {
    malenRef.current();
  }, [zc, zuSehen]);

  // new ink: the dry canvas takes the finished stroke in the same frame the wet one lets it go
  useLayoutEffect(() => {
    trockenAlt.current = true;
    if (nassLeeren.current && cNass.current) {
      nassLeeren.current = false;
      leeren(cNass.current.getContext('2d')!);
    }
    malenRef.current();
  }, [p.tinte, p.aufgedeckt]);

  // a tool change ends the laser's trail
  useEffect(() => {
    if (p.stift.werkzeug !== 'laser') {
      laser.current = { spur: [], unten: false, zeiger: null };
      if (cLaser.current) leeren(cLaser.current.getContext('2d')!);
    }
  }, [p.stift.werkzeug]);

  useEffect(
    () => () => {
      halt();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (ruheTimer.current) clearTimeout(ruheTimer.current);
      if (festTimer.current) clearTimeout(festTimer.current);
    },
    [halt],
  );

  // — what the bar and the keys can ask —

  useEffect(() => {
    p.steuer.current = {
      einpassen() {
        heran.current = null;
        eingepasst.current = true;
        const a = ansichtRef.current;
        const kam = fahrtZiel.current ?? k.current;
        const g = grenzen();
        fahre(eingefangen(zoomeUm(kam, { x: a.b / 2, y: props.current.rand.oben }, g.fit)), 300);
      },
      zeigeSeite(id) {
        const lg = lagenRef.current.find((l) => l.id === id);
        if (!lg) return;
        const kam = fahrtZiel.current ?? k.current;
        fahre(eingefangen({ z: kam.z, x: kam.x, y: props.current.rand.oben - lg.r.y * kam.z }), 320);
      },
      siehtSeite(id) {
        // a good part of the page (or half of a short one) is in view
        const lg = lagenRef.current.find((l) => l.id === id);
        if (!lg) return false;
        const kam = fahrtZiel.current ?? k.current;
        const a = ansichtRef.current;
        const oben = Math.max(lg.r.y * kam.z + kam.y, props.current.rand.oben);
        const unten = Math.min((lg.r.y + lg.r.h) * kam.z + kam.y, a.h - props.current.rand.unten);
        return unten - oben >= Math.min(120, lg.r.h * kam.z * 0.5);
      },
      scrollen(dy) {
        const kam = fahrtZiel.current ?? k.current;
        fahre(eingefangen({ ...kam, y: kam.y - dy }), 180);
      },
      zurueck() {
        const h = heran.current;
        if (!h) return false;
        heran.current = null;
        eingepasst.current = Math.abs(h.vorher.z - grenzen().fit) < 1e-3;
        fahre(eingefangen(h.vorher), 320);
        return true;
      },
      zoom: () => ({ z: k.current.z, fit: grenzen().fit }),
      zeigeFeld(el, unten) {
        const h = huelle.current;
        if (!h) return;
        const r = el.getBoundingClientRect();
        const v = h.getBoundingClientRect();
        const a = ansichtRef.current;
        const { rand } = props.current;
        const oben = r.top - v.top;
        const untenKante = r.bottom - v.top;
        const links = r.left - v.left;
        const rechts = r.right - v.left;
        const frei = { oben: rand.oben + 8, unten: a.h - unten - 12, links: rand.seite, rechts: a.b - rand.seite };
        let dy = 0;
        if (untenKante > frei.unten) dy = frei.unten - untenKante;
        if (oben + dy < frei.oben) dy = frei.oben - oben;
        let dx = 0;
        if (rechts > frei.rechts) dx = frei.rechts - rechts;
        if (links + dx < frei.links) dx = frei.links - links;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        fahre(eingefangen({ ...k.current, x: k.current.x + dx, y: k.current.y + dy }), 220);
      },
      sichtAufSeite(id) {
        const lg = lagenRef.current.find((l) => l.id === id);
        if (!lg) return null;
        const kam = fahrtZiel.current ?? k.current;
        const a = ansichtRef.current;
        const { rand } = props.current;
        const o = zuWelt(kam, { x: rand.seite, y: rand.oben });
        const u = zuWelt(kam, { x: a.b - rand.seite, y: a.h - rand.unten });
        const x0 = Math.max(lg.r.x, o.x);
        const y0 = Math.max(lg.r.y, o.y);
        const x1 = Math.min(lg.r.x + lg.r.b, u.x);
        const y1 = Math.min(lg.r.y + lg.r.h, u.y);
        if (x1 - x0 < 40 || y1 - y0 < 40) return null;
        return { x: x0 - lg.r.x, y: y0 - lg.r.y, b: x1 - x0, h: y1 - y0 };
      },
    };
  });

  const zeigen = zuSehen.map((i) => lagen[i]).filter(Boolean);
  const bildWaehlen = (seite: string, id: string | null) => p.onBildWahl(id ? { seite, id } : null);
  const namenZeigen = p.anordnung === 'reihe' && ABSTAND * zc >= 30;

  return (
    <div ref={huelle} className="ul-flaeche" style={{ '--ul-zc': zc } as CSSProperties} data-zoom={zc.toFixed(4)} data-striche={Object.values(p.tinte).reduce((n, s) => n + s.length, 0)}>
      <div ref={inhalt} className="ul-inhalt">
        {zeigen.map((lg) => {
          const s = seitenNach.get(lg.id)!;
          const zu = s.art === 'loesung' && !p.aufgedeckt.has(s.id);
          return (
            <div key={lg.id} className={`ul-seite is-${s.art}`} data-seite={lg.id} style={{ left: lg.r.x * zc, top: lg.r.y * zc, width: lg.r.b * zc, height: lg.r.h * zc }}>
              {namenZeigen && (
                <div className="ul-seiten-name">
                  <div className="ul-seiten-titel">
                    <b>{s.kurz}</b>
                    {s.titel && <span>{s.titel}</span>}
                  </div>
                  {s.art === 'loesung' && !zu && (
                    <button type="button" className="ul-verdecken" onClick={() => p.onAufdecken(s.id, false)}>
                      <Icon icon={EyeOff} size={14} />
                      Verdecken
                    </button>
                  )}
                </div>
              )}
              {!namenZeigen && p.anordnung === 'reihe' && s.art === 'loesung' && !zu && (
                <button type="button" className="ul-verdecken is-auf-seite" onClick={() => p.onAufdecken(s.id, false)}>
                  <Icon icon={EyeOff} size={14} />
                  Verdecken
                </button>
              )}
              {(s.art === 'blatt' || (s.art === 'loesung' && !zu)) && <BlattInhalt doc={p.doc} index={s.blatt!} loesung={s.art === 'loesung'} massstab={zc} nachId={p.blockNachId} />}
              {zu && <Verdeckt name={s.kurz} onAufdecken={() => p.onAufdecken(s.id, true)} />}
              {s.art === 'blatt' && <Felder seite={s.id} werte={p.eingaben[s.id]} tippen={p.stift.werkzeug === 'text'} korrektur={p.stift.textKorrektur} onText={p.onText} onStellen={p.onStellen} />}
              {s.art === 'foto' && s.foto && <FotoInhalt quelle={p.bildQuelle} datei={s.foto} />}
              {s.art === 'tafel' && s.vorlage && <TafelVorlage vorlage={s.vorlage} b={lg.r.b} h={lg.r.h} />}
              {!zu && (
                <BildEbene
                  seite={lg.id}
                  bilder={p.bilder[lg.id]}
                  greifbar={p.stift.werkzeug === 'bild'}
                  gewaehlt={p.bildWahl?.seite === lg.id ? p.bildWahl.id : null}
                  massstab={zc}
                  b={lg.r.b}
                  h={lg.r.h}
                  quelle={p.bildQuelle}
                  onWahl={bildWaehlen}
                  onAendern={p.onBildAendern}
                  onWeg={p.onBildWeg}
                  onDoppel={p.onBildDoppel}
                  onEbene={p.onBildEbene}
                  onErsetzen={p.onBildErsetzen}
                />
              )}
              {!zu && (
                <TextfeldEbene
                  seite={lg.id}
                  felder={p.textfelder[lg.id]}
                  tippen={p.stift.werkzeug === 'text'}
                  massstab={zc}
                  b={lg.r.b}
                  h={lg.r.h}
                  korrektur={p.stift.textKorrektur}
                  onAendern={p.onTextfeldAendern}
                  onWeg={p.onTextfeldWeg}
                  onStufe={p.onTextfeldStufe}
                />
              )}
              {schleife?.seite === lg.id && schleife.punkte.length >= 4 && (
                <svg className="ul-schleife" viewBox={`0 0 ${lg.r.b} ${lg.r.h}`} preserveAspectRatio="none" aria-hidden="true">
                  <polygon points={schleife.punkte.join(' ')} vectorEffect="non-scaling-stroke" />
                </svg>
              )}
              {!zu && p.stift.werkzeug === 'lasso' && p.lassoWahl?.seite === lg.id && (
                <LassoEbene
                  seite={lg.id}
                  wahl={p.lassoWahl.wahl}
                  striche={p.tinte[lg.id]}
                  bilder={p.bilder[lg.id]}
                  felder={p.textfelder[lg.id]}
                  massstab={zc}
                  b={lg.r.b}
                  aktionen={p.lassoAktionen}
                  onLive={(t) => lassoLiveSetzen(lg.id, p.lassoWahl?.wahl.striche ?? [], t)}
                />
              )}
              {s.art === 'pdf' && s.pdf && <PdfInhalt quelle={p.quelle} pdfId={s.pdf.id} nr={s.pdf.seite} breite={lg.r.b * zc} hoehe={lg.r.h * zc} dpr={dpr} detail={details[lg.id] ?? null} />}
            </div>
          );
        })}
      </div>
      <canvas ref={cMarker} className="ul-tinte is-marker" aria-hidden="true" />
      <canvas ref={cStift} className="ul-tinte" aria-hidden="true" />
      <canvas ref={cNass} className="ul-tinte is-nass" aria-hidden="true" />
      <canvas ref={cLaser} className="ul-tinte" aria-hidden="true" />
      {/* the bars of the pages, over the ink (Deckel.tsx) */}
      <div ref={deckel} className="ul-inhalt is-deckel">
        {zeigen.map((lg) => (
          <div key={lg.id} className="ul-seite-deckel" data-deckel={lg.id} style={{ left: lg.r.x * zc, top: lg.r.y * zc, width: lg.r.b * zc, height: lg.r.h * zc }} />
        ))}
      </div>
    </div>
  );
}
