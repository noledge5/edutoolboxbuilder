// The motion engine: pose + animation + time → where every part is (a Stellung). Pure functions, no DOM, so the
// app, the workshop and the tests all compute the same frame. Figur.tsx draws a Stellung; useZeit drives the clock.
import type { Animation, Figur, Kurve, Lose, Pose, Punkt, Spur, Teil } from './typen';

export interface Lage {
  drehen: number;
  schieben: Punkt;
  strecken: Punkt;
}

export interface Stellung {
  /** Per part id; parts not listed stand as drawn. */
  teile: Record<string, Lage>;
  ganz: Lage;
  gesicht: string;
  augenZu: boolean;
  extras: string[];
  vorne: string[];
  hinten: string[];
  blick: Punkt;
  zeit: number;
}

export const RUHE: Lage = { drehen: 0, schieben: [0, 0], strecken: [1, 1] };

type Ease = (x: number) => number;

/** Easing within one segment (0…1 → 0…1). `weich` here is only used to blend poses; tracks use the spline below. */
const KURVEN: Record<Kurve, Ease> = {
  linear: (x) => x,
  weich: (x) => 0.5 - Math.cos(Math.PI * x) / 2,
  // Overshoots a little and settles: for rewards and jumps.
  feder: (x) => {
    const c = 1.70158 * 1.2;
    return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
  },
  rein: (x) => x * x * x,
  raus: (x) => 1 - (1 - x) ** 3,
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Keyframe times of an animation with `n` values per track. */
export function zeitpunkte(a: Pick<Animation, 'zeiten'>, n: number): number[] {
  if (a.zeiten && a.zeiten.length === n) return a.zeiten;
  return Array.from({ length: n }, (_, i) => (n === 1 ? 0 : i / (n - 1)));
}

/** Slopes for a monotone cubic curve through the keyframes (Steffen 1990): zero where a value turns round, so a
 *  wave still rests at its ends and nothing overshoots, but a keyframe the value passes through keeps its speed.
 *  The ends: zero for a move with an end (it starts and stops softly), wrapped round for a loop. */
export function steigungen(y: number[], x: number[], schleife: boolean): number[] {
  const n = y.length;
  const h = (i: number) => x[i + 1] - x[i];
  const s = (i: number) => (y[i + 1] - y[i]) / Math.max(1e-9, h(i));
  const steffen = (s0: number, s1: number, h0: number, h1: number) => {
    if (s0 * s1 <= 0) return 0;
    const p = (s0 * h1 + s1 * h0) / (h0 + h1);
    return Math.sign(s0) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) * 2;
  };
  const m = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) m[i] = steffen(s(i - 1), s(i), h(i - 1), h(i));
  if (schleife && n > 2) m[0] = m[n - 1] = steffen(s(n - 2), s(0), h(n - 2), h(0));
  return m;
}

/** Cubic Hermite between two keyframes. */
const hermite = (y0: number, y1: number, m0: number, m1: number, h: number, u: number) => {
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * m1;
};

type Takt = Pick<Animation, 'zeiten' | 'kurve' | 'kurven'> & { wiederholen?: Animation['wiederholen'] };

/** A number track made ready: its times and slopes once, not anew for every picture (the follow-through looks at a move a
 *  dozen times per picture). */
interface Kanal {
  y: number[];
  x: number[];
  m: number[];
}
const FERTIG = new WeakMap<object, { zeiten?: number[]; schleife: boolean; kanaele: Kanal[] }>();
function kanaele(werte: number[] | Punkt[], a: Takt): Kanal[] {
  const schleife = a.wiederholen === 'immer';
  const da = FERTIG.get(werte);
  if (da && da.zeiten === a.zeiten && da.schleife === schleife) return da.kanaele;
  const reihen = typeof werte[0] === 'number' ? [werte as number[]] : [0, 1].map((i) => (werte as Punkt[]).map((p) => p[i]));
  const neu = reihen.map((y) => {
    const x = zeitpunkte(a, y.length);
    return { y, x, m: steigungen(y, x, schleife) };
  });
  FERTIG.set(werte, { zeiten: a.zeiten, schleife, kanaele: neu });
  return neu;
}

