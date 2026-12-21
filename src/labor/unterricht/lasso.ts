// Labor Unterricht, stage 7: the lasso (S9, the competitors' "Lasso"). A loop drawn round strokes, text boxes and
// pictures takes them; then they move together, scale at a corner, change colour, and are copied, cut, duplicated or
// deleted. Pure geometry here (page units), tested in lasso.test.ts; the loop and the frame are drawn in Flaeche.tsx
// and LassoEbene.tsx.
import { umriss as bildUmriss, type Bild } from './bilder';
import type { Rechteck } from './geometrie';
import { bandEcken, eigeneFarbe, MARKER_FARBEN, rahmen, STIFT_FARBEN, type Strich } from './tinte';
import { STUFEN, stufePx, type Stufe, type Textfeld } from './textfelder';

/** What a loop took on one page, by id. */
export interface Auswahl {
  striche: string[];
  textfelder: string[];
  bilder: string[];
}

export const istLeer = (a: Auswahl) => !a.striche.length && !a.textfelder.length && !a.bilder.length;
export const anzahl = (a: Auswahl) => a.striche.length + a.textfelder.length + a.bilder.length;

/** A stroke is taken when more than this share of its points lies inside the loop. */
export const ANTEIL = 0.5;

/** Whether x, y lies inside the polygon (x, y pairs; even-odd, so a loop that crosses itself still works). */
export function imVieleck(x: number, y: number, vieleck: number[]): boolean {
  let drin = false;
  const n = Math.floor(vieleck.length / 2);
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = vieleck[2 * i];
    const yi = vieleck[2 * i + 1];
    const xj = vieleck[2 * j];
    const yj = vieleck[2 * j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}

/** The share of a stroke's points inside the loop; a tape counts by its corners and its middle. */
export function anteilDrin(s: Strich, schleife: number[]): number {
  const pts: [number, number][] = [];
  if (s.art === 'band') {
    const e = bandEcken(s);
    pts.push(...e, [e.reduce((a, c) => a + c[0], 0) / 4, e.reduce((a, c) => a + c[1], 0) / 4]);
  } else for (let k = 0; k + 2 < s.punkte.length; k += 3) pts.push([s.punkte[k], s.punkte[k + 1]]);
  if (!pts.length) return 0;
  return pts.filter(([x, y]) => imVieleck(x, y, schleife)).length / pts.length;
}

/**
 * What a loop takes: strokes (pen, marker, tape) with most of their points inside, text boxes and pictures whose middle
 * is inside. `felder` are the text boxes with their boxes as laid out (their size comes from the text).
 */
export function auswaehlen(schleife: number[], striche: Strich[], felder: (Rechteck & { id: string })[], bilder: Bild[]): Auswahl {
  if (schleife.length < 6) return { striche: [], textfelder: [], bilder: [] };
  return {
    striche: striche.filter((s) => anteilDrin(s, schleife) > ANTEIL).map((s) => s.id),
    textfelder: felder.filter((f) => imVieleck(f.x + f.b / 2, f.y + f.h / 2, schleife)).map((f) => f.id),
    bilder: bilder.filter((b) => imVieleck(b.x + b.b / 2, b.y + b.h / 2, schleife)).map((b) => b.id),
  };
}

/** A move and a scale: a point p goes to o + (p − o) · f + d. */
export interface Wandel {
  dx: number;
  dy: number;
  f: number;
  ox: number;
  oy: number;
}

export const KEIN_WANDEL: Wandel = { dx: 0, dy: 0, f: 1, ox: 0, oy: 0 };
export const istRuhig = (t: Wandel) => !t.dx && !t.dy && t.f === 1;

export const wandelX = (t: Wandel, x: number) => t.ox + (x - t.ox) * t.f + t.dx;
export const wandelY = (t: Wandel, y: number) => t.oy + (y - t.oy) * t.f + t.dy;

const r2 = (n: number) => Math.round(n * 100) / 100;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** A stroke moved and scaled: its points and its width (within what a stored stroke may have). */
export function strichGewandelt(s: Strich, t: Wandel): Strich {
  if (istRuhig(t)) return s;
  const punkte = s.punkte.slice();
  for (let k = 0; k + 2 < punkte.length; k += 3) {
    punkte[k] = r2(wandelX(t, punkte[k]));
    punkte[k + 1] = r2(wandelY(t, punkte[k + 1]));
  }
  const breite = t.f === 1 ? s.breite : r2(Math.min(s.art === 'band' ? 400 : 60, Math.max(0.3, s.breite * t.f)));
  return { ...s, punkte, breite };
}

/** A picture moved and scaled about the same point: its middle goes along, its size grows with the factor. */
export function bildGewandelt(b: Bild, t: Wandel): Bild {
  if (istRuhig(t)) return b;
  const nb = b.b * t.f;
  const nh = b.h * t.f;
  return { ...b, x: r1(wandelX(t, b.x + b.b / 2) - nb / 2), y: r1(wandelY(t, b.y + b.h / 2) - nh / 2), b: r1(nb), h: r1(nh) };
}

/** The size of a text box nearest to its font scaled by f. */
export function stufeFuer(s: Stufe, f: number): Stufe {
  const ziel = stufePx(s) * f;
  return STUFEN.reduce((a, b) => (Math.abs(Math.log(b.px / ziel)) < Math.abs(Math.log(a.px / ziel)) ? b : a)).v;
}

/** A text box moved (its corner) and scaled (its size step). */
export function feldGewandelt(f: Textfeld, t: Wandel): Textfeld {
  if (istRuhig(t)) return f;
  return { ...f, x: r1(wandelX(t, f.x)), y: r1(wandelY(t, f.y)), stufe: t.f === 1 ? f.stufe : stufeFuer(f.stufe, t.f) };
}

/** The box round strokes and other boxes (text boxes, pictures as turned), or null when there is nothing. */
export function rahmenUm(striche: Strich[], kaesten: Rechteck[]): Rechteck | null {
  const alle = [...striche.map(rahmen), ...kaesten];
  if (!alle.length) return null;
  const x0 = Math.min(...alle.map((r) => r.x));
  const y0 = Math.min(...alle.map((r) => r.y));
  const x1 = Math.max(...alle.map((r) => r.x + r.b));
  const y1 = Math.max(...alle.map((r) => r.y + r.h));
  return { x: x0, y: y0, b: x1 - x0, h: y1 - y0 };
}

export const bildKasten = (b: Bild): Rechteck => bildUmriss(b);

/** A selection never gets smaller than this on its longer side (page units), and at most this many times larger. */
export const MIN_GROESSE = 16;
export const MAX_FAKTOR = 6;

/**
 * Scaling at the bottom right corner of the frame: its top left corner stays, the factor is how far the pointer went
 * along the diagonal, within the limits.
 */
export function eckWandel(r: Rechteck, p: { x: number; y: number }): Wandel {
  const dd = r.b * r.b + r.h * r.h || 1;
  let f = ((p.x - r.x) * r.b + (p.y - r.y) * r.h) / dd;
  f = Math.min(Math.max(f, MIN_GROESSE / Math.max(r.b, r.h, 1)), MAX_FAKTOR);
  return { dx: 0, dy: 0, f, ox: r.x, oy: r.y };
}

/** The frame after a change. */
export const rahmenGewandelt = (r: Rechteck, t: Wandel): Rechteck => ({ x: wandelX(t, r.x), y: wandelY(t, r.y), b: r.b * t.f, h: r.h * t.f });

/**
 * A stroke in a pen colour: the pen takes it; a marker only one of its own light colours of that name (it must stay
 * light, MARKER_FARBEN); a tape keeps its colour (it covers). Unchanged: the same object.
 */
export function strichGefaerbt(s: Strich, farbe: string): Strich {
  if (s.art === 'stift') return s.farbe !== farbe && (STIFT_FARBEN.some((f) => f.v === farbe) || eigeneFarbe(farbe)) ? { ...s, farbe } : s;
  if (s.art === 'marker') return MARKER_FARBEN.some((f) => f.v === farbe) && s.farbe !== farbe ? { ...s, farbe } : s;
  return s;
}

/** What was copied: the items with their places, and the frame round them. */
export interface Ablage {
  striche: Strich[];
  textfelder: Textfeld[];
  bilder: Bild[];
  rahmen: Rechteck;
}


/** What a selection copies: deep enough copies of the items and the frame round them (page units of its page). */
export function ablageVon(a: Auswahl, striche: Strich[], felder: Textfeld[], bilder: Bild[], rahmen: Rechteck): Ablage {
  const s = new Set(a.striche);
  const f = new Set(a.textfelder);
  const b = new Set(a.bilder);
  return {
    striche: striche.filter((x) => s.has(x.id)).map((x) => ({ ...x, punkte: [...x.punkte] })),
    textfelder: felder.filter((x) => f.has(x.id)).map((x) => ({ ...x })),
    bilder: bilder.filter((x) => b.has(x.id)).map((x) => ({ ...x })),
    rahmen: { ...rahmen },
  };
}

/**
 * The copied items placed again: the middle of their frame at (x, y), every item with a new id (`id(art)`), kept on a
 * page of width b and height h (the frame is moved in, not scaled). Pictures share their bytes (`datei`).
 */
export function ablageEinfuegen(ab: Ablage, x: number, y: number, b: number, h: number, id: (art: 'strich' | 'feld' | 'bild') => string): { striche: Strich[]; textfelder: Textfeld[]; bilder: Bild[]; auswahl: Auswahl } {
  const r = ab.rahmen;
  const zx = Math.min(Math.max(x - r.b / 2, 0), Math.max(0, b - r.b));
  const zy = Math.min(Math.max(y - r.h / 2, 0), Math.max(0, h - r.h));
  const t: Wandel = { dx: zx - r.x, dy: zy - r.y, f: 1, ox: 0, oy: 0 };
  const striche = ab.striche.map((s) => ({ ...strichGewandelt(s, t), id: id('strich') }));
  const textfelder = ab.textfelder.map((f) => ({ ...feldGewandelt(f, t), id: id('feld') }));
  const bilder = ab.bilder.map((bb) => ({ ...bildGewandelt(bb, t), id: id('bild') }));
  return { striche, textfelder, bilder, auswahl: { striche: striche.map((s) => s.id), textfelder: textfelder.map((f) => f.id), bilder: bilder.map((bb) => bb.id) } };
}
