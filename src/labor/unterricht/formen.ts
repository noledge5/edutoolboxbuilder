// Labor Unterricht: "Stift halten macht Formen gerade" (wish of 18.12.). When the pencil stays still at the end of a
// stroke, the stroke is read as a line, a circle or ellipse (also a slanted one), a rectangle (also a turned one), a
// triangle or another polygon with up to five corners, and replaced by the clean shape; anything else (writing,
// ticks, zigzags, spirals, scribbles) stays as drawn. Since 21.12. (the teacher: shapes from hand-drawn circles did not
// come) it reads shapes as hands draw them: wobbly, slanted, not quite closed or round past their start, with rounded
// corners. Pure functions on page units, tested in formen.test.ts with such hand-drawn shapes.
import { punkt } from './tinte';

export type Form =
  | { art: 'linie'; x0: number; y0: number; x1: number; y1: number }
  /** `winkel`: the turn of the x axis in radians (0 or missing: upright). */
  | { art: 'ellipse'; cx: number; cy: number; rx: number; ry: number; winkel?: number }
  | { art: 'rechteck'; x: number; y: number; b: number; h: number }
  /** A closed polygon: its corners as x, y pairs (a triangle, a turned rectangle, a pentagon). */
  | { art: 'vieleck'; ecken: number[] }
  /** A straight arrow from x0, y0 to its tip at x1, y1; `kopf`: the length of each side of its head (stage 7). */
  | { art: 'pfeil'; x0: number; y0: number; x1: number; y1: number; kopf: number };

type P = [number, number];

/** Shorter strokes (page units) are writing, not shapes. */
const MIN_LAENGE = 24;
/** A line: its ends are this share of its length apart, and no point is farther from the chord than this share. */
const LINIE_GERADE = 0.85;
const LINIE_ABWEICHUNG = 0.06;
/** A closed shape: the path comes back to its start within this share of its larger side. */
const ZU_HOECHSTENS = 0.45;
/** Mean misfit relative to the size below which an ellipse is taken (a hand circle wobbles by 3 to 8 %). */
const ELLIPSE_FEHLER = 0.12;
/** A polygon: mean misfit relative to the size, and how sharp its corners must be (inner angle, degrees). */
const ECKE_FEHLER = 0.06;
const ECKE_SPITZ = 145;
/** As wide as high within this ratio: a true circle. */
const KREIS_VERHAELTNIS = 0.78;
/** Edges and axes this close to level or upright (radians) are made so. */
const GERADE_RICHTEN = (7 * Math.PI) / 180;

