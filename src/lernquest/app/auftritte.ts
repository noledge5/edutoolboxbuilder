// How a thing comes out of the chest (24.12.2026): by what it is made of. Cloth flies up and sails down like a leaf, metal
// spins and lands with a clank, an animal peeks over the edge first, a table squeezes out and plops on the carpet, a picture
// unrolls. Only numbers here (tested); app/Truhe.tsx plays them as Web Animations: `weg` moves the thing from the chest to
// its place, `eigen` turns and squashes it there. Everything in units of the stage (Buehne.tsx), transform and opacity only.
import { istAnbau, moebel } from '../moebel';
import { frisurAusTeil, teil, type Teil } from '../teile';

export type Stoffart = 'stoff' | 'metall' | 'holz' | 'magie' | 'tier' | 'bild' | 'haar' | 'augen' | 'moebel' | 'teppich' | 'wand' | 'bau' | 'muenzen';

const METALL = new Set([
  'ritterhelm', 'krone', 'wikingerhelm', 'raumhelm', 'zinnenhelm', 'burgkrone', 'e97c799d057', 'e48100506fe',
  'ruestung', 'goldruestung', 'drachenruestung', 'samurairuestung', 'lavaruestung', 'sonnenruestung', 'kristallruestung',
  'lupe', 'fernrohr', 'kompass', 'sternenschwert', 'laterne', 'dreizack', 'hammer', 'flammenschwert', 'burgschluessel', 'nebellaterne', 'sanduhr',
]);
const HOLZ = new Set(['buch', 'pinsel', 'angel', 'bumerang', 'bleistift', 'gitarre', 'kescher', 'bogen', 'holzfackel', 'schleuder', 'rechenrahmen', 'regenschirm']);
const MAGIE = new Set([
  'eiskrone', 'phoenixkrone', 'flammenkrone', 'lichtkrone', 'federkrone', 'pharaonenhaube', 'zauberstab', 'blitzstab', 'zauberbuch', 'frostbogen', 'sonnenzepter',
  'mondsichel', 'planetenstab', 'eiszepter', 'goldfeder',
]);

/** What a part of the hero is made of. Unknown and own parts of the teacher: cloth, which suits everything. */
export function stoffart(t: Pick<Teil, 'id' | 'slot'>): Stoffart {
  if (frisurAusTeil(t.id)) return 'haar';
  if (t.slot === 'begleiter') return 'tier';
  if (t.slot === 'hintergrund') return 'bild';
  if (t.slot === 'augen') return 'augen';
  if (METALL.has(t.id)) return 'metall';
  if (MAGIE.has(t.id)) return 'magie';
  if (HOLZ.has(t.id)) return 'holz';
  return 'stoff';
}

/** The same for what a chest gave (`lq_truhe_oeffnen`). */
export function stoffartVon(inhalt: { teil?: string | null; moebel?: string | null }): Stoffart {
  const m = moebel(inhalt.moebel);
  if (m) return m.platz === 'wand' ? 'wand' : m.platz === 'teppich' ? 'teppich' : istAnbau(m) ? 'bau' : 'moebel';
  if (inhalt.moebel) return 'moebel';
  if (!inhalt.teil) return 'muenzen';
  if (frisurAusTeil(inhalt.teil)) return 'haar';
  const t = teil(inhalt.teil);
  return t ? stoffart(t) : 'stoff';
}

/** Where a thing ends: floating in the light above the chest, or standing on the carpet in front of it. */
export const PLATZ = { licht: { x: 206, y: 146 }, boden: { x: 214, y: 434 } } as const;
export const aufBoden = (s: Stoffart) => s === 'tier' || s === 'moebel' || s === 'bau' || s === 'teppich' || s === 'muenzen';
/** The mouth of the chest, where everything comes from. */
export const OEFFNUNG = { x: 206, y: 306 } as const;

