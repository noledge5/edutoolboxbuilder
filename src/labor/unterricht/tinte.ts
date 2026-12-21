// Labor Unterricht: what the pen leaves on a page. A stroke keeps its points in page coordinates (world units of its
// page, 794 wide), so it stays on the page at every zoom. Stored as plain numbers with a version, read back leniently:
// a broken stroke is left out, never the whole page.
import { getStroke } from 'perfect-freehand';
import type { Rechteck } from './geometrie';

export type Werkzeug = 'stift' | 'marker' | 'radierer' | 'laser' | 'text' | 'band' | 'bild' | 'lasso';
/** A tape (Abdeckband) is a straight strip that covers what lies under it; a tap uncovers it and covers it again. */
export type StrichArt = 'stift' | 'marker' | 'band';

export interface Farbe {
  v: string;
  l: string;
  /** The colour on the canvas. */
  wert: string;
}

/**
 * Pen colours, the whole palette (wish of 18.12.): first the ink of the sheets and the red and blue of the app's pen
 * (src/styles/tokens.css, --ink-*), then the rest; every one dark enough to read on white at the beamer. Besides these
 * a pen can take any colour of its own (`#rrggbb`).
 */
export const STIFT_FARBEN: Farbe[] = [
  { v: 'schwarz', l: 'Schwarz', wert: '#201e1d' },
  { v: 'blau', l: 'Blau', wert: '#2a63c8' },
  { v: 'rot', l: 'Rot', wert: '#d1392e' },
  { v: 'gruen', l: 'Grün', wert: '#23864a' },
  { v: 'orange', l: 'Orange', wert: '#e06a12' },
  { v: 'grau', l: 'Grau', wert: '#6d6a67' },
  { v: 'dunkelblau', l: 'Dunkelblau', wert: '#1f3c88' },
  { v: 'hellblau', l: 'Hellblau', wert: '#1d94d2' },
  { v: 'tuerkis', l: 'Türkis', wert: '#0f9690' },
  { v: 'dunkelgruen', l: 'Dunkelgrün', wert: '#1d5e36' },
  { v: 'ocker', l: 'Ocker', wert: '#c08a00' },
  { v: 'braun', l: 'Braun', wert: '#875230' },
  { v: 'lila', l: 'Lila', wert: '#7442c0' },
  { v: 'pink', l: 'Pink', wert: '#cf2f86' },
];

/** Marker colours: light, so that multiplied over the page black text stays black. */
export const MARKER_FARBEN: Farbe[] = [
  { v: 'gelb', l: 'Gelb', wert: '#ffe14a' },
  { v: 'gruen', l: 'Grün', wert: '#b5ec9c' },
  { v: 'pink', l: 'Pink', wert: '#ffb6dc' },
  { v: 'blau', l: 'Blau', wert: '#a9d8ff' },
  { v: 'orange', l: 'Orange', wert: '#ffc78a' },
  { v: 'lila', l: 'Lila', wert: '#d9c2ff' },
];

/**
 * Tape colours: opaque, so that nothing shows through, soft ones like washi tape, white that almost vanishes on the
 * paper (a gap to fill in) and black that hides for sure. Besides these a tape can take a colour of its own.
 */
export const BAND_FARBEN: Farbe[] = [
  { v: 'sand', l: 'Sand', wert: '#ead9ad' },
  { v: 'gelb', l: 'Gelb', wert: '#f6e27a' },
  { v: 'pfirsich', l: 'Pfirsich', wert: '#f8cfae' },
  { v: 'rosa', l: 'Rosa', wert: '#f4c7d0' },
  { v: 'flieder', l: 'Flieder', wert: '#d9cdf0' },
  { v: 'himmel', l: 'Himmel', wert: '#c3daf5' },
  { v: 'mint', l: 'Mint', wert: '#bfe4cf' },
  { v: 'grau', l: 'Grau', wert: '#d4d0cb' },
  { v: 'weiss', l: 'Weiß', wert: '#fbfaf7' },
  { v: 'schwarz', l: 'Schwarz', wert: '#33302d' },
];

