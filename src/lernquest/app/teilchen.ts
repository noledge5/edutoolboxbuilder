// Small flying things drawn on one canvas (24.12.2026): coins that spin and bounce, sparks, dust, splinters, leaves. Flat and
// two-toned like the drawings, thrown with real gravity and air; canvas-confetti (konfetti.ts) knows neither a second tone
// nor a floor. The physics is pure (tested), the canvas only paints. „Bewegung reduzieren“: nothing flies.
import { ruhig } from '../figuren/Figur';
import { P } from '../figuren/stil';

export type TeilchenArt = 'muenze' | 'funke' | 'staub' | 'splitter' | 'blatt';

export interface Teilchen {
  art: TeilchenArt;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Radius in px. */
  r: number;
  farbe: string;
  /** The second tone: a coin's middle, a splinter's shade. */
  farbe2: string;
  dreh: number;
  vdreh: number;
  alter: number;
  leben: number;
  /** Seconds it waits before it starts. */
  warte: number;
  schwer: number;
  luft: number;
  /** The floor it bounces on. */
  grund: number | null;
}

/** One step of `dt` seconds. False when it is gone. */
export function schritt(t: Teilchen, dt: number): boolean {
  if (t.warte > 0) {
    t.warte -= dt;
    return true;
  }
  t.alter += dt;
  t.vy += t.schwer * dt;
  const bremse = Math.exp(-t.luft * dt);
  t.vx *= bremse;
  t.vy *= bremse;
  t.x += t.vx * dt + (t.art === 'blatt' ? Math.sin(t.alter * 5 + t.vdreh) * 26 * dt : 0);
  t.y += t.vy * dt;
  t.dreh += t.vdreh * dt;
  if (t.grund !== null && t.y > t.grund && t.vy > 0) {
    t.y = t.grund;
    // Every bounce takes more than half of it; the last hops lie still.
    t.vy = t.vy > 60 ? -t.vy * 0.42 : 0;
    t.vx *= 0.6;
    t.vdreh *= 0.5;
  }
  return t.alter < t.leben;
}

export interface Wurf {
  art: TeilchenArt;
  n: number;
  x: number;
  y: number;
  /** Middle direction in degrees (−90 = up) and how far it spreads to both sides. */
  winkel?: number;
  faecher?: number;
  /** Speed in px per second (each piece between 55 % and 100 % of it). */
  tempo: number;
  /** Radius in px (each piece between 70 % and 130 %). */
  r: number;
  farben: readonly string[];
  farbe2?: string;
  leben?: number;
  schwer?: number;
  luft?: number;
  grund?: number | null;
  /** They start spread over so many seconds. */
  ueber?: number;
  /** They start spread over so many px to both sides. */
  breite?: number;
}

export const VORGABE: Record<TeilchenArt, { leben: number; schwer: number; luft: number; vdreh: number }> = {
  muenze: { leben: 1.9, schwer: 1500, luft: 0.5, vdreh: 14 },
  funke: { leben: 0.75, schwer: 120, luft: 2.6, vdreh: 3 },
  staub: { leben: 0.65, schwer: -30, luft: 3.6, vdreh: 0 },
  splitter: { leben: 1, schwer: 1300, luft: 0.8, vdreh: 12 },
  blatt: { leben: 2.6, schwer: 150, luft: 2.2, vdreh: 3 },
};

/** The pieces of one throw. `zufall` for the test. */
export function wurf(w: Wurf, zufall: () => number = Math.random): Teilchen[] {
  const v = VORGABE[w.art];
  return Array.from({ length: w.n }, () => {
    const richtung = (((w.winkel ?? -90) + (zufall() * 2 - 1) * (w.faecher ?? 180)) * Math.PI) / 180;
    const tempo = w.tempo * (0.55 + 0.45 * zufall());
    return {
      art: w.art,
      x: w.x + (zufall() * 2 - 1) * (w.breite ?? 0),
      y: w.y,
      vx: Math.cos(richtung) * tempo,
      vy: Math.sin(richtung) * tempo,
      r: w.r * (0.7 + 0.6 * zufall()),
      farbe: w.farben[Math.floor(zufall() * w.farben.length)],
      farbe2: w.farbe2 ?? P.goldTief,
      dreh: zufall() * Math.PI * 2,
      vdreh: (zufall() * 2 - 1) * v.vdreh,
      alter: 0,
      leben: (w.leben ?? v.leben) * (0.75 + 0.5 * zufall()),
      warte: zufall() * (w.ueber ?? 0),
      schwer: w.schwer ?? v.schwer,
      luft: w.luft ?? v.luft,
      grund: w.grund ?? null,
    };
  });
}

