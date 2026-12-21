// Labor Unterricht: drawing ink on the canvases over the pages. Finished strokes are cached as Path2D in page units
// and drawn with the camera's transform, so they are sharp at every zoom; the stroke in progress is drawn on its own
// canvas every frame, with the points the browser predicts appended.
import { bandEcken, farbWert, rahmen, umriss, type BandMuster, type Strich } from './tinte';
import { schneiden, type Kamera, type Rechteck } from './geometrie';

/** SVG path of an outline, smoothed with quadratic curves through the midpoints (as src/model/ink.ts). */
function pfadText(pts: number[][]): string {
  const n = pts.length;
  if (n < 4) return '';
  const f = (x: number) => x.toFixed(2);
  const m = (a: number, b: number) => (a + b) / 2;
  let d = `M${f(pts[0][0])},${f(pts[0][1])} Q${f(pts[1][0])},${f(pts[1][1])} ${f(m(pts[1][0], pts[2][0]))},${f(m(pts[1][1], pts[2][1]))} T`;
  for (let k = 2; k < n - 1; k++) d += `${f(m(pts[k][0], pts[k + 1][0]))},${f(m(pts[k][1], pts[k + 1][1]))} `;
  return d + 'Z';
}

function punktPfad(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  p.arc(x, y, r, 0, Math.PI * 2);
  return p;
}

/** The filled shape of a stroke in page units. */
export function formVon(s: Pick<Strich, 'art' | 'breite' | 'punkte' | 'druck' | 'glatt'>, fertig = true, extra: number[] = []): Path2D {
  const d = pfadText(umriss(s, fertig, extra));
  if (d) return new Path2D(d);
  return punktPfad(s.punkte[0] ?? 0, s.punkte[1] ?? 0, s.breite / 2);
}

const formen = new WeakMap<Strich, Path2D>();
const rahmenCache = new WeakMap<Strich, Rechteck>();

export function form(s: Strich): Path2D {
  let p = formen.get(s);
  if (!p) formen.set(s, (p = formVon(s)));
  return p;
}

function rahmenVon(s: Strich): Rechteck {
  let r = rahmenCache.get(s);
  if (!r) rahmenCache.set(s, (r = rahmen(s)));
  return r;
}

/** The outline of a tape: a strip with torn ends (little teeth), in page units. */
function bandPfad(s: Pick<Strich, 'breite' | 'punkte' | 'flaeche'>): Path2D {
  const [p1, p2, p3, p4] = bandEcken(s);
  const lx = p2[0] - p1[0];
  const ly = p2[1] - p1[1];
  const l = Math.hypot(lx, ly) || 1;
  const ux = lx / l;
  const uy = ly / l;
  const quer = Math.hypot(p1[0] - p4[0], p1[1] - p4[1]);
  const zaehne = Math.max(3, Math.round(quer / 7));
  const tiefe = Math.min(2.4, l / 6);
  const pfad = new Path2D();
  pfad.moveTo(p1[0], p1[1]);
  pfad.lineTo(p2[0], p2[1]);
  // torn end: from p2 to p3, teeth pointing outwards and back
  const zacken = (von: [number, number], bis: [number, number], aussen: number) => {
    for (let i = 1; i <= zaehne * 2; i++) {
      const t = i / (zaehne * 2);
      const raus = i % 2 ? tiefe * aussen : 0;
      pfad.lineTo(von[0] + (bis[0] - von[0]) * t + ux * raus, von[1] + (bis[1] - von[1]) * t + uy * raus);
    }
  };
  zacken(p2, p3, 1);
  pfad.lineTo(p4[0], p4[1]);
  zacken(p4, p1, -1);
  pfad.closePath();
  return pfad;
}

const bandPfade = new WeakMap<Strich, Path2D>();

/** How long a tape takes to come off or go on (ms): it is pulled off from its start, like real tape. */
export const BAND_MS = 260;
const umgeschaltet = new Map<string, number>();

