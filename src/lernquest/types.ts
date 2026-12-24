// Lernquest: what the class gets per lesson (the Lernpaket) and what the server keeps per child (the Spielstand).
// Plan and decisions: docs/lernquest.md.

export const PAKET_FORMAT = 'lernquest-paket';

/**
 * One exercise in the style of Anton/Duolingo, made from a task block of a lesson. `erklaerung` is one short sentence
 * a child reads after a mistake (why the answer is what it is); most exercises have none. `niveau` is how hard it is
 * (1 know it, 2 use it, 3 make it yourself); the KI-Fragenpool sets it, the lesson's own exercises have none.
 */
export type Uebung = UebungArt & { erklaerung?: string; niveau?: Niveau; tipp?: string; denkfehler?: Denkfehler[] };

/** What to tell a child that gave just this wrong answer („Du hast die Nenner addiert.“), 23.12.2026. */
export interface Denkfehler {
  antwort: string;
  satz: string;
}
/* `tipp` (Stufe E, 12.11.2026): a short help a child can open before answering (it never gives the answer away); in
 * the first round of a station it is open from the start, so weaker children are led through the introduction. */

/** A help card of a station („So geht's“): the rule with examples, shown before the first round and on demand. Made
 *  from the lesson's Merksatz, Grammatik- and Hinweis-Box, or written by the KI-Fragenpool. */
export interface Lernkarte {
  titel: string;
  text: string;
  /** Example sentences; {{…}} marks the part that matters. */
  beispiele?: string[];
}
export type Niveau = 1 | 2 | 3;

type UebungArt =
  /** Tap the right answer (or all right ones, when `richtig` has more than one). */
  | {
      art: 'waehlen';
      id: string;
      frage: string;
      aussage?: string;
      optionen: string[];
      richtig: number[];
      /** Listening (English): this text is read aloud instead of shown; shown only when the device has no voice. */
      hoeren?: string;
    }
  /** True or false, two big buttons. */
  | {
      art: 'richtigfalsch';
      id: string;
      frage: string;
      aussage: string;
      richtig: boolean;
    }
  /** Find the pairs: each left with its right. */
  | { art: 'paare'; id: string; frage: string; paare: [string, string][] }
  /** A sentence with gaps, filled by tapping tiles; `teile` alternate text and gap (odd indexes are gaps). */
  | {
      art: 'luecke';
      id: string;
      frage: string;
      teile: string[];
      kacheln: string[];
    }
  /** Word tiles put in order to make `loesung`. */
  | {
      art: 'reihenfolge';
      id: string;
      frage: string;
      hinweis: string;
      kacheln: string[];
      loesung: string;
    }
  /** Sort cards into 2–3 groups; each card is `[text, group index]`. */
  | { art: 'gruppen'; id: string; frage: string; gruppen: string[]; karten: [string, number][] }
  /** Pick the picture for a word: each picture is an emoji or a key into the package's `bilder` ("img:<id>"). */
  | { art: 'bild'; id: string; frage: string; wort: string; bilder: string[]; richtig: number }
  /**
   * Tap the named places on a picture or map from the worksheet, one after the other. `bild` is a key into the
   * package's `bilder` ("karte:<id>"); each point is [x, y, name] in percent of the picture.
   */
  | { art: 'punkt'; id: string; frage: string; bild: string; punkte: [number, number, string][] }
  /** Type the answer (a word or a short sentence); every spelling in `loesungen` counts, the first one is shown. */
  | { art: 'schreiben'; id: string; frage: string; aussage?: string; loesungen: string[] }
  /** Put the pin on the right mark of a number line from `von` to `bis` with a mark every `schritt` (23.12.2026). */
  | { art: 'zahlenstrahl'; id: string; frage: string; aussage?: string; von: number; bis: number; schritt: number; richtig: number }
  /** Tap the words asked for in a sentence („Tippe die Verben an“); `richtig` are their places in `woerter`. */
  | { art: 'markieren'; id: string; frage: string; woerter: string[]; richtig: number[] }
  /** Spell a word with letter tiles; `extra` are letters too many. */
  | { art: 'buchstaben'; id: string; frage: string; aussage?: string; wort: string; extra: string };

export type UebungsArt = Uebung['art'];

/** The kinds this version can show; a package from a newer Baukasten may hold others, which are left out. */
export const UEBUNGS_ARTEN: readonly UebungsArt[] = ['waehlen', 'richtigfalsch', 'paare', 'luecke', 'reihenfolge', 'gruppen', 'bild', 'punkt', 'schreiben', 'zahlenstrahl', 'markieren', 'buchstaben'];

/** One exercise of a lesson's KI-Fragenpool: shown to the class only once the teacher released it (`frei`). */
export interface PoolEintrag {
  u: Uebung;
  frei: boolean;
  /** The competence (id in the module's grid) Claude named for the question (28.11.2026); missing in older pools,
   *  which the teacher's evaluation then links through the lesson. */
  kompetenz?: string;
}

