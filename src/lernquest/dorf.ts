// Klassendorf, Stufe 1 „Dorfkasse“ (decided 13.11.2026, docs/idee-klassendorf.md): the class builds buildings together
// from donated coins. The same rules are on the server (supabase/migrations/20261130_lernquest_dorf.sql); change both.

export type GebaeudeId = 'brunnen' | 'bruecke' | 'baeckerei' | 'bibliothek' | 'sternwarte' | 'festwiese';

/** The buildings in the order the teacher is offered them. */
export const DORF_GEBAEUDE: { id: GebaeudeId; name: string }[] = [
  { id: 'brunnen', name: 'Brunnen' },
  { id: 'bruecke', name: 'Brücke' },
  { id: 'baeckerei', name: 'Bäckerei' },
  { id: 'bibliothek', name: 'Bibliothek' },
  { id: 'sternwarte', name: 'Sternwarte' },
  { id: 'festwiese', name: 'Festwiese' },
];
export const gebaeudeName = (id: string) => DORF_GEBAEUDE.find((g) => g.id === id)?.name ?? 'Gebäude';

/** Most coins a child may donate in a week (Mo–So, Berlin). */
export const SPENDE_WOCHE = 200;
/** The teacher's suggestion for a project's goal: coins per child of the class. */
export const ZIEL_JE_KIND = 100;
export const ZIEL_MIN = 50;
export const ZIEL_MAX = 20000;

/** What donated coins count for the project: 1.5 times, rounded down. */
export const spendeWert = (muenzen: number) => muenzen + Math.floor(muenzen / 2);

/** The fewest coins that still finish a project missing `fehlt` (the server never takes more). */
export const spendeNoetig = (fehlt: number) => Math.max(0, Math.floor((2 * fehlt + 2) / 3));

/** How many of `wunsch` coins the server takes: no more than the week allows, the project needs and the child has. */
export function spendeMoeglich(wunsch: number, d: { muenzen: number; woche: number; ziel: number; stand: number }): number {
  return Math.max(0, Math.min(wunsch, SPENDE_WOCHE - d.woche, spendeNoetig(d.ziel - d.stand), d.muenzen));
}

/** The suggested goal for a class of `kinder` children, within the server's bounds. */
export const zielVorschlag = (kinder: number) => Math.min(ZIEL_MAX, Math.max(ZIEL_MIN, kinder * ZIEL_JE_KIND));

export interface DorfProjekt {
  id: string;
  gebaeude: GebaeudeId;
  ziel: number;
  /** Counted coins (with the bonus), at most `ziel`. */
  stand: number;
  belohnung: string | null;
  /** Children who donated (a number, no names or amounts while it runs). */
  helfer: number;
}

export interface DorfFertig {
  gebaeude: GebaeudeId;
  belohnung: string | null;
  /** Day it was finished (YYYY-MM-DD). */
  fertig: string;
  /** Names of all who helped, without amounts. */
  stifter: string[];
}

export interface Dorf {
  an: boolean;
  projekt: DorfProjekt | null;
  fertig: DorfFertig[];
  /** Own coins donated this week (children only). */
  woche: number | null;
  /** Stufe 2 Teil B1: own houses (20261203_lernquest_haeuser.sql); missing until that migration is applied. */
  haeuser?: Haeuser;
}

// — Teil B1 „Eigenes Haus“ (decided 25.11.2026, docs/plan-klassendorf-haeuser.md) —
// Each child has a plot; it sets up a tent with a short quiz (zelt.ts) and builds it up in four steps with coins.
// The same table is on the server (20261203_lernquest_haeuser.sql, lq_haus_bauen); change both.

export interface HausStufe {
  name: string;
  /** Coins for this step (the server takes them). */
  preis: number;
  /** Hero level needed (`heldenstufe` in rules.ts). */
  ab: number;
}

/** The five house stages, 0 = tent (free, after the quiz) up to 4 = tower house. */
export const HAUS_STUFEN: HausStufe[] = [
  { name: 'Zelt', preis: 0, ab: 1 },
  { name: 'Hütte', preis: 300, ab: 1 },
  { name: 'Holzhaus', preis: 800, ab: 3 },
  { name: 'Fachwerkhaus', preis: 1800, ab: 5 },
  { name: 'Turmhaus', preis: 4000, ab: 12 },
];
export const HAUS_MAX = HAUS_STUFEN.length - 1;

