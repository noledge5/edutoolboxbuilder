// Lernquest on the server (Supabase, Frankfurt): only database functions (RPC), no direct table access, like the
// handouts. Children prove themselves with a session token, the teacher with the teacher keys of the device.
// The SQL is in supabase/migrations/20261106_lernquest.sql, 20261106b_lernquest_held.sql (Stufe 2) and
// 20261107_lernquest_boss.sql (Stufe 3) and 20261108_lernquest_belohnungen.sql (Stufe 4).
import { SERVER } from '../share/server';
import type { BossFrage } from './boss';
import type { Aussehen, Dorf } from './dorf';
import type { KlassenEvent } from './event';
import type { Aussen, GrussArt, Innen } from './moebel';
import type { Talente } from './pfad';
import type { Avatar } from './teile';
import { LEERER_STAND, type KlassenAufgabe, type Stand } from './types';

/**
 * A refusal of the server: 'code' (class or child unknown), 'pin', 'gesperrt', 'sitzung', 'zugang', 'voll',
 * 'ungueltig', 'muenzen' (not enough coins in the shop), 'leer' (a boss fight nobody joined yet), 'punkte' (not enough
 * class points for a voucher), 'grenze' (a weekly limit is reached).
 */
export class LqError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** Network trouble throws TypeError('offline'), a refusal an LqError. */
export async function lq<T>(name: string, args: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${SERVER.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: SERVER.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
  } catch {
    throw new TypeError('offline');
  }
  const text = await res.text();
  if (!res.ok) {
    let code = String(res.status);
    try {
      code = (JSON.parse(text) as { message?: string }).message ?? code;
    } catch {
      // not JSON
    }
    throw new LqError(code);
  }
  return (text ? JSON.parse(text) : null) as T;
}

/** What a refusal means for a person (German UI text). */
export function lqText(e: unknown): string {
  if (e instanceof TypeError) return 'Keine Verbindung zum Server. Prüfe das Internet.';
  const code = e instanceof LqError ? e.code : '';
  const texts: Record<string, string> = {
    code: 'Diesen Klassencode gibt es nicht.',
    gesperrt: 'Das Konto ist gesperrt. Deine Lehrkraft kann es wieder freigeben.',
    sitzung: 'Bitte melde dich neu an.',
    zugang: 'Der Server kennt diese Klasse auf diesem Gerät nicht.',
    voll: 'Es ist kein Platz mehr frei.',
    ungueltig: 'Das hat der Server nicht angenommen.',
    muenzen: 'Dafür reichen deine Münzen noch nicht.',
    stufe: 'Das gibt es erst ab einer höheren Heldenstufe.',
    benutzt: 'Das benutzt du gerade. Leg es erst ab oder räum es weg.',
    alles: 'In der nächsten Seltenheit hast du schon alles.',
    leer: 'Noch ist niemand beigetreten.',
    punkte: 'Dafür reichen deine Klassenpunkte noch nicht.',
    grenze: 'Für diese Woche ist die Grenze erreicht.',
    zeit: 'Für heute ist deine Lernzeit um. Morgen geht es weiter!',
    gross: 'Das Lernpaket dieser Stunde ist zu groß für den Server. Nimm ein paar Bilder oder Pool-Aufgaben heraus.',
  };
  return texts[code] ?? `Der Server antwortet nicht wie erwartet (${code || String(e)}).`;
}

// — Children —

export interface KlasseOffen {
  name: string;
  kinder: { id: string; name: string }[];
}

export const klasseOeffnen = (code: string) => lq<KlasseOffen>('lq_klasse_oeffnen', { p_code: code });

export type Anmeldung = { ok: true; token: string } | { ok: false; gesperrt: boolean; rest: number };

export async function anmelden(code: string, kind: string, pin: string): Promise<Anmeldung> {
  const r = await lq<string>('lq_anmelden', {
    p_code: code,
    p_kind: kind,
    p_pin: pin,
  });
  if (r.startsWith('ok:')) return { ok: true, token: r.slice(3) };
  if (r === 'gesperrt') return { ok: false, gesperrt: true, rest: 0 };
  return { ok: false, gesperrt: false, rest: Number(r.slice(4)) || 0 };
}

export const abmelden = (token: string) => lq<null>('lq_abmelden', { p_token: token });

