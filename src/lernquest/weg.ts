// The layout of a region on the map (Stufe E, Teil 2): where the castle, the waypoints and the boss castle sit, the
// winding path through them and the trees and bushes beside it. Pure and deterministic (same region, same picture);
// drawn by app/Landkarte.tsx in a 360-unit-wide SVG that scales with the screen.

export interface Punkt {
  x: number;
  y: number;
}

export type DekoArt = 'baum' | 'tanne' | 'busch' | 'blume' | 'stein';
export interface Deko extends Punkt {
  art: DekoArt;
  /** Scale, 0.7–1.2. */
  s: number;
  /** Mirror the drawing (variety). */
  spiegeln: boolean;
}

export interface WegPlan {
  breite: number;
  hoehe: number;
  /** Centre bottom of the region's castle (top of the region). */
  burg: Punkt;
  /** Centre of each waypoint, in path order. */
  punkte: Punkt[];
  /** Centre bottom of the boss castle when the last waypoint is the Meilenstein. */
  boss?: Punkt;
  /** SVG path data from the castle gate through every waypoint. */
  pfad: string;
  /** Points along that path (for keeping things clear of it). */
  probe: Punkt[];
  deko: Deko[];
}

export const WEG_BREITE = 360;
const MITTE = WEG_BREITE / 2;
/** Room for the castle and the region's title card above the first waypoint. */
const KOPF = 200;
const SCHRITT = 132;
/** A wider step for stations with a ring of rounds (Varianten-Labor 06.12.2026): room for the stars above the ring. */
export const SCHRITT_RING = 156;
/** Extra room above the Meilenstein for the boss castle behind it. */
const BOSS_RAUM = 150;
/** The boss castle's gate above the middle of its button, so the gate stays in sight (23.12.2026). */
const TOR_ABSTAND = 50;
/** How far beside the castle's middle the road runs round it. */
const UM_DIE_BURG = 122;
const FUSS = 120;
/** The sideways swing of the path: centre, right, centre, left … */
const SCHWUNG = [0, 76, 0, -76];
/** Nothing is planted closer than this to the path or a waypoint. */
const ABSTAND_WEG = 34;
const ABSTAND_PUNKT = 58;

/** Small seeded random numbers (mulberry32), so a region looks the same on every visit. */
function zufall(saat: string): () => number {
  let h = 1779033703 ^ saat.length;
  for (let i = 0; i < saat.length; i++) {
    h = Math.imul(h ^ saat.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Points along a cubic Bézier, for keeping the trees off the path. */
function bezier(a: Punkt, b: Punkt, c: Punkt, d: Punkt, n = 12): Punkt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return {
      x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x,
      y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y,
    };
  });
}

const abstand = (a: Punkt, b: Punkt) => Math.hypot(a.x - b.x, a.y - b.y);

const istGross = (d: Deko) => d.art === 'baum' || d.art === 'tanne';
/** How far apart two things must be to ask at all (map units). */
const NACHBAR = 100;

/** Whether two things may stand together (23.12.2026): trees may touch crowns side by side, but never stand in a column
 *  one above the other, and nothing small sprouts out of a tree's crown. */
export function passt(a: Deko, b: Deko): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  if (dx > NACHBAR || dy > NACHBAR) return true;
  if (istGross(a) && istGross(b)) {
    const s = (a.s + b.s) / 2;
    return (dx >= 22 || dy >= 88 * s) && (dx / (42 * s)) ** 2 + (dy / (30 * s)) ** 2 >= 1;
  }
  if (!istGross(a) && !istGross(b)) return (dx / 42) ** 2 + (dy / 26) ** 2 >= 1;
  const [baum, klein] = istGross(a) ? [a, b] : [b, a];
  // behind the tree its crown covers the small thing, in front it hides the trunk
  const oben = baum.y - klein.y;
  return dx >= 30 * baum.s || oben > 84 * baum.s || oben < -20;
}

/**
 * The plan of one region. `n`: the waypoints (stations, the „Wiederholen“ node, the Meilenstein); `mitBoss`: the last
 * one is the Meilenstein in front of the boss castle; `saat`: the region's id, for the trees; `schwung`: how far the path
 * swings sideways (more on a wide screen).
 */
