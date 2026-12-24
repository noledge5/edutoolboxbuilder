// Dorf 2.0 (23.12.2026): furniture for the inside of the own house and pieces for the outside, collected like the hero's
// parts (chests, smithy, a few to buy, some only from stories). Same catalogue on the server (`lq_moebel` in
// supabase/migrations/20261214_lernquest_dorf_zwei.sql); a test compares. Drawings: figuren/moebel.tsx.
// 24.12.2026: annexes and roof pieces (`anbau`, `dach`, 20261215_lernquest_trophaeen_anbauten.sql, figuren/anbauten.tsx).

export type MoebelPlatz = 'boden' | 'teppich' | 'wand' | 'aussen' | 'anbau' | 'dach';

export interface Moebel {
  id: string;
  name: string;
  /** 0 Gewöhnlich … 4 Legendär, as the parts (SELTENHEITEN). */
  seltenheit: number;
  platz: MoebelPlatz;
  /** Tiles on the floor along x and y (wall and outside pieces: 1 × 1). */
  groesse: [number, number];
  /** Everyone has it from the start. */
  start?: boolean;
  /** Only as the reward of a story chapter (quests.ts), never from chests, shop or smithy. */
  quest?: boolean;
}

const m = (id: string, name: string, seltenheit: number, platz: MoebelPlatz, groesse: [number, number] = [1, 1], rest: Partial<Moebel> = {}): Moebel => ({ id: `m-${id}`, name, seltenheit, platz, groesse, ...rest });