/** The house stages with their article, for „Du hast jetzt …“ and the fox's hint. */
export const HAUS_MIT_ARTIKEL = ['ein Zelt', 'eine Hütte', 'ein Holzhaus', 'ein Fachwerkhaus', 'ein Turmhaus'];

/** The next stage of the own house when the child can build it now (coins and hero level), once a tent stands; else
 *  null – for the fox's „Dein Haus kann wachsen!“ (28.11.2026). */
export function ausbauHinweis(d: Pick<Dorf, 'an' | 'haeuser'> | null | undefined, k: { muenzen: number; heldenstufe: number }): number | null {
  const h = d?.an ? d.haeuser : undefined;
  if (!h?.an || h.ich === null || h.ich === undefined) return null;
  const stufe = h.plaetze[h.ich]?.stufe ?? null;
  if (stufe === null) return null;
  const a = hausAusbau(stufe, k);
  return a.geht ? a.stufe : null;
}

/** The child may move into the village (28.11.2026): the class has its village and houses switched on, the child has a
 *  plot and nothing stands on it yet – the fox then invites to the tent quiz. */
export const zeltLeer = (d: Pick<Dorf, 'an' | 'haeuser'> | null | undefined): boolean =>
  !!d?.an && !!d.haeuser?.an && d.haeuser.ich !== null && d.haeuser.ich !== undefined && (d.haeuser.plaetze[d.haeuser.ich]?.stufe ?? null) === null;
export const hausName = (stufe: number | null) => (stufe === null ? 'leeres Grundstück' : HAUS_STUFEN[stufe]?.name ?? 'Haus');

export type Ausbau =
  | { geht: true; stufe: number; preis: number }
  | { geht: false; grund: 'fertig' | 'muenzen' | 'stufe'; stufe: number; preis: number; ab: number };

/** The next step from `stufe` (null = no house yet) and whether the child can build it now. Same checks as the
 *  server: stages one by one, enough coins, hero level. */
export function hausAusbau(stufe: number | null, d: { muenzen: number; heldenstufe: number }): Ausbau {
  const neu = stufe === null ? 0 : stufe + 1;
  const z = HAUS_STUFEN[neu];
  if (!z) return { geht: false, grund: 'fertig', stufe: HAUS_MAX, preis: 0, ab: 0 };
  if (d.heldenstufe < z.ab) return { geht: false, grund: 'stufe', stufe: neu, preis: z.preis, ab: z.ab };
  if (d.muenzen < z.preis) return { geht: false, grund: 'muenzen', stufe: neu, preis: z.preis, ab: z.ab };
  return { geht: true, stufe: neu, preis: z.preis };
}

/** One plot of the class in plot order: the house stage (null = empty) and the child's name, for the
 *  teacher always, for the children at built houses (since 20261215, the names they see on the class page). */
export interface HausPlatz {
  stufe: number | null;
  name?: string;
  /** The chosen look (20261204_lernquest_haus_aussehen.sql); null or missing = not chosen yet. */
  aussehen?: Partial<Aussehen> | null;
  /** The pieces outside (`Aussen` in moebel.ts): two since 20261214_lernquest_dorf_zwei.sql, with annex and roof four since 20261215. */
  aussen?: unknown;
}

export interface Haeuser {
  /** The teacher's switch per class (default off). */
  an: boolean;
  /** All plots of the class, ordered by when the child joined. */
  plaetze: HausPlatz[];
  /** The own plot (children only). */
  ich: number | null;
  /** Greetings other children left at the own house in the last 7 days (since 20261214). */
  gruesse?: number;
}

// — Richtung A „Schlängelweg“ (decided 25.11.2026, docs/plan-klassendorf-haeuser.md) —
// The village grows with the community buildings the class finishes together: Weiler → Dorf → Marktflecken → Stadt.
// Only drawn, never checked by the server, so the rule lives here alone.

