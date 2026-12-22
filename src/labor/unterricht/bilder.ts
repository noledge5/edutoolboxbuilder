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
  /** Stage 8 — the part of the picture shown (shares of its width and height; none: all of it). Non-destructive. */
  zuschnitt?: Zuschnitt;
  /** Mirrored left to right, upside down. */
  spiegelH?: boolean;
  spiegelV?: boolean;
  /** 0.1 … 1 (none: 1). */
  deckkraft?: number;
  /** A frame round it (none: none). */
  rahmen?: Rahmen;
}

/** A part of a picture: shares 0 … 1 of its width and height. */
export interface Zuschnitt {
  x: number;
  y: number;
  b: number;
  h: number;
}

export type Rahmen = 'linie' | 'schatten' | 'rund' | 'kreis';
export const RAHMEN: { v: Rahmen | null; l: string }[] = [
  { v: null, l: 'Ohne' },
  { v: 'linie', l: 'Linie' },
  { v: 'schatten', l: 'Schatten' },
  { v: 'rund', l: 'Rund' },
  { v: 'kreis', l: 'Kreis' },
];

/** Opacity never below this: a picture stays findable. */
export const MIN_DECKKRAFT = 0.1;
/** A cut part is never smaller than this share of the picture. */
const MIN_SCHNITT = 0.02;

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
      const neu: Bild = { id: b.id, x: b.x, y: b.y, b: b.b, h: b.h, drehung: zahl(b.drehung) ? drehungNormal(b.drehung) : 0, datei: b.datei };
      const z = zuschnittLesen(b.zuschnitt);
      if (z) neu.zuschnitt = z;
      if (b.spiegelH === true) neu.spiegelH = true;
      if (b.spiegelV === true) neu.spiegelV = true;
      if (zahl(b.deckkraft) && b.deckkraft < 1) neu.deckkraft = Math.max(MIN_DECKKRAFT, b.deckkraft);
      if (RAHMEN.some((r) => r.v && r.v === b.rahmen)) neu.rahmen = b.rahmen as Rahmen;
      bilder.push(neu);
      if (bilder.length >= MAX_BILDER) break;
    }
    if (bilder.length) out[seite] = bilder;
  }
  return out;
}

/** A cut read back: inside the picture, not too small, and not the whole of it (then none). */
export function zuschnittLesen(raw: unknown): Zuschnitt | undefined {
  if (!istObj(raw) || !zahl(raw.x) || !zahl(raw.y) || !zahl(raw.b) || !zahl(raw.h)) return undefined;
  const x = Math.min(Math.max(raw.x, 0), 1 - MIN_SCHNITT);
  const y = Math.min(Math.max(raw.y, 0), 1 - MIN_SCHNITT);
  const b = Math.min(Math.max(raw.b, MIN_SCHNITT), 1 - x);
  const h = Math.min(Math.max(raw.h, MIN_SCHNITT), 1 - y);
  return istGanz({ x, y, b, h }) ? undefined : { x, y, b, h };
}

const istGanz = (z: Zuschnitt) => z.x < 1e-4 && z.y < 1e-4 && z.b > 1 - 1e-4 && z.h > 1 - 1e-4;
const gleichWert = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (istObj(a) && istObj(b)) return Object.keys({ ...a, ...b }).every((k) => a[k] === b[k]);
  return false;
};
/** Two pictures alike in every field (a missing field and undefined are alike). */
export const bildGleich = (a: Bild, b: Bild) => (Object.keys({ ...a, ...b }) as (keyof Bild)[]).every((k) => gleichWert(a[k], b[k]));

/** A new image on a page (none when the page is full or the id is taken). */
export function bildDazu(t: Bilder, seite: string, b: Bild): Bilder {
  const liste = t[seite] ?? [];
  if (liste.length >= MAX_BILDER || liste.some((x) => x.id === b.id)) return t;
  return { ...t, [seite]: [...liste, b] };
}