const laenge = (pts: P[]) => pts.reduce((l, p, i) => (i ? l + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
const mittel = (w: number[]) => w.reduce((a, b) => a + b, 0) / w.length;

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

/** Douglas–Peucker: the indices of the points that keep the path within `eps`. */
function vereinfachen(pts: P[], eps: number, von = 0, bis = pts.length - 1, out: number[] = [von]): number[] {
  let weit = -1;
  let wo = -1;
  for (let i = von + 1; i < bis; i++) {
    const d = zurStrecke(pts[i], pts[von], pts[bis]);
    if (d > weit) [weit, wo] = [d, i];
  }
  if (weit > eps) {
    vereinfachen(pts, eps, von, wo, out);
    vereinfachen(pts, eps, wo, bis, out);
  } else out.push(bis);
  return out;
}

/** Where the lines through a–b and c–d cross, or null when they are (nearly) parallel. */
function schnitt(a: P, b: P, c: P, d: P): P | null {
  const r = [b[0] - a[0], b[1] - a[1]];
  const s = [d[0] - c[0], d[1] - c[1]];
  const n = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(n) < 1e-9 * Math.hypot(...r) * Math.hypot(...s) || !n) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / n;
  return [a[0] + t * r[0], a[1] + t * r[1]];
}

/** Inner angle at b between a and c, degrees. */
function innenwinkel(a: P, b: P, c: P): number {
  const u = Math.atan2(a[1] - b[1], a[0] - b[0]);
  const v = Math.atan2(c[1] - b[1], c[0] - b[0]);
  let w = Math.abs(u - v);
  if (w > Math.PI) w = 2 * Math.PI - w;
  return (w * 180) / Math.PI;
}

function zumRand(p: P, ecken: P[]): number {
  let d = Infinity;
  for (let i = 0; i < ecken.length; i++) d = Math.min(d, zurStrecke(p, ecken[i], ecken[(i + 1) % ecken.length]));
  return d;
}

/**
 * The corners of a closed path: simplified, then a rounded corner (two corners close together) becomes the point where
 * its two long edges meet, and corners that hardly turn go.
 */
function eckenVon(pts: P[], groesse: number): P[] {
  // start the simplification at the point farthest from the start, so a corner is not lost where the path begins
  let fern = 0;
  pts.forEach((p, i) => {
    if (Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) > Math.hypot(pts[fern][0] - pts[0][0], pts[fern][1] - pts[0][1])) fern = i;
  });
  const eps = 0.06 * groesse;
  const a = vereinfachen(pts, eps, 0, fern);
  const b = vereinfachen(pts, eps, fern, pts.length - 1);
  let ecken: P[] = [...a, ...b.slice(1)].map((i) => pts[i]);
  // the path ends where it began: one corner there, not two
  if (ecken.length > 1 && Math.hypot(ecken[0][0] - ecken.at(-1)![0], ecken[0][1] - ecken.at(-1)![1]) < 0.15 * groesse) ecken.pop();
  const umfang = () => ecken.reduce((l, p, i) => l + Math.hypot(p[0] - ecken[(i + 1) % ecken.length][0], p[1] - ecken[(i + 1) % ecken.length][1]), 0);
  for (let runde = 0; runde < 12 && ecken.length > 3; runde++) {
    const u = umfang();
    const n = ecken.length;
    // a rounded corner: a short edge, much shorter than its neighbours, whose two turns together make one corner of
    // at least 35° (a short side of a long rectangle turns a right angle at both ends, together 180°, and stays); its
    // ends become the crossing of the edges before and after it
    const kante = (i: number) => Math.hypot(ecken[(i + 1) % n][0] - ecken[i][0], ecken[(i + 1) % n][1] - ecken[i][1]);
    let kurz = -1;
    for (let i = 0; i < n; i++) {
      const l = kante(i);
      if (l > 0.15 * u || l > 0.45 * Math.max(kante((i - 1 + n) % n), kante((i + 1) % n))) continue;
      const w1 = innenwinkel(ecken[(i - 1 + n) % n], ecken[i], ecken[(i + 1) % n]);
      const w2 = innenwinkel(ecken[i], ecken[(i + 1) % n], ecken[(i + 2) % n]);
      if (w1 < 85 || w2 < 85 || w1 + w2 < 215) continue;
      if (kurz < 0 || l < kante(kurz)) kurz = i;
    }
    if (kurz >= 0) {
      const p0 = ecken[(kurz - 1 + n) % n];
      const p1 = ecken[kurz];
      const p2 = ecken[(kurz + 1) % n];
      const p3 = ecken[(kurz + 2) % n];
      const mitte: P = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      const s = schnitt(p0, p1, p2, p3);
      // the crossing lies near the rounded corner, or the edges were nearly parallel: then the middle
      const x = s && Math.hypot(s[0] - mitte[0], s[1] - mitte[1]) < 2 * kante(kurz) + 0.05 * groesse ? s : mitte;
      ecken = ecken.filter((_, i) => i !== kurz && i !== (kurz + 1) % n);
      ecken.splice(kurz < (kurz + 1) % n ? kurz : kurz - 1, 0, x);
      continue;
    }
    // a corner that hardly turns
    let flach = -1;
    let fw = 0;
    for (let i = 0; i < n; i++) {
      const w = innenwinkel(ecken[(i - 1 + n) % n], ecken[i], ecken[(i + 1) % n]);
      if (w > fw) [fw, flach] = [w, i];
    }
    if (fw > 150) {
      ecken.splice(flach, 1);
      continue;
    }
    break;
  }
  return ecken;
}