export interface DorfStufe {
  name: string;
  /** Finished community buildings needed. */
  ab: number;
}
export const DORF_STUFEN: DorfStufe[] = [
  { name: 'Weiler', ab: 0 },
  { name: 'Dorf', ab: 2 },
  { name: 'Marktflecken', ab: 4 },
  { name: 'Stadt', ab: 6 },
];

/** The stage of a village with `fertig` finished community buildings (0 = Weiler … 3 = Stadt). */
export function dorfStufe(fertig: number): number {
  let s = 0;
  DORF_STUFEN.forEach((d, i) => {
    if (fertig >= d.ab) s = i;
  });
  return s;
}

/** What is missing for the next stage, for the line under the map; null in the city. */
export function naechsteDorfStufe(fertig: number): { name: string; fehlt: number } | null {
  const n = DORF_STUFEN[dorfStufe(fertig) + 1];
  return n ? { name: n.name, fehlt: n.ab - Math.max(0, fertig) } : null;
}

/** Evening from 17 to 7 o'clock (device time): windows and lanterns light up (decided 25.11.2026). */
export const istAbend = (d: Date) => d.getHours() >= 17 || d.getHours() < 7;
/** Winter from December to February: snow on roofs, trees and meadows (decided 25.11.2026). */
export const istWinter = (d: Date) => d.getMonth() === 11 || d.getMonth() <= 1;

// — Häuser gestalten (decided 25.11.2026) —
// Every child picks the look of the own house: colours of roof, walls, door and flag, a fence, a garden and one
// decoration. A choice is free and can be changed at any time; more choices unlock with a higher house stage (`ab`).
// Stored by index; the same lists are on the server (20261204_lernquest_haus_aussehen.sql, lq_aussehen_ok); change both.