export interface MeinStand {
  name: string;
  klasse: string;
  stand: Stand;
  /** Lessons unlocked for the class. */
  stunden: string[];
  /** Lernpakete newer than asked for. */
  pakete: { stunde: string; stand: string; daten: unknown }[];
  /** Server time, for the next `seit`. */
  jetzt: string;
  /** „Wiederholen sofort“ of the class, if set (checked by `readExtra`). */
  extra?: unknown;
  /** The class event, if set (checked by `readEvent`, src/lernquest/event.ts); missing before 20261207. */
  event?: unknown;
}

export async function meinStand(token: string, seit: string | null): Promise<MeinStand> {
  const r = await lq<MeinStand>('lq_mein_stand', {
    p_token: token,
    p_seit: seit,
  });
  return { ...r, stand: { ...LEERER_STAND, ...r.stand } };
}

/** Older or partial answers get the missing fields of an empty Stand. */
const voll = (s: Partial<Stand> | null | undefined): Stand => ({ ...LEERER_STAND, ...s });

export interface RundeErgebnis {
  /** Experience, coins, chests and class points this round earned. */
  plus: number;
  muenzenPlus: number;
  truhenPlus: number;
  punktePlus: number;
  /** Coins for daily tasks done with this round (Stufe D, on top of `muenzenPlus`); missing before 20261124. */
  aufgabenPlus: number;
  /** Counted as a repetition (a third of experience and coins); missing from servers before 20261117. */
  wiederholung?: boolean;
  stand: Stand;
}

export async function rundeMelden(token: string, stunde: string, runde: number, richtig: number, gesamt: number, leitner: Stand['leitner'], sekunden?: number): Promise<RundeErgebnis> {
  const args = { p_token: token, p_stunde: stunde, p_runde: runde, p_richtig: richtig, p_gesamt: gesamt, p_leitner: leitner };
  let r: Partial<RundeErgebnis>;
  try {
    r = await lq<Partial<RundeErgebnis>>('lq_runde_melden', sekunden == null ? args : { ...args, p_sekunden: Math.round(sekunden) });
  } catch (e) {
    // A server before 20261201 does not know p_sekunden: the round is sent without its duration.
    if (sekunden == null || !(e instanceof LqError) || !e.code.includes('lq_runde_melden')) throw e;
    r = await lq<Partial<RundeErgebnis>>('lq_runde_melden', args);
  }
  return { plus: r.plus ?? 0, muenzenPlus: r.muenzenPlus ?? 0, truhenPlus: r.truhenPlus ?? 0, punktePlus: r.punktePlus ?? 0, aufgabenPlus: r.aufgabenPlus ?? 0, wiederholung: r.wiederholung, stand: voll(r.stand) };
}

/** The region's guard beaten in its Meilenstein (Solo-Boss, migration 20261208): a chest on the first win per region.
 *  `truhe` false when it was no win, the guard was beaten before, the region does not qualify, or the server does not
 *  know the guard yet (before the migration). Network trouble throws as everywhere. */
export async function waechterMelden(token: string, modul: string, richtig: number, gesamt: number): Promise<{ truhe: boolean; stand: Stand | null }> {
  try {
    const r = await lq<{ truhe?: boolean; stand?: Partial<Stand> }>('lq_waechter_melden', { p_token: token, p_modul: modul, p_richtig: richtig, p_gesamt: gesamt });
    return { truhe: r.truhe === true, stand: r.stand ? voll(r.stand) : null };
  } catch (e) {
    if (e instanceof LqError && (e.code === 'ungueltig' || e.code.includes('lq_waechter_melden'))) return { truhe: false, stand: null };
    throw e;
  }
}

/** A training round (migration 20261209): the server counts only its learning time. Null when the server does not know
 *  training yet (before the migration); 'zeit' after the day's limit, network trouble throws as everywhere. */
export async function trainingMelden(token: string, sekunden?: number): Promise<Stand | null> {
  try {
    const r = await lq<{ stand?: Partial<Stand> }>('lq_training_melden', sekunden == null ? { p_token: token } : { p_token: token, p_sekunden: Math.round(sekunden) });
    return r.stand ? voll(r.stand) : null;
  } catch (e) {
    if (e instanceof LqError && e.code.includes('lq_training_melden')) return null;
    throw e;
  }
}

export interface TruheInhalt {
  /** Part id (`TEILE`) and its rarity 0–4; null when the chest held only coins (`muenzen`). */
  teil: string | null;
  /** Dorf 2.0: a piece of furniture instead of a part (moebel.ts). */
  moebel?: string | null;
  seltenheit: number;
  /** Already owned: became `muenzen` coins instead. */
  doppelt: boolean;
  muenzen: number;
  stand: Stand;
}

