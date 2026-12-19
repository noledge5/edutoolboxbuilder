// Labor Unterricht: what the pen leaves on a page. A stroke keeps its points in page coordinates (world units of its
// page, 794 wide), so it stays on the page at every zoom. Stored as plain numbers with a version, read back leniently:
// a broken stroke is left out, never the whole page.
import { getStroke } from 'perfect-freehand';
import type { Rechteck } from './geometrie';

export type Werkzeug = 'stift' | 'marker' | 'radierer' | 'laser' | 'text';
export type StrichArt = 'stift' | 'marker';

export interface Farbe {
  v: string;
  l: string;
  /** The colour on the canvas. */
  wert: string;
}

/** Pen colours: the ink of the sheets and the red and blue of the app's pen (src/styles/tokens.css, --ink-*). */
export const STIFT_FARBEN: Farbe[] = [
  { v: 'schwarz', l: 'Schwarz', wert: '#201e1d' },
  { v: 'blau', l: 'Blau', wert: '#2a63c8' },
  { v: 'rot', l: 'Rot', wert: '#d1392e' },
];

/** Marker colours: light, so that multiplied over the page black text stays black. */
export const MARKER_FARBEN: Farbe[] = [
  { v: 'gelb', l: 'Gelb', wert: '#ffe14a' },
  { v: 'gruen', l: 'Grün', wert: '#b5ec9c' },
  { v: 'pink', l: 'Pink', wert: '#ffb6dc' },
];

/** Pen widths in page units (at zoom 1); the pressure makes a line up to half thinner or thicker. */
export const STIFT_BREITEN = [
  { v: 'fein', l: 'Fein', wert: 2.4 },
  { v: 'kraeftig', l: 'Kräftig', wert: 4.6 },
];
/** The marker covers a line of body text (15 px Figtree, line height 23 px). */
export const MARKER_BREITE = 17;

export const farbWert = (art: StrichArt, v: string) => ((art === 'marker' ? MARKER_FARBEN : STIFT_FARBEN).find((f) => f.v === v) ?? (art === 'marker' ? MARKER_FARBEN[0] : STIFT_FARBEN[0])).wert;

export interface Strich {
  id: string;
  art: StrichArt;
  farbe: string;
  /** Width in page units. */
  breite: number;
  /** x, y, pressure, x, y, pressure … in page units; pressure 0 … 1. */
  punkte: number[];
  /** The pressure comes from a pencil; otherwise the line takes its shape from the speed. */
  druck: boolean;
}

/** The strokes of every page, by page id, in drawing order. */
export type Tinte = Record<string, Strich[]>;