/** What is printed on a tape. */
export type BandMuster = 'streifen' | 'uni' | 'punkte' | 'karo';
export const BAND_MUSTER: { v: BandMuster; l: string }[] = [
  { v: 'streifen', l: 'Streifen' },
  { v: 'uni', l: 'Einfarbig' },
  { v: 'punkte', l: 'Punkte' },
  { v: 'karo', l: 'Karo' },
];

/** A range for a slider, in page units: from, to, and where a new device starts. */
export interface Spanne {
  min: number;
  max: number;
  std: number;
}

/** Pen widths in page units (at zoom 1), from a fine fineliner (0.2 mm) to a felt pen (4 mm). */
export const STIFT_BREITE: Spanne = { min: 0.8, max: 15, std: 2.4 };
/** The marker by default covers a line of body text (15 px Figtree, line height 23 px). */
export const MARKER_SPANNE: Spanne = { min: 6, max: 40, std: 17 };
/** A tape by default covers a line of body text (23 px) and a little more; up to a block of several lines. */
export const BAND_BREITE: Spanne = { min: 14, max: 150, std: 28 };

/** The laser's colours: bright ones, seen on the beamer over any page. */
export const LASER_FARBEN: Farbe[] = [
  { v: 'rot', l: 'Rot', wert: '#e61414' },
  { v: 'gruen', l: 'Grün', wert: '#0fae48' },
  { v: 'blau', l: 'Blau', wert: '#1f6fff' },
  { v: 'orange', l: 'Orange', wert: '#ff8a00' },
  { v: 'pink', l: 'Pink', wert: '#ff2d9b' },
];
export const laserFarbe = (v: string) => (LASER_FARBEN.find((f) => f.v === v) ?? LASER_FARBEN[0]).wert;
/** The laser's dot (radius in screen px) and how long its trail stays (ms; 0: only the dot). */
export const LASER_GROESSE: Spanne = { min: 3, max: 14, std: 6 };
export const LASER_SPUR: Spanne = { min: 0, max: 3000, std: 650 };
/** The eraser's radius in screen px: the same under the pencil at every zoom. */
export const RADIERER_GROESSE: Spanne = { min: 5, max: 48, std: 11 };
/** Typed text, in percent of the sheet's own size. */
export const TEXT_GROESSE: Spanne = { min: 70, max: 170, std: 100 };

/** The face of typed text: the sheet's, a handwriting (Kalam, as the app's pen labels) or a typewriter. */
export type TextSchrift = 'blatt' | 'hand' | 'maschine';
export const TEXT_SCHRIFTEN: { v: TextSchrift; l: string; css: string }[] = [
  { v: 'blatt', l: 'Blatt', css: 'inherit' },
  { v: 'hand', l: 'Handschrift', css: '"Kalam", "Patrick Hand", cursive' },
  { v: 'maschine', l: 'Maschine', css: '"JetBrains Mono", ui-monospace, Menlo, monospace' },
];

/** Widths as they were named before the sliders (stored settings from then). */
export const ALTE_BREITEN: Record<string, number> = { fein: 2.4, kraeftig: 4.6, schmal: 28, breit: 52 };
/** Smoothing as it was named before the slider (stored settings from then), as percent. */
export const ALTE_GLAETTUNG: Record<string, number> = { wenig: 15, mittel: 35, stark: 70 };

/** Page units in millimetres on the printed A4 sheet (794 units are 210 mm). */
export const inMm = (einheiten: number) => (einheiten * 210) / 794;

/**
 * perfect-freehand's streamline for a smoothing slider (0 … 100). The real smoothing happens on the points
 * (glaetten.ts); this only takes the last bit of jitter out of the outline.
 */
export const streamlineVon = (prozent: number) => 0.08 + 0.3 * (Math.min(100, Math.max(0, prozent)) / 100);
/** Strokes stored before smoothing could be chosen were drawn with this. */
export const GLATT_STANDARD = 0.32;

