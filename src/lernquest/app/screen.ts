// The pages of the children's app (LernquestApp.tsx) and what each one needs to know.
import type { LadenSlot, Fach } from './Held';
import type { Quest } from '../quests';
import type { WeltId } from '../figuren/welten';
import type { Abzeichen } from '../rules';
import type { Uebung } from '../types';
import type { RundenUebung } from './Runde';

/** What the village can lay over itself: own house, building site, class task, the classmates. */
export type DorfBlattArt = 'haus' | 'bau' | 'aufgabe' | 'klasse';

export type Screen =
  | { kind: 'karte' }
  /** Stufe E: the station's help cards („So geht's“); `dann`: the round to start after them. */
  | { kind: 'hilfe'; stunde: string; dann?: number }
  /** `fach`: the place of the wardrobe to open (back from the shop). */
  | { kind: 'held'; willkommen?: boolean; fach?: Fach }
  /** Stufe D, Teil 2: the welcome of a new child (hero, mini round, first chest). */
  | { kind: 'willkommen'; schritt: 'start' | 'truhe' }
  /** `slot`: the place to open; `fach`: the wardrobe place to go back to. */
  | { kind: 'laden'; slot?: LadenSlot; fach?: Fach }
  | { kind: 'gutscheine' }
  | { kind: 'truhe'; zurueck: 'held' | 'karte' }
  /** The village (24.12.2026). `bei`: the plot to open at (else the own one); `voll`: on the whole screen, without the bars;
   *  `blatt`: the sheet over it; `zelt`: „Mein Haus“ starts with the tent quiz. */
  | { kind: 'klasse'; bei?: number | null; voll?: boolean; blatt?: DorfBlattArt; zelt?: boolean }
  /** Dorf 2.0 (23.12.2026): inside the house on this plot (the own one or a classmate's). */
  | { kind: 'zimmer'; platz: number; voll?: boolean }
  /** `platz`: the own plot, whose room must not be melted down. */
  | { kind: 'schmiede'; platz: number | null; zurueck: 'held' | 'klasse'; voll?: boolean }
  | { kind: 'pfad'; zurueck: 'held' | 'karte' }
  /** A chapter of the story; `nr` as for a round. */
  | { kind: 'geschichte'; quest: Quest; nr: number }
  /** The day's learning time is over (teacher 17.11.2026). */
  | { kind: 'zeitAus' }
  /** „Üben“: today (the day's path, repeating, training) and the week (week goal, class task). */
  | { kind: 'ueben'; ansicht: 'heute' | 'woche' }
  | { kind: 'boss'; id: string }
  | {
      kind: 'runde';
      stunde: string;
      runde: number;
      uebungen: RundenUebung[];
      /** Counts the rounds started, so the same round played again starts fresh. */
      nr: number;
      /** The mixed test at the end of a region (sent as „Wiederholen“). */
      meilenstein?: Meilenstein;
      /** The mini round of the welcome (sent as „Wiederholen“, so no station gets a best from three questions). */
      willkommen?: boolean;
      /** Training (28.11.2026): the hardest cards without rewards; only the learning time is sent. */
      training?: boolean;
    }
  | {
      kind: 'ergebnis';
      stunde: string;
      /** The round played, to play it again after a weak result. */
      runde: number;
      richtig: number;
      gesamt: number;
      /** Right or wrong per exercise, in order, for the row of dots. */
      ergebnisse: boolean[];
      /** The exercises missed at the first try, for „Das nimmst du mit“ (27.11.2026). */
      verpasst?: Uebung[];
      /** Exercises of earlier stations mixed into the round (lehren.ts). */
      altes?: number;
      /** The hero level reached with this round, 0 when it stayed (27.11.2026). */
      aufstieg?: number;
      /** Badges that reached a new tier with this round (27.11.2026). */
      abzeichenNeu?: { id: Abzeichen['id']; stufe: number }[];
      plus: number;
      muenzenPlus: number;
      /** Stufe D: coins for daily tasks done with this round, and their ids. */
      aufgabenPlus: number;
      aufgabenNeu: string[];
      truhenPlus: number;
      punktePlus: number;
      /** A repetition (round „Wiederholen“ or a station round done before): a third of experience and coins. */
      wiederholung: boolean;
      sterneVorher: number;
      sterneJetzt: number;
      /** New stars counted toward chests, and the stars toward the next chest after this round. */
      sternePlus: number;
      sterneRest: number;
      /** Stufe D, Teil 2: this round reached the class task of the week (a chest for everyone who took part). */
      klassenGeschafft?: boolean;
      meilenstein?: Meilenstein;
      /** The server's answer to a won Meilenstein: the guard's chest (first win per region), added while this shows. */
      waechterTruhe?: boolean;
      /** A training round: no experience, coins or stars to show. */
      training?: boolean;
      /** Paket 1 (Varianten-Labor 06.12.2026): records beaten with this round, the fox's sentence after it, and the
       *  weeks with the goal reached so far (for the hats). */
      rekordNeu?: { serie?: number; sitzt?: number };
      fuchsSatz?: string;
      wochenziele?: number;
    };

export interface Meilenstein {
  id: string;
  titel: string;
  /** The world of the region: its guard is fought in the Meilenstein (Solo-Boss, 28.11.2026). */
  welt: WeltId;
}

/** Out of a house or the smithy back into the village: on the whole screen again if it was, at the house just visited. */
export const insDorf = (s: { platz: number | null; voll?: boolean }): Screen => ({ kind: 'klasse', bei: s.platz, voll: s.voll });