/** How large a piece still is at its age (1 → 0 towards the end). */
export const groesse = (t: Teilchen) => {
  const k = t.alter / t.leben;
  if (t.art === 'staub') return Math.min(1, 0.45 + k * 1.6) * (k > 0.5 ? 1 - (k - 0.5) * 1.7 : 1);
  if (t.art === 'funke') return Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) ** 0.7;
  return k > 0.82 ? (1 - k) / 0.18 : 1;
};

function male(c: CanvasRenderingContext2D, t: Teilchen) {
  const r = t.r * Math.max(0, groesse(t));
  if (t.warte > 0 || r < 0.3) return;
  c.save();
  c.translate(t.x, t.y);
  c.fillStyle = t.farbe;
  c.beginPath();
  if (t.art === 'muenze') {
    // Turning in the air: the disc gets narrow and wide again; seen from the edge it keeps a little thickness.
    const b = Math.max(0.16, Math.abs(Math.cos(t.dreh)));
    c.rotate(Math.sin(t.dreh * 0.3) * 0.4);
    c.scale(b, 1);
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = t.farbe2;
    c.beginPath();
    c.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  } else if (t.art === 'funke') {
    c.rotate(t.dreh * 0.25);
    c.moveTo(0, -r);
    for (const [x, y] of [[r, 0], [0, r], [-r, 0], [0, -r]]) c.quadraticCurveTo(0, 0, x, y);
  } else if (t.art === 'staub') {
    c.arc(0, 0, r, 0, Math.PI * 2);
  } else if (t.art === 'splitter') {
    c.rotate(t.dreh);
    c.moveTo(-r, r * 0.6);
    c.lineTo(0, -r);
    c.lineTo(r * 0.8, r * 0.5);
    c.closePath();
    c.fill();
    c.fillStyle = t.farbe2;
    c.beginPath();
    c.moveTo(0, -r);
    c.lineTo(r * 0.8, r * 0.5);
    c.lineTo(0, r * 0.55);
  } else {
    c.rotate(t.dreh + Math.sin(t.alter * 5) * 0.8);
    c.ellipse(0, 0, r, r * 0.5, 0, 0, Math.PI * 2);
  }
  c.fill();
  c.restore();
}

/** At most so many at a time, so an old tablet keeps up. */
const HOECHSTENS = 180;

/** A canvas over a stage, on which things can be thrown. Runs only while something flies. */
export class Teilchenfeld {
  private liste: Teilchen[] = [];
  private id = 0;
  private letzte = 0;

  constructor(private readonly leinwand: HTMLCanvasElement) {}

  wirf(...wuerfe: Wurf[]) {
    if (ruhig() || typeof requestAnimationFrame === 'undefined') return;
    this.liste = [...this.liste, ...wuerfe.flatMap((w) => wurf(w))].slice(-HOECHSTENS);
    if (this.id) return;
    this.letzte = 0;
    this.id = requestAnimationFrame(this.bild);
  }

  weg() {
    cancelAnimationFrame(this.id);
    this.id = 0;
    this.liste = [];
  }

  private readonly bild = (ts: number) => {
    const c = this.leinwand.getContext('2d');
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [b, h] = [this.leinwand.clientWidth, this.leinwand.clientHeight];
    if (this.leinwand.width !== Math.round(b * dpr) || this.leinwand.height !== Math.round(h * dpr)) {
      this.leinwand.width = Math.round(b * dpr);
      this.leinwand.height = Math.round(h * dpr);
    }
    const dt = this.letzte ? Math.min(0.04, (ts - this.letzte) / 1000) : 1 / 60;
    this.letzte = ts;
    this.liste = this.liste.filter((t) => schritt(t, dt));
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, b, h);
    for (const t of this.liste) male(c, t);
    this.id = this.liste.length ? requestAnimationFrame(this.bild) : 0;
  };
}
