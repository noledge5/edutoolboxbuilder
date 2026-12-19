// Labor Unterricht: drawing ink on the canvases over the pages. Finished strokes are cached as Path2D in page units
// and drawn with the camera's transform, so they are sharp at every zoom; the stroke in progress is drawn on its own
// canvas every frame, with the points the browser predicts appended.
import { bandEcken, farbWert, rahmen, umriss, type Strich } from './tinte';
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
function bandPfad(s: Pick<Strich, 'breite' | 'punkte'>): Path2D {
  const [p1, p2, p3, p4] = bandEcken(s);
  const lx = p2[0] - p1[0];
  const ly = p2[1] - p1[1];
  const l = Math.hypot(lx, ly) || 1;
  const ux = lx / l;
  const uy = ly / l;
  const zaehne = Math.max(3, Math.round(s.breite / 7));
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

/**
 * A tape, in page units (the transform is set): opaque, with soft diagonal stripes, so it reads as tape and not as a
 * hole in the page. Tapped open, only a faint tint and a dashed outline stay, so the teacher sees where to tap again.
 * `z`: screen pixels per page unit, for hairlines.
 */
export function zeichneBand(ctx: CanvasRenderingContext2D, s: Pick<Strich, 'farbe' | 'breite' | 'punkte' | 'offen'>, z: number, pfad = bandPfad(s)) {
  const farbe = farbWert('band', s.farbe);
  ctx.save();
  if (s.offen) {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = farbe;
    ctx.fill(pfad);
    ctx.globalAlpha = 1;
    ctx.setLineDash([5 / z, 4 / z]);
    ctx.lineWidth = 1.5 / z;
    ctx.strokeStyle = 'rgba(32, 30, 29, 0.45)';
    ctx.stroke(pfad);
    ctx.restore();
    return;
  }
  ctx.fillStyle = farbe;
  ctx.fill(pfad);
  ctx.clip(pfad);
  const [p1, p2, , p4] = bandEcken(s);
  const l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const ux = (p2[0] - p1[0]) / (l || 1);
  const uy = (p2[1] - p1[1]) / (l || 1);
  const vx = p4[0] - p1[0];
  const vy = p4[1] - p1[1];
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  // stripes across the tape at 45°, every 9 units
  for (let t = -s.breite; t < l + s.breite; t += 9) {
    const ax = p1[0] + ux * t;
    const ay = p1[1] + uy * t;
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + vx + ux * s.breite, ay + vy + uy * s.breite);
  }
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.lineWidth = 1 / z;
  ctx.strokeStyle = 'rgba(32, 30, 29, 0.16)';
  ctx.stroke(pfad);
  ctx.restore();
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
 * `ansicht` is the view in CSS pixels, `dpr` the canvas pixels per CSS pixel.
 */
export function zeichneTrocken(ctx: CanvasRenderingContext2D, seiten: SeiteZumZeichnen[], art: 'stift' | 'marker', k: Kamera, ansicht: Rechteck, dpr: number) {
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
        zeichneBand(ctx, st, k.z, bandVon(st));
        continue;
      }
      ctx.fillStyle = farbWert(st.art, st.farbe);
      ctx.fill(form(st));
    }
    ctx.restore();
  }
}

/** The stroke being drawn, clipped to its page. */
export function zeichneNass(ctx: CanvasRenderingContext2D, s: Pick<Strich, 'art' | 'farbe' | 'breite' | 'punkte' | 'druck' | 'glatt'>, seite: Rechteck, k: Kamera, dpr: number, vorher: number[] = []) {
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
  if (s.art === 'band') zeichneBand(ctx, s, k.z);
  else {
    ctx.fillStyle = farbWert(s.art, s.farbe);
    ctx.fill(formVon(s, false, vorher));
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

/** How long the laser's trail stays (ms). */
export const LASER_MS = 650;

/** The laser pointer: a red dot with a trail that fades; returns whether anything is still to be drawn. */
export function zeichneLaser(ctx: CanvasRenderingContext2D, spur: LaserPunkt[], jetzt: number, dpr: number, unten: boolean): boolean {
  leeren(ctx);
  const frisch = spur.filter((p) => jetzt - p.t < LASER_MS);
  if (!frisch.length) return false;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // each piece runs from the middle of one step to the middle of the next, curved through the point between; the
  // pieces meet end to end with the same direction, so the trail has no beads where they join
  ctx.lineCap = 'butt';
  const mitte = (a: LaserPunkt, b: LaserPunkt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  for (let i = 1; i < frisch.length; i++) {
    const a = frisch[i - 1];
    const b = frisch[i];
    const von = i === 1 ? a : mitte(frisch[i - 2], a);
    const bis = mitte(a, b);
    const alter = 1 - (jetzt - b.t) / LASER_MS;
    ctx.strokeStyle = `rgba(235, 38, 38, ${(0.75 * alter).toFixed(3)})`;
    ctx.lineWidth = 3 + 5 * alter;
    ctx.beginPath();
    ctx.moveTo(von.x, von.y);
    ctx.quadraticCurveTo(a.x, a.y, bis.x, bis.y);
    // the last piece reaches the tip
    if (i === frisch.length - 1) ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const spitze = frisch[frisch.length - 1];
  if (unten || jetzt - spitze.t < LASER_MS) {
    const sicht = unten ? 1 : 1 - (jetzt - spitze.t) / LASER_MS;
    const glanz = ctx.createRadialGradient(spitze.x, spitze.y, 0, spitze.x, spitze.y, 18);
    glanz.addColorStop(0, `rgba(255, 60, 60, ${0.55 * sicht})`);
    glanz.addColorStop(1, 'rgba(255, 60, 60, 0)');
    ctx.fillStyle = glanz;
    ctx.beginPath();
    ctx.arc(spitze.x, spitze.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(230, 20, 20, ${sicht})`;
    ctx.beginPath();
    ctx.arc(spitze.x, spitze.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 235, 235, ${sicht})`;
    ctx.beginPath();
    ctx.arc(spitze.x, spitze.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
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
        zeichneBand(ctx, s, massstab, bandVon(s));
        continue;
      }
      ctx.fillStyle = farbWert(s.art, s.farbe);
      ctx.fill(form(s));
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}