/**
 * Corners from lines: each edge is the line that best fits the middle of its points (corners may be rounded or the
 * simplification may have cut them), and a corner is where two of them cross. `gerade`: every edge is straight in its
 * middle (an arc read as a few edges bows away there).
 */
function verfeinern(grob: P[], pts: P[], groesse: number): { ecken: P[]; gerade: boolean } {
  const n = grob.length;
  if (n < 3 || n > 5) return { ecken: grob, gerade: false };
  const linien: { m: P; r: P; abw: number; lk: number }[] = [];
  for (let i = 0; i < n; i++) {
    const e0 = grob[i];
    const e1 = grob[(i + 1) % n];
    const lk = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) || 1;
    const mitte = pts.filter((p) => {
      const t = ((p[0] - e0[0]) * (e1[0] - e0[0]) + (p[1] - e0[1]) * (e1[1] - e0[1])) / (lk * lk);
      return t > 0.2 && t < 0.8 && zurStrecke(p, e0, e1) <= zumRand(p, grob) + 1e-9;
    });
    if (mitte.length < 3) {
      linien.push({ m: e0, r: [(e1[0] - e0[0]) / lk, (e1[1] - e0[1]) / lk], abw: 0, lk });
      continue;
    }
    const mx = mittel(mitte.map((p) => p[0]));
    const my = mittel(mitte.map((p) => p[1]));
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (const [x, y] of mitte) {
      sxx += (x - mx) ** 2;
      syy += (y - my) ** 2;
      sxy += (x - mx) * (y - my);
    }
    const w = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const r: P = [Math.cos(w), Math.sin(w)];
    const abw = mittel(mitte.map(([x, y]) => Math.abs(-(x - mx) * r[1] + (y - my) * r[0])));
    linien.push({ m: [mx, my], r, abw, lk });
  }
  const ecken = grob.map((g, i) => {
    const a = linien[(i - 1 + n) % n];
    const b = linien[i];
    const s = schnitt(a.m, [a.m[0] + a.r[0], a.m[1] + a.r[1]], b.m, [b.m[0] + b.r[0], b.m[1] + b.r[1]]);
    return s && Math.hypot(s[0] - g[0], s[1] - g[1]) < 0.3 * groesse ? s : g;
  });
  // and no edge bows out in its middle from the line between its corners (an arc does, by 13 % of its chord at 60°)
  const gerade =
    linien.every((l) => l.abw < 0.03 * l.lk + 1) &&
    ecken.every((e0, i) => {
      const e1 = ecken[(i + 1) % n];
      const lk = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) || 1;
      const mitte = pts.filter((p) => {
        const t = ((p[0] - e0[0]) * (e1[0] - e0[0]) + (p[1] - e0[1]) * (e1[1] - e0[1])) / (lk * lk);
        return t > 0.35 && t < 0.65 && zurStrecke(p, e0, e1) <= zumRand(p, ecken) + 1e-9;
      });
      const bauch = mitte.length ? Math.abs(mittel(mitte.map(([x, y]) => ((x - e0[0]) * (e1[1] - e0[1]) - (y - e0[1]) * (e1[0] - e0[0])) / lk))) : 0;
      return bauch < 0.06 * lk + 1.5;
    });
  return { ecken, gerade: gerade && scharf(ecken, pts) };
}

/** Direction of the points (PCA), turned to point along `r`. */
function richtung(q: P[], r: P): P | null {
  if (q.length < 3) return null;
  const mx = mittel(q.map((p) => p[0]));
  const my = mittel(q.map((p) => p[1]));
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const [x, y] of q) {
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
    sxy += (x - mx) * (y - my);
  }
  const w = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const d: P = [Math.cos(w), Math.sin(w)];
  return d[0] * r[0] + d[1] * r[1] < 0 ? [-d[0], -d[1]] : d;
}

