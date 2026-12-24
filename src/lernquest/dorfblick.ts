// The village on the whole screen (24.12.2026): how wide the map is drawn and how far it zooms, and where the view goes
// when it zooms. Pure numbers, the page is app/DorfGross.tsx.
import { KARTE_BREITE } from './dorfplan';

/** The whole island with a little water on both sides (map units). */
export const INSEL_BREITE = 440;
/** The widest map drawn, so a big screen does not get endless sea. */
const MEER_BREITE = 1300;

export interface Blick {
  /** Width of the map in its own units: at the smallest zoom it just fills the screen. */
  breite: number;
  /** Pixels per map unit: smallest, at the start, largest. */
  min: number;
  start: number;
  max: number;
}

/** For a screen `w` × `h` pixels. Phones start as wide as the island without its shore, larger screens closer. */
export function blick(w: number, h: number): Blick {
  const b = Math.max(240, w);
  const min = b < INSEL_BREITE * 1.1 ? b / INSEL_BREITE : Math.max(1.1, b / MEER_BREITE);
  const start = b < 600 ? b / KARTE_BREITE : Math.min(2, Math.max(1.35, Math.min(b, Math.max(240, h)) / 520));
  return { breite: Math.ceil(b / min), min, start: Math.max(min, start), max: Math.max(3, start * 1.6) };
}

export const begrenzt = (z: number, b: Pick<Blick, 'min' | 'max'>) => Math.min(b.max, Math.max(b.min, z));

/** Scroll position after zooming from `alt` to `neu`, so the point `p` of the window (pixels) stays where it is. */
export const scrollNach = (scroll: number, p: number, alt: number, neu: number) => ((scroll + p) * neu) / alt - p;