/** One number track at phase `t` (0…1). */
function wert({ y, x, m }: Kanal, a: Takt, t: number): number {
  if (y.length === 1 || t <= x[0]) return y[0];
  if (t >= x[y.length - 1]) return y[y.length - 1];
  let i = 1;
  while (t > x[i]) i++;
  const h = x[i] - x[i - 1];
  const u = (t - x[i - 1]) / Math.max(1e-9, h);
  const art = a.kurven?.[i - 1] ?? a.kurve ?? 'weich';
  if (art !== 'weich') return lerp(y[i - 1], y[i], KURVEN[art](u));
  return hermite(y[i - 1], y[i], m[i - 1], m[i], h, u);
}

const punktBei = (w: Punkt[], a: Takt, t: number): Punkt => {
  const [px, py] = kanaele(w, a);
  return [wert(px, a, t), wert(py, a, t)];
};

/** A track at phase `t`, as a Lage. */
export function abtasten(spur: Spur, a: Takt, t: number): Lage {
  return {
    drehen: spur.drehen?.length ? wert(kanaele(spur.drehen, a)[0], a, t) : 0,
    schieben: spur.schieben?.length ? punktBei(spur.schieben, a, t) : [0, 0],
    strecken: spur.strecken?.length ? punktBei(spur.strecken, a, t) : [1, 1],
  };
}

/** Phase of a track that lags by `versatz` (share of a run) at `zeit` seconds. A loop is simply shifted; a move with an
 *  end starts the late track later and lets it catch up, so it still ends at rest when the move ends. */
export function spurPhase(a: Pick<Animation, 'dauer' | 'wiederholen'>, zeit: number, versatz = 0): number {
  const g = Math.max(0, zeit / a.dauer);
  if (a.wiederholen === 'immer') {
    const v = g - versatz;
    return v - Math.floor(v);
  }
  const w = a.wiederholen;
  const v = Math.min(w, Math.max(0, ((g - versatz) * w) / Math.max(1e-9, w - versatz)));
  if (v >= w) return 1;
  return v - Math.floor(v);
}

/** Phase (0…1) of an animation at `zeit` seconds, or null when it has finished (then the pose stands). */
export function phase(a: Pick<Animation, 'dauer' | 'wiederholen'>, zeit: number): number | null {
  if (zeit < 0) return 0;
  const laeufe = zeit / a.dauer;
  if (a.wiederholen !== 'immer' && laeufe >= a.wiederholen) return null;
  return laeufe - Math.floor(laeufe);
}

/** A pose between two poses (k = 0 → a, 1 → b): angles blend, face and extras switch at the middle. */
export function mischePosen(a: Pose, b: Pose, k: number): Pose {
  const winkel: Record<string, number> = {};
  for (const t of new Set([...Object.keys(a.winkel ?? {}), ...Object.keys(b.winkel ?? {})])) {
    winkel[t] = lerp(a.winkel?.[t] ?? 0, b.winkel?.[t] ?? 0, KURVEN.weich(k));
  }
  const n = k < 0.5 ? a : b;
  return { name: `${a.name} → ${b.name}`, gesicht: n.gesicht, winkel, vorne: n.vorne, extras: n.extras };
}

const mischeLage = (a: Lage, b: Lage, k: number): Lage => ({
  drehen: lerp(a.drehen, b.drehen, k),
  schieben: [lerp(a.schieben[0], b.schieben[0], k), lerp(a.schieben[1], b.schieben[1], k)],
  strecken: [lerp(a.strecken[0], b.strecken[0], k), lerp(a.strecken[1], b.strecken[1], k)],
});

