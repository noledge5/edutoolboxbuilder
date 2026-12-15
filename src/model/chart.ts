// Diagrams of the block "Diagramm": a Klimadiagramm after Walter and Lieth, bars or a line. Values come as lines
// ("Jan | 2,1 | 58"); pure, so scales and the yearly figures are tested without a browser.
import { lines } from './text';
import type { PropValue } from './types';

export type ChartKind = 'klima' | 'saeulen' | 'linie';

/** The minus sign of print (U+2212). */
const MINUS = '−';

/**
 * "2,1", "2.1", "−0,5" (also with the dash Word types), "1 200" or "1.200" (thousands, as written in German) as a
 * number; a unit after it ("58 mm", "2,1 °C") is left out. null when it is none.
 */
export function parseNum(s: string): number | null {
  let t = s.trim().replace(/[−–]/g, '-').replace(/\s+/g, '');
  t = t.replace(/(?<=\d)[^\d.,-]+$/, '');
  if (/^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(t)) t = t.replace(/\./g, '');
  if (!t || !/^-?\d+(?:[.,]\d+)?$/.test(t)) return null;
  return Number(t.replace(',', '.'));
}

/** Lines of a diagram with a value that cannot be read as a number, or with none at all. */
export const unreadable = (x: PropValue | undefined): string[] =>
  lines(x).filter((l) => {
    const [, ...cells] = l.split('|').map((c) => c.trim());
    return !cells.some(Boolean) || cells.some((c) => c && parseNum(c) == null);
  });

export interface ChartRow {
  label: string;
  values: (number | null)[];
}

/** The lines of a diagram: a label, then its numbers. */
export const chartRows = (x: PropValue | undefined): ChartRow[] =>
  lines(x).map((l) => {
    const [label = '', ...rest] = l.split('|').map((c) => c.trim());
    return { label, values: rest.map(parseNum) };
  });

/** A number as printed: decimal comma on German sheets, at most `digits` decimals (exactly that many with `fixed`),
 *  a real minus sign. */
export function formatNum(x: number, lang: 'de' | 'en' = 'de', digits = 1, fixed = false): string {
  const r = (Math.sign(x) * Math.round(Math.abs(x) * 10 ** digits)) / 10 ** digits;
  const s = (fixed ? r.toFixed(digits) : String(r)).replace('-', MINUS);
  return lang === 'de' ? s.replace('.', ',') : s;
}

/** Yearly figures of a Klimadiagramm: mean temperature (°C, one decimal) and sum of precipitation (mm). */
export function climateStats(rows: ChartRow[]): { mean: number | null; sum: number | null } {
  const t = rows.map((r) => r.values[0]).filter((v): v is number => v != null);
  const p = rows.map((r) => r.values[1]).filter((v): v is number => v != null);
  return {
    mean: t.length ? Math.round((t.reduce((a, b) => a + b, 0) / t.length) * 10) / 10 : null,
    sum: p.length ? Math.round(p.reduce((a, b) => a + b, 0)) : null,
  };
}

/** Precipitation on the temperature scale: 10 °C are 20 mm; for very wet places (`compress`) above 100 mm 10 °C are
 *  200 mm, as Walter and Lieth draw it. */
export const rainOnScale = (mm: number, compress = true) => (!compress || mm <= 100 ? mm / 2 : 50 + (mm - 100) / 20);
/** Back from the temperature scale to mm (for the labels of the right axis). */
export const rainOfScale = (u: number, compress = true) => (!compress || u <= 50 ? u * 2 : 100 + (u - 50) * 20);

/** From this much rain in a month on, the scale above 100 mm is compressed (else the diagram would grow too tall). */
export const COMPRESS_FROM = 200;

/** Axis of a Klimadiagramm in °C, in steps of 10: down to the coldest month (at least 0), up to the warmest month or
 *  the wettest one, whichever is higher, and at least to 30 °C (60 mm), so every diagram reads alike. `tempHi` is
 *  where the temperature labels end; `compress`: the scale above 100 mm is compressed. */
