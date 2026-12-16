// Labor Unterricht (Etappe 1): where pages lie and how the view moves over them. Pure, so zooming, scrolling and
// „Aufgabe heranholen“ are tested without a browser. World units are CSS pixels of a page at zoom 1 (an A4 sheet is
// 794 × 1123); the camera maps them to the screen: screen = world × z + (x, y).

export interface Punkt {
  x: number;
  y: number;
}
export interface Rechteck {
  x: number;
  y: number;
  b: number;
  h: number;
}
export interface Kamera {
  /** Screen pixels per world unit. */
  z: number;
  x: number;
  y: number;
}
/** Room kept free around the pages, in screen pixels (the floating bar, the edges). */
export interface Rand {
  oben: number;
  unten: number;
  seite: number;
}

export const zuBildschirm = (k: Kamera, p: Punkt): Punkt => ({ x: p.x * k.z + k.x, y: p.y * k.z + k.y });
export const zuWelt = (k: Kamera, s: Punkt): Punkt => ({ x: (s.x - k.x) / k.z, y: (s.y - k.y) / k.z });
export const rechteckAufBildschirm = (k: Kamera, r: Rechteck): Rechteck => ({ x: r.x * k.z + k.x, y: r.y * k.z + k.y, b: r.b * k.z, h: r.h * k.z });

export const begrenzt = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** The same world point stays under `anker` (a screen point) while the zoom becomes `z`. */
export function zoomeUm(k: Kamera, anker: Punkt, z: number): Kamera {
  const w = zuWelt(k, anker);
  return { z, x: anker.x - w.x * z, y: anker.y - w.y * z };
}

/**
 * Two fingers: the zoom follows the distance between them, and the world point that was under their midpoint at the
 * start stays under their midpoint now (so the page moves with the fingers while it grows).
 */
export function zweiFinger(start: Kamera, mitte0: Punkt, abstand0: number, mitte: Punkt, abstand: number, zMin: number, zMax: number): Kamera {
  const z = weicheGrenze(start.z * (abstand / Math.max(1, abstand0)), zMin, zMax);
  const w = zuWelt(start, mitte0);
  return { z, x: mitte.x - w.x * z, y: mitte.y - w.y * z };
}

/** Past a limit the zoom still moves a little, so the fingers feel the end instead of a wall. */
export function weicheGrenze(z: number, zMin: number, zMax: number): number {
  if (z > zMax) return zMax * Math.pow(z / zMax, 0.25);
  if (z < zMin) return zMin * Math.pow(z / zMin, 0.25);
  return z;
}

/** Zoom that fits a width of `breite` world units into the free width of the view. */
export const breiteZoom = (ansicht: Rechteck, rand: Rand, breite: number) => Math.max(0.05, (ansicht.b - 2 * rand.seite) / breite);

/** Zoom that shows a whole page of `hoehe` world units. */
export const hoeheZoom = (ansicht: Rechteck, rand: Rand, hoehe: number) => Math.max(0.05, (ansicht.h - rand.oben - rand.unten) / hoehe);

/** The range the camera may take for one axis, so the content stays in view (or is centred when it is smaller). */
function spanne(inhaltStart: number, inhaltLaenge: number, z: number, ansichtStart: number, ansichtLaenge: number, randA: number, randB: number, mitte: boolean): [number, number] {
  const laenge = inhaltLaenge * z;
  if (laenge + randA + randB <= ansichtLaenge) {
    const v = mitte ? ansichtStart + randA + (ansichtLaenge - randA - randB - laenge) / 2 - inhaltStart * z : ansichtStart + randA - inhaltStart * z;
    return [v, v];
  }
  const max = ansichtStart + randA - inhaltStart * z;
  const min = ansichtStart + ansichtLaenge - randB - (inhaltStart + inhaltLaenge) * z;
  return [min, max];
}

/** The camera moved back into range: the content fills the view or sits centred in it (vertically only on request). */
export function begrenze(k: Kamera, inhalt: Rechteck, ansicht: Rechteck, rand: Rand, mitteSenkrecht = false): Kamera {
  const [x0, x1] = spanne(inhalt.x, inhalt.b, k.z, ansicht.x, ansicht.b, rand.seite, rand.seite, true);
  const [y0, y1] = spanne(inhalt.y, inhalt.h, k.z, ansicht.y, ansicht.h, rand.oben, rand.unten, mitteSenkrecht);
  return { z: k.z, x: begrenzt(k.x, x0, x1), y: begrenzt(k.y, y0, y1) };
}

/** How far the camera is outside its range (0 inside), per axis. */
export function ueberstand(k: Kamera, inhalt: Rechteck, ansicht: Rechteck, rand: Rand, mitteSenkrecht = false): Punkt {
  const b = begrenze(k, inhalt, ansicht, rand, mitteSenkrecht);
  return { x: k.x - b.x, y: k.y - b.y };
}

/**
 * Rubber band while a finger drags past the end: the further, the stiffer (the curve of iOS lists).
 * `d` is the distance past the end, `weite` the size of the view along that axis.
 */
export const gummi = (d: number, weite: number) => Math.sign(d) * (1 - 1 / ((Math.abs(d) * 0.55) / Math.max(1, weite) + 1)) * weite;

/** The camera while dragging: inside the range as asked, outside with rubber band. */
export function mitGummi(k: Kamera, inhalt: Rechteck, ansicht: Rechteck, rand: Rand, mitteSenkrecht = false): Kamera {
  const b = begrenze(k, inhalt, ansicht, rand, mitteSenkrecht);
  return { z: k.z, x: b.x + gummi(k.x - b.x, ansicht.b), y: b.y + gummi(k.y - b.y, ansicht.h) };
}