/** How long a figure blends from what it showed into a new pose or move, in seconds (`--lq-dauer` is 0.24 s). */
export const UEBERGANG = 0.2;

/** A frame between two frames (k = 0 → a, 1 → b), so a new pose or move never jumps. The parts glide with `raus`
 *  (fast start, soft arrival); the face, the extras and what is drawn in front switch at once to the new one, because
 *  the face shows the reaction (a cross face that fades in late reads as a delay). */
export function mischeStellungen(a: Stellung, b: Stellung, k: number): Stellung {
  if (k >= 1) return b;
  const e = KURVEN.raus(Math.max(0, k));
  const teile: Record<string, Lage> = {};
  for (const id of new Set([...Object.keys(a.teile), ...Object.keys(b.teile)])) teile[id] = mischeLage(a.teile[id] ?? RUHE, b.teile[id] ?? RUHE, e);
  return { ...b, teile, ganz: mischeLage(a.ganz, b.ganz, e), blick: [lerp(a.blick[0], b.blick[0], e), lerp(a.blick[1], b.blick[1], e)] };
}

/** Blinking: eyes shut for 0.14 s every 3.4 s, with a double blink every third time. */
export function blinzelt(zeit: number): boolean {
  const zyklus = 3.4;
  const n = Math.floor(zeit / zyklus);
  const t = zeit - n * zyklus;
  return t > 3.0 && (t < 3.14 || (n % 3 === 2 && t > 3.22 && t < 3.34));
}

/** A living figure looks around now and then: a glance to one side, back, and later to the other. Smooth, and long quiet in
 *  between, so it reads as curiosity and not as unrest. */
export function umsehen(zeit: number): Punkt {
  const zyklus = 11;
  const n = Math.floor(zeit / zyklus);
  const t = zeit - n * zyklus;
  const seite = n % 2 ? -1 : 1;
  const hin = (ab: number, bis: number) => {
    const auf = Math.min(1, Math.max(0, (t - ab) / 0.35));
    const ab_ = Math.min(1, Math.max(0, (t - bis) / 0.45));
    return KURVEN.weich(auf) - KURVEN.weich(ab_);
  };
  const a = hin(4.6, 6.1);
  const b = hin(8.2, 9.3);
  return [seite * (0.75 * a - 0.6 * b), 0.12 * a - 0.25 * b];
}

// — Follow-through —

/** Moves a point like `transform` does: stretched and turned around the pivot, then shifted. */
function punktDurch(l: Lage, [px, py]: Punkt, [x, y]: Punkt): Punkt {
  const sx = (x - px) * l.strecken[0];
  const sy = (y - py) * l.strecken[1];
  if (!l.drehen) return [px + sx + l.schieben[0], py + sy + l.schieben[1]];
  const w = (l.drehen * Math.PI) / 180;
  const c = Math.cos(w);
  const s = Math.sin(w);
  return [px + sx * c - sy * s + l.schieben[0], py + sx * s + sy * c + l.schieben[1]];
}

const PROBEN = 14;
const GEWICHTE = new Map<string, { tau: number; w: number }[]>();
/** The answer of a weight on a spring to a push, as weights for „where was the hand τ seconds ago“ (they add up to 1). */
function federGewichte(takt: number, daempfung: number): { tau: number; w: number }[] {
  const k = `${takt}|${daempfung}`;
  const da = GEWICHTE.get(k);
  if (da) return da;
  const om = 2 * Math.PI * takt;
  const wd = om * Math.sqrt(1 - daempfung ** 2);
  const ende = 3 / (daempfung * om);
  const roh = Array.from({ length: PROBEN }, (_, i) => {
    const tau = ((i + 0.5) / PROBEN) * ende;
    const e = Math.exp(-daempfung * om * tau);
    return { tau, w: e * (2 * daempfung * om * Math.cos(wd * tau) + ((om ** 2 * (1 - 2 * daempfung ** 2)) / wd) * Math.sin(wd * tau)) };
  });
  const summe = roh.reduce((s, r) => s + r.w, 0);
  const neu = roh.map((r) => ({ tau: r.tau, w: r.w / summe }));
  GEWICHTE.set(k, neu);
  return neu;
}

