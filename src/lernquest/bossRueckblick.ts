// Boss-Rückblick at the projector (Paket 1 der Duolingo-Studie, 06.12.2026, after chess „Game Review“): after the
// fight the 2–3 questions with the lowest share right come once more, first without the solution, so the class thinks
// again. No server change: the projector already gets each question with its answer counts once it is resolved
// (`verteilung`, `richtig`); it keeps them in memory (gone after a reload). Only class shares, never names. Pure.
import type { BossBeamerStand } from './server';

/** Questions in the review at most. */
export const RUECKBLICK_FRAGEN = 3;

/** A resolved question of the fight, as the projector saw it. */
export interface GemerkteFrage {
  /** Its index in the fight. */
  frage: number;
  text: string;
  aussage: string;
  optionen: string[];
  richtig: number;
  /** Answers given, and how many of them were right. */
  antworten: number;
  richtige: number;
}

/**
 * The list with the question of this state, once its answers are counted (phase 'aufloesung', or 'ende' for the last
 * question; ending the fight early shows the answers given so far). The same list when nothing is new, so React does
 * not render again.
 */
export function frageMerken(
  liste: GemerkteFrage[],
  s: Pick<BossBeamerStand, 'phase' | 'frage' | 'text' | 'aussage' | 'optionen' | 'richtig' | 'verteilung'>,
): GemerkteFrage[] {
  if ((s.phase !== 'aufloesung' && s.phase !== 'ende') || s.frage < 0 || s.richtig === null || !Array.isArray(s.verteilung)) return liste;
  const antworten = s.verteilung.reduce((a, b) => a + (Number(b) || 0), 0);
  const richtige = Number(s.verteilung[s.richtig]) || 0;
  const alt = liste.find((x) => x.frage === s.frage);
  if (alt && alt.antworten === antworten && alt.richtige === richtige) return liste;
  const neu: GemerkteFrage = { frage: s.frage, text: s.text ?? '', aussage: s.aussage ?? '', optionen: [...s.optionen], richtig: s.richtig, antworten, richtige };
  return [...liste.filter((x) => x.frage !== s.frage), neu].sort((a, b) => a.frage - b.frage);
}

/** Share of the given answers that were right (0 without answers). */
export const anteilRichtig = (f: GemerkteFrage) => (f.antworten ? f.richtige / f.antworten : 0);

/** The questions for the review: answered, not all right; the lowest share right first (then more answers, then
 *  earlier), at most `n`. */
export function schwersteFragen(liste: GemerkteFrage[], n = RUECKBLICK_FRAGEN): GemerkteFrage[] {
  return liste
    .filter((f) => f.antworten > 0 && f.richtige < f.antworten)
    .sort((a, b) => anteilRichtig(a) - anteilRichtig(b) || b.antworten - a.antworten || a.frage - b.frage)
    .slice(0, n);
}

/** Where the review stands: question `i`, its solution shown or not. */
export interface RueckblickSchritt {
  i: number;
  loesung: boolean;
}

/** Next step (button, Enter or Space): the solution, then the next question; null after the last one (back to the
 *  result). */
export const rueckblickWeiter = (x: RueckblickSchritt, anzahl: number): RueckblickSchritt | null =>
  !x.loesung ? { i: x.i, loesung: true } : x.i + 1 < anzahl ? { i: x.i + 1, loesung: false } : null;

/** „40 %“ */
export const prozent = (x: number) => `${Math.round(x * 100)} %`;