export const MOEBEL: Moebel[] = [
  // — from the start —
  m('bett', 'Holzbett', 0, 'boden', [1, 2], { start: true }),
  m('tisch', 'Tisch', 0, 'boden', [1, 1], { start: true }),
  m('hocker', 'Hocker', 0, 'boden', [1, 1], { start: true }),
  m('kiste', 'Kleiderkiste', 0, 'boden', [1, 1], { start: true }),
  // — Gewöhnlich —
  m('flickenteppich', 'Flickenteppich', 0, 'teppich', [2, 2]),
  m('topfpflanze', 'Topfpflanze', 0, 'boden'),
  m('korb', 'Obstkorb', 0, 'boden'),
  m('fass', 'Wasserfass', 0, 'boden'),
  m('kerzen', 'Kerzenständer', 0, 'boden'),
  m('bergbild', 'Bild mit Bergen', 0, 'wand'),
  m('wandregal', 'Wandregal', 0, 'wand'),
  m('wimpelkette', 'Wimpelkette', 0, 'wand'),
  m('vogelhaus', 'Vogelhaus', 0, 'aussen'),
  m('blumenkuebel', 'Blumenkübel', 0, 'aussen'),
  m('holzstapel', 'Holzstapel', 0, 'aussen'),
  // — Ungewöhnlich —
  m('sessel', 'Sessel', 1, 'boden'),
  m('buecherregal', 'Bücherregal', 1, 'boden', [2, 1]),
  m('schreibtisch', 'Schreibtisch', 1, 'boden', [2, 1]),
  m('rundteppich', 'Runder Teppich', 1, 'teppich', [2, 2]),
  m('standuhr', 'Standuhr', 1, 'boden'),
  m('globus', 'Globus', 1, 'boden'),
  m('katzenkorb', 'Katze im Korb', 1, 'boden'),
  m('weltkarte', 'Weltkarte', 1, 'wand'),
  m('spiegel', 'Spiegel', 1, 'wand'),
  m('schubkarre', 'Schubkarre', 1, 'aussen'),
  m('vogelscheuche', 'Vogelscheuche', 1, 'aussen'),
  // — Selten —
  m('kamin', 'Kamin', 2, 'boden', [2, 1]),
  m('staffelei', 'Staffelei', 2, 'boden'),
  m('aquarium', 'Aquarium', 2, 'boden', [2, 1]),
  m('stehlampe', 'Stehlampe', 2, 'boden'),
  m('sternteppich', 'Sternenteppich', 2, 'teppich', [2, 2]),
  m('wappen', 'Wappenschild', 2, 'wand'),
  m('kuckucksuhr', 'Kuckucksuhr', 2, 'wand'),
  m('schaukel', 'Schaukel', 2, 'aussen'),
  m('bienenkorb', 'Bienenkorb', 2, 'aussen'),
  // — Episch —
  m('himmelbett', 'Himmelbett', 3, 'boden', [2, 2]),
  m('teleskop', 'Teleskop', 3, 'boden'),
  m('klavier', 'Klavier', 3, 'boden', [2, 1]),
  m('ruestung', 'Ritterrüstung', 3, 'boden'),
  m('buntglas', 'Buntglasfenster', 3, 'wand'),
  m('springbrunnen', 'Springbrunnen', 3, 'aussen'),
  m('steindrache', 'Steindrache', 3, 'aussen'),
  // — Legendär —
  m('thron', 'Königsthron', 4, 'boden'),
  m('schatz', 'Schatzhaufen', 4, 'boden', [2, 1]),
  m('kristallbaum', 'Kristallbaum', 4, 'boden'),
  m('weltentor', 'Weltentor', 4, 'boden', [2, 1]),
  m('goldbaum', 'Goldener Baum', 4, 'aussen'),
  // — only from stories —
  m('nebelglas', 'Nebel im Glas', 2, 'boden', [1, 1], { quest: true }),
  m('dorfglocke', 'Dorfglocke', 2, 'aussen', [1, 1], { quest: true }),
  m('erinnerungsbaum', 'Baum der Erinnerung', 3, 'boden', [1, 1], { quest: true }),
  // — annexes beside the house and pieces on its roof (from the hut on) —
  m('schuppen', 'Schuppen', 0, 'anbau'),
  m('gewaechshaus', 'Gewächshaus', 1, 'anbau'),
  m('backofen', 'Backofen', 1, 'anbau'),
  m('rundturm', 'Rundturm', 2, 'anbau'),
  m('windmuehle', 'Windmühle', 2, 'anbau'),
  m('sternkuppel', 'Sternwarte', 3, 'anbau'),
  m('kristallturm', 'Kristallturm', 4, 'anbau'),
  m('dachgaube', 'Dachfenster', 0, 'dach'),
  m('dachgarten', 'Dachgärtchen', 0, 'dach'),
  m('taubenschlag', 'Taubenschlag', 1, 'dach'),
  m('windrad', 'Windrad', 1, 'dach'),
  m('ausguck', 'Ausguck', 2, 'dach'),
  m('ballon', 'Heißluftballon', 3, 'dach'),
  m('wolkenschloss', 'Wolkenschloss', 4, 'dach'),
];
/** Annexes and roof pieces: only offered when the server knows them (`Stand.anbauten`). */
export const istAnbau = (x: Pick<Moebel, 'platz'>) => x.platz === 'anbau' || x.platz === 'dach';
/** The smallest house that carries them: a tent has neither wall nor roof. */
export const ANBAU_AB = 1;

const NACH_ID = new Map(MOEBEL.map((x) => [x.id, x]));
export const moebel = (id: string | null | undefined): Moebel | undefined => (id ? NACH_ID.get(id) : undefined);
export const hatMoebel = (besitz: readonly string[] | undefined, x: Moebel) => !!x.start || !!besitz?.includes(x.id);

/** Price by rarity (three quarters of a hero part); legendary and story pieces are never sold. */
export const MOEBEL_PREISE = [60, 120, 240, 480];
export const moebelPreis = (x: Moebel): number | null => (x.start || x.quest ? null : (MOEBEL_PREISE[x.seltenheit] ?? null));

// — The room —