/** Deceleration of a flick per millisecond, as UIScrollView's normal rate. */
export const BREMSE = 0.998;

/** One step of a flick: the speed (px/ms) decays, the camera travels. */
export function schwungSchritt(k: Kamera, v: Punkt, dt: number): { k: Kamera; v: Punkt } {
  const f = Math.pow(BREMSE, dt);
  // distance travelled during dt with exponential decay: v (f - 1) / ln(BREMSE)
  const weg = (f - 1) / Math.log(BREMSE);
  return { k: { z: k.z, x: k.x + v.x * weg, y: k.y + v.y * weg }, v: { x: v.x * f, y: v.y * f } };
}

/**
 * The camera that brings a task (its box in world units) to the full width of the view with a margin: horizontally
 * centred, vertically centred when it fits, otherwise its top under the top margin.
 */
export function aufgabeHeranholen(aufgabe: Rechteck, ansicht: Rechteck, rand: Rand, randAufgabe: number, zMax: number): Kamera {
  const z = Math.min(zMax, (ansicht.b - 2 * randAufgabe) / aufgabe.b);
  const x = ansicht.x + ansicht.b / 2 - (aufgabe.x + aufgabe.b / 2) * z;
  const frei = ansicht.h - rand.oben - rand.unten;
  const y = aufgabe.h * z <= frei ? ansicht.y + rand.oben + frei / 2 - (aufgabe.y + aufgabe.h / 2) * z : ansicht.y + rand.oben + randAufgabe - aufgabe.y * z;
  return { z, x, y };
}

export interface Lage {
  id: string;
  /** The page's box in world units. */
  r: Rechteck;
}

/** Gap between pages in the row, in world units (room for the page's label). */
export const ABSTAND = 44;

/** The pages one under the other (Reihe), or only the current one (Bühne). */
export function anordnen(seiten: { id: string; b: number; h: number }[], art: 'reihe' | 'buehne', aktuell: string): Lage[] {
  if (art === 'buehne') {
    const s = seiten.find((x) => x.id === aktuell) ?? seiten[0];
    return s ? [{ id: s.id, r: { x: 0, y: 0, b: s.b, h: s.h } }] : [];
  }
  const breite = Math.max(0, ...seiten.map((s) => s.b));
  let y = 0;
  return seiten.map((s) => {
    const l = { id: s.id, r: { x: (breite - s.b) / 2, y, b: s.b, h: s.h } };
    y += s.h + ABSTAND;
    return l;
  });
}

/** The box around all laid-out pages. */
export function inhaltVon(lagen: Lage[]): Rechteck {
  if (!lagen.length) return { x: 0, y: 0, b: 1, h: 1 };
  const x0 = Math.min(...lagen.map((l) => l.r.x));
  const y0 = Math.min(...lagen.map((l) => l.r.y));
  const x1 = Math.max(...lagen.map((l) => l.r.x + l.r.b));
  const y1 = Math.max(...lagen.map((l) => l.r.y + l.r.h));
  return { x: x0, y: y0, b: x1 - x0, h: y1 - y0 };
}

export const enthaelt = (r: Rechteck, p: Punkt) => p.x >= r.x && p.x <= r.x + r.b && p.y >= r.y && p.y <= r.y + r.h;

export const schneiden = (a: Rechteck, b: Rechteck) => a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;

/** The page under a world point, if any. */
export const seiteAn = (lagen: Lage[], p: Punkt) => lagen.find((l) => enthaelt(l.r, p)) ?? null;

/** Indexes of the pages in view, and one more on each side (they are drawn ahead, the rest is released). */
export function sichtbar(lagen: Lage[], k: Kamera, ansicht: Rechteck, nachbarn = 1): number[] {
  const drin: number[] = [];
  lagen.forEach((l, i) => schneiden(rechteckAufBildschirm(k, l.r), ansicht) && drin.push(i));
  if (!drin.length) return [];
  const von = Math.max(0, Math.min(...drin) - nachbarn);
  const bis = Math.min(lagen.length - 1, Math.max(...drin) + nachbarn);
  return Array.from({ length: bis - von + 1 }, (_, i) => von + i);
}

/** The page that fills most of the view (the "current" one in the row). */
export function aktuelleSeite(lagen: Lage[], k: Kamera, ansicht: Rechteck): number {
  let best = -1;
  let flaeche = 0;
  lagen.forEach((l, i) => {
    const r = rechteckAufBildschirm(k, l.r);
    const b = Math.min(r.x + r.b, ansicht.x + ansicht.b) - Math.max(r.x, ansicht.x);
    const h = Math.min(r.y + r.h, ansicht.y + ansicht.h) - Math.max(r.y, ansicht.y);
    if (b > 0 && h > 0 && b * h > flaeche) {
      flaeche = b * h;
      best = i;
    }
  });
  return best;
}

/** Between two cameras, t from 0 to 1; the zoom changes evenly on a log scale and the view centre follows it. */
export function zwischen(a: Kamera, b: Kamera, t: number, ansicht: Rechteck): Kamera {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const z = a.z * Math.pow(b.z / a.z, t);
  const m = { x: ansicht.x + ansicht.b / 2, y: ansicht.y + ansicht.h / 2 };
  const wa = zuWelt(a, m);
  const wb = zuWelt(b, m);
  const w = { x: wa.x + (wb.x - wa.x) * t, y: wa.y + (wb.y - wa.y) * t };
  return { z, x: m.x - w.x * z, y: m.y - w.y * z };
}

/** Ease-out for camera moves. */
export const ausrollen = (t: number) => 1 - Math.pow(1 - t, 3);

/** Two cameras show the same (within half a pixel and 0.1 % of zoom). */
export const gleich = (a: Kamera, b: Kamera) => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.z / b.z - 1) < 0.001;
