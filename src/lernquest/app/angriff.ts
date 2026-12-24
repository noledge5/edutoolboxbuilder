// How the hero uses a tool (24.12.2026): strikes with it, shoots with it or casts a spell. For putting a new tool on (chest,
// wardrobe) and for the fight with the boss: the move of the hero, what flies through the air and its colours.
import { P } from '../figuren/stil';

export type AngriffArt = 'schlag' | 'schuss' | 'zauber';
/** What flies (drawn in figuren/geschosse.tsx); for a strike the shape of the sweep's sparks. */
export type Geschoss = 'stern' | 'licht' | 'pfeil' | 'flamme' | 'eis' | 'blitz' | 'note' | 'stein' | 'blatt' | 'klecks' | 'bumerang' | 'mond' | 'planet' | 'kugel' | 'tropfen';

export interface Angriff {
  art: AngriffArt;
  geschoss: Geschoss;
  /** Main colour and its light one. */
  farbe: string;
  hell: string;
}
const a = (art: AngriffArt, geschoss: Geschoss, farbe: string, hell: string): Angriff => ({ art, geschoss, farbe, hell });

/** Without a tool the star on the shirt does it. */
const OHNE = a('zauber', 'stern', P.gold, P.goldHell);

export const ANGRIFFE: Record<string, Angriff> = {
  lupe: a('zauber', 'licht', P.gold, P.goldHell),
  buch: a('zauber', 'blatt', P.wolke, P.weiss),
  fernrohr: a('schlag', 'stern', P.gold, P.goldHell),
  kompass: a('zauber', 'stern', P.rot, P.backe),
  zauberstab: a('zauber', 'stern', P.lila, P.lilaHell),
  sternenschwert: a('schlag', 'stern', P.gold, P.goldHell),
  pinsel: a('zauber', 'klecks', P.rosa, P.rosaHell),
  laterne: a('zauber', 'licht', P.orange, P.orangeHell),
  dreizack: a('schlag', 'tropfen', P.wasserTief, P.wasserHell),
  angel: a('schlag', 'tropfen', P.wasserTief, P.wasserHell),
  bumerang: a('schuss', 'bumerang', P.orange, P.orangeHell),
  hammer: a('schlag', 'stern', P.orange, P.orangeHell),
  blitzstab: a('zauber', 'blitz', P.gelb, P.gelbHell),
  bleistift: a('schlag', 'blatt', P.gelb, P.gelbHell),
  regenschirm: a('schlag', 'tropfen', P.wasserTief, P.wasserHell),
  gitarre: a('zauber', 'note', P.rosa, P.rosaHell),
  kescher: a('schlag', 'blatt', P.gruen, P.gruenHell),
  bogen: a('schuss', 'pfeil', P.holz, P.holzHell),
  zauberbuch: a('zauber', 'stern', P.tuerkis, P.tuerkisHell),
  flammenschwert: a('schlag', 'flamme', P.lava, P.lavaHell),
  frostbogen: a('schuss', 'pfeil', P.eisTief, P.eisHell),
  sonnenzepter: a('zauber', 'licht', P.gold, P.gelbHell),
  mondsichel: a('zauber', 'mond', P.eisTief, P.eisHell),
  holzfackel: a('zauber', 'flamme', P.lava, P.lavaHell),
  schleuder: a('schuss', 'stein', P.grau, P.grauHell),
  sanduhr: a('zauber', 'kugel', P.sandTief, P.sandHell),
  planetenstab: a('zauber', 'planet', P.lila, P.lilaHell),
  eiszepter: a('zauber', 'eis', P.eisTief, P.eisHell),
  rechenrahmen: a('zauber', 'kugel', P.rot, P.backe),
  burgschluessel: a('schlag', 'stern', P.gold, P.goldHell),
  nebellaterne: a('zauber', 'licht', P.tuerkis, P.tuerkisHell),
  goldfeder: a('zauber', 'blatt', P.gold, P.goldHell),
};

export const angriffVon = (werkzeug?: string | null): Angriff => (werkzeug && ANGRIFFE[werkzeug]) || OHNE;
/** The hero's move for it (figuren/animationen.ts): both the spell and the shot stretch the arm out to the goal. */
export const angriffZug = (g: Angriff) => (g.art === 'schlag' ? 'schlag' : 'zauber');

/** When a strike or a spell hits, in ms after the answer (figuren/animationen.ts: `schlag` hits at 0.378 s, `zauber` leaves
 *  at 0.5 s). */
export const ANLAUF_MS = 90;
export const SCHLAG_MS = ANLAUF_MS + 378;
export const ZAUBER_MS = 500;
export const FLUG_MS = 300;
/** Until the hit is seen: what the page shows about it (life, number) waits for it. */
export const trefferNach = (werkzeug?: string | null) => (angriffVon(werkzeug).art === 'schlag' ? SCHLAG_MS : ZAUBER_MS + FLUG_MS);

/** The boss's own blow: until his fists hit the ground. */
export const SLAM_MS = 720;
/** At most so many things fly for the class at once, one after the other. */
export const SALVE_MAX = 14;
export const SALVE_TAKT_MS = 85;
/** Until the last hit of a volley of `n`. */
export const salveNach = (n: number) => (Math.min(SALVE_MAX, Math.max(1, n)) - 1) * SALVE_TAKT_MS + FLUG_MS + 60;
/** Between the last hit of the class and the boss's own blow, when it hits back. */
export const PAUSE_MS = 650;