const zwischen = (a: P, b: P) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));

/**
 * A real corner turns where it is: just outside it (12 to 32 % of each edge away) the path already runs along its
 * edges. On an arc read as a few edges (a "D", a half circle), it turns all along the edges, so there only about half
 * of the corner's turn is left; so too at the round end of a drop, cut into two corners.
 */
function scharf(ecken: P[], pts: P[]): boolean {
  const n = ecken.length;
  return ecken.every((c, i) => {
    const a = ecken[(i - 1 + n) % n];
    const b = ecken[(i + 1) % n];
    const wendung = Math.PI - (innenwinkel(a, c, b) * Math.PI) / 180;
    {
      const la = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const lb = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1;
      const ra: P = [(c[0] - a[0]) / la, (c[1] - a[1]) / la];
      const rb: P = [(b[0] - c[0]) / lb, (b[1] - c[1]) / lb];
      const nahe = (p: P, e0: P, e1: P, l: number) => {
        const d = Math.hypot(p[0] - c[0], p[1] - c[1]);
        return d > 0.12 * l && d < 0.32 * l && zurStrecke(p, e0, e1) <= zumRand(p, ecken) + 1e-9;
      };
      const vor = richtung(pts.filter((p) => nahe(p, a, c, la)), ra);
      const nach = richtung(pts.filter((p) => nahe(p, c, b, lb)), rb);
      if (vor && nach && zwischen(vor, nach) < 0.7 * wendung) return false;
    }
    return true;
  });
}

/** An ellipse fitted to evenly spread points of a closed path: its axes from their spread, its size from their extent. */
function ellipseVon(pts: P[]): { cx: number; cy: number; rx: number; ry: number; winkel: number; fehler: number } {
  const mx = mittel(pts.map((p) => p[0]));
  const my = mittel(pts.map((p) => p[1]));
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const [x, y] of pts) {
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
    sxy += (x - mx) * (y - my);
  }
  const winkel = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const passung = (w: number) => {
    const c = Math.cos(w);
    const s = Math.sin(w);
    const lokal = pts.map(([x, y]) => [(x - mx) * c + (y - my) * s, -(x - mx) * s + (y - my) * c] as P);
    const xs = lokal.map((p) => p[0]);
    const ys = lokal.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const rx = Math.max(1e-6, (x1 - x0) / 2);
    const ry = Math.max(1e-6, (y1 - y0) / 2);
    const ox = (x0 + x1) / 2;
    const oy = (y0 + y1) / 2;
    const fehler = mittel(lokal.map(([x, y]) => Math.abs(Math.hypot((x - ox) / rx, (y - oy) / ry) - 1)));
    return { cx: mx + ox * c - oy * s, cy: my + ox * s + oy * c, rx, ry, winkel: w, fehler };
  };
  // the axes from the spread, or upright (for a near circle the spread says little about the axes)
  const a = passung(winkel);
  const b = passung(0);
  return b.fehler <= a.fehler * 1.05 ? b : a;
}

/** Level or upright when close: an ellipse's axes. */
function ellipseRichten(e: { cx: number; cy: number; rx: number; ry: number; winkel: number }): Form {
  if (Math.min(e.rx, e.ry) / Math.max(e.rx, e.ry) >= KREIS_VERHAELTNIS) {
    const r = (e.rx + e.ry) / 2;
    return { art: 'ellipse', cx: e.cx, cy: e.cy, rx: r, ry: r };
  }
  // the turn folded into (-45°, 45°], swapping the radii for a quarter turn
  let w = e.winkel;
  let { rx, ry } = e;
  while (w > Math.PI / 4) [w, rx, ry] = [w - Math.PI / 2, ry, rx];
  while (w <= -Math.PI / 4) [w, rx, ry] = [w + Math.PI / 2, ry, rx];
  if (Math.abs(w) < GERADE_RICHTEN * 1.6) return { art: 'ellipse', cx: e.cx, cy: e.cy, rx, ry };
  return { art: 'ellipse', cx: e.cx, cy: e.cy, rx, ry, winkel: w };
}

