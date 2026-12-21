// Labor Unterricht, stage 5: text boxes anywhere on a page (S7 "schwebende Textfelder", wish of 18.12. "Textfelder zum
// Tippen", and large type for the class discussion). With the text tool, a tap where there is no field puts a box there;
// it is typed into like the sheet's fields (keyboard, hardware keyboard, Scribble), moved by its handle, comes in three
// sizes, and goes when it is left empty or deleted. Kept per page, on this device, like the ink. Pure functions here,
// tested in textfelder.test.ts.
import { MAX_TEXT } from './eingaben';
import { eigeneFarbe, STIFT_FARBEN } from './tinte';

export type Stufe = 'klein' | 'mittel' | 'gross';

/** The three sizes (page units, the sheet's body text is 15): small notes, writing along, large for the class. */
export const STUFEN: { v: Stufe; l: string; px: number }[] = [
  { v: 'klein', l: 'Klein', px: 16 },
  { v: 'mittel', l: 'Mittel', px: 26 },
  { v: 'gross', l: 'Groß', px: 44 },
];

export const stufePx = (s: Stufe) => (STUFEN.find((x) => x.v === s) ?? STUFEN[1]).px;
export const naechsteStufe = (s: Stufe): Stufe => STUFEN[(STUFEN.findIndex((x) => x.v === s) + 1) % STUFEN.length].v;

export interface Textfeld {
  id: string;
  /** Top left corner, page units. */
  x: number;
  y: number;
  stufe: Stufe;
  text: string;
  /** A pen colour of its own (stage 7, the lasso's colour); missing: the colour set for text. */
  farbe?: string;
}

/** Boxes by page. */
export type Textfelder = Record<string, Textfeld[]>;

/** At most this many boxes on a page. */
export const MAX_FELDER = 200;

const istObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * Stored boxes read back leniently: what is not a box is left out, and so is a box without text (one left empty when
 * the page went away). Two boxes with one id: the first stays.
 */
export function textfelderLesen(raw: unknown): Textfelder {
  const out: Textfelder = {};
  if (!istObj(raw)) return out;
  for (const [seite, liste] of Object.entries(raw)) {
    if (!Array.isArray(liste)) continue;
    const ids = new Set<string>();
    const felder: Textfeld[] = [];
    for (const f of liste) {
      if (!istObj(f) || typeof f.id !== 'string' || !f.id || ids.has(f.id) || typeof f.text !== 'string' || !f.text.trim()) continue;
      if (!Number.isFinite(f.x) || !Number.isFinite(f.y)) continue;
      ids.add(f.id);
      const feld: Textfeld = { id: f.id, x: f.x as number, y: f.y as number, stufe: STUFEN.some((s) => s.v === f.stufe) ? (f.stufe as Stufe) : 'mittel', text: f.text.slice(0, MAX_TEXT) };
      if (STIFT_FARBEN.some((c) => c.v === f.farbe) || eigeneFarbe(f.farbe)) feld.farbe = f.farbe as string;
      felder.push(feld);
      if (felder.length >= MAX_FELDER) break;
    }
    if (felder.length) out[seite] = felder;
  }
  return out;
}

/** A new box on a page (none when the page is full). */
export function textfeldDazu(t: Textfelder, seite: string, f: Textfeld): Textfelder {
  const liste = t[seite] ?? [];
  if (liste.length >= MAX_FELDER || liste.some((x) => x.id === f.id)) return t;
  return { ...t, [seite]: [...liste, { ...f, text: f.text.slice(0, MAX_TEXT) }] };
}

/** A box changed (text, place, size). Unchanged, or no such box: the same object. */
export function textfeldAendern(t: Textfelder, seite: string, id: string, teil: Partial<Omit<Textfeld, 'id'>>): Textfelder {
  const liste = t[seite];
  const i = liste?.findIndex((f) => f.id === id) ?? -1;
  if (i < 0) return t;
  const alt = liste[i];
  const neu: Textfeld = { ...alt, ...teil, ...(teil.text !== undefined ? { text: teil.text.slice(0, MAX_TEXT) } : {}) };
  if (neu.x === alt.x && neu.y === alt.y && neu.stufe === alt.stufe && neu.text === alt.text && neu.farbe === alt.farbe) return t;
  const out = [...liste];
  out[i] = neu;
  return { ...t, [seite]: out };
}

/** A box taken away (and an empty page with it). */
export function textfeldWeg(t: Textfelder, seite: string, id: string): Textfelder {
  const liste = t[seite];
  if (!liste?.some((f) => f.id === id)) return t;
  const rest = liste.filter((f) => f.id !== id);
  const out = { ...t };
  if (rest.length) out[seite] = rest;
  else delete out[seite];
  return out;
}

/** Without the boxes left empty (when the text tool is put away). Nothing empty: the same object. */
export function ohneLeere(t: Textfelder): Textfelder {
  if (!Object.values(t).some((l) => l.some((f) => !f.text.trim()))) return t;
  const out: Textfelder = {};
  for (const [seite, liste] of Object.entries(t)) {
    const voll = liste.filter((f) => f.text.trim());
    if (voll.length) out[seite] = voll;
  }
  return out;
}

export const anzahlTextfelder = (t: Textfelder) => Object.values(t).reduce((n, l) => n + l.filter((f) => f.text.trim()).length, 0);

/** Without the pages whose ids start with this (a PDF taken away). */
export const textfelderOhne = (t: Textfelder, praefix: string) => Object.fromEntries(Object.entries(t).filter(([k]) => !(k + '-').startsWith(praefix)));

/**
 * Where a new box goes for a tap at x, y (page units): its first line's middle at the tap, its left edge a little
 * before it, and inside the page.
 */
export function platzFuer(x: number, y: number, stufe: Stufe, b: number, h: number): { x: number; y: number } {
  const px = stufePx(stufe);
  const zeile = px * 1.3;
  return {
    x: Math.min(Math.max(0, x - px * 0.15), Math.max(0, b - px * 2.4)),
    y: Math.min(Math.max(0, y - zeile / 2), Math.max(0, h - zeile)),
  };
}
