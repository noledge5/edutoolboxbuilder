// What the story and the hero's path offer right now, for the map and „Üben“. On its own, because the texts of the story
// weigh something and the app's start should not wait for them (loaded with import(), see ladegewicht.test.ts).
import { pfadOffen } from './pfad';
import { questLage, QUESTS, type Quest } from './quests';
import { heldenstufe } from './rules';
import type { Stand } from './types';

export interface AbenteuerLage {
  /** A chapter that can be played now, and its number. */
  quest?: Quest;
  kapitel: number;
  /** Rewards of the hero's path waiting to be taken. */
  belohnungen: number;
}

export function abenteuerLage(stand: Stand, tag: string): AbenteuerLage {
  const stufe = heldenstufe(stand.xp).stufe;
  const lage = stand.quests ? questLage(stand, stufe, tag) : null;
  const quest = lage?.art === 'bereit' ? lage.quest : undefined;
  return { quest, kapitel: quest ? QUESTS.indexOf(quest) + 1 : 0, belohnungen: stand.pfad === undefined ? 0 : pfadOffen(stand.pfad, stufe).stufen.length };
}