let zaehler = 0;
/** An id for a stroke: unique on this device, short. */
export const strichId = () => `s${Date.now().toString(36)}${(zaehler++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const runde = (n: number, stellen: number) => {
  const f = 10 ** stellen;
  return Math.round(n * f) / f;
};

/** A point for a stroke: two decimals for x and y (a hundredth of a page pixel), pressure in hundredths. */
export const punkt = (x: number, y: number, p: number): [number, number, number] => [runde(x, 2), runde(y, 2), runde(Math.min(1, Math.max(0, p)), 2)];

export const STAND_VERSION = 1;

/** The ink as it is stored: version, then per page its strokes with rounded numbers. */
export function tinteSpeichern(t: Tinte): { v: number; seiten: Tinte } {
  const seiten: Tinte = {};
  for (const [id, striche] of Object.entries(t)) {
    if (!striche.length) continue;
    seiten[id] = striche.map((s) => ({ ...s, breite: runde(s.breite, 2), punkte: s.punkte.map((n) => runde(n, 2)) }));
  }
  return { v: STAND_VERSION, seiten };
}

const istObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** One stored stroke, checked; null when it cannot be drawn. */
export function strichLesen(r: unknown): Strich | null {
  if (!istObj(r) || !Array.isArray(r.punkte)) return null;
  const punkte = r.punkte.map(Number);
  if (punkte.length < 3 || punkte.length % 3 || punkte.some((n) => !Number.isFinite(n))) return null;
  const art: StrichArt = r.art === 'marker' ? 'marker' : 'stift';
  const breite = Number(r.breite);
  const farben = art === 'marker' ? MARKER_FARBEN : STIFT_FARBEN;
  return {
    id: typeof r.id === 'string' && r.id ? r.id : strichId(),
    art,
    farbe: farben.some((f) => f.v === r.farbe) ? String(r.farbe) : farben[0].v,
    breite: Number.isFinite(breite) && breite > 0 ? Math.min(60, breite) : art === 'marker' ? MARKER_BREITE : STIFT_BREITEN[0].wert,
    punkte,
    druck: r.druck === true,
  };
}

/** Stored ink read back: unknown versions give nothing (never a wrong drawing), broken strokes are left out. */
export function tinteLesen(raw: unknown): Tinte {
  if (!istObj(raw) || raw.v !== STAND_VERSION || !istObj(raw.seiten)) return {};
  const out: Tinte = {};
  for (const [id, liste] of Object.entries(raw.seiten)) {
    if (!Array.isArray(liste)) continue;
    const striche = liste.map(strichLesen).filter((s): s is Strich => !!s);
    if (striche.length) out[id] = striche;
  }
  return out;
}

export const anzahlStriche = (t: Tinte) => Object.values(t).reduce((n, s) => n + s.length, 0);

/** Distance from a point to the segment a–b. */
function zurStrecke(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

/** Whether the eraser at x, y (radius r, page units) touches the stroke. */
export function trifft(s: Strich, x: number, y: number, r: number): boolean {
  const p = s.punkte;
  const reichweite = r + s.breite / 2;
  if (p.length === 3) return Math.hypot(x - p[0], y - p[1]) <= reichweite;
  for (let k = 0; k + 5 < p.length; k += 3) if (zurStrecke(x, y, p[k], p[k + 1], p[k + 3], p[k + 4]) <= reichweite) return true;
  return false;
}

/** Whether the eraser moving from a to b (radius r) touches the stroke: samples along the way, so a fast swipe catches it too. */
export function trifftWeg(s: Strich, ax: number, ay: number, bx: number, by: number, r: number): boolean {
  const schritte = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / Math.max(1, r)));
  for (let i = 0; i <= schritte; i++) if (trifft(s, ax + ((bx - ax) * i) / schritte, ay + ((by - ay) * i) / schritte, r)) return true;
  return false;
}

/** The box around a stroke, with its width (pressure can make it up to half wider). */
export function rahmen(s: Strich): Rechteck {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let k = 0; k + 2 < s.punkte.length; k += 3) {
    x0 = Math.min(x0, s.punkte[k]);
    y0 = Math.min(y0, s.punkte[k + 1]);
    x1 = Math.max(x1, s.punkte[k]);
    y1 = Math.max(y1, s.punkte[k + 1]);
  }
  const pad = s.breite * 0.8 + 1;
  return { x: x0 - pad, y: y0 - pad, b: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
}

/** The outline of a stroke (perfect-freehand): a polygon in page units. `fertig` false while it is drawn. */
export function umriss(s: Pick<Strich, 'art' | 'breite' | 'punkte' | 'druck'>, fertig = true, extra: number[] = []): number[][] {
  const pts: number[][] = [];
  const alle = extra.length ? s.punkte.concat(extra) : s.punkte;
  for (let k = 0; k + 2 < alle.length; k += 3) pts.push([alle[k], alle[k + 1], alle[k + 2]]);
  const marker = s.art === 'marker';
  return getStroke(pts, {
    size: s.breite,
    // a little lag smooths the hand; less than the app's slides (0.45), so the line keeps up with the pencil
    streamline: 0.32,
    smoothing: 0.5,
    thinning: marker ? 0 : s.druck ? 0.5 : 0.35,
    simulatePressure: !marker && !s.druck,
    easing: (t) => Math.sin((t * Math.PI) / 2),
    last: fertig,
  });
}

/** Strokes for the speed test: 300 short scribbles over the page, the same every time (seeded). */
export function teststriche(anzahl: number, breite: number, hoehe: number, samen = 7): Strich[] {
  let z = samen;
  const zufall = () => {
    z = (z * 16807) % 2147483647;
    return (z - 1) / 2147483646;
  };
  const out: Strich[] = [];
  const spalten = 6;
  const zeilen = Math.ceil(anzahl / spalten);
  for (let i = 0; i < anzahl; i++) {
    const zx = 60 + ((i % spalten) + 0.5) * ((breite - 120) / spalten);
    const zy = 80 + (Math.floor(i / spalten) + 0.5) * ((hoehe - 160) / zeilen);
    const punkte: number[] = [];
    const n = 18 + Math.floor(zufall() * 14);
    const w = 30 + zufall() * 50;
    // one wave per stroke, like a quick scribble
    const wellen = 1 + zufall() * 1.5;
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1);
      punkte.push(...punkt(zx - w / 2 + w * t, zy + Math.sin(t * Math.PI * 2 * wellen) * 6, 0.35 + 0.3 * Math.sin(t * Math.PI)));
    }
    const art: StrichArt = i % 10 === 9 ? 'marker' : 'stift';
    out.push({
      id: strichId(),
      art,
      farbe: art === 'marker' ? MARKER_FARBEN[i % 3].v : STIFT_FARBEN[i % 3].v,
      breite: art === 'marker' ? MARKER_BREITE : STIFT_BREITEN[0].wert,
      punkte,
      druck: true,
    });
  }
  return out;
}
