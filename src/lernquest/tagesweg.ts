// „Dein Weg heute“ (23.12.2026): the one next step the map offers, and the three daily tasks as stops of a path.
// A child opening the app should not have to choose between five boxes: a few known exercises to warm up, then the new
// round, then the rest – and a clear end for the day. Pure, so it is tested without a browser.
import { AUFGABEN_BONUS, geschafft, naechsteRunde, rundenStufen, rundenZahl, sterne, TRAINING_AB, aufgabenVon, tagesStand, tagNummer, WDH_RUNDE, type Tagesaufgabe } from './rules';
import type { Region } from './karte';
import type { Paket, Stand, TagesStand } from './types';

/** Exercises of the warm-up: short, so a day starts easily; what else is due comes after the new round. */
export const AUFWAERMEN = 5;
/** Days without learning after which the fox welcomes the child back. */
export const PAUSE_TAGE = 7;

export type Schritt =
  | { art: 'wiederholen'; karten: number; warum: 'pause' | 'aufwaermen' | 'rest' }
  /** `neu`: the round is not done yet; `stern`: the station has stars left to win (`runde` is its weakest round then). */
  | { art: 'runde'; stunde: string; titel: string; nummer: number; runde: number; runden: number; neu: boolean; stern: boolean }
  | { art: 'geschichte'; titel: string }
  | { art: 'waechter'; region: string; titel: string }
  | { art: 'training'; karten: number }
  | { art: 'warten' };

export interface Lage {
  stand: Pick<Stand, 'bestwerte' | 'aufgaben' | 'tage'>;
  tag: string;
  /** The regions of the subject on show first, then those of the others (`regionenVon`). */
  regionen: Region[];
  pakete: Record<string, Paket>;
  /** Exercises due for „Wiederholen“ now, and how many were repeated today. */
  dran: number;
  schonHeute: number;
  /** Hard cards the child could train. */
  schwer: number;
  /** The title of a story chapter that is ready. */
  geschichte?: string;
  /** Ids of regions whose guard is beaten. */
  besiegt: ReadonlySet<string>;
}

/** A pause of a week or more before today (never for a child who has not learned yet). */
export function nachPause(tage: readonly string[], tag: string): boolean {
  const n = tagNummer(tag);
  const zuletzt = Math.max(0, ...tage.map(tagNummer).filter((t) => t <= n));
  return zuletzt > 0 && n - zuletzt >= PAUSE_TAGE;
}

function rundeIn(lage: Lage, stunde: string | undefined, nummer: number): Extract<Schritt, { art: 'runde' }> | null {
  const p = stunde ? lage.pakete[stunde] : undefined;
  if (!p) return null;
  const runden = rundenZahl(p.uebungen.length);
  if (!runden) return null;
  const best = lage.stand.bestwerte[p.stunde] ?? [];
  const runde = naechsteRunde(best, runden);
  return { art: 'runde', stunde: p.stunde, titel: p.titel, nummer, runde, runden, neu: !geschafft(best[runde]), stern: sterne(best, rundenStufen(p.uebungen)) < 3 };
}

/** Everything the child could do now, the most useful for learning first. */
export function schritte(lage: Lage): Schritt[] {
  const out: Schritt[] = [];
  const { dran, schonHeute } = lage;
  if (dran > 0 && nachPause(lage.stand.tage, lage.tag)) out.push({ art: 'wiederholen', karten: Math.min(dran, AUFWAERMEN), warum: 'pause' });
  else if (dran > 0 && schonHeute === 0) out.push({ art: 'wiederholen', karten: Math.min(dran, AUFWAERMEN), warum: 'aufwaermen' });
  const stationen = lage.regionen.flatMap((r) => r.stationen);
  for (const s of stationen) {
    if (s.zustand !== 'aktuell') continue;
    const r = rundeIn(lage, s.stunde, s.nummer);
    if (r) out.push(r);
  }
  if (dran > 0) out.push({ art: 'wiederholen', karten: Math.min(dran, WDH_RUNDE), warum: 'rest' });
  // An open station further on (or an extra one), then rounds of done stations: first those not played yet.
  const rest = stationen.filter((s) => s.zustand === 'offen' || s.zustand === 'erledigt').flatMap((s) => rundeIn(lage, s.stunde, s.nummer) ?? []);
  out.push(...rest.filter((r) => r.neu));
  if (lage.geschichte) out.push({ art: 'geschichte', titel: lage.geschichte });
  for (const r of lage.regionen) if (r.meilenstein && !lage.besiegt.has(r.id)) out.push({ art: 'waechter', region: r.id, titel: r.titel });
  out.push(...rest.filter((r) => !r.neu && r.stern));
  if (lage.schwer >= TRAINING_AB) out.push({ art: 'training', karten: lage.schwer });
  // Rounds with every star: only a daily task can still ask for one (`naechsterSchritt`).
  out.push({ art: 'warten' }, ...rest.filter((r) => !r.neu && !r.stern));
  return out;
}

/** Whether a step brings a daily task nearer (what `lq_runde_melden` counts for such a round). */
export function dient(s: Schritt, t: Tagesaufgabe): boolean {
  if (s.art === 'training' || s.art === 'warten') return false;
  if (t.zaehler === 'neu') return s.art === 'runde' && s.neu;
  if (t.zaehler === 'wdh') return s.art !== 'runde' || !s.neu;
  if (t.zaehler === 'sterne') return s.art === 'runde' && s.stern;
  return true;
}

/** The step the big button takes: the most useful one that also brings an open daily task nearer, else the most useful. */
export function naechsterSchritt(lage: Lage): Schritt {
  const alle = schritte(lage);
  const erledigt = tagesStand(lage.stand.aufgaben, lage.tag).erledigt;
  const offen = aufgabenVon(lage.tag).filter((t) => !erledigt.includes(t.id));
  // Welcome back first of all, and never past something to learn just for coins of a task that nothing can serve.
  if (alle[0].art === 'wiederholen' && alle[0].warum === 'pause') return alle[0];
  return alle.find((s) => offen.some((t) => dient(s, t))) ?? alle[0];
}

export interface Halt {
  id: string;
  text: string;
  n: number;
  ziel: number;
  ok: boolean;
}

/** Easy ones first: a path that starts with the hardest task is not started. */
const LEICHT = ['neu', 'schaffen', 'wiederholen', 'zwei', 'richtig', 'drei', 'stern', 'fehlerfrei'];

/** The three daily tasks as stops: done ones first, in the order they were done, then the open ones, easy ones first. */
export function tagesWeg(aufgaben: TagesStand | undefined, tag: string): { halte: Halt[]; fertig: number; bonus: number } {
  const a = tagesStand(aufgaben, tag);
  const rang = (id: string) => (a.erledigt.includes(id) ? a.erledigt.indexOf(id) - 100 : LEICHT.indexOf(id));
  const halte = aufgabenVon(tag)
    .map((t): Halt => {
      const ok = a.erledigt.includes(t.id);
      return { id: t.id, text: t.text, ziel: t.ziel, ok, n: ok ? t.ziel : Math.min(t.ziel, a.zaehler[t.zaehler] ?? 0) };
    })
    .sort((x, y) => rang(x.id) - rang(y.id));
  return { halte, fertig: halte.filter((h) => h.ok).length, bonus: AUFGABEN_BONUS };
}