/** One key of a way: share of the time, shift from the place (units), scale, opacity; `ein`: how it goes on from here. */
export interface WegPunkt {
  t: number;
  x: number;
  y: number;
  s: number;
  o?: number;
  /** Before (true) or behind the chest's front board. */
  vorn?: boolean;
  ein?: string;
}
export interface EigenPunkt {
  t: number;
  dreh?: number;
  sx?: number;
  sy?: number;
  ein?: string;
}
export interface Treffer {
  /** Share of the time. */
  t: number;
  art: 'klang' | 'staub' | 'plumps' | 'funken';
  /** How strongly (1 = usual). */
  kraft?: number;
}
export interface Auftritt {
  dauer: number;
  weg: WegPunkt[];
  eigen: EigenPunkt[];
  /** From this share of the time on one sees what it is: then its name shows. */
  name: number;
  /** The point it turns and squashes around, in shares of its box. */
  um: string;
  treffer: Treffer[];
}

const hoch = 'cubic-bezier(0.15, 0.7, 0.35, 1)';
const fall = 'cubic-bezier(0.5, 0, 0.9, 0.55)';
const weich = 'cubic-bezier(0.4, 0, 0.3, 1)';

/** From the mouth of the chest to a place. */
const aus = (boden: boolean) => {
  const p = boden ? PLATZ.boden : PLATZ.licht;
  return { x: OEFFNUNG.x - p.x, y: OEFFNUNG.y - p.y };
};
const LICHT = aus(false);
const BODEN = aus(true);

