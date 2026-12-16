// Labor Unterricht: how large a PDF page is drawn. iOS Safari refuses canvases above 16.7 million pixels and gives a
// web page only a part of the device's memory for all canvases together, so a page is drawn whole at a capped size and,
// when that is not sharp enough after zooming in, a second picture covers only the part in view at full sharpness.
import type { Rechteck } from './geometrie';

/** iOS Safari draws no canvas with more pixels than this (4096 × 4096). */
export const MAX_FLAECHE = 16_777_216;
/** Budget for the picture of a whole page (about 32 MB); sharper detail comes from the picture of the part in view. */
export const GRUND_FLAECHE = 8_388_608;

export interface Mass {
  breite: number;
  hoehe: number;
  /** Canvas pixels per CSS pixel actually drawn (the device's density, or less when capped). */
  dichte: number;
}

/** The canvas for a box of cssB × cssH at density `dpr`, smaller in the same proportion when it would exceed `max`. */
export function renderMass(cssB: number, cssH: number, dpr: number, max = MAX_FLAECHE): Mass {
  const b = Math.max(1, cssB);
  const h = Math.max(1, cssH);
  let dichte = dpr;
  if (b * h * dpr * dpr > max) dichte = Math.sqrt(max / (b * h));
  return { breite: Math.max(1, Math.floor(b * dichte)), hoehe: Math.max(1, Math.floor(h * dichte)), dichte };
}

/** Whether a picture drawn at density `dichte` looks sharp on a screen of density `dpr`. */
export const scharfGenug = (dichte: number, dpr: number) => dichte >= dpr * 0.97;

/**
 * The part of a page (in CSS pixels from the page's top left, at its size on screen) that a detail picture should
 * cover: what is in view plus a quarter of the view on each side, so a short scroll still finds it sharp. null when
 * the page is not in view.
 */
export function detailAusschnitt(seite: Rechteck, ansicht: Rechteck, vorrat = 0.25): Rechteck | null {
  const mx = ansicht.b * vorrat;
  const my = ansicht.h * vorrat;
  const x0 = Math.max(seite.x, ansicht.x - mx);
  const y0 = Math.max(seite.y, ansicht.y - my);
  const x1 = Math.min(seite.x + seite.b, ansicht.x + ansicht.b + mx);
  const y1 = Math.min(seite.y + seite.h, ansicht.y + ansicht.h + my);
  if (x1 <= x0 || y1 <= y0) return null;
  // whole pixels, so the detail lies exactly over the base picture
  const x = Math.floor(x0 - seite.x);
  const y = Math.floor(y0 - seite.y);
  return { x, y, b: Math.ceil(x1 - seite.x) - x, h: Math.ceil(y1 - seite.y) - y };
}