/** Tiles along each side of the room by house stage (tent … tower house). */
export const RAUM_GROESSE = [4, 5, 6, 7, 8];
export const RAUM_DINGE_MAX = 40;
export interface RaumWahl {
  name: string;
  /** House stage needed. */
  ab: number;
}
export const BOEDEN: RaumWahl[] = [
  { name: 'Dielen', ab: 0 },
  { name: 'Stein', ab: 0 },
  { name: 'Schachbrett', ab: 1 },
  { name: 'Roter Samt', ab: 2 },
  { name: 'Wiese', ab: 3 },
  { name: 'Sternenhimmel', ab: 4 },
];
export const WAENDE: RaumWahl[] = [
  { name: 'Holz', ab: 0 },
  { name: 'Putz', ab: 0 },
  { name: 'Himmelblau', ab: 1 },
  { name: 'Waldgrün', ab: 2 },
  { name: 'Rosenrot', ab: 3 },
  { name: 'Nachtblau', ab: 4 },
];

/** One piece in the room: [id, x, y] in tiles from the back corner. On the right back wall y is −1, on the left one x. */
export type Ding = [string, number, number];
export interface Innen {
  boden: number;
  wand: number;
  dinge: Ding[];
}
/** Outside: a piece at the front left of the plot, one at the back right, the annex beside the house, one on the roof. */
export type Aussen = [string | null, string | null, string | null, string | null];

/** The room before the child moved anything: bed, table, stool and chest. */
export const START_RAUM: Innen = {
  boden: 0,
  wand: 0,
  dinge: [
    ['m-bett', 0, 0],
    ['m-kiste', 2, 0],
    ['m-tisch', 2, 2],
    ['m-hocker', 3, 2],
  ],
};

const ganz = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/** Whether the piece may lie at (x, y) in a room of `n` tiles by its kind (not whether something is there already). */
export function passt(x: Moebel, px: number, py: number, n: number): boolean {
  if (x.platz === 'aussen') return false;
  if (x.platz === 'wand') return (py === -1 && px >= 0 && px < n) || (px === -1 && py >= 0 && py < n);
  return px >= 0 && py >= 0 && px + x.groesse[0] <= n && py + x.groesse[1] <= n;
}

/** Two pieces that would stand in each other: rugs only meet rugs, wall pieces only their place. */
function stossen(a: Ding, b: Ding): boolean {
  const ma = moebel(a[0]);
  const mb = moebel(b[0]);
  if (!ma || !mb) return false;
  if ((ma.platz === 'teppich') !== (mb.platz === 'teppich') || (ma.platz === 'wand') !== (mb.platz === 'wand')) return false;
  return a[1] < b[1] + mb.groesse[0] && b[1] < a[1] + ma.groesse[0] && a[2] < b[2] + mb.groesse[1] && b[2] < a[2] + ma.groesse[1];
}

/** Whether `d` can stand in `dinge` (its own old place does not count). */
export function frei(dinge: readonly Ding[], d: Ding, n: number): boolean {
  const x = moebel(d[0]);
  return !!x && passt(x, d[1], d[2], n) && !dinge.some((e) => e[0] !== d[0] && stossen(d, e));
}

/** Whether somebody can stand on a tile: no floor piece covers it (rugs may). */
export const begehbar = (dinge: readonly Ding[], x: number, y: number, n: number): boolean =>
  x >= 0 && y >= 0 && x < n && y < n && !dinge.some(([id, a, b]) => {
    const m = moebel(id);
    return m?.platz === 'boden' && x >= a && x < a + m.groesse[0] && y >= b && y < b + m.groesse[1];
  });