/** How far a loose thing lags behind its place at `zeit` when that place moves along `pfad` (figure units). */
export function nachschwung(pfad: (zeit: number) => Punkt, zeit: number, takt = 1.7, daempfung = 0.38): Punkt {
  const [x, y] = pfad(zeit);
  let ux = 0;
  let uy = 0;
  for (const { tau, w } of federGewichte(takt, daempfung)) {
    const [a, b] = pfad(zeit - tau);
    ux += w * (a - x);
    uy += w * (b - y);
  }
  return [ux, uy];
}

const klemme = (x: number, m: number) => Math.min(m, Math.max(-m, x));

/** The lag of a loose thing as a turn, a stretch or a hop around the place it hangs from. */
function loseLage(l: Omit<Lose, 'um'>, [ux, uy]: Punkt, drehung: number): Lage {
  const lang = l.dehnen ? klemme(uy * l.dehnen, 0.22) : 0;
  const hoch = l.heben ? Math.max(-16, Math.min(0, uy) * l.heben) : 0;
  const druck = l.heben ? Math.min(0.12, Math.max(0, uy) * 0.012) : 0;
  return {
    drehen: klemme(-ux * l.grad, l.max) - drehung * (l.haengen ?? 0),
    schieben: [0, hoch],
    strecken: [1 - lang * 0.5 + druck, 1 + lang - druck],
  };
}

const dazu = (a: Lage, b: Lage): Lage => ({
  drehen: a.drehen + b.drehen,
  schieben: [a.schieben[0] + b.schieben[0], a.schieben[1] + b.schieben[1]],
  strecken: [a.strecken[0] * b.strecken[0], a.strecken[1] * b.strecken[1]],
});

/** The way from a part up to the figure: the part, its parents, its group. */
function kette(figur: Figur, id: string): { id: string; um: Punkt }[] {
  const suche = (teile: Teil[], davor: { id: string; um: Punkt }[]): { id: string; um: Punkt }[] | null => {
    for (const t of teile) {
      const hier = [{ id: t.id, um: t.drehpunkt }, ...davor];
      if (t.id === id) return hier;
      const unten = t.kinder && suche(t.kinder, hier);
      if (unten) return unten;
    }
    return null;
  };
  for (const t of figur.teile) {
    const g = t.gruppe && figur.gruppen?.[t.gruppe] ? [{ id: t.gruppe, um: figur.gruppen[t.gruppe] }] : [];
    const da = suche([t], g);
    if (da) return da;
  }
  return [];
}

interface LosesTeil {
  /** Id in `Stellung.teile`: the part itself, or the anchor. */
  id: string;
  um: Punkt;
  lose: Omit<Lose, 'um'>;
  kette: { id: string; um: Punkt }[];
}
const LOSE_TEILE = new WeakMap<Figur, LosesTeil[]>();
function loseTeile(figur: Figur): LosesTeil[] {
  const da = LOSE_TEILE.get(figur);
  if (da) return da;
  const neu: LosesTeil[] = [];
  const gehe = (t: Teil) => {
    if (t.lose) neu.push({ id: t.id, um: t.lose.um, lose: t.lose, kette: kette(figur, t.wie ?? t.id) });
    for (const [platz, l] of Object.entries(t.ankerLose ?? {})) if (t.anker?.[platz]) neu.push({ id: platz, um: t.anker[platz], lose: l, kette: kette(figur, t.id) });
    t.kinder?.forEach(gehe);
  };
  figur.teile.forEach(gehe);
  LOSE_TEILE.set(figur, neu);
  return neu;
}