/**
 * Edges within 3.5° of level or upright are made so (both ends to their middle), all from the corners as found. Two
 * neighbouring edges that would both turn the same way stay as they are (a narrow triangle keeps its point).
 */
function kantenRichten(ecken: P[]): P[] {
  const n = ecken.length;
  const grenze = Math.sin(GERADE_RICHTEN / 2);
  const richtung = ecken.map((a, i) => {
    const b = ecken[(i + 1) % n];
    const w = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return Math.abs(Math.sin(w)) < grenze ? 'w' : Math.abs(Math.cos(w)) < grenze ? 's' : null;
  });
  const gilt = richtung.map((r, i) => r && r !== richtung[(i - 1 + n) % n] && r !== richtung[(i + 1) % n]);
  const out = ecken.map((p) => [...p] as P);
  ecken.forEach((a, i) => {
    const j = (i + 1) % n;
    const b = ecken[j];
    if (!gilt[i]) return;
    if (richtung[i] === 'w') out[i][1] = out[j][1] = (a[1] + b[1]) / 2;
    else out[i][0] = out[j][0] = (a[0] + b[0]) / 2;
  });
  return out;
}

/** Four corners near right angles: a rectangle, upright or turned, with its sides where its points lie on average. */
function rechteckVon(ecken: P[], pts: P[]): Form {
  // the turn: the mean edge direction folded to a quarter turn
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < 4; i++) {
    const a = ecken[i];
    const b = ecken[(i + 1) % 4];
    const w = 4 * Math.atan2(b[1] - a[1], b[0] - a[0]);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    sx += Math.cos(w) * l;
    sy += Math.sin(w) * l;
  }
  let winkel = Math.atan2(sy, sx) / 4;
  if (Math.abs(winkel) < GERADE_RICHTEN) winkel = 0;
  const c = Math.cos(winkel);
  const s = Math.sin(winkel);
  const lokal = pts.map(([x, y]) => [x * c + y * s, -x * s + y * c] as P);
  const xs = lokal.map((p) => p[0]);
  const ys = lokal.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // each side where its points lie on average, not at the outermost wobble
  const seiten: number[][] = [[], [], [], []];
  for (const [x, y] of lokal) {
    const ab = [x - x0, x1 - x, y - y0, y1 - y];
    const i = ab.indexOf(Math.min(...ab));
    seiten[i].push(i < 2 ? x : y);
  }
  const kante = (i: number, std: number) => (seiten[i].length ? mittel(seiten[i]) : std);
  const [l0, r0, o0, u0] = [kante(0, x0), kante(1, x1), kante(2, y0), kante(3, y1)];
  if (!winkel) return { art: 'rechteck', x: l0, y: o0, b: r0 - l0, h: u0 - o0 };
  const zurueck = ([x, y]: P) => [x * c - y * s, x * s + y * c];
  return { art: 'vieleck', ecken: [zurueck([l0, o0]), zurueck([r0, o0]), zurueck([r0, u0]), zurueck([l0, u0])].flat() };
}

/** A line from x0, y0 to x1, y1; nearly level or upright (within 3.5°), exactly so. */
export function linieRichten(x0: number, y0: number, x1: number, y1: number): Extract<Form, { art: 'linie' }> {
  const w = Math.atan2(y1 - y0, x1 - x0);
  if (Math.abs(Math.sin(w)) < Math.sin(GERADE_RICHTEN / 2)) return { art: 'linie', x0, y0, x1, y1: y0 };
  if (Math.abs(Math.cos(w)) < Math.sin(GERADE_RICHTEN / 2)) return { art: 'linie', x0, y0, x1: x0, y1 };
  return { art: 'linie', x0, y0, x1, y1 };
}