export type AussehenTeil = 'dach' | 'wand' | 'tuer' | 'fahne' | 'zaun' | 'garten' | 'deko' | 'fenster' | 'weg' | 'licht' | 'first';
export interface AussehenWahl {
  name: string;
  /** House stage needed (HAUS_STUFEN index). */
  ab: number;
}
export const AUSSEHEN: Record<AussehenTeil, { name: string; wahl: AussehenWahl[] }> = {
  dach: {
    name: 'Dach',
    wahl: [
      { name: 'Ziegel', ab: 0 },
      { name: 'Stroh', ab: 1 },
      { name: 'Schiefer', ab: 2 },
      { name: 'Moos', ab: 2 },
      { name: 'Pflaume', ab: 3 },
      { name: 'Gold', ab: 4 },
      { name: 'Himmelblau', ab: 2 },
      { name: 'Rosenrot', ab: 3 },
      { name: 'Nachtblau', ab: 3 },
      { name: 'Türkis', ab: 4 },
    ],
  },
  wand: {
    name: 'Wände',
    wahl: [
      { name: 'Natur', ab: 0 },
      { name: 'Rot', ab: 1 },
      { name: 'Blau', ab: 1 },
      { name: 'Grün', ab: 2 },
      { name: 'Gelb', ab: 2 },
      { name: 'Lila', ab: 3 },
      { name: 'Rosa', ab: 2 },
      { name: 'Türkis', ab: 2 },
      { name: 'Weiß', ab: 3 },
      { name: 'Nachtblau', ab: 4 },
    ],
  },
  tuer: {
    name: 'Tür',
    wahl: [
      { name: 'Holz', ab: 0 },
      { name: 'Rot', ab: 1 },
      { name: 'Blau', ab: 1 },
      { name: 'Grün', ab: 2 },
      { name: 'Gelb', ab: 2 },
      { name: 'Lila', ab: 3 },
      { name: 'Rosa', ab: 1 },
      { name: 'Türkis', ab: 2 },
      { name: 'Weiß', ab: 2 },
      { name: 'Nachtblau', ab: 3 },
    ],
  },
  fahne: {
    name: 'Fahne',
    wahl: [
      { name: 'Rot', ab: 0 },
      { name: 'Blau', ab: 0 },
      { name: 'Gelb', ab: 0 },
      { name: 'Grün', ab: 0 },
      { name: 'Lila', ab: 2 },
      { name: 'Rosa', ab: 2 },
      { name: 'Türkis', ab: 0 },
      { name: 'Orange', ab: 0 },
      { name: 'Weiß', ab: 2 },
      { name: 'Nachtblau', ab: 3 },
    ],
  },
  zaun: {
    name: 'Zaun',
    wahl: [
      { name: 'Kein Zaun', ab: 0 },
      { name: 'Holzzaun', ab: 1 },
      { name: 'Hecke', ab: 2 },
      { name: 'Lattenzaun', ab: 2 },
      { name: 'Steinmauer', ab: 3 },
      { name: 'Rosenhecke', ab: 3 },
      { name: 'Goldzaun', ab: 4 },
    ],
  },
  garten: {
    name: 'Garten',
    wahl: [
      { name: 'Kein Garten', ab: 0 },
      { name: 'Blumenbeet', ab: 1 },
      { name: 'Gemüsebeet', ab: 1 },
      { name: 'Apfelbaum', ab: 2 },
      { name: 'Teich', ab: 3 },
      { name: 'Sonnenblumen', ab: 2 },
      { name: 'Kürbisse', ab: 2 },
      { name: 'Kirschblüte', ab: 3 },
    ],
  },
  deko: {
    name: 'Schmuck',
    wahl: [
      { name: 'Nichts', ab: 0 },
      { name: 'Laterne', ab: 1 },
      { name: 'Bank', ab: 2 },
      { name: 'Fässer', ab: 2 },
      { name: 'Katze', ab: 3 },
      { name: 'Brunnen', ab: 4 },
      { name: 'Briefkasten', ab: 1 },
      { name: 'Hund', ab: 2 },
      { name: 'Gartenzwerg', ab: 3 },
      { name: 'Fuchs', ab: 4 },
    ],
  },
  // Dorf 2.0 (23.12.2026)
  fenster: {
    name: 'Fenster',
    wahl: [
      { name: 'Schlicht', ab: 0 },
      { name: 'Rote Läden', ab: 1 },
      { name: 'Blaue Läden', ab: 1 },
      { name: 'Grüne Läden', ab: 2 },
      { name: 'Blumenkästen', ab: 2 },
      { name: 'Goldrahmen', ab: 4 },
    ],
  },
  weg: {
    name: 'Weg',
    wahl: [
      { name: 'Pflaster', ab: 0 },
      { name: 'Holzbretter', ab: 1 },
      { name: 'Sand', ab: 1 },
      { name: 'Trittsteine', ab: 2 },
      { name: 'Blütenweg', ab: 3 },
      { name: 'Goldweg', ab: 4 },
    ],
  },
  licht: {
    name: 'Lichter',
    wahl: [
      { name: 'Keine', ab: 0 },
      { name: 'Lichterkette', ab: 1 },
      { name: 'Lampions', ab: 2 },
      { name: 'Wimpel', ab: 2 },
      { name: 'Sterne', ab: 4 },
    ],
  },
  first: {
    name: 'Auf dem Dach',
    wahl: [
      { name: 'Nichts', ab: 0 },
      { name: 'Wetterhahn', ab: 1 },
      { name: 'Storchennest', ab: 2 },
      { name: 'Stern', ab: 2 },
      { name: 'Mond', ab: 3 },
      { name: 'Kleiner Drache', ab: 4 },
    ],
  },
};
/** The seven parts every server knows; the four of Dorf 2.0 (23.12.2026) only travel to a server that knows them. */
export const AUSSEHEN_ALT: AussehenTeil[] = ['dach', 'wand', 'tuer', 'fahne', 'zaun', 'garten', 'deko'];
/** How many choices each of them had before; an older server refuses the later ones, and the automatic look keeps to them, so
 *  no house changed by itself. New choices only go to the end of a list: the server stores the position. */
export const AUSSEHEN_ALT_ANZAHL: Partial<Record<AussehenTeil, number>> = { dach: 6, wand: 6, tuer: 6, fahne: 6, zaun: 5, garten: 5, deko: 6 };
export const AUSSEHEN_TEILE = Object.keys(AUSSEHEN) as AussehenTeil[];
export type Aussehen = Record<AussehenTeil, number>;

