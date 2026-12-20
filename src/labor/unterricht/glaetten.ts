// Labor Unterricht: how the line becomes calm (wish of 19.12.: "Stabilisierung und Glättung noch gar nicht spürbar").
// Two steps, as drawing apps have them:
// - Stabilisierung works while the pencil moves: the line follows the pencil on a string (it only moves once the
//   pencil is farther away than the string is long, "Schnur") or runs after it with a delay ("Nachlauf"). Wobbles
//   smaller than the string never reach the page.
// - Glättung evens out the line along its length: every point becomes a weighted mean of its neighbours within a
//   stretch of the line (a Gaussian over the length, not over the number of points, so a slow and a fast hand get
//   the same line). The first and last points stay where they are, so a line still begins and ends at the pencil.
// Points are flat lists x, y, pressure, x, y, pressure …, as in a stroke (tinte.ts).

/** The slider (0 … 100) as a Gaussian's width in screen pixels: gentle at first, strong at the end. */
export const glaettungPx = (prozent: number) => 16 * Math.pow(Math.min(100, Math.max(0, prozent)) / 100, 1.6);

/** The slider (0 … 100) as the string's length in screen pixels ("Schnur"). */
export const schnurPx = (prozent: number) => 40 * Math.pow(Math.min(100, Math.max(0, prozent)) / 100, 1.3);

/** The slider (0 … 100) as the delay in milliseconds ("Nachlauf"). */
export const nachlaufMs = (prozent: number) => 90 * Math.pow(Math.min(100, Math.max(0, prozent)) / 100, 1.3);

export type StabilArt = 'schnur' | 'nachlauf';

/**
 * The tip of the line while the pencil moves. Fed with the pencil's points (screen pixels, time in ms), it says where
 * the line is now, or null when it does not move.
 */
export class Stabilisierer {
  x: number;
  y: number;
  private t: number;
  /** The pencil's last points (Nachlauf): on lifting, the tip follows them instead of cutting straight across. */
  private spur: { x: number; y: number; t: number }[] = [];
  constructor(
    private art: StabilArt,
    private staerke: number,
    x: number,
    y: number,
    t: number,
  ) {
    this.x = x;
    this.y = y;
    this.t = t;
  }

  get aus() {
    return this.staerke <= 0;
  }

  /** The pencil is at x, y at time t: where the line's tip goes, or null when it stays. */
  weiter(x: number, y: number, t: number): { x: number; y: number } | null {
    const dt = Math.max(0, t - this.t);
    this.t = t;
    if (this.aus) {
      this.x = x;
      this.y = y;
      return { x, y };
    }
    if (this.art === 'schnur') {
      const r = schnurPx(this.staerke);
      const dx = x - this.x;
      const dy = y - this.y;
      const d = Math.hypot(dx, dy);
      if (d <= r) return null;
      this.x += (dx * (d - r)) / d;
      this.y += (dy * (d - r)) / d;
      return { x: this.x, y: this.y };
    }
    const tau = nachlaufMs(this.staerke);
    this.spur.push({ x, y, t });
    while (this.spur.length > 2 && t - this.spur[0].t > tau * 4) this.spur.shift();
    // a step of the pencil without time (the same event twice) still moves a little
    const a = 1 - Math.exp(-Math.max(dt, 1) / tau);
    this.x += (x - this.x) * a;
    this.y += (y - this.y) * a;
    return { x: this.x, y: this.y };
  }

  /**
   * The pencil lifts (or rests) at x, y: the points that take the line's tip there. With Nachlauf the tip runs along
   * the pencil's last points with less and less delay, so a quick hook at the end stays a hook; with Schnur it goes
   * straight, about every 2 px, as a string would pull it.
   */
  einholen(x: number, y: number): { x: number; y: number }[] {
    const out: { x: number; y: number }[] = [];
    if (this.art === 'nachlauf' && this.spur.length > 1) {
      const spur = this.spur;
      this.spur = [];
      for (let i = 0; i < spur.length; i++) {
        const a = Math.max(0.35, (i + 1) / spur.length);
        this.x += (spur[i].x - this.x) * a;
        this.y += (spur[i].y - this.y) * a;
        out.push({ x: this.x, y: this.y });
      }
    }
    const d = Math.hypot(x - this.x, y - this.y);
    if (d < 0.5) return out;
    const n = Math.max(1, Math.ceil(d / 2));
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      out.push({ x: this.x + (x - this.x) * u, y: this.y + (y - this.y) * u });
    }
    this.x = x;
    this.y = y;
    return out;
  }
}

/** Cumulative length along the points. */
function laengen(p: number[], s: number[], ab: number) {
  const n = p.length / 3;
  if (ab === 0 && n) s[0] = 0;
  for (let i = Math.max(1, ab); i < n; i++) s[i] = s[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2]);
  s.length = n;
}

/** One point evened out: weighted by the Gaussian and by the stretch of line each neighbour stands for. */
function punktGlaetten(p: number[], s: number[], i: number, sigma: number, out: number[]) {
  const n = s.length;
  const L = s[n - 1];
  // towards the ends the stretch shrinks to nothing, so the first and last points stay put
  const si = Math.min(sigma, s[i] / 1.5, (L - s[i]) / 1.5);
  if (si < 0.05) {
    out[i * 3] = p[i * 3];
    out[i * 3 + 1] = p[i * 3 + 1];
    out[i * 3 + 2] = p[i * 3 + 2];
    return;
  }
  const reich = 3 * si;
  const k = -1 / (2 * si * si);
  let w = 0;
  let x = 0;
  let y = 0;
  let d = 0;
  let j = i;
  while (j > 0 && s[i] - s[j - 1] <= reich) j--;
  for (; j < n && s[j] - s[i] <= reich; j++) {
    const ds = ((j + 1 < n ? s[j + 1] : s[j]) - (j > 0 ? s[j - 1] : s[j])) / 2;
    const g = Math.exp(k * (s[j] - s[i]) ** 2) * (ds + 1e-6);
    w += g;
    x += g * p[j * 3];
    y += g * p[j * 3 + 1];
    d += g * p[j * 3 + 2];
  }
  out[i * 3] = x / w;
  out[i * 3 + 1] = y / w;
  out[i * 3 + 2] = d / w;
}

/** The whole line evened out with a Gaussian of width sigma (in the points' units). */
export function glaetten(p: number[], sigma: number): number[] {
  if (sigma <= 0.01 || p.length < 9) return p.slice();
  const s: number[] = [];
  laengen(p, s, 0);
  const out = new Array<number>(p.length);
  for (let i = 0; i < s.length; i++) punktGlaetten(p, s, i, sigma, out);
  return out;
}

/**
 * Glättung while the line grows: only the end is worked out again, where new points still change it. The same
 * result as glaetten() on the whole line.
 */
export class Glaetter {
  private s: number[] = [];
  private out: number[] = [];
  /** Points before this one are final: new points lie farther than three widths away. */
  private fest = 0;
  private gezaehlt = 0;
  constructor(readonly sigma: number) {}

  punkte(p: number[]): number[] {
    if (this.sigma <= 0.01 || p.length < 9) {
      this.out = p.slice();
      return this.out;
    }
    const n = p.length / 3;
    laengen(p, this.s, Math.min(this.gezaehlt, n));
    this.gezaehlt = n;
    this.out.length = p.length;
    for (let i = this.fest; i < n; i++) punktGlaetten(p, this.s, i, this.sigma, this.out);
    const grenze = this.s[n - 1] - 3 * this.sigma;
    while (this.fest < n && this.s[this.fest] <= grenze) this.fest++;
    return this.out;
  }
}