const AUFTRITTE: Record<Stoffart, Auftritt> = {
  // Shoots up as a crumpled ball, unfolds at the top and sails down like a leaf, left and right.
  stoff: {
    dauer: 1500,
    name: 0.46,
    um: '50% 20%',
    weg: [
      { t: 0, ...LICHT, s: 0.2, o: 0, ein: hoch },
      { t: 0.05, x: LICHT.x, y: LICHT.y - 34, s: 0.32, o: 1, ein: hoch },
      { t: 0.3, x: 0, y: -52, s: 0.9, ein: weich },
      { t: 0.48, x: -24, y: -34, s: 1, ein: weich },
      { t: 0.68, x: 19, y: -14, s: 1, ein: weich },
      { t: 0.86, x: -7, y: -2, s: 1, ein: weich },
      { t: 1, x: 0, y: 0, s: 1 },
    ],
    eigen: [
      { t: 0, dreh: -24, sx: 0.5, sy: 1.25, ein: weich },
      { t: 0.22, dreh: 10, sx: 0.58, sy: 1.3, ein: hoch },
      { t: 0.34, dreh: 0, sx: 1.2, sy: 0.84, ein: weich },
      { t: 0.48, dreh: 15, sx: 0.97, sy: 1.04, ein: weich },
      { t: 0.68, dreh: -12, sx: 1.02, sy: 0.98, ein: weich },
      { t: 0.86, dreh: 5, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.3, art: 'klang', kraft: 0.6 }, { t: 0.98, art: 'klang', kraft: 0.4 }],
  },
  // Spins up, stops dead, drops the last bit and rings: one hard bounce and a shiver.
  metall: {
    dauer: 1250,
    name: 0.62,
    um: '50% 50%',
    weg: [
      { t: 0, ...LICHT, s: 0.25, o: 0, ein: hoch },
      { t: 0.05, x: LICHT.x, y: LICHT.y - 38, s: 0.4, o: 1, ein: hoch },
      { t: 0.44, x: 0, y: -46, s: 1, ein: fall },
      { t: 0.62, x: 0, y: 7, s: 1, ein: hoch },
      { t: 0.74, x: 0, y: -10, s: 1, ein: fall },
      { t: 0.85, x: 0, y: 2, s: 1, ein: weich },
      { t: 1, x: 0, y: 0, s: 1 },
    ],
    eigen: [
      { t: 0, dreh: -540, ein: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
      { t: 0.5, dreh: 0, ein: 'linear' },
      { t: 0.62, dreh: 0, sx: 1.12, sy: 0.88, ein: hoch },
      { t: 0.68, dreh: -7, sx: 0.96, sy: 1.05, ein: weich },
      { t: 0.76, dreh: 5, ein: weich },
      { t: 0.85, dreh: -3, sx: 1.03, sy: 0.97, ein: weich },
      { t: 0.93, dreh: 1.5, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.62, art: 'klang' }, { t: 0.62, art: 'funken' }, { t: 0.85, art: 'klang', kraft: 0.45 }],
  },
  // Tumbles out end over end and rocks to rest.
  holz: {
    dauer: 1200,
    name: 0.6,
    um: '50% 60%',
    weg: [
      { t: 0, ...LICHT, s: 0.25, o: 0, ein: hoch },
      { t: 0.05, x: LICHT.x + 3, y: LICHT.y - 34, s: 0.4, o: 1, ein: hoch },
      { t: 0.42, x: -10, y: -40, s: 1, ein: fall },
      { t: 0.6, x: 0, y: 5, s: 1, ein: hoch },
      { t: 0.72, x: 3, y: -13, s: 1, ein: fall },
      { t: 0.84, x: 0, y: 1, s: 1, ein: weich },
      { t: 1, x: 0, y: 0, s: 1 },
    ],
    eigen: [
      { t: 0, dreh: 300, ein: 'cubic-bezier(0.3, 0.5, 0.5, 1)' },
      { t: 0.56, dreh: 8, ein: 'linear' },
      { t: 0.6, dreh: 6, sx: 1.07, sy: 0.93, ein: hoch },
      { t: 0.7, dreh: -9, ein: weich },
      { t: 0.84, dreh: 5, sx: 1.03, sy: 0.97, ein: weich },
      { t: 0.93, dreh: -2, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.6, art: 'klang' }, { t: 0.84, art: 'klang', kraft: 0.6 }],
  },
  // No weight at all: it rises in the light, turning slowly, grows and shines once.
  magie: {
    dauer: 1700,
    name: 0.7,
    um: '50% 50%',
    weg: [
      { t: 0, ...LICHT, s: 0.12, o: 0, ein: weich },
      { t: 0.12, x: LICHT.x - 4, y: LICHT.y - 24, s: 0.3, o: 1, ein: 'linear' },
      { t: 0.32, x: 13, y: 78, s: 0.52, ein: 'linear' },
      { t: 0.54, x: -11, y: 26, s: 0.78, ein: 'cubic-bezier(0.2, 0.4, 0.4, 1)' },
      { t: 0.76, x: 2, y: -9, s: 1.13, ein: weich },
      { t: 1, x: 0, y: 0, s: 1 },
    ],
    eigen: [
      { t: 0, dreh: -200, ein: 'linear' },
      { t: 0.54, dreh: -44, ein: 'cubic-bezier(0.2, 0.4, 0.4, 1)' },
      { t: 0.8, dreh: 5, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.3, art: 'funken', kraft: 0.5 }, { t: 0.54, art: 'funken', kraft: 0.6 }, { t: 0.76, art: 'klang' }, { t: 0.76, art: 'funken', kraft: 1.6 }],
  },
  // Peeks over the edge, ducks away again, then jumps out in front of the chest and shakes itself.
  tier: {
    dauer: 2100,
    name: 0.76,
    um: '50% 100%',
    weg: [
      { t: 0, x: BODEN.x, y: BODEN.y + 60, s: 0.38, o: 0, ein: hoch },
      { t: 0.03, x: BODEN.x, y: BODEN.y + 60, s: 0.4, o: 1, ein: hoch },
      { t: 0.12, x: BODEN.x, y: BODEN.y + 24, s: 0.62, ein: 'linear' },
      { t: 0.32, x: BODEN.x, y: BODEN.y + 24, s: 0.62, ein: weich },
      { t: 0.42, x: BODEN.x, y: BODEN.y + 68, s: 0.58, ein: hoch },
      { t: 0.6, x: BODEN.x * 0.5, y: BODEN.y - 78, s: 0.86, vorn: true, ein: fall },
      { t: 0.76, x: 0, y: 0, s: 1, vorn: true, ein: hoch },
      { t: 0.85, x: 0, y: -16, s: 1, vorn: true, ein: fall },
      { t: 0.93, x: 0, y: 0, s: 1, vorn: true },
      { t: 1, x: 0, y: 0, s: 1, vorn: true },
    ],
    eigen: [
      { t: 0, sx: 0.94, sy: 1.08, ein: weich },
      { t: 0.12, sx: 1.04, sy: 0.96, ein: weich },
      { t: 0.18, dreh: -9, ein: weich },
      { t: 0.27, dreh: 9, ein: weich },
      { t: 0.34, ein: weich },
      { t: 0.42, sx: 1.12, sy: 0.84, ein: hoch },
      { t: 0.5, sx: 0.88, sy: 1.16, ein: weich },
      { t: 0.68, sx: 0.95, sy: 1.07, ein: 'linear' },
      { t: 0.76, sx: 1.2, sy: 0.78, ein: hoch },
      { t: 0.85, sx: 0.96, sy: 1.05, ein: fall },
      { t: 0.93, sx: 1.08, sy: 0.92, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.05, art: 'klang', kraft: 0.4 }, { t: 0.5, art: 'klang' }, { t: 0.76, art: 'staub' }, { t: 0.93, art: 'staub', kraft: 0.4 }],
  },
  // Rises rolled up and lets itself down like a poster (the page draws the rods and unrolls the picture).
  bild: {
    dauer: 1350,
    name: 0.76,
    um: '50% 0%',
    weg: [
      { t: 0, ...LICHT, s: 0.3, o: 0, ein: hoch },
      { t: 0.06, x: LICHT.x, y: LICHT.y - 34, s: 0.45, o: 1, ein: hoch },
      { t: 0.4, x: 0, y: -10, s: 1, ein: weich },
      { t: 0.5, x: 0, y: 0, s: 1, ein: 'linear' },
      { t: 1, x: 0, y: 0, s: 1 },
    ],
    eigen: [
      { t: 0, dreh: -20, ein: hoch },
      { t: 0.3, dreh: 6, ein: weich },
      { t: 0.45, dreh: 0, ein: 'linear' },
      { t: 0.8, dreh: 0, ein: weich },
      { t: 0.88, dreh: 1.6, ein: weich },
      { t: 0.95, dreh: -1, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.46, art: 'klang' }, { t: 0.82, art: 'klang', kraft: 0.5 }],
  },
  // Pops out in a cloud and wobbles like a pudding.
  haar: {
    dauer: 1200,
    name: 0.5,
    um: '50% 90%',
    weg: [
      { t: 0, ...LICHT, s: 0.2, o: 0, ein: hoch },
      { t: 0.05, x: LICHT.x, y: LICHT.y - 30, s: 0.35, o: 1, ein: hoch },
      { t: 0.38, x: 0, y: -26, s: 1.06, ein: weich },
      { t: 0.54, x: 0, y: 4, s: 1, ein: weich },
      { t: 0.7, x: 0, y: 0, s: 1, ein: 'linear' },
      { t: 1, x: 0, y: 0, s: 1 },
    ],
    eigen: [
      { t: 0, sx: 0.6, sy: 1.3, ein: hoch },
      { t: 0.3, sx: 0.86, sy: 1.14, ein: weich },
      { t: 0.5, sx: 1.17, sy: 0.85, ein: weich },
      { t: 0.63, sx: 0.92, sy: 1.08, ein: weich },
      { t: 0.76, sx: 1.05, sy: 0.96, ein: weich },
      { t: 0.88, sx: 0.98, sy: 1.02, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.3, art: 'staub', kraft: 0.6 }, { t: 0.5, art: 'klang' }],
  },
  // The mirror with the own face in it: turns to the left and the right, catches the light (the page lets the face blink).
  augen: {
    dauer: 1300,
    name: 0.56,
    um: '50% 80%',
    weg: [
      { t: 0, ...LICHT, s: 0.2, o: 0, ein: hoch },
      { t: 0.05, x: LICHT.x, y: LICHT.y - 30, s: 0.35, o: 1, ein: hoch },
      { t: 0.42, x: 0, y: -20, s: 1.05, ein: weich },
      { t: 0.6, x: 0, y: 3, s: 1, ein: weich },
      { t: 0.75, x: 0, y: 0, s: 1, ein: 'linear' },
      { t: 1, x: 0, y: 0, s: 1 },
    ],
    eigen: [
      { t: 0, sx: 0.8, sy: 1.15, ein: hoch },
      { t: 0.42, dreh: 0, sx: 0.97, sy: 1.03, ein: weich },
      { t: 0.56, dreh: -9, sx: 1.05, sy: 0.95, ein: weich },
      { t: 0.78, dreh: 8, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.56, art: 'klang' }, { t: 0.78, art: 'funken', kraft: 0.6 }],
  },
  // Too big for the chest: squeezes through the opening, pops, and falls on the carpet with a plop.
  moebel: {
    dauer: 1500,
    name: 0.74,
    um: '50% 100%',
    weg: [
      { t: 0, x: BODEN.x, y: BODEN.y + 76, s: 0.4, o: 1, ein: weich },
      { t: 0.2, x: BODEN.x, y: BODEN.y + 42, s: 0.5, ein: weich },
      { t: 0.32, x: BODEN.x, y: BODEN.y + 50, s: 0.5, ein: hoch },
      { t: 0.54, x: BODEN.x * 0.4, y: BODEN.y - 100, s: 0.95, vorn: true, ein: fall },
      { t: 0.74, x: 0, y: 0, s: 1, vorn: true, ein: hoch },
      { t: 0.83, x: 0, y: -9, s: 1, vorn: true, ein: fall },
      { t: 0.91, x: 0, y: 0, s: 1, vorn: true },
      { t: 1, x: 0, y: 0, s: 1, vorn: true },
    ],
    eigen: [
      { t: 0, sx: 0.55, sy: 1.1, ein: weich },
      { t: 0.12, dreh: -5, sx: 0.5, sy: 1.3, ein: weich },
      { t: 0.22, dreh: 5, sx: 0.58, sy: 1.2, ein: weich },
      { t: 0.32, sx: 0.66, sy: 1.02, ein: hoch },
      { t: 0.42, sx: 1.16, sy: 0.9, ein: weich },
      { t: 0.54, dreh: -4, sx: 0.96, sy: 1.05, ein: 'linear' },
      { t: 0.7, dreh: 0, sx: 0.95, sy: 1.06, ein: 'linear' },
      { t: 0.75, sx: 1.16, sy: 0.8, ein: hoch },
      { t: 0.84, sx: 0.97, sy: 1.04, ein: weich },
      { t: 0.92, sx: 1.04, sy: 0.95, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.4, art: 'klang', kraft: 0.6 }, { t: 0.74, art: 'plumps' }, { t: 0.91, art: 'staub', kraft: 0.5 }],
  },
  // Drops as a flat bundle, then the house grows out of it: up, a little too high, one more nudge, and it stands.
  bau: {
    dauer: 1700,
    name: 0.7,
    um: '50% 100%',
    weg: [
      { t: 0, x: BODEN.x, y: BODEN.y + 60, s: 0.3, o: 1, ein: hoch },
      { t: 0.26, x: BODEN.x * 0.4, y: BODEN.y - 110, s: 0.42, vorn: true, ein: fall },
      { t: 0.44, x: 0, y: 0, s: 0.6, vorn: true, ein: weich },
      { t: 0.52, x: 0, y: 0, s: 0.7, vorn: true, ein: hoch },
      { t: 0.68, x: 0, y: 0, s: 1, vorn: true },
      { t: 1, x: 0, y: 0, s: 1, vorn: true },
    ],
    eigen: [
      { t: 0, sx: 0.9, sy: 0.9, ein: weich },
      { t: 0.26, dreh: 12, sx: 0.95, sy: 1, ein: 'linear' },
      { t: 0.42, dreh: 0, sx: 0.95, sy: 1.05, ein: 'linear' },
      { t: 0.46, sx: 1.36, sy: 0.56, ein: weich },
      { t: 0.54, sx: 1.32, sy: 0.6, ein: hoch },
      { t: 0.66, sx: 0.86, sy: 1.22, ein: weich },
      { t: 0.76, sx: 1.08, sy: 0.9, ein: weich },
      { t: 0.86, sx: 0.98, sy: 1.04, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.44, art: 'plumps' }, { t: 0.64, art: 'klang', kraft: 0.8 }, { t: 0.76, art: 'staub', kraft: 0.8 }],
  },
  // Flies out as a roll and unrolls on the floor.
  teppich: {
    dauer: 1300,
    name: 0.76,
    um: '50% 60%',
    weg: [
      { t: 0, x: BODEN.x, y: BODEN.y + 70, s: 0.3, o: 0, ein: hoch },
      { t: 0.05, x: BODEN.x, y: BODEN.y + 40, s: 0.45, o: 1, ein: hoch },
      { t: 0.32, x: BODEN.x * 0.4, y: BODEN.y - 80, s: 0.9, vorn: true, ein: fall },
      { t: 0.54, x: 0, y: 0, s: 1, vorn: true },
      { t: 1, x: 0, y: 0, s: 1, vorn: true },
    ],
    eigen: [
      { t: 0, dreh: -60, sx: 0.14, sy: 0.9, ein: hoch },
      { t: 0.32, dreh: 14, sx: 0.16, sy: 1, ein: fall },
      { t: 0.54, dreh: 0, sx: 0.2, sy: 0.9, ein: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
      { t: 0.8, sx: 1.07, sy: 0.96, ein: weich },
      { t: 0.9, sx: 0.98, sy: 1.02, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.54, art: 'staub', kraft: 0.7 }, { t: 0.72, art: 'klang', kraft: 0.6 }],
  },
  // Swings on its nail until it hangs straight.
  wand: {
    dauer: 1500,
    name: 0.46,
    um: '50% 0%',
    weg: [
      { t: 0, ...LICHT, s: 0.25, o: 0, ein: hoch },
      { t: 0.05, x: LICHT.x, y: LICHT.y - 34, s: 0.4, o: 1, ein: hoch },
      { t: 0.34, x: 0, y: -24, s: 1, ein: fall },
      { t: 0.46, x: 0, y: 4, s: 1, ein: weich },
      { t: 0.58, x: 0, y: 0, s: 1, ein: 'linear' },
      { t: 1, x: 0, y: 0, s: 1 },
    ],
    eigen: [
      { t: 0, dreh: 0, sx: 0.8, sy: 1.2, ein: hoch },
      { t: 0.34, dreh: 0, ein: weich },
      { t: 0.48, dreh: 17, ein: weich },
      { t: 0.62, dreh: -12, ein: weich },
      { t: 0.75, dreh: 7.5, ein: weich },
      { t: 0.87, dreh: -3.5, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.46, art: 'klang' }],
  },
  // The heap pours out; the coins fly by themselves (teilchen.ts).
  // The heap grows on the floor while the coins of the spring come down on it (Truhe.tsx).
  muenzen: {
    dauer: 1100,
    name: 0.56,
    um: '50% 100%',
    weg: [
      { t: 0, x: 0, y: 0, s: 1, o: 0, vorn: true, ein: 'linear' },
      { t: 0.3, x: 0, y: 0, s: 1, o: 0, vorn: true, ein: 'linear' },
      { t: 0.32, x: 0, y: 0, s: 1, o: 1, vorn: true, ein: 'linear' },
      { t: 1, x: 0, y: 0, s: 1, vorn: true },
    ],
    eigen: [
      { t: 0, sx: 0.6, sy: 0.04, ein: 'linear' },
      { t: 0.3, sx: 0.6, sy: 0.04, ein: hoch },
      { t: 0.4, sx: 0.8, sy: 0.46, ein: weich },
      { t: 0.47, sx: 0.84, sy: 0.38, ein: hoch },
      { t: 0.57, sx: 0.92, sy: 0.82, ein: weich },
      { t: 0.65, sx: 0.98, sy: 0.72, ein: hoch },
      { t: 0.78, sx: 0.97, sy: 1.1, ein: weich },
      { t: 0.89, sx: 1.03, sy: 0.95, ein: weich },
      { t: 1 },
    ],
    treffer: [{ t: 0.34, art: 'klang', kraft: 0.6 }, { t: 0.52, art: 'klang', kraft: 0.8 }, { t: 0.7, art: 'klang' }],
  },
};

export const auftrittVon = (s: Stoffart): Auftritt => AUFTRITTE[s];

const rund = (x: number) => Math.round(x * 1000) / 1000;

/** The way as Web Animation keys, `e` px per unit. */
export function wegBilder(a: Auftritt, e: number): Keyframe[] {
  let o = 1;
  return a.weg.map((p) => {
    o = p.o ?? o;
    return { offset: p.t, transform: `translate(${rund(p.x * e)}px, ${rund(p.y * e)}px) scale(${p.s})`, opacity: o, zIndex: p.vorn ? 5 : 1, ...(p.ein ? { easing: p.ein } : {}) };
  });
}
export const eigenBilder = (a: Auftritt): Keyframe[] => a.eigen.map((p) => ({ offset: p.t, transform: `rotate(${p.dreh ?? 0}deg) scale(${p.sx ?? 1}, ${p.sy ?? 1})`, ...(p.ein ? { easing: p.ein } : {}) }));
