// Labor Unterricht, stage 6: pictures on a page (S9 "Bilder und Fotos", wish of 18.12. "Bilder einfügen und Fotos
// machen"). An image lies on its page in page units, turned about its middle; its bytes are kept apart, on this device,
// under `bild:<datei>` (speicher.ts), so a duplicate shares them. Moved, scaled and turned with the tool "Bild"
// (BildEbene.tsx); with the other tools it only shows, and ink goes over it. Pure functions here, tested in bilder.test.ts.

export interface Bild {
  id: string;
  /** Top left corner of the unturned box, page units. */
  x: number;
  y: number;
  /** Size, page units. */
  b: number;
  h: number;
  /** Degrees clockwise about the middle, 0 … 360. */
  drehung: number;
  /** The key of its bytes. */
  datei: string;
}

/** Images by page. */
export type Bilder = Record<string, Bild[]>;

/** At most this many images on a page. */
export const MAX_BILDER = 100;

/** The shorter side never gets smaller than this (page units): a handle must still be reachable. */
export const MIN_KANTE = 24;

/** Turning snaps to level and upright within this many degrees. */
export const EINRASTEN_GRAD = 6;

/** How much of an image stays on its page at least (page units, or half the image when it is smaller). */
const REST = 40;

const istObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const zahl = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** An angle in 0 … 360. */
export const drehungNormal = (g: number) => (Number.isFinite(g) ? ((g % 360) + 360) % 360 : 0);

/** An angle snapped to a multiple of 90° when it is within EINRASTEN_GRAD of it. */
export function drehungEinrasten(g: number): number {
  const n = drehungNormal(g);
  const ziel = Math.round(n / 90) * 90;
  return Math.abs(n - ziel) <= EINRASTEN_GRAD ? drehungNormal(ziel) : Math.round(n * 10) / 10;
}

/** Stored images read back leniently: what is not an image is left out. Two images with one id: the first stays. */
export function bilderLesen(raw: unknown): Bilder {
  const out: Bilder = {};
  if (!istObj(raw)) return out;
  for (const [seite, liste] of Object.entries(raw)) {
    if (!Array.isArray(liste)) continue;
    const ids = new Set<string>();
    const bilder: Bild[] = [];
    for (const b of liste) {
      if (!istObj(b) || typeof b.id !== 'string' || !b.id || ids.has(b.id) || typeof b.datei !== 'string' || !b.datei) continue;
      if (!zahl(b.x) || !zahl(b.y) || !zahl(b.b) || !zahl(b.h) || b.b <= 0 || b.h <= 0) continue;
      ids.add(b.id);
      bilder.push({ id: b.id, x: b.x, y: b.y, b: b.b, h: b.h, drehung: zahl(b.drehung) ? drehungNormal(b.drehung) : 0, datei: b.datei });
      if (bilder.length >= MAX_BILDER) break;
    }
    if (bilder.length) out[seite] = bilder;
  }
  return out;
}

/** A new image on a page (none when the page is full or the id is taken). */
export function bildDazu(t: Bilder, seite: string, b: Bild): Bilder {
  const liste = t[seite] ?? [];
  if (liste.length >= MAX_BILDER || liste.some((x) => x.id === b.id)) return t;
  return { ...t, [seite]: [...liste, b] };
}

/** An image changed (place, size, turn). Unchanged, or no such image: the same object. */
export function bildAendern(t: Bilder, seite: string, id: string, teil: Partial<Omit<Bild, 'id' | 'datei'>>): Bilder {
  const liste = t[seite];
  const i = liste?.findIndex((b) => b.id === id) ?? -1;
  if (i < 0) return t;
  const alt = liste[i];
  const neu: Bild = { ...alt, ...teil, ...(teil.drehung !== undefined ? { drehung: drehungNormal(teil.drehung) } : {}) };
  if (neu.x === alt.x && neu.y === alt.y && neu.b === alt.b && neu.h === alt.h && neu.drehung === alt.drehung) return t;
  const out = [...liste];
  out[i] = neu;
  return { ...t, [seite]: out };
}

/** An image taken away (and an empty page with it). */
export function bildWeg(t: Bilder, seite: string, id: string): Bilder {
  const liste = t[seite];
  if (!liste?.some((b) => b.id === id)) return t;
  const rest = liste.filter((b) => b.id !== id);
  const out = { ...t };
  if (rest.length) out[seite] = rest;
  else delete out[seite];
  return out;
}

export const anzahlBilder = (t: Bilder) => Object.values(t).reduce((n, l) => n + l.length, 0);

/** Without the pages whose ids start with this (a PDF or a photo page taken away). */
/** Without the pages of `praefix` (ending in '-': `pdf-x-` takes `pdf-x-0`, `foto-x-` takes `foto-x` but never `foto-xy`). */
export const bilderOhne = (t: Bilder, praefix: string) => Object.fromEntries(Object.entries(t).filter(([k]) => !(k + '-').startsWith(praefix)));

/** The keys of the bytes the images use. */
export const bildDateien = (t: Bilder) => new Set(Object.values(t).flatMap((l) => l.map((b) => b.datei)));