/** The way over free tiles from one to another (without the first), or as near as one gets; empty when there is none. */
export function laufweg(dinge: readonly Ding[], n: number, von: readonly [number, number], zu: readonly [number, number]): [number, number][] {
  const nr = (x: number, y: number) => y * n + x;
  const her = new Map<number, number>([[nr(von[0], von[1]), -1]]);
  const reihe: [number, number][] = [[von[0], von[1]]];
  let nah = reihe[0];
  const fern = (p: readonly [number, number]) => Math.abs(p[0] - zu[0]) + Math.abs(p[1] - zu[1]);
  for (let i = 0; i < reihe.length; i++) {
    const [x, y] = reihe[i];
    if (fern(reihe[i]) < fern(nah)) nah = reihe[i];
    if (fern(nah) === 0) break;
    for (const [a, b] of [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]] as const)
      if (!her.has(nr(a, b)) && begehbar(dinge, a, b, n)) {
        her.set(nr(a, b), nr(x, y));
        reihe.push([a, b]);
      }
  }
  const weg: [number, number][] = [];
  for (let k = nr(nah[0], nah[1]); her.get(k) !== -1; k = her.get(k)!) weg.unshift([k % n, Math.floor(k / n)]);
  return weg;
}

/** The first free place for a piece, the back first; null when the room is full. */
export function ersterPlatz(dinge: readonly Ding[], id: string, n: number): Ding | null {
  const x = moebel(id);
  if (!x || x.platz === 'aussen') return null;
  if (x.platz === 'wand') {
    for (let i = 0; i < n; i++)
      for (const d of [[id, i, -1], [id, -1, i]] as Ding[]) if (frei(dinge, d, n)) return d;
    return null;
  }
  for (let s = 0; s < 2 * n; s++)
    for (let px = 0; px <= s; px++) {
      const d: Ding = [id, px, s - px];
      if (frei(dinge, d, n)) return d;
    }
  return null;
}

/** A room from the server, made safe to draw: unknown, foreign or colliding pieces are left out. `besitz`: what the owner has
 *  (left out when visiting, where the server has checked it). */
export function readInnen(raw: unknown, stufe: number, besitz?: readonly string[]): Innen {
  const n = RAUM_GROESSE[stufe] ?? RAUM_GROESSE[0];
  if (!raw || typeof raw !== 'object') return { ...START_RAUM, dinge: START_RAUM.dinge.filter((d) => frei([], d, n)) };
  const r = raw as { boden?: unknown; wand?: unknown; dinge?: unknown };
  const wahl = (v: unknown, liste: RaumWahl[]) => (ganz(v) && liste[v] && liste[v].ab <= stufe ? v : 0);
  const dinge: Ding[] = [];
  for (const e of Array.isArray(r.dinge) ? r.dinge.slice(0, RAUM_DINGE_MAX) : []) {
    if (!Array.isArray(e) || typeof e[0] !== 'string' || !ganz(e[1]) || !ganz(e[2])) continue;
    const x = moebel(e[0]);
    const d: Ding = [e[0], e[1], e[2]];
    if (!x || (besitz && !hatMoebel(besitz, x)) || dinge.some((o) => o[0] === d[0]) || !frei(dinge, d, n)) continue;
    dinge.push(d);
  }
  return { boden: wahl(r.boden, BOEDEN), wand: wahl(r.wand, WAENDE), dinge };
}

export function readAussen(raw: unknown): Aussen {
  const eins = (v: unknown, platz: MoebelPlatz) => (typeof v === 'string' && moebel(v)?.platz === platz ? v : null);
  const r: unknown[] = Array.isArray(raw) ? raw : [];
  return [eins(r[0], 'aussen'), eins(r[1], 'aussen'), eins(r[2], 'anbau'), eins(r[3], 'dach')];
}

// — Greetings: a sticker, never text —

export type GrussArt = 'stern' | 'herz' | 'daumen' | 'krone';
export const GRUESSE: { art: GrussArt; text: string }[] = [
  { art: 'stern', text: 'Toll eingerichtet!' },
  { art: 'herz', text: 'Hier ist es gemütlich!' },
  { art: 'daumen', text: 'Gut gemacht!' },
  { art: 'krone', text: 'Königlich!' },
];
/** Greetings a child can leave a day; one per house and day. */
export const GRUESSE_TAG = 5;