/** The sides of an arrow's head stand this far from its shaft (radians). */
export const PFEIL_WINKEL = Math.PI / 6;
/** An arrow's shaft: at least this long (page units), and no point farther from its line than this share of it. */
const PFEIL_MIN = 40;
const PFEIL_GERADE = 0.05;

/**
 * An arrow drawn in one go: a straight shaft to its tip (the point farthest from the start), then a head like a V at
 * the tip, drawn out to one side and back and out to the other (or across from the end of the first side to the
 * other). Each side points back at 12° to 70° from the shaft, the two about as long, and everything after the tip
 * stays on the V. A tick, an L or a V has no such head: their far point is their end.
 */
function pfeilVon(roh: P[]): Form | null {
  const a = roh[0];
  const ab = roh.map((p) => Math.hypot(p[0] - a[0], p[1] - a[1]));
  const weit = Math.max(...ab);
  // the shaft runs to where the path first comes near as far as it gets (the head lies behind its tip)
  const ti = ab.findIndex((d) => d >= weit - Math.max(4, 0.06 * weit));
  if (weit < PFEIL_MIN || ti < 2 || ti > roh.length - 3) return null;
  const t0 = roh[ti];
  const schaft = roh.slice(0, ti + 1);
  if (laenge(schaft) > 1.1 * ab[ti] || Math.max(...schaft.map((p) => zurStrecke(p, a, t0))) > Math.max(2.5, PFEIL_GERADE * weit)) return null;
  const u: P = [(t0[0] - a[0]) / ab[ti], (t0[1] - a[1]) / ab[ti]];
  const kopf = roh.slice(ti);
  // the tip: as far along the shaft as the pen went (a hand runs on a little past it)
  let t = t0;
  for (const q of kopf) if ((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1] > (t[0] - a[0]) * u[0] + (t[1] - a[1]) * u[1]) t = q;
  const L = (t[0] - a[0]) * u[0] + (t[1] - a[1]) * u[1];
  // the ends of the two sides: farthest to the left and to the right of the shaft
  let links = t;
  let rechts = t;
  let sl = 0;
  let sr = 0;
  for (const q of kopf) {
    const quer = (q[0] - t[0]) * -u[1] + (q[1] - t[1]) * u[0];
    if (quer > sl) [sl, links] = [quer, q];
    if (quer < sr) [sr, rechts] = [quer, q];
  }
  const l1 = Math.hypot(links[0] - t[0], links[1] - t[1]);
  const l2 = Math.hypot(rechts[0] - t[0], rechts[1] - t[1]);
  const kurz = Math.min(l1, l2);
  const lang = Math.max(l1, l2);
  if (kurz < Math.max(6, 0.05 * L) || lang > 0.75 * L || lang > 2.6 * kurz) return null;
  // each side points back, at an angle from the shaft like a head's
  for (const [e, l] of [[links, l1], [rechts, l2]] as const) {
    const zurueck = -((e[0] - t[0]) * u[0] + (e[1] - t[1]) * u[1]) / l;
    const w = Math.acos(Math.max(-1, Math.min(1, zurueck)));
    if (w < (12 * Math.PI) / 180 || w > (70 * Math.PI) / 180) return null;
  }
  // after the shaft the pen stays on the V (or on the line across its ends), and does not scribble
  const tol = Math.max(4, 0.2 * ((l1 + l2) / 2));
  for (const q of kopf) if (Math.min(zurStrecke(q, t0, t), zurStrecke(q, t, links), zurStrecke(q, t, rechts), zurStrecke(q, links, rechts)) > tol) return null;
  const lk = laenge(kopf);
  if (lk > 3.4 * (l1 + l2) + Math.hypot(t[0] - t0[0], t[1] - t0[1]) || lk < 0.9 * (l1 + l2)) return null;
  const gerade = linieRichten(a[0], a[1], t[0], t[1]);
  return { art: 'pfeil', x0: gerade.x0, y0: gerade.y0, x1: gerade.x1, y1: gerade.y1, kopf: Math.min(Math.max((l1 + l2) / 2, 8), 0.5 * L) };
}