export function climateAxis(rows: ChartRow[]): { lo: number; hi: number; tempHi: number; compress: boolean } {
  const t = rows.map((r) => r.values[0]).filter((v): v is number => v != null);
  const p = rows.map((r) => r.values[1]).filter((v): v is number => v != null);
  const maxP = Math.max(0, ...p);
  const compress = maxP > COMPRESS_FROM;
  const lo = Math.floor(Math.min(0, ...t) / 10) * 10;
  const tempHi = Math.max(20, Math.ceil(Math.max(0, ...t) / 10) * 10);
  const hi = Math.max(30, tempHi, Math.ceil(rainOnScale(maxP, compress) / 10) * 10);
  return { lo, hi, tempHi, compress };
}

/** A round step for about `ticks` steps over a range: 1, 2 or 5 times a power of ten. */
export function niceStep(range: number, ticks = 5): number {
  if (!(range > 0)) return 1;
  const raw = range / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pow;
}

/** Axis of a bar or line diagram: from 0 (or below, for negative values) to a round value at or over the largest. */
export function valueAxis(values: (number | null)[], ticks = 5): { lo: number; hi: number; step: number } {
  const v = values.filter((x): x is number => x != null);
  const min = Math.min(0, ...v);
  const max = Math.max(0, ...v);
  const step = niceStep(max - min || 5, ticks);
  const lo = Math.floor(min / step) * step;
  let hi = Math.ceil(max / step) * step;
  if (hi === lo) hi = lo + step;
  return { lo, hi, step };
}

/** The ticks from lo to hi in steps (rounded, so 0.30000000000000004 does not show). */
export const ticksOf = (lo: number, hi: number, step: number) =>
  Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => Math.round((lo + i * step) * 1e6) / 1e6);

/** Rough width of a text in the sheet's font at a size, for laying out labels (m and W are wide, i and l narrow). */
export function textWidth(s: string, size: number): number {
  let em = 0;
  for (const c of s) em += /[MWmw]/.test(c) ? 0.8 : /[iljtfrI.,:;'|!]/.test(c) ? 0.28 : c === ' ' ? 0.27 : c === '-' ? 0.33 : /[0-9]/.test(c) ? 0.56 : /[A-ZÄÖÜ]/.test(c) ? 0.64 : 0.52;
  return em * size;
}

export interface AxisLabels {
  /** 0: level, on one or two lines; 45: slanted, for labels too long to stand side by side. */
  angle: 0 | 45;
  /** Every how many-th label is written (crowded axes: every second, fifth …). */
  every: number;
  /** The lines of each label. */
  lines: string[][];
  /** Room the labels need below the axis. */
  height: number;
}

/** A long label in two lines, broken at the space or hyphen nearest its middle; [label] when it has none. */
export function twoLines(label: string): string[] {
  const breaks = [...label.matchAll(/[ -]/g)].map((m) => m.index!);
  if (!breaks.length) return [label];
  const at = breaks.reduce((a, b) => (Math.abs(b - label.length / 2) < Math.abs(a - label.length / 2) ? b : a));
  const first = label[at] === '-' ? label.slice(0, at + 1) : label.slice(0, at);
  return [first, label.slice(at + 1)].map((s) => s.trim()).filter(Boolean);
}

/**
 * How to write the labels under the x axis of a diagram so they do not run into each other: level if they fit their
 * slot, else level in two lines, else slanted (every n-th one when even slanted ones crowd).
 */
export function axisLabels(labels: string[], slot: number, size: number): AxisLabels {
  const width = (s: string) => textWidth(s, size);
  const fits = (lines: string[][]) => lines.every((l) => l.every((s) => width(s) <= slot - 3));
  const one = labels.map((l) => [l]);
  if (fits(one)) return { angle: 0, every: 1, lines: one, height: size + 9 };
  const two = labels.map(twoLines);
  if (two.every((l) => l.length <= 2) && fits(two)) return { angle: 0, every: 1, lines: two, height: size * 2.2 + 9 };
  const every = Math.max(1, Math.ceil((size * 1.6) / slot));
  const cut = labels.map((l) => [l.length > 24 ? l.slice(0, 23).trimEnd() + '…' : l]);
  const longest = Math.max(0, ...cut.map(([l]) => width(l)));
  return { angle: 45, every, lines: cut, height: Math.round(longest * Math.SQRT1_2 + size + 8) };
}

/** How many columns of a value table fit side by side in `room` px, so a long table is split into rows of tables. */
export function columnsPerTable(cells: string[], room: number, size: number): number {
  const widest = Math.max(size, ...cells.map((c) => textWidth(c, size))) + 4;
  return Math.max(1, Math.floor(room / widest));
}