/** Opens one waiting chest; the server draws the part. 'ungueltig' when no chest is waiting. `mitMoebel`: the server knows
 *  furniture (`stand.moebel`), so the chest may hold some; an older one would not find the function with it. */
/** `mitAnbau`: the app and the server know annexes (Stand.anbauten). */
export async function truheOeffnen(token: string, mitMoebel = false, mitAnbau = false): Promise<TruheInhalt> {
  const r = await lq<TruheInhalt>('lq_truhe_oeffnen', { p_token: token, ...(mitMoebel ? { p_moebel: true } : {}), ...(mitAnbau ? { p_anbau: true } : {}) });
  return { ...r, stand: voll(r.stand) };
}

/** Welcome done (once): a chest when the mini round is sent (experience > 0), else only marked as skipped. */
export const willkommen = async (token: string) => voll(await lq<Stand>('lq_willkommen', { p_token: token }));

/** Buys a part in the shop. 'muenzen' when the coins do not reach, 'stufe' below `ladenAb`, 'ungueltig' for owned or start parts. */
export const kaufen = async (token: string, teil: string) => voll(await lq<Stand>('lq_kaufen', { p_token: token, p_teil: teil }));

/** Wears parts: per place an owned or start part, '' for nothing, the skin tone 0–5, the hair and its colour 0–4. Replaces the whole avatar. */
export const avatarSetzen = async (token: string, avatar: Avatar) => voll(await lq<Stand>('lq_avatar_setzen', { p_token: token, p_avatar: avatar }));

export interface KlasseAnsicht {
  klasse: string;
  /** Learning days of all children this week, for the shared goal. */
  tage: number;
  /** Names and avatars only, no experience and no ranking; `ich` marks the asking child. */
  kinder: { name: string; avatar: Avatar; ich: boolean }[];
}

export const klasseAnsicht = (token: string) => lq<KlasseAnsicht>('lq_klasse_ansicht', { p_token: token });

// — Bosskampf (Stufe 3) —

export type BossPhase = 'warten' | 'frage' | 'aufloesung' | 'ende';
export type BossModus = 'geraete' | 'karten';

/** A fight as everyone sees it (`lq_boss_json`); the right answer only after the question. */
export interface BossStand {
  id: string;
  titel: string;
  /** Index in `BOSSE`. */
  boss: number;
  phase: BossPhase;
  /** 'karten': the children hold up answer cards, the teacher scans; no time limit (docs/lernquest.md). */
  modus: BossModus;
  /** Current question (0-based), -1 while waiting. */
  frage: number;
  fragen: number;
  lp: number;
  lpMax: number;
  herzen: number;
  /** Set when the fight is over. */
  sieg: boolean | null;
  /** Milliseconds left for the question (server clock). */
  rest: number;
  /** Children who joined, and those who answered the current question. */
  kinder: number;
  antworten: number;
  optionen: string[];
  richtig: number | null;
}

/** What a child's phone gets in addition. */
export interface BossKindStand extends BossStand {
  dabei: boolean;
  serie: number;
  /** This child got a chest from this fight. */
  truhe: boolean;
  /** The own answer to the current question, and its damage after the question. */
  wahl: number | null;
  schaden: number | null;
}

/** What the projector gets in addition. */
export interface BossBeamerStand extends BossStand {
  klasse: string;
  text: string;
  aussage: string;
  /** Answers per option, after the question. */
  verteilung: number[] | null;
  /** Children who got a chest. */
  truhen: number;
  /** With cards: names of the children whose card was read for this question (not what they chose); else null. */
  erkannt: string[] | null;
}

export interface BossOffen {
  id: string;
  titel: string;
  boss: number;
}

/** The running fight of the child's class, or null. */
export const bossOffen = (token: string) => lq<BossOffen | null>('lq_boss_offen', { p_token: token });
/** The fight for the child; the first call joins it. */
export const bossStand = (token: string, boss: string) => lq<BossKindStand>('lq_boss_stand', { p_token: token, p_boss: boss });
/** An answer to question `frage`; `angenommen` is false when it came too late or twice. */
export const bossAntworten = (token: string, boss: string, frage: number, wahl: number) =>
  lq<{ angenommen: boolean }>('lq_boss_antworten', { p_token: token, p_boss: boss, p_frage: frage, p_wahl: wahl });