/** A tape was tapped open or shut: it animates (not with reduced motion). */
export function bandUmgeschaltet(id: string) {
  if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const jetzt = performance.now();
  const t0 = umgeschaltet.get(id);
  const u = t0 === undefined ? 1 : (jetzt - t0) / BAND_MS;
  if (u >= 1) {
    umgeschaltet.set(id, jetzt);
    return;
  }
  // tapped again while it moves: it turns back from where it is (the eased step mirrored: e(u') = 1 − e(u))
  const zurueck = 1 - Math.cbrt(1 - Math.pow(1 - Math.max(0, u), 3));
  umgeschaltet.set(id, jetzt - zurueck * BAND_MS);
}

/** How far the tape still covers, 0 … 1, and whether it is still moving. */
function deckung(s: { id?: string; offen?: boolean }, jetzt: number | null): { d: number; laeuft: boolean } {
  const ziel = s.offen ? 0 : 1;
  const t0 = s.id && jetzt !== null ? umgeschaltet.get(s.id) : undefined;
  if (t0 === undefined || jetzt === null) return { d: ziel, laeuft: false };
  const u = (jetzt - t0) / BAND_MS;
  if (u >= 1) {
    umgeschaltet.delete(s.id!);
    return { d: ziel, laeuft: false };
  }
  const e = 1 - Math.pow(1 - Math.max(0, u), 3);
  return { d: s.offen ? 1 - e : e, laeuft: true };
}

/** Whether a colour is so light that a white pattern would not show on it. */
function hell(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 225;
}

