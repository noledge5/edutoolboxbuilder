// What the talents of the hero's path (pfad.ts) do in a round; apart from it, so the start of the app does not load the stories.
import { bonusVon, type Avatar } from './teile';

export type TalentId = 'fleiss' | 'mut' | 'kraft' | 'glueck';
export type Talente = Partial<Record<TalentId, number>>;

/** Bonuses of a child: what the hero wears plus the talents. */
export function bonusMit(avatar: Avatar, talente: Talente | undefined): { muenzen: number; herz: number; schaden: number } {
  const b = bonusVon(avatar);
  return { muenzen: b.muenzen + 10 * (talente?.fleiss ?? 0), herz: b.herz + (talente?.mut ?? 0), schaden: b.schaden + 2 * (talente?.kraft ?? 0) };
}