/** How late a companion hops after its hero, and how much of the hop it takes along. */
const TIER_SPAET = 0.11;
/** A companion lives by itself: it breathes, and every few seconds it hops or tilts. */
export function tierLeben(zeit: number): Lage {
  const atem = Math.sin(zeit * 2.6);
  const zyklus = 6.4;
  const n = Math.floor(zeit / zyklus);
  const t = zeit - n * zyklus;
  let y = 0;
  let sx = 1 - 0.008 * atem;
  let sy = 1 + 0.018 * atem;
  let w = 0;
  if (n % 3 === 1) {
    // A look to the side: tilts, holds, comes back.
    const auf = KURVEN.weich(Math.min(1, Math.max(0, (t - 3.2) / 0.3)));
    const ab = KURVEN.weich(Math.min(1, Math.max(0, (t - 4.6) / 0.4)));
    w = -7 * (auf - ab);
  } else {
    // Two hops: crouch, up, down, up, down, and out of the knees.
    const h = (t - 3.4) / 0.42;
    if (h > -0.4 && h < 2.4) {
      const luft = h > 0 && h < 2;
      const u = h - Math.floor(h);
      const hoehe = luft ? 4 * u * (1 - u) : 0;
      y = -9 * hoehe;
      const boden = luft ? Math.max(0, 1 - 6 * Math.min(u, 1 - u)) : KURVEN.weich(1 - (h <= 0 ? -h : h - 2) / 0.4);
      sx *= 1 + 0.1 * boden - 0.04 * hoehe;
      sy *= 1 - 0.12 * boden + 0.05 * hoehe;
    }
  }
  return { drehen: w, schieben: [0, y], strecken: [sx, sy] };
}

export interface StellungOptionen {
  animation?: Animation;
  /** Seconds since the animation started (and the clock for blinking and item loops). */
  zeit?: number;
  /** Blink by itself and look around. */
  lebendig?: boolean;
  /** The figure: then its loose parts swing after the movement and its companion hops along. */
  figur?: Figur;
  /** The move that ran before this one began by itself (`danach`), so what swings keeps swinging across the change. */
  vorher?: Animation;
  /** Where the figure is asked to look; wins over the move and the looking around. */
  blick?: Punkt;
}

export function stellung(pose: Pose, { animation, zeit = 0, lebendig = false, figur, vorher, blick: hin }: StellungOptionen = {}): Stellung {
  const teile: Record<string, Lage> = {};
  for (const [id, w] of Object.entries(pose.winkel ?? {})) teile[id] = { ...RUHE, drehen: w };
  let ganz = RUHE;
  let gesicht = pose.gesicht;
  const t = animation ? phase(animation, zeit) : null;
  if (animation && t !== null) {
    for (const [id, spur] of Object.entries(animation.spuren)) {
      const l = abtasten(spur, animation, spur.versatz ? spurPhase(animation, zeit, spur.versatz) : t);
      if (id === 'ganz') {
        ganz = l;
        continue;
      }
      const basis = teile[id] ?? RUHE;
      teile[id] = { drehen: basis.drehen + l.drehen, schieben: l.schieben, strecken: l.strecken };
    }
    for (const [ab, g] of animation.gesichter ?? []) if (t >= ab) gesicht = g;
  }
  const vorne = animation?.vorne && t !== null ? [...new Set([...(pose.vorne ?? []), ...animation.vorne])] : (pose.vorne ?? []);
  const blick: Punkt = hin ?? (animation?.blick && t !== null ? punktBei(animation.blick, animation, t) : lebendig ? umsehen(zeit) : [0, 0]);
  if (figur) schwinge(teile, figur, pose, animation, zeit, vorher, lebendig);
  return {
    teile,
    ganz,
    gesicht,
    augenZu: lebendig && blinzelt(zeit),
    extras: pose.extras ?? [],
    vorne,
    hinten: (t !== null && animation?.hinten) || [],
    blick,
    zeit,
  };
}