/** A colour of its own (the pen's colour picker). */
export const eigeneFarbe = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

export const farbenVon = (art: StrichArt) => (art === 'marker' ? MARKER_FARBEN : art === 'band' ? BAND_FARBEN : STIFT_FARBEN);
/** Pen and tape can take a colour of their own; the marker cannot (it must stay light, see MARKER_FARBEN). */
export const eigeneErlaubt = (art: StrichArt) => art !== 'marker';

/** The marker's width on strokes from before its slider. */
export const MARKER_BREITE = MARKER_SPANNE.std;

export const farbWert = (art: StrichArt, v: string) => {
  if (eigeneErlaubt(art) && eigeneFarbe(v)) return v.toLowerCase();
  const farben = farbenVon(art);
  return (farben.find((f) => f.v === v) ?? farben[0]).wert;
};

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
  /** Smoothing (streamline, 0 … 1); missing on strokes from before it could be chosen (GLATT_STANDARD). */
  glatt?: number;
  /** A tape that was tapped open: only its outline shows. */
  offen?: boolean;
  /** A tape's pattern; missing: stripes. */
  muster?: BandMuster;
  /** A tape laid as an area (a rectangle from its first to its last point) instead of a strip. */
  flaeche?: boolean;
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
    seiten[id] = striche.map((s) => ({ ...s, breite: runde(s.breite, 2), punkte: s.punkte.map((n) => runde(n, 2)), ...(s.glatt === undefined ? {} : { glatt: runde(s.glatt, 2) }) }));
  }
  return { v: STAND_VERSION, seiten };
}

const istObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** One stored stroke, checked; null when it cannot be drawn. */
export function strichLesen(r: unknown): Strich | null {
  if (!istObj(r) || !Array.isArray(r.punkte)) return null;
  const punkte = r.punkte.map(Number);
  if (punkte.length < 3 || punkte.length % 3 || punkte.some((n) => !Number.isFinite(n))) return null;
  const art: StrichArt = r.art === 'marker' ? 'marker' : r.art === 'band' ? 'band' : 'stift';
  const breite = Number(r.breite);
  const farben = farbenVon(art);
  const glatt = Number(r.glatt);
  const s: Strich = {
    id: typeof r.id === 'string' && r.id ? r.id : strichId(),
    art,
    farbe: farben.some((f) => f.v === r.farbe) || (eigeneErlaubt(art) && eigeneFarbe(r.farbe)) ? String(r.farbe) : farben[0].v,
    breite: Number.isFinite(breite) && breite > 0 ? Math.min(art === 'band' ? 400 : 60, breite) : art === 'marker' ? MARKER_BREITE : art === 'band' ? BAND_BREITE.std : STIFT_BREITE.std,
    punkte,
    druck: r.druck === true,
  };
  if (r.glatt !== undefined && r.glatt !== null && Number.isFinite(glatt)) s.glatt = Math.min(1, Math.max(0, glatt));
  if (art === 'band' && r.offen === true) s.offen = true;
  if (art === 'band' && BAND_MUSTER.some((m) => m.v === r.muster) && r.muster !== 'streifen') s.muster = r.muster as BandMuster;
  if (art === 'band' && r.flaeche === true) s.flaeche = true;
  return s;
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

/** Whether a circle at x, y (radius r) touches the straight strip a–b of half width w (square ends, as a tape). */
function aufStreifen(x: number, y: number, ax: number, ay: number, bx: number, by: number, w: number, r: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const l = Math.hypot(dx, dy);
  if (!l) return Math.hypot(x - ax, y - ay) <= w + r;
  const laengs = ((x - ax) * dx + (y - ay) * dy) / l;
  const quer = Math.abs((x - ax) * dy - (y - ay) * dx) / l;
  return laengs >= -r && laengs <= l + r && quer <= w + r;
}

/** Whether the eraser at x, y (radius r, page units) touches the stroke. */
export function trifft(s: Strich, x: number, y: number, r: number): boolean {
  const p = s.punkte;
  const reichweite = r + s.breite / 2;
  if (s.art === 'band' && s.flaeche && p.length >= 6) {
    const [x0, x1] = [Math.min(p[0], p[p.length - 3]), Math.max(p[0], p[p.length - 3])];
    const [y0, y1] = [Math.min(p[1], p[p.length - 2]), Math.max(p[1], p[p.length - 2])];
    return x >= x0 - r && x <= x1 + r && y >= y0 - r && y <= y1 + r;
  }
  if (s.art === 'band' && p.length >= 6) return aufStreifen(x, y, p[0], p[1], p[p.length - 3], p[p.length - 2], s.breite / 2, r);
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

/** Shorter than this (page units) a tape is no tape but a tap. */
export const BAND_MIN = 12;

/**
 * The four corners of a tape (a straight strip from its first to its last point), in page units; a tape too short to
 * have a direction lies flat. The corners go along one long edge (1 → 2), across the end (2 → 3, torn), back along the
 * other edge (3 → 4) and across the start (4 → 1, torn); 4 → 1 points the same way as 2 → 1 turned left. An area is a
 * rectangle with its torn ends left and right.
 */
export function bandEcken(s: Pick<Strich, 'breite' | 'punkte' | 'flaeche'>): [number, number][] {
  const p = s.punkte;
  if (s.flaeche && p.length >= 6) {
    const [x0, x1] = [Math.min(p[0], p[p.length - 3]), Math.max(p[0], p[p.length - 3])];
    const [y0, y1] = [Math.min(p[1], p[p.length - 2]), Math.max(p[1], p[p.length - 2])];
    return [
      [x0, y1],
      [x1, y1],
      [x1, y0],
      [x0, y0],
    ];
  }
  const ax = p[0];
  const ay = p[1];
  const bx = p.length >= 6 ? p[p.length - 3] : ax + 1;
  const by = p.length >= 6 ? p[p.length - 2] : ay;
  const l = Math.hypot(bx - ax, by - ay) || 1;
  const nx = (-(by - ay) / l) * (s.breite / 2);
  const ny = ((bx - ax) / l) * (s.breite / 2);
  return [
    [ax + nx, ay + ny],
    [bx + nx, by + ny],
    [bx - nx, by - ny],
    [ax - nx, ay - ny],
  ];
}

/** The tape on top under a point (page units), or null. */
export function bandAn(striche: Strich[], x: number, y: number, r = 0): Strich | null {
  for (let i = striche.length - 1; i >= 0; i--) {
    const s = striche[i];
    if (s.art === 'band' && trifft(s, x, y, r)) return s;
  }
  return null;
}

/** The box around a stroke, with its width (pressure can make it up to half wider). */
export function rahmen(s: Strich): Rechteck {
  if (s.art === 'band') {
    const e = bandEcken(s);
    const xs = e.map((c) => c[0]);
    const ys = e.map((c) => c[1]);
    // the torn ends reach a little past the corners
    const x = Math.min(...xs) - 4;
    const y = Math.min(...ys) - 4;
    return { x, y, b: Math.max(...xs) + 4 - x, h: Math.max(...ys) + 4 - y };
  }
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
export function umriss(s: Pick<Strich, 'art' | 'breite' | 'punkte' | 'druck' | 'glatt'>, fertig = true, extra: number[] = []): number[][] {
  const pts: number[][] = [];
  const alle = extra.length ? s.punkte.concat(extra) : s.punkte;
  for (let k = 0; k + 2 < alle.length; k += 3) pts.push([alle[k], alle[k + 1], alle[k + 2]]);
  const marker = s.art === 'marker';
  return getStroke(pts, {
    size: s.breite,
    // a little lag smooths the hand (by default less than the app's slides, 0.45, so the line keeps up with the pencil)
    streamline: s.glatt ?? GLATT_STANDARD,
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
      breite: art === 'marker' ? MARKER_BREITE : STIFT_BREITE.std,
      punkte,
      druck: true,
    });
  }
  return out;
}