/** The two ends of an arrow's head (x, y each). */
export function pfeilSpitzen(f: Extract<Form, { art: 'pfeil' }>): [P, P] {
  const l = Math.hypot(f.x1 - f.x0, f.y1 - f.y0) || 1;
  const w = Math.atan2(f.y0 - f.y1, f.x0 - f.x1);
  const seite = (s: number): P => [f.x1 + Math.cos(w + s * PFEIL_WINKEL) * f.kopf, f.y1 + Math.sin(w + s * PFEIL_WINKEL) * f.kopf];
  return l ? [seite(1), seite(-1)] : [[f.x1, f.y1], [f.x1, f.y1]];
}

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
    if (weg > Math.max(2.5, LINIE_ABWEICHUNG * d)) return null;
    return linieRichten(a[0], a[1], z[0], z[1]);
  }
  // a closed shape, else an arrow with its head at the end, or at the start (drawn from the head back)
  return geschlossen(roh, l) ?? pfeilVon(roh) ?? pfeilVon([...roh].reverse());
}

/** A closed shape: a circle or ellipse, a rectangle or another polygon; null when it is none. */
function geschlossen(roh: P[], l: number): Form | null {
  const a = roh[0];
  const xs = roh.map((p) => p[0]);
  const ys = roh.map((p) => p[1]);
  const groesse = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  // a closed shape at least 20 units across (a small circle round a word; a handwritten "0" is smaller), 10 the other way
  if (groesse < 20 || Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < 10) return null;
  // closed: from halfway on, the path comes back near its start; what runs on past that point is cut off
  let s = 0;
  let naechst = -1;
  let nd = Infinity;
  for (let i = 1; i < roh.length; i++) {
    s += Math.hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1]);
    if (s < 0.5 * l) continue;
    const di = Math.hypot(roh[i][0] - a[0], roh[i][1] - a[1]);
    if (di < nd) [nd, naechst] = [di, i];
  }
  if (naechst < 0 || nd > ZU_HOECHSTENS * groesse) return null;
  const zu = [...roh.slice(0, naechst + 1), a];
  // what runs on past the start goes round again, close to the loop (not a tail, as in an "a")
  const loop = gleichmaessig(zu, 96);
  const rest = roh.slice(naechst + 1);
  if (laenge(rest) > 0.5 * laenge(zu)) return null;
  for (const p of rest) if (Math.min(...loop.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))) > 0.12 * groesse) return null;
  const lz = laenge(zu);
  const pts = loop;
  const dicht = gleichmaessig(zu, 240);
  const umfang = (() => {
    const e = ellipseVon(pts);
    return Math.PI * (3 * (e.rx + e.ry) - Math.sqrt((3 * e.rx + e.ry) * (e.rx + 3 * e.ry)));
  })();
  // much longer than its outline: a scribble, or a spiral, not a shape
  if (lz > 1.5 * umfang + 0.15 * groesse * 4) return null;
  const e = ellipseVon(pts);
  const { ecken, gerade } = verfeinern(eckenVon(pts, groesse), dicht, groesse);
  const n = ecken.length;
  // convex: every corner turns the same way, and all together once round (a figure eight read as four corners crosses
  // itself; a star drawn in one go turns twice round)
  const drehung = ecken.map((p, i) => {
    const a = ecken[(i - 1 + n) % n];
    const b = ecken[(i + 1) % n];
    return Math.sign((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]));
  });
  const rund = ecken.reduce((s, p, i) => s + 180 - innenwinkel(ecken[(i - 1 + n) % n], p, ecken[(i + 1) % n]), 0);
  const konvex = drehung.every((d) => d === drehung[0]) && Math.abs(rund - 360) < 20;
  const winkelOk = konvex && ecken.every((p, i) => innenwinkel(ecken[(i - 1 + n) % n], p, ecken[(i + 1) % n]) <= ECKE_SPITZ);
  const fehlerEcken = mittel(pts.map((p) => zumRand(p, ecken))) / groesse;
  const fehlerEllipse = e.fehler;
  // a polygon when it has a few sharp corners and fits clearly better than an ellipse
  if (n >= 3 && n <= 5 && winkelOk && gerade && fehlerEcken < ECKE_FEHLER && fehlerEcken * 2 < fehlerEllipse) {
    // a rectangle: right angles within 12°, and each side parallel to the one across (within 8°); a parallelogram or a
    // trapezoid stays one
    const kw = (i: number) => Math.atan2(ecken[(i + 1) % 4][1] - ecken[i][1], ecken[(i + 1) % 4][0] - ecken[i][0]);
    const parallel = (i: number) => Math.abs(Math.sin(kw(i) - kw(i + 2))) < Math.sin((8 * Math.PI) / 180);
    const rechtwinklig = n === 4 && parallel(0) && parallel(1) && ecken.every((p, i) => Math.abs(innenwinkel(ecken[(i + 3) % 4], p, ecken[(i + 1) % 4]) - 90) < 12);
    if (rechtwinklig) return rechteckVon(ecken, pts);
    return { art: 'vieleck', ecken: kantenRichten(ecken).flat() };
  }
  if (fehlerEllipse < ELLIPSE_FEHLER) return ellipseRichten(e);
  return null;
}