export const bossStarten = (keys: string[], klasse: string, region: string, titel: string, boss: number, fragen: BossFrage[]) =>
  lq<string>('lq_boss_starten', { p_schluessel: keys, p_klasse: klasse, p_region: region, p_titel: titel, p_boss: boss, p_fragen: fragen });
/** Starts a fight with answer cards (no devices; children join with their first scanned card). */
export const bossStartenKarten = (keys: string[], klasse: string, region: string, titel: string, boss: number, fragen: BossFrage[]) =>
  lq<string>('lq_boss_starten_karten', { p_schluessel: keys, p_klasse: klasse, p_region: region, p_titel: titel, p_boss: boss, p_fragen: fragen });
/** The running fight of a class, or null (a second device of the teacher scans it). */
export const bossLaufend = (keys: string[], klasse: string) => lq<{ id: string; modus: BossModus } | null>('lq_boss_laufend', { p_schluessel: keys, p_klasse: klasse });
/** Scanned cards of question `frage` (child id → option, at most 40); the last scan counts until resolved. */
export const bossKarten = (keys: string[], boss: string, frage: number, antworten: Record<string, number>) =>
  lq<{ angenommen: boolean; neu?: number }>('lq_boss_karten', { p_schluessel: keys, p_boss: boss, p_frage: frage, p_antworten: antworten });
export const bossBeamer = (keys: string[], boss: string) => lq<BossBeamerStand>('lq_boss_beamer', { p_schluessel: keys, p_boss: boss });
/** Next step: first question (error 'leer' while nobody joined; with cards allowed), next question, or resolve the running one now. */
export const bossWeiter = (keys: string[], boss: string) => lq<BossBeamerStand>('lq_boss_weiter', { p_schluessel: keys, p_boss: boss });
export const bossBeenden = (keys: string[], boss: string) => lq<BossBeamerStand>('lq_boss_beenden', { p_schluessel: keys, p_boss: boss });

// — Echte Belohnungen (Stufe 4) —

export type AnfrageZustand = 'offen' | 'eingeloest' | 'abgelehnt' | 'zurueck';

/** What the child sees: own class points, the class's active vouchers with this week's counts, own requests (14 days). */
export interface Gutscheine {
  punkte: number;
  gutscheine: { id: string; name: string; preis: number; jeKind: number | null; jeKlasse: number | null; ich: number; klasse: number }[];
  anfragen: { id: string; name: string; preis: number; zustand: AnfrageZustand; erstellt: string; erledigt: string | null }[];
}

export const gutscheine = (token: string) => lq<Gutscheine>('lq_gutscheine', { p_token: token });
/** Asks for a voucher and sets its points aside; refusals 'punkte', 'grenze', 'voll', 'ungueltig'. */
export const anfragen = (token: string, gutschein: string) => lq<Gutscheine>('lq_anfragen', { p_token: token, p_gutschein: gutschein });
/** Takes back an own open request; the points come back. */
export const anfrageZurueck = (token: string, anfrage: string) => lq<Gutscheine>('lq_anfrage_zurueck', { p_token: token, p_anfrage: anfrage });

export interface GutscheinInfo {
  id: string;
  name: string;
  preis: number;
  jeKind: number | null;
  jeKlasse: number | null;
  aktiv: boolean;
  /** Open and redeemed requests this week. */
  woche: number;
}

export interface AnfrageInfo {
  id: string;
  gutschein: string;
  /** Voucher name and child id (the name comes from the class list). */
  name: string;
  kind: string;
  preis: number;
  zustand: AnfrageZustand;
  erstellt: string;
  erledigt: string | null;
}

/** The class's vouchers and its requests (open ones and those of the last 30 days). */
export const belohnungen = (keys: string[], klasse: string) => lq<{ gutscheine: GutscheinInfo[]; anfragen: AnfrageInfo[] }>('lq_belohnungen', { p_schluessel: keys, p_klasse: klasse });
/** New voucher (`id` null) or changed one; limits null = none. */
export const gutscheinSpeichern = (keys: string[], klasse: string, id: string | null, g: Pick<GutscheinInfo, 'name' | 'preis' | 'jeKind' | 'jeKlasse' | 'aktiv'>) =>
  lq<string>('lq_gutschein_speichern', {
    p_schluessel: keys,
    p_klasse: klasse,
    p_id: id,
    p_name: g.name,
    p_preis: g.preis,
    p_je_kind: g.jeKind,
    p_je_klasse: g.jeKlasse,
    p_aktiv: g.aktiv,
  });