export function wegPlan(n: number, mitBoss: boolean, saat: string, schritt = SCHRITT, schwung = 1): WegPlan {
  const burg = { x: MITTE, y: KOPF - 44 };
  const punkte: Punkt[] = [];
  let y = KOPF + 24;
  for (let i = 0; i < n; i++) {
    const boss = mitBoss && i === n - 1;
    if (i > 0) y += schritt + (boss ? BOSS_RAUM : 0);
    punkte.push({ x: boss ? MITTE : MITTE + SCHWUNG[i % 4] * schwung, y });
  }
  // The guard's name and hint stand under the last button: a little more ground, so the next region does not cover them.
  const hoehe = (punkte.at(-1)?.y ?? KOPF) + FUSS + (mitBoss && n > 0 ? 20 : 0);
  const boss = mitBoss && n > 0 ? { x: MITTE, y: punkte[n - 1].y - TOR_ABSTAND } : undefined;

  // The path leaves the castle gate and runs through each waypoint with vertical tangents (soft S-curves). The last piece
  // goes round the boss castle on the side the road comes from and reaches the button in front of the gate from there.
  const stuetzen = [burg, ...punkte];
  let pfad = `M${burg.x} ${burg.y}`;
  const probe: Punkt[] = [];
  const bogen = (a: Punkt, b: Punkt, c: Punkt, d: Punkt) => {
    pfad += ` C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`;
    probe.push(...bezier(a, b, c, d));
  };
  for (let i = 1; i < stuetzen.length; i++) {
    const a = stuetzen[i - 1];
    const d = stuetzen[i];
    if (boss && i === stuetzen.length - 1) {
      const seite = a.x === MITTE ? (n % 4 < 2 ? 1 : -1) : Math.sign(a.x - MITTE);
      const ecke = { x: MITTE + seite * UM_DIE_BURG, y: boss.y - 60 };
      const k = (boss.y - 150 - a.y) * 0.6;
      const schulter = { x: ecke.x, y: boss.y - 128 };
      bogen(a, { x: a.x, y: a.y + Math.max(24, k) }, { x: ecke.x, y: schulter.y - 34 }, schulter);
      bogen(schulter, { x: ecke.x, y: schulter.y + 24 }, { x: ecke.x, y: ecke.y - 24 }, ecke);
      bogen(ecke, { x: ecke.x, y: d.y - 14 }, { x: MITTE + seite * 92, y: d.y }, d);
      pfad += ` M${boss.x} ${boss.y} L${d.x} ${d.y}`;
      continue;
    }
    const k = (d.y - a.y) * 0.5;
    bogen(a, { x: a.x, y: a.y + k }, { x: d.x, y: d.y - k }, d);
  }

  // Trees and bushes: spots thrown at random, kept when they are clear of the path, the waypoints, the castle, the boss
  // castle and of what stands there already (`passt`). Trees mostly towards the edges, small things near the path.
  const r = zufall(saat);
  const deko: Deko[] = [];
  const frei = (p: Punkt, rand: number) =>
    probe.every((q) => abstand(p, q) >= ABSTAND_WEG + rand) &&
    punkte.every((q) => abstand(p, q) >= ABSTAND_PUNKT + rand) &&
    // The name and hint under a waypoint: keep that strip free too.
    punkte.every((q) => !(Math.abs(p.x - q.x) < 78 + rand && p.y > q.y && p.y < q.y + 80 + rand)) &&
    !(Math.abs(p.x - burg.x) < 110 && p.y > burg.y - 150 && p.y < burg.y + 30) &&
    !(boss && Math.abs(p.x - boss.x) < 112 && p.y > boss.y - 160 && p.y < boss.y + 90);
  // A tree in front of the road would hide it with its crown; one under a waypoint would stand behind its name.
  const verdeckt = (p: Punkt, s: number) =>
    probe.some((q) => Math.abs(q.x - p.x) < 12 + 26 * s && q.y < p.y && q.y > p.y - 82 * s) ||
    punkte.some((q) => Math.abs(q.x - p.x) < 78 + 26 * s && p.y > q.y && p.y - 82 * s < q.y + 86);
  const wuerfe = Math.round((hoehe - KOPF) * 0.3);
  for (let i = 0; i < wuerfe; i++) {
    const p = { x: Math.round(8 + r() * (WEG_BREITE - 16)), y: Math.round(KOPF - 10 + r() * (hoehe - KOPF - 6)) };
    const amRand = 1 - Math.min(1, Math.min(p.x, WEG_BREITE - p.x) / 110);
    const wahl = r();
    const gross = r() < 0.18 + amRand * 0.7;
    const art: DekoArt = gross ? (wahl < 0.3 ? 'tanne' : 'baum') : wahl < 0.42 ? 'busch' : wahl < 0.72 ? 'blume' : 'stein';
    const s = Math.round((gross ? 0.8 + r() * 0.4 : 0.7 + r() * 0.3) * 100) / 100;
    const d: Deko = { art, x: p.x, y: p.y, s, spiegeln: r() < 0.5 };
    if (frei(p, gross ? 10 * s : 0) && !(gross && verdeckt(p, s)) && deko.every((e) => passt(e, d))) deko.push(d);
  }
  // Back to front: what stands lower is drawn later, so it covers what is behind it.
  deko.sort((a, b) => a.y - b.y);
  return { breite: WEG_BREITE, hoehe, burg, punkte, boss, pfad, probe, deko };
}

