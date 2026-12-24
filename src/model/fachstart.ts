// What a new block starts with in a subject: an example the teacher can keep or overwrite. The Baukasten is made for
// English, geography and computer science first (24.12.2026); the defaults in blockTypes.ts are the geography ones.
import { fachOf } from './look';
import type { BlockProps, BlockType, Lang } from './types';

const ENGLISH: Partial<Record<BlockType, BlockProps>> = {
  example: {
    prompt: 'Look at the example. Then do the same with your sentence.',
    help: 'Schau dir das Beispiel an. Mach es dann mit deinem Satz genauso.',
    given: 'Maya walks to school. (yesterday)',
    own: 'Tom goes to the library. (last week)',
    steps: 'Find the verb | walks\nRegular or irregular? | regular: add -ed\nWrite the sentence | Maya walked to school yesterday.',
    yours: '[[goes]]\n[[irregular]]: go → [[went]]\n[[Tom went to the library last week.]]',
  },
};

const COMPUTER_SCIENCE: Partial<Record<BlockType, BlockProps>> = {
  example: {
    prompt: 'Lies am Beispiel, wie man eine Schleife verfolgt. Mach es dann genauso.',
    given: 'for i in range(3):  print(i)',
    own: 'for i in range(2, 6):  print(i)',
    steps: 'Startwert finden | i beginnt bei 0.\nEnde finden | Vor der 3 ist Schluss.\nAusgabe notieren | 0, 1, 2',
    yours: 'i beginnt bei [[2]].\nVor der [[6]] ist Schluss.\n[[2, 3, 4, 5]]',
  },
  order: {
    prompt: 'Das Programm soll die Zahlen von 1 bis 5 addieren. Bringe die Zeilen in die richtige Reihenfolge.',
    items: 'summe = 0\nfor i in range(1, 6):\n    summe = summe + i\nprint(summe)',
    code: '1',
  },
};

/** The props of a new block in this subject, or nothing when its general example fits. */
export function subjectStart(type: BlockType, subject: string, lang: Lang): BlockProps | undefined {
  if (lang === 'en') return ENGLISH[type];
  return fachOf(subject) === 'inf' ? COMPUTER_SCIENCE[type] : undefined;
}