/** Whether `wahl` of part `teil` may be used on a house of stage `stufe`. */
export const aussehenErlaubt = (teil: AussehenTeil, wahl: number, stufe: number) =>
  Number.isInteger(wahl) && wahl >= 0 && wahl < AUSSEHEN[teil].wahl.length && AUSSEHEN[teil].wahl[wahl].ab <= stufe;

/** The server's check: an object with exactly these parts, each an allowed choice for `stufe`. Null otherwise. */
export function aussehenGueltig(a: unknown, stufe: number): Aussehen | null {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  const o = a as Record<string, unknown>;
  if (Object.keys(o).length !== AUSSEHEN_TEILE.length) return null;
  const out = {} as Aussehen;
  for (const t of AUSSEHEN_TEILE) {
    const v = o[t];
    if (typeof v !== 'number' || !aussehenErlaubt(t, v, stufe)) return null;
    out[t] = v;
  }
  return out;
}

const mischen = (a: number, b: number) => {
  const v = Math.sin(a * 91.7 + b * 47.3 + 3.1) * 43758.5453;
  return v - Math.floor(v);
};

/** The look of a house whose child has not chosen yet: picked from the plot number, so every house looks different
 *  and stays the same. Only choices allowed for `stufe`. */
export function aussehenAuto(platz: number, stufe: number): Aussehen {
  const out = {} as Aussehen;
  AUSSEHEN_TEILE.forEach((t, i) => {
    const frei = AUSSEHEN[t].wahl.slice(0, AUSSEHEN_ALT_ANZAHL[t] ?? 1).map((w, k) => (w.ab <= stufe ? k : -1)).filter((k) => k >= 0);
    out[t] = frei.length ? frei[Math.floor(mischen(platz, i) * frei.length)] : 0;
  });
  return out;
}

/** What to draw: each chosen part that is still allowed, the automatic look for the rest. */
export function aussehenVon(a: Partial<Record<string, unknown>> | null | undefined, platz: number, stufe: number): Aussehen {
  const auto = aussehenAuto(platz, stufe);
  if (!a || typeof a !== 'object') return auto;
  const out = { ...auto };
  for (const t of AUSSEHEN_TEILE) {
    const v = a[t];
    if (typeof v === 'number' && aussehenErlaubt(t, v, stufe)) out[t] = v;
  }
  return out;
}

/** A child on the sheet „Wen möchtest du besuchen?“: the hero from the class, the house from the village. */
export interface Nachbar<A> {
  name: string;
  avatar?: A;
  ich: boolean;
  /** Its plot, once a house stands there and it is clear whose it is. */
  platz: number | null;
}

/** Heroes and houses come from two answers of the server; only the name joins them. Two children with one name stay
 *  apart from their houses, which then follow at the end on their own, so every house can be visited. */
export function nachbarn<A>(kinder: { name: string; avatar: A; ich: boolean }[], haeuser: Haeuser | null): Nachbar<A>[] {
  const plaetze = haeuser?.plaetze ?? [];
  const oft = (namen: (string | undefined)[], name: string) => namen.filter((n) => n === name).length;
  const hausNamen = plaetze.map((p, i) => (p.stufe !== null && i !== haeuser?.ich ? p.name : undefined));
  const kindNamen = kinder.map((k) => (k.ich ? undefined : k.name));
  const vergeben = new Set<number>();
  const liste = kinder.map((k): Nachbar<A> => {
    let platz: number | null = null;
    if (k.ich) platz = haeuser && haeuser.ich !== null && plaetze[haeuser.ich]?.stufe !== null && plaetze[haeuser.ich] ? haeuser.ich : null;
    else if (oft(hausNamen, k.name) === 1 && oft(kindNamen, k.name) === 1) platz = hausNamen.indexOf(k.name);
    if (platz !== null) vergeben.add(platz);
    return { name: k.name, avatar: k.avatar, ich: k.ich, platz };
  });
  return [...liste, ...hausNamen.flatMap((name, i): Nachbar<A>[] => (name && !vergeben.has(i) ? [{ name, ich: false, platz: i }] : []))];
}