/** Deletes a voucher; open requests give their points back. */
export const gutscheinLoeschen = (keys: string[], gutschein: string) => lq<null>('lq_gutschein_loeschen', { p_schluessel: keys, p_gutschein: gutschein });
/** Redeemed (points used) or refused (points back). 'ungueltig' when it is no longer open. */
export const anfrageErledigen = (keys: string[], anfrage: string, eingeloest: boolean) =>
  lq<null>('lq_anfrage_erledigen', { p_schluessel: keys, p_anfrage: anfrage, p_eingeloest: eingeloest });
/** 1–5 class points by hand, at most `PUNKTE_HAND_WOCHE` per child and week ('grenze'); returns the child's points. */
export const punkteGeben = (keys: string[], kind: string, punkte: number) => lq<number>('lq_punkte_geben', { p_schluessel: keys, p_kind: kind, p_punkte: punkte });

// — Dorf 2.0 (supabase/migrations/20261214_lernquest_dorf_zwei.sql); the app only calls these when `stand.moebel` is there. —

/** Two things of one rarity become a random new one of the next; refusals 'benutzt', 'alles', 'ungueltig'. */
export const schmieden = (token: string, a: string, b: string, mitAnbau = false) =>
  lq<{ teil: string | null; moebel: string | null; seltenheit: number; stand: Stand }>('lq_schmieden', { p_token: token, p_a: a, p_b: b, ...(mitAnbau ? { p_anbau: true } : {}) });
export const moebelKaufen = (token: string, id: string) => lq<Stand>('lq_moebel_kaufen', { p_token: token, p_moebel: id });
/** Fetches the rewards of all hero levels reached since the last time. */
export const pfadHolen = (token: string) => lq<{ muenzen: number; truhen: number; stand: Stand }>('lq_pfad_holen', { p_token: token });
export const talenteSetzen = (token: string, t: Talente) => lq<Stand>('lq_talente_setzen', { p_token: token, p_talente: t });
/** A story chapter is done (its round is reported before); `neu`: the reward came now. */
export const questMelden = (token: string, quest: string, richtig: number, gesamt: number) =>
  lq<{ neu: boolean; teil?: string | null; moebel?: string | null; stand: Stand }>('lq_quest_melden', { p_token: token, p_quest: quest, p_richtig: richtig, p_gesamt: gesamt });
/** Older servers take only the two pieces outside (Stand.anbauten is missing). */
export const hausEinrichten = (token: string, innen: Innen, aussen: Aussen, mitAnbau = false) =>
  lq<{ dorf: Dorf }>('lq_haus_einrichten', { p_token: token, p_innen: innen, p_aussen: mitAnbau ? aussen : aussen.slice(0, 2) });

/** A look into a house of the own class: the child as on the class page, the house and counts for the shelf. */
export interface Besuch {
  platz: number;
  ich: boolean;
  name: string;
  avatar: Stand['avatar'];
  heldenstufe: number;
  haus: number;
  aussehen: Partial<Aussehen> | null;
  /** Checked with `readAussen` and `readInnen` before drawing. */
  aussen: unknown;
  innen: unknown;
  waechter: number;
  quests: number;
  sammlung: number;
  /** Badges earned, tier 1 … 3 per id (rules.ts); a server from before 24.12.2026 does not send them. */
  abzeichen?: unknown;
  /** Greeted this house today already; greetings left today. */
  gegruesst: boolean;
  rest: number;
  /** Only at the own house: who greeted in the last 14 days. */
  gruesse: { von: string; art: GrussArt; tag: string }[];
}
export const besuch = (token: string, platz: number) => lq<Besuch>('lq_besuch', { p_token: token, p_platz: platz });
export const gruessen = (token: string, platz: number, art: GrussArt) => lq<Besuch>('lq_gruessen', { p_token: token, p_platz: platz, p_art: art });

// — Teacher —

export interface KindInfo {
  id: string;
  name: string;
  gesperrt: boolean;
  zuletzt: string | null;
  geloescht: string | null;
  xp: number;
  bestwerte: Record<string, number[]>;
  tage: string[];
  /** Stufe 4: review cards (for progress per competence), class points, points given by hand this week. */
  leitner?: Stand['leitner'];
  klassenpunkte?: number;
  punkteHand?: number;
  /** Regions (module ids) whose guard the child has beaten in the Meilenstein (20261211_lernquest_waechter_lehrkraft.sql). */
  waechter?: string[];
}