/** The box around an image as it is turned (page units). */
export function umriss(b: Pick<Bild, 'x' | 'y' | 'b' | 'h' | 'drehung'>): { x: number; y: number; b: number; h: number } {
  const w = (b.drehung * Math.PI) / 180;
  const c = Math.abs(Math.cos(w));
  const s = Math.abs(Math.sin(w));
  const bb = b.b * c + b.h * s;
  const hh = b.b * s + b.h * c;
  const mx = b.x + b.b / 2;
  const my = b.y + b.h / 2;
  return { x: mx - bb / 2, y: my - hh / 2, b: bb, h: hh };
}

/** An image kept at least partly on its page (B × H): its box overlaps the page by REST, or by half its size. */
export function bildEinfangen<T extends Pick<Bild, 'x' | 'y' | 'b' | 'h' | 'drehung'>>(b: T, B: number, H: number): T {
  const u = umriss(b);
  const rx = Math.min(REST, u.b / 2);
  const ry = Math.min(REST, u.h / 2);
  const mx = Math.min(Math.max(b.x + b.b / 2, rx - u.b / 2), B - rx + u.b / 2);
  const my = Math.min(Math.max(b.y + b.h / 2, ry - u.h / 2), H - ry + u.h / 2);
  const x = Math.round((mx - b.b / 2) * 10) / 10;
  const y = Math.round((my - b.h / 2) * 10) / 10;
  return x === b.x && y === b.y ? b : { ...b, x, y };
}

/**
 * Where a new image goes (natB × natH pixels): inside about 60 % of the page's width and inside the visible part of
 * the page (`sicht`, page units; null: the whole page), centred there. Small pictures keep their size (a tiny one is
 * brought to 160 on its longer side), nothing is made smaller than MIN_KANTE.
 */
export function platzFuerBild(natB: number, natH: number, seite: { b: number; h: number }, sicht: { x: number; y: number; b: number; h: number } | null): { x: number; y: number; b: number; h: number } {
  const nb = natB > 0 ? natB : 1;
  const nh = natH > 0 ? natH : 1;
  const s = sicht ?? { x: 0, y: 0, b: seite.b, h: seite.h };
  const passt = Math.min((seite.b * 0.6) / nb, (s.b * 0.9) / nb, (s.h * 0.85) / nh);
  const klein = Math.max(1, 160 / Math.max(nb, nh));
  let f = Math.min(passt, klein);
  // a tiny picture grows to MIN_KANTE, but the 60 % of the page win: a thin strip is never wider (or higher) than the page
  f = Math.min(Math.max(f, MIN_KANTE / Math.min(nb, nh)), (seite.b * 0.6) / nb, (seite.h * 0.85) / nh);
  const b = Math.round(nb * f * 10) / 10;
  const h = Math.round(nh * f * 10) / 10;
  const x = Math.round((s.x + s.b / 2 - b / 2) * 10) / 10;
  const y = Math.round((s.y + s.h / 2 - h / 2) * 10) / 10;
  return { x, y, b, h };
}

/** A copy of an image a little down and to the right, under a new id (the same bytes), still on the page. */
export function versetzt(b: Bild, id: string, B: number, H: number): Bild {
  return bildEinfangen({ ...b, id, x: b.x + 24, y: b.y + 24 }, B, H);
}

/**
 * Scaling at a corner: the opposite corner stays where it is, the aspect is kept. `ecke` gives the dragged corner
 * (sx, sy: -1 left/top, 1 right/bottom), `p` the pointer on the page. Never smaller than MIN_KANTE on the shorter side,
 * never larger than `gross` on the longer.
 */
export function skaliert(b: Bild, sx: number, sy: number, p: { x: number; y: number }, gross: number): Pick<Bild, 'x' | 'y' | 'b' | 'h'> {
  const w = (b.drehung * Math.PI) / 180;
  const cos = Math.cos(w);
  const sin = Math.sin(w);
  const mx = b.x + b.b / 2;
  const my = b.y + b.h / 2;
  // the opposite corner on the page
  const lx = (-sx * b.b) / 2;
  const ly = (-sy * b.h) / 2;
  const ox = mx + lx * cos - ly * sin;
  const oy = my + lx * sin + ly * cos;
  // the pointer in the image's own frame, from that corner, along the diagonal
  const vx = (p.x - ox) * cos + (p.y - oy) * sin;
  const vy = -(p.x - ox) * sin + (p.y - oy) * cos;
  const dx = sx * b.b;
  const dy = sy * b.h;
  let t = (vx * dx + vy * dy) / (dx * dx + dy * dy);
  t = Math.max(t, MIN_KANTE / Math.min(b.b, b.h));
  t = Math.min(t, gross / Math.max(b.b, b.h));
  const nb = b.b * t;
  const nh = b.h * t;
  const kx = (sx * nb) / 2;
  const ky = (sy * nh) / 2;
  const nx = ox + kx * cos - ky * sin;
  const ny = oy + kx * sin + ky * cos;
  return { x: nx - nb / 2, y: ny - nh / 2, b: nb, h: nh };
}
