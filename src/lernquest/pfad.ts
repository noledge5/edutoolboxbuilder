// Heldenpfad (23.12.2026): hero levels with an effect. Every level brings something (coins, a chest at every third), and at
// every fourth a talent point to spend on a real advantage. Points can be moved at any time. The server holds the same rules
// (`lq_pfad_holen`, `lq_talente_setzen`, `lq_bonus_kind` in supabase/migrations/20261214_lernquest_dorf_zwei.sql).
import { HAUS_STUFEN } from './dorf';
import { QUESTS } from './quests';
import { LADEN_AB } from './rules';
import type { TalentId, Talente } from './talente';
import { SELTENHEITEN } from './teile';

export { bonusMit, type TalentId, type Talente } from './talente';

export interface Talent {
  id: TalentId;
  name: string;
  /** What one point does. */
  text: string;
}
export const TALENTE: Talent[] = [
  { id: 'fleiss', name: 'Fleiß', text: '+10 % Münzen in jeder Runde' },
  { id: 'mut', name: 'Mut', text: '+1 Herz in jeder Runde' },
  { id: 'kraft', name: 'Kraft', text: '+2 Schaden im Bosskampf' },
  { id: 'glueck', name: 'Glück', text: 'Seltenes kommt eine Truhe früher' },
];
/** Points per talent, and a point at every fourth level. */
export const TALENT_MAX = 2;
export const TALENT_JE = 4;
export const talentPunkte = (stufe: number) => Math.min(TALENTE.length * TALENT_MAX, Math.floor(Math.max(0, stufe) / TALENT_JE));
export const talentSumme = (t: Talente | undefined) => TALENTE.reduce((n, x) => n + (t?.[x.id] ?? 0), 0);

export interface Lohn {
  muenzen: number;
  truhe: boolean;
  talent: boolean;
}
/** What reaching `stufe` (from 2 on) brings. */
export const lohn = (stufe: number): Lohn => ({
  muenzen: stufe % 3 === 0 ? 0 : Math.min(100, 20 + 5 * stufe),
  truhe: stufe % 3 === 0,
  talent: stufe % TALENT_JE === 0 && stufe / TALENT_JE <= TALENTE.length * TALENT_MAX,
});

/** What waits on the path: every level reached since the last time (`pfad`: the highest level fetched). */
export function pfadOffen(pfad: number, stufe: number): { stufen: number[]; muenzen: number; truhen: number } {
  const stufen = Array.from({ length: Math.max(0, stufe - Math.max(1, pfad)) }, (_, i) => Math.max(1, pfad) + 1 + i);
  return { stufen, muenzen: stufen.reduce((n, s) => n + lohn(s).muenzen, 0), truhen: stufen.filter((s) => lohn(s).truhe).length };
}

/** What a level opens elsewhere in the game (shop, house, stories), in short words. */
export function oeffnet(stufe: number): string[] {
  return [
    ...LADEN_AB.flatMap((ab, i) => (ab === stufe && stufe > 1 ? [`Laden: ${SELTENHEITEN[i].name}`] : [])),
    ...HAUS_STUFEN.flatMap((h) => (h.ab === stufe && stufe > 1 ? [h.name] : [])),
    ...QUESTS.flatMap((q) => (q.ab === stufe && stufe > 1 ? [`Geschichte: ${q.titel}`] : [])),
  ];
}