/** Points along a straight piece, one every 3 units at most, without its start. */
function strecke(out: number[], [ax, ay]: P, [bx, by]: P, druck: number) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
  for (let k = 1; k <= n; k++) out.push(...punkt(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, druck));
}

/** A closed polygon's points, round past its first corner a little, so it closes. */
function rundum(out: number[], e: P[], druck: number) {
  out.push(...punkt(e[0][0], e[0][1], druck));
  for (let i = 0; i < e.length; i++) strecke(out, e[i], e[(i + 1) % e.length], druck);
  const [a, b] = [e[0], e[1]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const t = Math.min(3, l / 4) / l;
  out.push(...punkt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, druck));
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
    rundum(out, [[f.x, f.y], [f.x + f.b, f.y], [f.x + f.b, f.y + f.h], [f.x, f.y + f.h]], druck);
    return out;
  }
  if (f.art === 'pfeil') {
    // shaft to the tip, out along one side and back, out along the other: one stroke
    const [s1, s2] = pfeilSpitzen(f);
    const tip: P = [f.x1, f.y1];
    out.push(...punkt(f.x0, f.y0, druck));
    strecke(out, [f.x0, f.y0], tip, druck);
    strecke(out, tip, s1, druck);
    strecke(out, s1, tip, druck);
    strecke(out, tip, s2, druck);
    return out;
  }
  if (f.art === 'vieleck') {
    const e: P[] = [];
    for (let k = 0; k + 1 < f.ecken.length; k += 2) e.push([f.ecken[k], f.ecken[k + 1]]);
    rundum(out, e, druck);
    return out;
  }
  const umfang = Math.PI * (3 * (f.rx + f.ry) - Math.sqrt((3 * f.rx + f.ry) * (f.rx + 3 * f.ry)));
  const n = Math.max(24, Math.ceil(umfang / 3));
  const c = Math.cos(f.winkel ?? 0);
  const s = Math.sin(f.winkel ?? 0);
  for (let i = 0; i <= n + 1; i++) {
    const t = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const x = Math.cos(t) * f.rx;
    const y = Math.sin(t) * f.ry;
    out.push(...punkt(f.cx + x * c - y * s, f.cy + x * s + y * c, druck));
  }
  return out;
}