export interface KlasseInfo {
  id: string;
  name: string;
  code: string;
  geloescht: string | null;
  /** Unlocked lessons. */
  stunden: string[];
  kinder: KindInfo[];
  /** Stufe 4: open voucher requests. */
  anfragen?: number;
  /** „Wiederholen sofort“ ({ab, bis, stunden}), if set (20261119_lernquest_wiederholen_sofort.sql). */
  extra?: unknown;
  /** Stufe D, Teil 2: stars per child for the class task (null = 3) and its state this week; missing before 20261125. */
  wochenZiel?: number | null;
  /** Learning time per day in minutes; null: no limit; missing before 20261201 (then the standard). */
  zeitLimit?: number | null;
  /** The children's app of the class shows the Umbau page; missing before 20261202 (then in Umbau, see `imUmbau`). */
  umbau?: boolean;
  /** The class event ({art, titel, ab, bis, stunden}), if set (20261207_lernquest_event.sql, `readEvent`). */
  event?: unknown;
  aufgabe?: KlassenAufgabe;
}

export const klassen = (keys: string[]) => lq<KlasseInfo[]>('lq_klassen', { p_schluessel: keys });
export const klasseAnlegen = (keys: string[], name: string) =>
  lq<{ id: string; code: string }>('lq_klasse_anlegen', {
    p_schluessel: keys,
    p_name: name,
  });
export const klasseUmbenennen = (keys: string[], klasse: string, name: string) =>
  lq<null>('lq_klasse_umbenennen', {
    p_schluessel: keys,
    p_klasse: klasse,
    p_name: name,
  });
export const klasseLoeschen = (keys: string[], klasse: string, weg: boolean) =>
  lq<null>('lq_klasse_loeschen', {
    p_schluessel: keys,
    p_klasse: klasse,
    p_weg: weg,
  });
export const klasseEndgueltig = (keys: string[], klasse: string) => lq<null>('lq_klasse_endgueltig', { p_schluessel: keys, p_klasse: klasse });
export const kindAnlegen = (keys: string[], klasse: string, name: string, pin: string) =>
  lq<string>('lq_kind_anlegen', {
    p_schluessel: keys,
    p_klasse: klasse,
    p_name: name,
    p_pin: pin,
  });
export const kindUmbenennen = (keys: string[], kind: string, name: string) =>
  lq<null>('lq_kind_umbenennen', {
    p_schluessel: keys,
    p_kind: kind,
    p_name: name,
  });
export const kindLoeschen = (keys: string[], kind: string, weg: boolean) =>
  lq<null>('lq_kind_loeschen', {
    p_schluessel: keys,
    p_kind: kind,
    p_weg: weg,
  });
export const pinSetzen = (keys: string[], kind: string, pin: string) => lq<null>('lq_pin_setzen', { p_schluessel: keys, p_kind: kind, p_pin: pin });
export const entsperren = (keys: string[], kind: string) => lq<null>('lq_entsperren', { p_schluessel: keys, p_kind: kind });
export const freischalten = (keys: string[], klasse: string, stunde: string, paket: unknown) =>
  lq<null>('lq_freischalten', {
    p_schluessel: keys,
    p_klasse: klasse,
    p_stunde: stunde,
    p_daten: paket,
  });
export const sperren = (keys: string[], klasse: string, stunde: string) =>
  lq<null>('lq_sperren', {
    p_schluessel: keys,
    p_klasse: klasse,
    p_stunde: stunde,
  });

/** A random 4-digit PIN. */
export function neuePin(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 10000;
  return String(n).padStart(4, '0');
}

// — Pictures of the parts (supabase/migrations/20261117_lernquest_bilder.sql): uploaded on the teacher page by the
// admin teacher, for every class; read by everyone. —

/** Whether one of the keys belongs to an admin teacher (who may upload pictures). */
export const istAdmin = (keys: string[]) => lq<boolean>('lq_ist_admin', { p_schluessel: keys });
/** Stores the finished layer of a part (base64), replacing an older one; returns the new version. */
export const bildSetzen = (keys: string[], teil: string, typ: string, daten: string) =>
  lq<number>('lq_bild_setzen', { p_schluessel: keys, p_teil: teil, p_typ: typ, p_daten: daten });
export const bildLoeschen = (keys: string[], teil: string) => lq<null>('lq_bild_loeschen', { p_schluessel: keys, p_teil: teil });
/** Which parts have an uploaded picture: {part id: version}. */
export const bilderListe = () => lq<Record<string, number>>('lq_bilder', {});
/** The pictures of up to 10 parts. */
export const bildDaten = (teile: string[]) =>
  lq<{ teil: string; version: number; typ: string; daten: string }[]>('lq_bild_daten', { p_teile: teile });