/** An image changed (place, size, turn). Unchanged, or no such image: the same object. */
export function bildAendern(t: Bilder, seite: string, id: string, teil: Partial<Omit<Bild, 'id'>>): Bilder {
  const liste = t[seite];
  const i = liste?.findIndex((b) => b.id === id) ?? -1;
  if (i < 0) return t;
  const alt = liste[i];
  const neu: Bild = { ...alt, ...teil, ...(teil.drehung !== undefined ? { drehung: drehungNormal(teil.drehung) } : {}) };
  // fields set to undefined (or to what they mean when missing) go: the stored picture stays small
  for (const k of Object.keys(neu) as (keyof Bild)[]) if (neu[k] === undefined || (k === 'deckkraft' && neu.deckkraft! >= 1) || ((k === 'spiegelH' || k === 'spiegelV') && !neu[k])) delete neu[k];
  if (neu.zuschnitt && istGanz(neu.zuschnitt)) delete neu.zuschnitt;
  if (bildGleich(neu, alt)) return t;
  const out = [...liste];
  out[i] = neu;
  return { ...t, [seite]: out };
}

/** An image to the front (last, over the others) or to the back (first). */
export function bildEbene(t: Bilder, seite: string, id: string, wohin: 'vorn' | 'hinten'): Bilder {
  const liste = t[seite];
  const i = liste?.findIndex((b) => b.id === id) ?? -1;
  if (i < 0 || (wohin === 'vorn' ? i === liste.length - 1 : i === 0)) return t;
  const rest = liste.filter((_, k) => k !== i);
  return { ...t, [seite]: wohin === 'vorn' ? [...rest, liste[i]] : [liste[i], ...rest] };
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


/**
 * Cutting a picture (stage 8): `d` is the part to show in what the eye sees (mirroring done), as shares of the
 * whole picture. The box goes where that part lies now, turned with the picture; the stored cut is in the picture's own
 * frame (unmirrored). The whole picture's box follows from the current one and its cut.
 */
export function zugeschnitten(b: Bild, d: Zuschnitt): Bild {
  const z = b.zuschnitt ?? { x: 0, y: 0, b: 1, h: 1 };
  const zs = sichtSchnitt(b, z);
  const gb = b.b / z.b;
  const gh = b.h / z.h;
  // in the picture's frame, from the box's middle: the whole picture's top left corner, then the new part's middle
  const lx = -b.b / 2 - zs.x * gb;
  const ly = -b.h / 2 - zs.y * gh;
  const cx = lx + (d.x + d.b / 2) * gb;
  const cy = ly + (d.y + d.h / 2) * gh;
  const w = (b.drehung * Math.PI) / 180;
  const mx = b.x + b.b / 2 + cx * Math.cos(w) - cy * Math.sin(w);
  const my = b.y + b.h / 2 + cx * Math.sin(w) + cy * Math.cos(w);
  const nb = d.b * gb;
  const nh = d.h * gh;
  const neu: Bild = { ...b, x: r1b(mx - nb / 2), y: r1b(my - nh / 2), b: r1b(nb), h: r1b(nh) };
  const roh = sichtSchnitt(b, d);
  const fest = zuschnittLesen(roh);
  if (fest) neu.zuschnitt = fest;
  else delete neu.zuschnitt;
  return neu;
}

/** A cut between the picture's own frame and what the eye sees (the same both ways: mirroring is its own inverse). */
export function sichtSchnitt(b: Pick<Bild, 'spiegelH' | 'spiegelV'>, z: Zuschnitt): Zuschnitt {
  return { x: b.spiegelH ? 1 - z.x - z.b : z.x, y: b.spiegelV ? 1 - z.y - z.h : z.y, b: z.b, h: z.h };
}

const r1b = (n: number) => Math.round(n * 10) / 10;

/**
 * A part kept to an aspect (width : height of the part in page units, `gb` × `gh` the whole picture): as large as
 * fits inside the part it was, about its middle.
 */
export function schnittVerhaeltnis(d: Zuschnitt, verh: number, gb: number, gh: number): Zuschnitt {
  const w = d.b * gb;
  const h = d.h * gh;
  let nw = w;
  let nh = w / verh;
  if (nh > h) [nw, nh] = [h * verh, h];
  const mx = d.x + d.b / 2;
  const my = d.y + d.h / 2;
  const b = nw / gb;
  const hh = nh / gh;
  return { x: Math.min(Math.max(mx - b / 2, 0), 1 - b), y: Math.min(Math.max(my - hh / 2, 0), 1 - hh), b, h: hh };
}

/**
 * A part changed by a handle (`kante`: which sides move, -1/1 for left/right and top/bottom, 0 not) by dx, dy
 * (shares); 'mitte' moves it whole. Inside the picture, never smaller than `min` (shares), and with an aspect kept
 * at the corners when `verh` is given (`gb` × `gh` page units of the whole picture).
 */
export function schnittZiehen(d: Zuschnitt, kante: [number, number] | 'mitte', dx: number, dy: number, min: { b: number; h: number }, verh: number | null, gb: number, gh: number): Zuschnitt {
  if (kante === 'mitte') return { ...d, x: Math.min(Math.max(d.x + dx, 0), 1 - d.b), y: Math.min(Math.max(d.y + dy, 0), 1 - d.h) };
  const [sx, sy] = kante;
  let x0 = d.x;
  let x1 = d.x + d.b;
  let y0 = d.y;
  let y1 = d.y + d.h;
  if (sx < 0) x0 = Math.min(Math.max(x0 + dx, 0), x1 - min.b);
  if (sx > 0) x1 = Math.max(Math.min(x1 + dx, 1), x0 + min.b);
  if (sy < 0) y0 = Math.min(Math.max(y0 + dy, 0), y1 - min.h);
  if (sy > 0) y1 = Math.max(Math.min(y1 + dy, 1), y0 + min.h);
  let out = { x: x0, y: y0, b: x1 - x0, h: y1 - y0 };
  if (verh && sx && sy) {
    // the corner across stays; the size follows the longer of the two moves, kept inside the picture
    const ax = sx < 0 ? d.x + d.b : d.x;
    const ay = sy < 0 ? d.y + d.h : d.y;
    let w = out.b * gb;
    let h = out.h * gh;
    if (w / h > verh) h = w / verh;
    else w = h * verh;
    const maxW = (sx < 0 ? ax : 1 - ax) * gb;
    const maxH = (sy < 0 ? ay : 1 - ay) * gh;
    const k = Math.min(1, maxW / w, maxH / h);
    w *= k;
    h *= k;
    const b = Math.max(w / gb, min.b);
    const hh = Math.max(h / gh, min.h);
    out = { x: sx < 0 ? ax - b : ax, y: sy < 0 ? ay - hh : ay, b, h: hh };
  }
  return out;
}

/** Guides a moved picture snaps to: the page's middle and edges, the other pictures' edges and middles. */
export interface Fuehrung {
  dx: number;
  dy: number;
  /** Where lines show (page units): upright at x, level at y. */
  x: number[];
  y: number[];
}

/**
 * Snapping a picture being moved (its box as turned, `u`): each of its left edge, middle and right edge to the
 * nearest guide within `tol` page units, likewise up and down. Guides: the page's middle and edges and the other
 * pictures' edges and middles.
 */
export function einrasten(u: { x: number; y: number; b: number; h: number }, andere: { x: number; y: number; b: number; h: number }[], B: number, H: number, tol: number): Fuehrung {
  const gx = [0, B / 2, B, ...andere.flatMap((a) => [a.x, a.x + a.b / 2, a.x + a.b])];
  const gy = [0, H / 2, H, ...andere.flatMap((a) => [a.y, a.y + a.h / 2, a.y + a.h])];
  const naechst = (punkte: number[], fuehrungen: number[]) => {
    let best: { d: number; an: number } | null = null;
    for (const p of punkte) for (const g of fuehrungen) {
      const d = g - p;
      if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, an: g };
    }
    return best;
  };
  const bx = naechst([u.x, u.x + u.b / 2, u.x + u.b], gx);
  const by = naechst([u.y, u.y + u.h / 2, u.y + u.h], gy);
  const dx = bx?.d ?? 0;
  const dy = by?.d ?? 0;
  // every guide the moved box meets once snapped (a middle and an edge can meet at once)
  const treffen = (punkte: number[], fuehrungen: number[]) => [...new Set(fuehrungen.filter((g) => punkte.some((p) => Math.abs(p - g) < 0.05)))];
  return {
    dx,
    dy,
    x: bx ? treffen([u.x + dx, u.x + dx + u.b / 2, u.x + dx + u.b], gx) : [],
    y: by ? treffen([u.y + dy, u.y + dy + u.h / 2, u.y + dy + u.h], gy) : [],
  };
}