// — The country around (23.12.2026): the map fills the whole screen, so what lies left and right of the path is planted too —

export interface Fleck extends Punkt {
  rx: number;
  ry: number;
}
export interface Umland {
  deko: Deko[];
  flecken: Fleck[];
}

const ZELLE_X = 74;
const ZELLE_Y = 58;

/** Trees and soft patches everywhere between `links` and `rechts` (map units, the path's strip is 0 to WEG_BREITE) from
 *  `oben` down to `unten`, except on the strip of the path itself above `wegEnde`; `fest`: what the strip has already.
 *  Every cell draws its own luck, and of two things too close the luckier one stays, so a wider window shows more
 *  country and never another one. */
export function umland(
  saat: string,
  { links, rechts, oben, unten, wegEnde, fest = [] }: { links: number; rechts: number; oben: number; unten: number; wegEnde: number; fest?: Deko[] },
): Umland {
  const deko: Deko[] = [];
  const flecken: Fleck[] = [];
  const aufWeg = (x: number, y: number, rand: number) => x > -rand && x < WEG_BREITE + rand && y < wegEnde;
  const gemerkt = new Map<string, (Deko & { rang: number }) | null>();
  const zelle = (i: number, j: number) => {
    const key = `${i}/${j}`;
    let d = gemerkt.get(key);
    if (d === undefined) {
      const r = zufall(`${saat}/${key}`);
      const [x, y, da, wahl, s, seite, rang] = [r(), r(), r(), r(), r(), r(), r()];
      const art: DekoArt = wahl < 0.4 ? 'baum' : wahl < 0.6 ? 'tanne' : wahl < 0.76 ? 'busch' : wahl < 0.9 ? 'blume' : 'stein';
      d = da > 0.72 ? null : { art, x: Math.round((i + x) * ZELLE_X), y: Math.round((j + y) * ZELLE_Y), s: Math.round((0.8 + s * 0.45) * 100) / 100, spiegeln: seite < 0.5, rang };
      gemerkt.set(key, d);
    }
    return d;
  };
  for (let j = Math.floor(oben / ZELLE_Y); j * ZELLE_Y < unten; j++) {
    for (let i = Math.floor((links - 60) / ZELLE_X); i * ZELLE_X < rechts + 60; i++) {
      const d = zelle(i, j);
      if (!d || d.y < oben + 56 || d.y > unten - 12 || aufWeg(d.x, d.y, 26)) continue;
      let steht = fest.every((f) => passt(f, d));
      for (let a = -2; steht && a <= 2; a++)
        for (let b = -2; steht && b <= 2; b++) {
          const e = a || b ? zelle(i + a, j + b) : null;
          if (e && e.rang > d.rang && !passt(e, d)) steht = false;
        }
      if (steht) deko.push({ art: d.art, x: d.x, y: d.y, s: d.s, spiegeln: d.spiegeln });
    }
  }
  for (let gy = -200; gy < unten + 60; gy += 180) {
    for (let gx = Math.floor((links - 200) / 260) * 260; gx < rechts + 200; gx += 260) {
      const r = zufall(`${saat}~${gx}~${gy}`);
      const f = { x: Math.round(gx + r() * 120), y: Math.round(gy + r() * 70), rx: Math.round(90 + r() * 70), ry: Math.round(32 + r() * 22) };
      if (r() < 0.62 && f.y - f.ry > oben + 40 && !aufWeg(f.x, f.y, 60)) flecken.push(f);
    }
  }
  return { deko: deko.sort((a, b) => a.y - b.y), flecken };
}

/** The upper edge of a region's ground, running in soft waves over the end of the region before it. */
export function welle(links: number, rechts: number, y: number): string {
  const L = 150;
  let x = Math.floor(links / L) * L - L;
  let d = `M${x} ${y}`;
  for (let i = Math.round(x / L); x < rechts + L; i++, x += L) d += ` q${L / 2} ${i % 2 ? 15 : -13} ${L} 0`;
  return d;
}