/** One part at any time of a move: before its start the move before it (`vorher`), or rest. */
function lageBei(id: string, pose: Pose, animation: Animation | undefined, zeit: number, vorher?: Animation): Lage {
  let a = animation;
  let z = zeit;
  if (z < 0) {
    if (vorher && vorher.wiederholen !== 'immer') {
      a = vorher;
      z = Math.max(0, vorher.dauer * vorher.wiederholen + zeit);
    } else z = 0;
  }
  const w = pose.winkel?.[id] ?? 0;
  const spur = a?.spuren[id];
  const t = a && spur ? phase(a, z) : null;
  if (!a || !spur || t === null) return w ? { ...RUHE, drehen: w } : RUHE;
  const l = abtasten(spur, a, spur.versatz ? spurPhase(a, z, spur.versatz) : t);
  return w ? { ...l, drehen: l.drehen + w } : l;
}

const NICHTS: Punkt = [0, 0];

/** Adds the swing of hair, cape, hat and held things, and the companion's own hop, to the parts of a frame. */
function schwinge(teile: Record<string, Lage>, figur: Figur, pose: Pose, animation: Animation | undefined, zeit: number, vorher: Animation | undefined, lebendig: boolean): void {
  const ruhe = Object.values(figur.posen)[0]?.winkel ?? {};
  for (const l of loseTeile(figur)) {
    // How far the carrying parts are turned away from the way the figure stands: what hangs stays hanging, a held thing
    // stays upright in a raised hand. A move that turns the wrist itself (a strike) says all there is to say.
    let drehung = 0;
    if (l.lose.haengen && !animation?.spuren[l.id])
      for (const id of [...l.kette.map((g) => g.id), 'ganz']) drehung += lageBei(id, pose, animation, zeit, vorher).drehen - (ruhe[id] ?? 0);
    const pfad = (z: number): Punkt => {
      let p = l.um;
      for (const g of l.kette) p = punktDurch(lageBei(g.id, pose, animation, z, vorher), g.um, p);
      return punktDurch(lageBei('ganz', pose, animation, z, vorher), figur.boden, p);
    };
    const u = animation || vorher ? nachschwung(pfad, zeit, l.lose.takt, l.lose.daempfung) : NICHTS;
    if (drehung || u !== NICHTS) teile[l.id] = dazu(teile[l.id] ?? RUHE, loseLage(l.lose, u, drehung));
  }
  for (const platz of figur.nebenan ?? []) {
    const eigen = animation?.spuren[platz] ? teile[platz] : null;
    const spaet = lageBei('ganz', pose, animation, zeit - TIER_SPAET, vorher);
    const mit: Lage = eigen ?? { drehen: 0, schieben: [0, spaet.schieben[1] * 0.7], strecken: [Math.min(1.14, Math.max(0.88, spaet.strecken[0])), Math.min(1.14, Math.max(0.88, spaet.strecken[1]))] };
    teile[platz] = lebendig ? dazu(mit, tierLeben(zeit)) : mit;
  }
}

/** SVG transform of a Lage around a pivot: move, then turn and stretch around the pivot. */
export function transform(l: Lage, [px, py]: Punkt): string | undefined {
  const teile: string[] = [];
  if (l.schieben[0] || l.schieben[1]) teile.push(`translate(${r(l.schieben[0])} ${r(l.schieben[1])})`);
  if (l.drehen) teile.push(`rotate(${r(l.drehen)} ${px} ${py})`);
  if (l.strecken[0] !== 1 || l.strecken[1] !== 1) teile.push(`translate(${px} ${py}) scale(${rs(l.strecken[0])} ${rs(l.strecken[1])}) translate(${-px} ${-py})`);
  return teile.length ? teile.join(' ') : undefined;
}

const r = (x: number) => Math.round(x * 100) / 100;
/** Scales finer: breathing stretches the whole figure by 1.5 %, and steps of 0.01 made it jump about every 0.4 s, some 3 px
 *  at a time, instead of moving smoothly (27.11.2026). */
const rs = (x: number) => Math.round(x * 10000) / 10000;