/** The pattern on a tape, drawn in the tape's own frame: u along it (0 … l), v across it (0 … w). */
function muster(ctx: CanvasRenderingContext2D, art: BandMuster, l: number, w: number, auf: string) {
  ctx.strokeStyle = auf;
  ctx.fillStyle = auf;
  if (art === 'streifen') {
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let t = -w; t < l + w; t += 9) {
      ctx.moveTo(t, 0);
      ctx.lineTo(t + w, w);
    }
    ctx.stroke();
  } else if (art === 'punkte') {
    ctx.beginPath();
    let reihe = 0;
    for (let v = 3.5; v < w; v += 7, reihe++) {
      for (let u = reihe % 2 ? 7 : 3.5; u < l + 4; u += 7) {
        ctx.moveTo(u + 1.3, v);
        ctx.arc(u, v, 1.3, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  } else if (art === 'karo') {
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let u = 3; u < l + 4; u += 8) {
      ctx.moveTo(u, 0);
      ctx.lineTo(u, w);
    }
    for (let v = 3; v < w; v += 8) {
      ctx.moveTo(-4, v);
      ctx.lineTo(l + 4, v);
    }
    ctx.stroke();
  }
}

/**
 * A tape, in page units (the transform is set): opaque, with its pattern, a hair of light on one edge and a soft
 * shadow, so it reads as tape lying on the page and not as a hole in it. Tapped open, only a faint tint and a dashed
 * outline stay, so the teacher sees where to tap again; in between it is pulled off from its start.
 * `z`: screen pixels per page unit, for hairlines; `dpr`: canvas pixels per screen pixel, for the shadow; `jetzt`
 * null: as it ends up, without the animation (thumbnails, previews). Returns whether it is still moving.
 */
export function zeichneBand(
  ctx: CanvasRenderingContext2D,
  s: Pick<Strich, 'farbe' | 'breite' | 'punkte' | 'offen' | 'muster' | 'flaeche'> & { id?: string },
  z: number,
  pfad = bandPfad(s),
  dpr = 1,
  jetzt: number | null = performance.now(),
): boolean {
  const farbe = farbWert('band', s.farbe);
  const { d, laeuft } = deckung(s, jetzt);
  const [p1, p2, , p4] = bandEcken(s);
  const l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const w = Math.hypot(p1[0] - p4[0], p1[1] - p4[1]);
  const ux = (p2[0] - p1[0]) / (l || 1);
  const uy = (p2[1] - p1[1]) / (l || 1);
  if (d < 1) {
    // what is left where it came off: a faint tint and a dashed outline
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = farbe;
    ctx.fill(pfad);
    ctx.globalAlpha = 1;
    ctx.setLineDash([5 / z, 4 / z]);
    ctx.lineWidth = 1.5 / z;
    ctx.strokeStyle = 'rgba(32, 30, 29, 0.45)';
    ctx.stroke(pfad);
    ctx.restore();
  }
  if (d <= 0) return laeuft;
  ctx.save();
  if (d < 1) {
    // the part still on the page: from where it is being pulled off to its end
    ctx.save();
    ctx.transform(ux, uy, -uy, ux, p4[0], p4[1]);
    const von = (1 - d) * (l + 8) - 4;
    ctx.beginPath();
    ctx.rect(von, -6, l + 10 - von, w + 12);
    ctx.restore();
    ctx.clip();
  }
  ctx.shadowColor = 'rgba(32, 30, 29, 0.22)';
  ctx.shadowBlur = 3 * dpr;
  ctx.shadowOffsetY = 1 * dpr;
  ctx.fillStyle = farbe;
  ctx.fill(pfad);
  ctx.shadowColor = 'transparent';
  ctx.clip(pfad);
  // the tape's own frame: u along it from the start, v across it from edge 4 to edge 1
  ctx.transform(ux, uy, -uy, ux, p4[0], p4[1]);
  const licht = hell(farbe);
  muster(ctx, s.muster ?? 'streifen', l, w, licht ? 'rgba(32, 30, 29, 0.09)' : 'rgba(255, 255, 255, 0.34)');
  // a hair of light along one edge, a hair of shade along the other: the tape has a little thickness
  ctx.lineWidth = 1.6 / z;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.moveTo(-4, 0.8 / z);
  ctx.lineTo(l + 4, 0.8 / z);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(32, 30, 29, 0.12)';
  ctx.beginPath();
  ctx.moveTo(-4, w - 0.8 / z);
  ctx.lineTo(l + 4, w - 0.8 / z);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  if (d < 1) {
    ctx.globalAlpha = d;
  }
  ctx.lineWidth = 1 / z;
  ctx.strokeStyle = 'rgba(32, 30, 29, 0.16)';
  ctx.stroke(pfad);
  ctx.restore();
  return laeuft;
}

function bandVon(s: Strich): Path2D {
  let p = bandPfade.get(s);
  if (!p) bandPfade.set(s, (p = bandPfad(s)));
  return p;
}

export interface SeiteZumZeichnen {
  /** The page's box in world units. */
  r: Rechteck;
  striche: Strich[];
  /** Strokes being erased right now (hidden before the eraser lifts). */
  weg?: Set<string>;
}

/**
 * Draws the finished strokes of the pages of one kind (marker, or pen with the tapes among it) onto a canvas that
 * covers the view. Tapes lie with the pen in drawing order: they cover the page and the pen's ink before them, and pen
 * ink written on them afterwards stays on top. The marker has its own canvas under the pen's, so a tape always covers
 * the marker, also one drawn later.
 * `ansicht` is the view in CSS pixels, `dpr` the canvas pixels per CSS pixel. Returns whether a tape is still coming
 * off or going on (then it wants another frame).
 */
export function zeichneTrocken(ctx: CanvasRenderingContext2D, seiten: SeiteZumZeichnen[], art: 'stift' | 'marker', k: Kamera, ansicht: Rechteck, dpr: number): boolean {
  let laeuft = false;
  const jetzt = performance.now();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  // markers darken each other where they cross, like real ones, and never grey the text (the canvas multiplies too)
  ctx.globalCompositeOperation = art === 'marker' ? 'multiply' : 'source-over';
  for (const s of seiten) {
    const sx = s.r.x * k.z + k.x;
    const sy = s.r.y * k.z + k.y;
    // the part of the page in view, in page units, to skip strokes outside it
    const sicht: Rechteck = { x: (ansicht.x - sx) / k.z, y: (ansicht.y - sy) / k.z, b: ansicht.b / k.z, h: ansicht.h / k.z };
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.rect(sx, sy, s.r.b * k.z, s.r.h * k.z);
    ctx.clip();
    ctx.setTransform(dpr * k.z, 0, 0, dpr * k.z, dpr * sx, dpr * sy);
    for (const st of s.striche) {
      if ((st.art === 'marker') !== (art === 'marker') || s.weg?.has(st.id) || !schneiden(rahmenVon(st), sicht)) continue;
      if (st.art === 'band') {
        if (zeichneBand(ctx, st, k.z, bandVon(st), dpr, jetzt)) laeuft = true;
        continue;
      }
      ctx.fillStyle = farbWert(st.art, st.farbe);
      ctx.fill(form(st));
    }
    ctx.restore();
  }
  return laeuft;
}

/** The string of the stabilisation: from the line's tip to the pencil, in page units. */
export interface Schnur {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

/**
 * The stroke being drawn, clipped to its page. With stabilisation, a thin string runs from the line's tip to the
 * pencil, with a small ring where the pencil is: the hand sees why the line lags behind.
 */
export function zeichneNass(
  ctx: CanvasRenderingContext2D,
  s: Pick<Strich, 'art' | 'farbe' | 'breite' | 'punkte' | 'druck' | 'glatt' | 'muster' | 'flaeche'>,
  seite: Rechteck,
  k: Kamera,
  dpr: number,
  vorher: number[] = [],
  schnur: Schnur | null = null,
) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (!s.punkte.length) return;
  const sx = seite.x * k.z + k.x;
  const sy = seite.y * k.z + k.y;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.beginPath();
  ctx.rect(sx, sy, seite.b * k.z, seite.h * k.z);
  ctx.clip();
  ctx.setTransform(dpr * k.z, 0, 0, dpr * k.z, dpr * sx, dpr * sy);
  if (s.art === 'band') zeichneBand(ctx, s, k.z, undefined, dpr);
  else {
    ctx.fillStyle = farbWert(s.art, s.farbe);
    ctx.fill(formVon(s, false, vorher));
  }
  if (schnur && Math.hypot(schnur.bx - schnur.ax, schnur.by - schnur.ay) * k.z > 1.5) {
    ctx.lineWidth = 1.25 / k.z;
    ctx.strokeStyle = 'rgba(32, 30, 29, 0.4)';
    ctx.beginPath();
    ctx.moveTo(schnur.ax, schnur.ay);
    ctx.lineTo(schnur.bx, schnur.by);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(schnur.bx, schnur.by, 4 / k.z, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export const leeren = (ctx: CanvasRenderingContext2D) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
};

/** The eraser's ring under the pencil. */
export function zeichneRadierer(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, dpr: number) {
  leeren(ctx);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(32,30,29,0.75)';
  ctx.stroke();
}

export interface LaserPunkt {
  x: number;
  y: number;
  t: number;
}

/** How the laser looks (stage 3.2: the teacher's settings). */
export interface LaserArt {
  art: 'punkt' | 'spot';
  /** `#rrggbb`. */
  farbe: string;
  /** Radius of the dot, screen px. */
  groesse: number;
  /** How long the trail stays, ms (0: only the dot). */
  spur: number;
  /** The spotlight's radius when not from the size (the small picture in the choice). */
  spotR?: number;
}

export const LASER_STANDARD: LaserArt = { art: 'punkt', farbe: '#e61414', groesse: 6, spur: 650 };
/** A dot or a spotlight let go fades out in this long (ms). */
const LASER_AUS = 300;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');
/** The spotlight's radius for a dot size: 70 px for the smallest, 180 px for the largest. */
export const spotRadius = (groesse: number) => 40 + groesse * 10;

/**
 * The laser pointer: a dot with a trail that fades, or a spotlight that darkens everything but a circle round the
 * pencil. Returns whether anything is still to be drawn.
 */
export function zeichneLaser(ctx: CanvasRenderingContext2D, spur: LaserPunkt[], jetzt: number, dpr: number, unten: boolean, l: LaserArt = LASER_STANDARD, los?: number): boolean {
  leeren(ctx);
  const spitze = spur[spur.length - 1];
  if (!spitze) return false;
  // the light fades from the moment the pencil was lifted (held still before, it stays whole until then)
  const weg = unten ? 0 : jetzt - Math.max(spitze.t, los ?? spitze.t);
  const halten = l.art === 'spot' ? LASER_AUS : Math.max(l.spur, LASER_AUS);
  if (weg >= halten) return false;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const farbe = rgb(l.farbe);
  if (l.art === 'spot') {
    const sicht = 1 - weg / LASER_AUS;
    const r = l.spotR ?? spotRadius(l.groesse);
    const b = ctx.canvas.width / dpr;
    const h = ctx.canvas.height / dpr;
    // the dark with a soft-edged hole: a radial gradient from clear to dark
    const g = ctx.createRadialGradient(spitze.x, spitze.y, r * 0.88, spitze.x, spitze.y, r * 1.12);
    g.addColorStop(0, 'rgba(12, 11, 10, 0)');
    g.addColorStop(1, `rgba(12, 11, 10, ${(0.62 * sicht).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, b, h);
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(${farbe}, ${(0.7 * sicht).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(spitze.x, spitze.y, r, 0, Math.PI * 2);
    ctx.stroke();
    return true;
  }
  const frisch = l.spur > 0 ? spur.filter((p) => jetzt - p.t < l.spur) : [];
  // each piece runs from the middle of one step to the middle of the next, curved through the point between; the
  // pieces meet end to end with the same direction, so the trail has no beads where they join
  ctx.lineCap = 'butt';
  const mitte = (a: LaserPunkt, b: LaserPunkt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const dick = l.groesse / 6;
  for (let i = 1; i < frisch.length; i++) {
    const a = frisch[i - 1];
    const b = frisch[i];
    const von = i === 1 ? a : mitte(frisch[i - 2], a);
    const bis = mitte(a, b);
    const alter = 1 - (jetzt - b.t) / l.spur;
    ctx.strokeStyle = `rgba(${farbe}, ${(0.75 * alter).toFixed(3)})`;
    ctx.lineWidth = (3 + 5 * alter) * dick;
    ctx.beginPath();
    ctx.moveTo(von.x, von.y);
    ctx.quadraticCurveTo(a.x, a.y, bis.x, bis.y);
    // the last piece reaches the tip
    if (i === frisch.length - 1) ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const sicht = 1 - weg / halten;
  const r = l.groesse;
  const glanz = ctx.createRadialGradient(spitze.x, spitze.y, 0, spitze.x, spitze.y, r * 3);
  glanz.addColorStop(0, `rgba(${farbe}, ${0.55 * sicht})`);
  glanz.addColorStop(1, `rgba(${farbe}, 0)`);
  ctx.fillStyle = glanz;
  ctx.beginPath();
  ctx.arc(spitze.x, spitze.y, r * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(${farbe}, ${sicht})`;
  ctx.beginPath();
  ctx.arc(spitze.x, spitze.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * sicht})`;
  ctx.beginPath();
  ctx.arc(spitze.x, spitze.y, r * 0.37, 0, Math.PI * 2);
  ctx.fill();
  return true;
}

/** A small picture of a page's ink (for the thumbnails). */
export function zeichneMiniatur(ctx: CanvasRenderingContext2D, striche: Strich[], massstab: number, dpr: number) {
  leeren(ctx);
  for (const art of ['marker', 'stift'] as const) {
    ctx.setTransform(dpr * massstab, 0, 0, dpr * massstab, 0, 0);
    ctx.globalCompositeOperation = art === 'marker' ? 'multiply' : 'source-over';
    for (const s of striche) {
      if ((s.art === 'marker') !== (art === 'marker')) continue;
      if (s.art === 'band') {
        zeichneBand(ctx, s, massstab, bandVon(s), dpr, null);
        continue;
      }
      ctx.fillStyle = farbWert(s.art, s.farbe);
      ctx.fill(form(s));
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}