export interface Paket {
  format: typeof PAKET_FORMAT;
  v: 1;
  /** Lesson id. */
  stunde: string;
  nummer: number;
  titel: string;
  modul: {
    id: string;
    nummer: number;
    titel: string;
    icon: string;
    /** All lessons of the module (number and title only), so the map shows the locked ones too; absent in older packages. */
    stunden?: { nummer: number; titel: string }[];
  };
  fach: string;
  /** English module: read aloud in English, English labels where the sheet has them. */
  lang: 'de' | 'en';
  uebungen: Uebung[];
  /** Help cards of the station (absent in older packages). */
  hilfe?: Lernkarte[];
  /** „Ich kann …“ (06.12.2026): the competences of the module's grid this lesson works on, as the teacher wrote them;
   *  absent in older packages and modules without a grid. */
  kann?: string[];
  /** Pictures as JPEG data URLs: small ones for „Bild wählen“ ("img:<id>"), larger ones for places ("karte:<id>"). */
  bilder?: Record<string, string>;
}

/** What the server keeps of a child's play (`lq_stand_json`). */
export interface Stand {
  xp: number;
  /** Experience earned today (capped at `XP_TAG`). */
  xpHeute: number;
  /** Lesson id → best percent per round. */
  bestwerte: Record<string, number[]>;
  /** Days with at least one round ("2026-11-06"), the last 70. */
  tage: string[];
  /** Exercise key (`karteKey`) → [box 1–5, due as day number since 1970]. */
  leitner: Record<string, [number, number]>;
  /** Stufe 2: coins, coins earned today, chests waiting, chests in a row without a rare part. */
  muenzen: number;
  muenzenHeute: number;
  truhen: number;
  pech: number;
  /** Parts found or bought (ids from `TEILE`). */
  inventar: string[];
  /** What is worn: part id per place ('' = nothing), the skin tone, the hair, its colour and the mouth (`Avatar` in teile.ts). */
  avatar: Partial<Record<'kopf' | 'augen' | 'kleidung' | 'werkzeug' | 'begleiter' | 'hintergrund', string>> & {
    haut?: number;
    frisur?: string;
    haarfarbe?: number;
    mund?: string;
    figur?: number;
  };
  /** Stufe 4: points for real rewards in class (not the coins); points of open requests are set aside already. */
  klassenpunkte: number;
  /** Stars toward the next chest (0 … STERNE_JE_TRUHE − 1) and, per lesson, the stars counted for chests so far. */
  sterneRest: number;
  sterneStationen: Record<string, number>;
  /** Stufe D: today's task counters and the ids of tasks done (`aufgabenNach`); missing before 20261124 or on a new day. */
  aufgaben?: TagesStand;
  /** Stufe D, Teil 2: own new stars this week, the class task of the week, its chest got this week, welcome done.
   *  Missing before 20261125. */
  sterneWoche?: number;
  klassenAufgabe?: KlassenAufgabe;
  klassenTruhe?: boolean;
  willkommen?: boolean;
  /** Learning time today (seconds of rounds) and the class's limit in minutes (null: none). Missing before 20261201. */
  zeit?: { tag: string; sekunden: number; limit: number | null };
  /** Regions (module ids) whose guard the child has beaten (Solo-Boss; from the server since 20261212, on every device). */
  waechter?: string[];
  /** Dorf 2.0 (20261214_lernquest_dorf_zwei.sql; all missing before, then the app shows none of it): furniture owned (ids from
   *  moebel.ts), the highest hero level whose reward was fetched, talents, story chapters done and the day of the last. */
  moebel?: string[];
  pfad?: number;
  talente?: { fleiss?: number; mut?: number; kraft?: number; glueck?: number };
  quests?: string[];
  questTag?: string | null;
  /** The server knows annexes, roof pieces and shows trophies on visits (20261215_lernquest_trophaeen_anbauten.sql). */
  anbauten?: boolean;
  /** How often the child has forged: two things became one, the badge „Sammler“ still counts both. */
  geschmiedet?: number;
  /** The class is in Umbau: the app shows the Umbau page (20261202_lernquest_umbau.sql; missing before, see `imUmbau`). */
  umbau?: boolean;
}

/** Class task of the week (`lq_klassen_aufgabe`): new stars of all children together toward a shared goal. */
export interface KlassenAufgabe {
  /** Monday of the week ("2026-11-09"). */
  woche: string;
  sterne: number;
  ziel: number;
  geschafft: boolean;
}

/** Counters of one day for the daily tasks (`TAGESAUFGABEN` in rules.ts). */
export type Zaehler = 'runden' | 'geschafft' | 'fehlerfrei' | 'wdh' | 'neu' | 'richtig' | 'sterne';
export interface TagesStand {
  tag: string;
  zaehler: Partial<Record<Zaehler, number>>;
  erledigt: string[];
}

export const LEERER_STAND: Stand = { xp: 0, xpHeute: 0, bestwerte: {}, tage: [], leitner: {}, muenzen: 0, muenzenHeute: 0, truhen: 0, pech: 0, inventar: [], avatar: {}, klassenpunkte: 0, sterneRest: 0, sterneStationen: {} };