// — Own parts (supabase/migrations/20261118_lernquest_eigene_teile.sql): made by the admin teacher with their picture. —

/** The own parts, as the server keeps them (checked by `readEigene`). */
export const teileEigen = () => lq<unknown>('lq_teile_eigen', {});

// — Values of all parts (supabase/migrations/20261121_lernquest_teile_einstellen.sql): rarity, where from, bonuses. —

export type Herkunft = 'start' | 'truhe' | 'truhe_laden' | 'laden' | 'aus';
/** All parts' values for everyone ([{id, slot, seltenheit, start, nurTruhe, nurLaden, aktiv, muenzen, herz, schaden}]). */
export const teileWerte = () => lq<unknown>('lq_teile_werte', {});
/** Sets a part's (or hairstyle's, `frisur-<id>`) values; only the admin teacher. Refusal 'letztes': the last start part. */
export const teilEinstellen = (keys: string[], teil: string, werte: { seltenheit: number; herkunft: Herkunft; muenzen: number; herz: number; schaden: number }) =>
  lq<null>('lq_teil_einstellen', { p_schluessel: keys, p_teil: teil, p_werte: werte });
/** Makes an own part with its picture (base64); returns its id. */
export const teilAnlegen = (keys: string[], t: { name: string; slot: string; seltenheit: number; nurTruhe: boolean }, typ: string, daten: string) =>
  lq<string>('lq_teil_anlegen', {
    p_schluessel: keys,
    p_name: t.name,
    p_slot: t.slot,
    p_seltenheit: t.seltenheit,
    p_nur_truhe: t.nurTruhe,
    p_typ: typ,
    p_daten: daten,
  });
/** Stufe E: a wish for an own part or hair (`slot` 'frisur'): name, place, rarity and how it should look; not in the
 *  game until Claude has drawn it and the teacher sets where it comes from. Returns its id. */
export const wunschAnlegen = (keys: string[], w: { name: string; slot: string; seltenheit: number; wunsch: string }) =>
  lq<string>('lq_wunsch_anlegen', { p_schluessel: keys, p_name: w.name, p_slot: w.slot, p_seltenheit: w.seltenheit, p_wunsch: w.wunsch });
/** The wishes so far: [{id, slot, name, wunsch}] (hair with its id f…). Only the admin teacher. */
export const wuensche = (keys: string[]) => lq<unknown>('lq_wuensche', { p_schluessel: keys });
/** Renames an own part and takes it out of the game or back in. */
export const teilAendern = (keys: string[], teil: string, name: string, aktiv: boolean) =>
  lq<null>('lq_teil_aendern', { p_schluessel: keys, p_teil: teil, p_name: name, p_aktiv: aktiv });

/** Sets „Wiederholen sofort“ for a class ({ab, bis, stunden}) or ends it (null). */
/** Stars per child for the class task of the week (1–20), null for the default. */
export const wochenzielSetzen = (keys: string[], klasse: string, ziel: number | null) =>
  lq<null>('lq_wochenziel_setzen', { p_schluessel: keys, p_klasse: klasse, p_ziel: ziel });
/** Learning time per day in minutes (5–240), null for none. */
export const zeitlimitSetzen = (keys: string[], klasse: string, minuten: number | null) =>
  lq<null>('lq_zeitlimit_setzen', { p_schluessel: keys, p_klasse: klasse, p_minuten: minuten });
export const umbauSetzen = (keys: string[], klasse: string, umbau: boolean) =>
  lq<null>('lq_umbau_setzen', { p_schluessel: keys, p_klasse: klasse, p_umbau: umbau });
export const wiederholenSetzen = (keys: string[], klasse: string, extra: { ab: string; bis: string; stunden: string[] } | null) =>
  lq<null>('lq_wiederholen_setzen', { p_schluessel: keys, p_klasse: klasse, p_extra: extra });
/** Sets the class event, or ends it with null (src/lernquest/event.ts). */
export const eventSetzen = (keys: string[], klasse: string, event: KlassenEvent | null) => lq<null>('lq_event_setzen', { p_schluessel: keys, p_klasse: klasse, p_event: event });

// — Own hair (supabase/migrations/20261121_lernquest_eigene_frisuren.sql): name and five colour layers. —

