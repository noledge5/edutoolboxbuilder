// Labor Unterricht: "Stift halten macht Formen gerade" (wish of 18.12.). When the pencil stays still at the end of a
// stroke, the stroke is read as a line, a circle or ellipse, or a rectangle, and replaced by the clean shape; anything
// else (writing, ticks, triangles, spirals) stays as drawn. Pure functions on page units, tested in formen.test.ts.
import { punkt } from './tinte';

export type Form =
  | { art: 'linie'; x0: number; y0: number; x1: number; y1: number }
  | { art: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { art: 'rechteck'; x: number; y: number; b: number; h: number };

type P = [number, number];

/** Shorter strokes (page units) are writing, not shapes. */
const MIN_LAENGE = 24;
/** A line: its ends are this share of its length apart, and no point is farther from the chord than this share. */
const LINIE_GERADE = 0.85;
const LINIE_ABWEICHUNG = 0.05;
/** A closed shape: its ends are at most this share of its larger side apart. */
const OFFEN_HOECHSTENS = 0.4;
/** Mean misfit (relative to the radius) below which a shape is taken; a circle misfits a box by 0.10, a box an ellipse by 0.15. */
const ELLIPSE_FEHLER = 0.08;
const RECHTECK_FEHLER = 0.065;
/** As wide as high within this ratio: a true circle. */
const KREIS_VERHAELTNIS = 0.85;

const laenge = (pts: P[]) => pts.reduce((l, p, i) => (i ? l + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

function zurStrecke([x, y]: P, [ax, ay]: P, [bx, by]: P): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

/** n points spread evenly along the path, so slow and fast parts count the same. */
function gleichmaessig(pts: P[], n: number): P[] {
  const gesamt = laenge(pts);
  if (!gesamt) return [pts[0]];
  const schritt = gesamt / (n - 1);
  const out: P[] = [pts[0]];
  let rest = schritt;
  for (let i = 1; i < pts.length; i++) {
    let [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    let d = Math.hypot(bx - ax, by - ay);
    while (d >= rest && out.length < n) {
      const t = rest / d;
      ax += (bx - ax) * t;
      ay += (by - ay) * t;
      out.push([ax, ay]);
      d = Math.hypot(bx - ax, by - ay);
      rest = schritt;
    }
    rest -= d;
  }
  while (out.length < n) out.push(pts[pts.length - 1]);
  return out;
}

const mittel = (w: number[]) => w.reduce((a, b) => a + b, 0) / w.length;

/** The shape a stroke means, or null when it is no clean shape. `punkte`: x, y, pressure … in page units. */
export function formErkennen(punkte: number[]): Form | null {
  const roh: P[] = [];
  for (let k = 0; k + 2 < punkte.length; k += 3) roh.push([punkte[k], punkte[k + 1]]);
  if (roh.length < 4) return null;
  const l = laenge(roh);
  if (l < MIN_LAENGE) return null;
  const a = roh[0];
  const z = roh[roh.length - 1];
  const d = Math.hypot(z[0] - a[0], z[1] - a[1]);
  if (d > LINIE_GERADE * l) {
    const weg = Math.max(...roh.map((p) => zurStrecke(p, a, z)));
    return weg <= Math.max(2.5, LINIE_ABWEICHUNG * d) ? { art: 'linie', x0: a[0], y0: a[1], x1: z[0], y1: z[1] } : null;
  }
  const xs = roh.map((p) => p[0]);
  const ys = roh.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const b = x1 - x0;
  const h = y1 - y0;
  if (Math.min(b, h) < 12 || d > OFFEN_HOECHSTENS * Math.max(b, h)) return null;
  const pts = gleichmaessig(roh, 72);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const rx = b / 2;
  const ry = h / 2;
  // much longer than its outline: a scribble filling the box, not a shape
  const umfang = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  if (l > 1.6 * Math.max(umfang, 2 * (b + h))) return null;
  const fehlerEllipse = mittel(pts.map(([x, y]) => Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1)));
  const seite = ([x, y]: P) => {
    const ab = [x - x0, x1 - x, y - y0, y1 - y];
    const i = ab.indexOf(Math.min(...ab));
    return { i, ab: Math.max(0, ab[i]) };
  };
  const fehlerRechteck = mittel(pts.map((p) => seite(p).ab)) / Math.min(rx, ry);
  if (fehlerEllipse < ELLIPSE_FEHLER && fehlerEllipse <= fehlerRechteck) {
    if (Math.min(rx, ry) / Math.max(rx, ry) >= KREIS_VERHAELTNIS) {
      const r = (rx + ry) / 2;
      return { art: 'ellipse', cx, cy, rx: r, ry: r };
    }
    return { art: 'ellipse', cx, cy, rx, ry };
  }
  if (fehlerRechteck < RECHTECK_FEHLER && fehlerRechteck < fehlerEllipse) {
    // each side where its points lie on average, not at the outermost wobble
    const seiten: number[][] = [[], [], [], []];
    for (const p of pts) {
      const { i } = seite(p);
      seiten[i].push(i < 2 ? p[0] : p[1]);
    }
    const kante = (i: number, std: number) => (seiten[i].length ? mittel(seiten[i]) : std);
    const l0 = kante(0, x0);
    const r0 = kante(1, x1);
    const o0 = kante(2, y0);
    const u0 = kante(3, y1);
    return { art: 'rechteck', x: l0, y: o0, b: r0 - l0, h: u0 - o0 };
  }
  return null;
}

/** Points along a straight piece, one every 3 units at most, without its start. */
function strecke(out: number[], [ax, ay]: P, [bx, by]: P, druck: number) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
  for (let k = 1; k <= n; k++) out.push(...punkt(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, druck));
}

/** The points of a clean shape, all with the same pressure; closed shapes go a little past their start, so they close. */
export function formPunkte(f: Form, druck: number): number[] {
  const out: number[] = [];
  if (f.art === 'linie') {
    out.push(...punkt(f.x0, f.y0, druck));
    strecke(out, [f.x0, f.y0], [f.x1, f.y1], druck);
    return out;
  }
  if (f.art === 'rechteck') {
    const e: P[] = [
      [f.x, f.y],
      [f.x + f.b, f.y],
      [f.x + f.b, f.y + f.h],
      [f.x, f.y + f.h],
      [f.x, f.y],
    ];
    out.push(...punkt(e[0][0], e[0][1], druck));
    for (let i = 0; i + 1 < e.length; i++) strecke(out, e[i], e[i + 1], druck);
    out.push(...punkt(f.x + Math.min(3, f.b / 4), f.y, druck));
    return out;
  }
  const umfang = Math.PI * (3 * (f.rx + f.ry) - Math.sqrt((3 * f.rx + f.ry) * (f.rx + 3 * f.ry)));
  const n = Math.max(24, Math.ceil(umfang / 3));
  for (let i = 0; i <= n + 1; i++) {
    const t = -Math.PI / 2 + (i / n) * Math.PI * 2;
    out.push(...punkt(f.cx + Math.cos(t) * f.rx, f.cy + Math.sin(t) * f.ry, druck));
  }
  return out;
}