/** The own hair, as the server keeps it (checked by `readEigeneFrisuren`). */
export const frisurenEigen = () => lq<unknown>('lq_frisuren_eigen', {});
/** Makes an own hair with its five colour layers (base64, colour 0–4); returns its id. */
export const frisurAnlegen = (keys: string[], name: string, bilder: { typ: string; daten: string }[]) =>
  lq<string>('lq_frisur_anlegen', { p_schluessel: keys, p_name: name, p_bilder: bilder });
/** Renames an own hairstyle (whether it is to be had: `teilEinstellen` on `frisur-<id>`). */
export const frisurAendern = (keys: string[], frisur: string, name: string) => lq<null>('lq_frisur_aendern', { p_schluessel: keys, p_frisur: frisur, p_name: name });

// — Klassendorf, Stufe 1 „Dorfkasse“ (20261130_lernquest_dorf.sql) —

/** The village of the own class, with the own donations of this week. */
export const dorf = (token: string) => lq<Dorf>('lq_dorf', { p_token: token });
/** Donates coins to the running project; the server takes no more than the week, the project and the child allow.
 *  Refusals 'ungueltig', 'muenzen', 'grenze'. */
export const spenden = async (token: string, muenzen: number) => {
  const r = await lq<{ dorf: Dorf; stand: Partial<Stand> }>('lq_spenden', { p_token: token, p_muenzen: muenzen });
  return { dorf: r.dorf, stand: voll(r.stand) };
};

export const dorfLehrkraft = (keys: string[], klasse: string) => lq<Dorf>('lq_dorf_lehrkraft', { p_schluessel: keys, p_klasse: klasse });
export const dorfSchalten = (keys: string[], klasse: string, an: boolean) => lq<Dorf>('lq_dorf_schalten', { p_schluessel: keys, p_klasse: klasse, p_an: an });
/** Starts a project; 'ungueltig' while one runs or when the building already stands. */
export const dorfProjektStarten = (keys: string[], klasse: string, gebaeude: string, ziel: number, belohnung: string) =>
  lq<Dorf>('lq_dorf_projekt_starten', { p_schluessel: keys, p_klasse: klasse, p_gebaeude: gebaeude, p_ziel: ziel, p_belohnung: belohnung });
/** Deletes the running project; every child gets the donated coins back. */
export const dorfProjektLoeschen = (keys: string[], klasse: string) => lq<Dorf>('lq_dorf_projekt_loeschen', { p_schluessel: keys, p_klasse: klasse });

// — Klassendorf, Teil B1 „Eigenes Haus“ (20261203_lernquest_haeuser.sql) —

/** Builds the next house stage (`stufe` = exactly the next one, 0 = set up the tent). Refusals 'ungueltig', 'stufe',
 *  'muenzen'. */
export const hausBauen = async (token: string, stufe: number) => {
  const r = await lq<{ dorf: Dorf; stand: Partial<Stand> }>('lq_haus_bauen', { p_token: token, p_stufe: stufe });
  return { dorf: r.dorf, stand: voll(r.stand) };
};
/** The teacher's switch for the houses of a class. */
/** Saves the look of the own house (20261204_lernquest_haus_aussehen.sql); refusal 'ungueltig' (no house, a choice not
 *  allowed for its stage). */
export const hausGestalten = (token: string, aussehen: Aussehen) => lq<{ dorf: Dorf }>('lq_haus_gestalten', { p_token: token, p_aussehen: aussehen });
export const haeuserSchalten = (keys: string[], klasse: string, an: boolean) => lq<Dorf>('lq_haeuser_schalten', { p_schluessel: keys, p_klasse: klasse, p_an: an });

// — Vorlesen mit aufgenommener Stimme (20261206_lernquest_ton.sql): MP3s unter dem Schlüssel aus stimme.ts. —

/** Recordings for up to 60 keys as {key: base64 MP3}; missing ones are absent. */
export const toeneHolen = (schluessel: string[]) => lq<Record<string, string>>('lq_ton_holen', { p_schluessel: schluessel });
/** Which of up to 500 keys have no recording yet. */
export const toeneFehlend = (schluessel: string[]) => lq<string[]>('lq_ton_fehlend', { p_schluessel: schluessel });
/** Stores up to 20 recordings (teachers only); answers how many were new. */
export const toeneSpeichern = (keys: string[], toene: { s: string; d: string }[]) => lq<number>('lq_ton_speichern', { p_schluessel: keys, p_toene: toene });
