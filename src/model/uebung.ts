// Gemischte Übung: a practice sheet out of the tasks of earlier lessons, without AI. Tasks of different lessons and
// kinds take turns (interleaving: Brunmair & Richter 2019, g = 0.42), so the class has to work out each time what is
// asked for, and everything on it can be checked at the end of the sheet.
import { BLOCK_TYPES } from './blockTypes';
import { POINTS_BACK, RECALL_ITEMS, recallQuestions, slideText, warmupItems, type EarlierLesson } from './abruf';
import { materialRefs } from './coherence';
import { CONTROL_EN, taskMinutes, warmupProps } from './lerncheck';
import { vocabOf, vocabTestRows } from './language';
import { copyBlocks, createBlock, createPage } from './ops';
import { answersOf } from './selbstkontrolle';
import { str } from './text';
import type { Block, BlockType, Lang, Page } from './types';
import { seeded, shuffle } from './zufall';

export interface PracticeTask {
  /** The task as it stands in its lesson; the sheet gets a copy. */
  block: Block;
  where: string;
  sameModule: boolean;
  minutes: number;
}

/** Kinds that make no sense a second time or fill a page of their own. */
const NOT_AGAIN = new Set<BlockType>(['warmup', 'example', 'bingo', 'rolecards', 'wordsearch', 'draw']);

/** Something the task points at that stands elsewhere on its sheet. */
const ELSEWHERE =
  /(?<!\p{L})(?:der|die|das|dem|den|des|dieser|diese|dieses|diesem|diesen|im|am|vom|zum|zur|the|this|these|deinem|deiner|eurem|eurer|your)\s+(?:\p{L}+\s+)?(abbildung|abbildungen|diagramme?|klimadiagramme?|schaubild|grafik|tabelle|karte|bild|bilder|foto|text|textes|infotext|lesetext|quelle|kurven?|zeitstrahl|programm|code|quelltext|versuch|versuchs|experiment|film|video|lied|hörtext|gespräch|beispiel|merksatz|steckbrief|picture|pictures|map|chart|table|graph|text|program|video|song|dialogue|example)(?!\p{L})|(?<!\p{L})(?:unsere|eure|deine|meine)[rn]? (?:vorhersage|vermutung|beobachtung|messwerte|ergebnisse|antwort)(?:en)?(?!\p{L})|(?<!\p{L})(?:war|waren|wurde|wurden|was|were)(?!\p{L}).*(?<!\p{L})(?:am ende|at the end)(?!\p{L})|(?<!\p{L})(?:aufgabe|task|exercise|nr\.)\s*\d|(?<!\p{L})(?:oben|above)(?!\p{L})/iu;
/** What a kind brings along itself. */
const OWN: Partial<Record<BlockType, RegExp>> = {
  gap: /^(?:text|textes)$/i,
  errors: /^(?:text|textes)$/i,
  table: /^(?:tabelle|table)$/i,
  profile: /^steckbrief$/i,
  timeline: /^zeitstrahl$/i,
};

const standsAlone = (b: Block) => {
  const prompt = str(b.props.prompt);
  if (materialRefs(prompt).length || POINTS_BACK.test(prompt)) return false;
  const m = ELSEWHERE.exec(prompt);
  return !m || (!!m[1] && !!OWN[b.type]?.test(m[1]) && !ELSEWHERE.test(prompt.slice(m.index + m[0].length)));
};

/** Tasks of earlier lessons for a practice sheet: with a solution to check, and understandable without their old sheet. */
export function practiceTasks(earlier: EarlierLesson[]): PracticeTask[] {
  // A task on several sheets (an earlier Gemischte Übung) counts for the lesson it comes from: the oldest.
  const found = new Map<string, PracticeTask>();
  // The words come from the vocabulary lists (practiceWords), so an old Knicktest would ask them twice.
  const hasWords = !!practiceWords(earlier, 0);
  for (const { doc, where, sameModule } of earlier)
    for (const pg of doc.pages) {
      if (pg.type === 'test' || pg.type === 'lehrkraft') continue;
      for (const block of pg.blocks) {
        if (!BLOCK_TYPES[block.type]?.task || NOT_AGAIN.has(block.type) || (hasWords && block.type === 'foldtest') || !standsAlone(block)) continue;
        // "Not in the text" needs the text.
        if (!answersOf(block, doc.lang).answers.length || (block.type === 'truefalse' && /\|\s*NG\s*$/im.test(str(block.props.items)))) continue;
        const key = JSON.stringify([block.type, { ...block.props, tip: '', level: '', icon: '' }]);
        const last = found.get(key);
        if (last && last.where === where) continue;
        found.delete(key);
        found.set(key, { block, where, sameModule, minutes: taskMinutes(block, doc.sheet?.age ?? 2) });
      }
    }
  return [...found.values()];
}

/** A mix for about `minutes`: something of every lesson first, then more, never the same kind of the same lesson twice in a row if it can be helped. */
export function mixPractice(tasks: PracticeTask[], minutes: number, seed: number): PracticeTask[] {
  const random = seeded(`uebung-${seed}`);
  const byLesson = new Map<string, PracticeTask[]>();
  for (const t of shuffle(tasks, random)) byLesson.set(t.where, [...(byLesson.get(t.where) ?? []), t]);
  // One of each lesson, then the second of each …
  const queues = shuffle([...byLesson.values()], random);
  const turns: PracticeTask[] = [];
  for (let k = 0; turns.length < tasks.length; k++) for (const q of queues) if (q[k]) turns.push(q[k]);
  const taken: PracticeTask[] = [];
  let sum = 0;
  for (const t of turns) {
    if (taken.length && sum + t.minutes > minutes * 1.1) continue;
    taken.push(t);
    sum += t.minutes;
  }
  // The next one differs from the last as much as possible; of equal ones, the lesson and kind with most left first.
  const out: PracticeTask[] = [];
  while (taken.length) {
    const last = out.at(-1);
    const left = (f: (t: PracticeTask) => unknown, v: unknown) => taken.filter((t) => f(t) === v).length;
    const rank = (t: PracticeTask) =>
      (last?.where === t.where ? 100 : 0) + (last?.block.type === t.block.type ? 100 : 0) - left((x) => x.where, t.where) - left((x) => x.block.type, t.block.type);
    let best = 0;
    for (let i = 1; i < taken.length; i++) if (rank(taken[i]) < rank(taken[best])) best = i;
    out.push(...taken.splice(best, 1));
  }
  return out;
}

/** Words of earlier lessons for the Knicktest of a practice sheet: enough to be worth it, few enough for one go. */
const WORDS = { min: 4, max: 8 };

/** English: a Knicktest with words from the vocabulary lists of the lessons, or nothing when there are too few. */
export function practiceWords(earlier: EarlierLesson[], seed: number): Block | null {
  const words = vocabOf(earlier.map((e) => e.doc));
  if (words.length < WORDS.min) return null;
  return createBlock('foldtest', { rows: vocabTestRows(words, WORDS.max, 'de-en', seeded(`woerter-${seed}`)) });
}

/** The sheet: recall first (`recall`: lines of „Weißt du noch?“, '' leaves it out), the tasks, the words, then the Selbstkontrolle. */
export function practicePages(tasks: PracticeTask[], { lang, kicker, recall, words }: { lang: Lang; kicker: string; recall: string; words?: Block | null }): Page[] {
  const en = lang === 'en';
  return [
    {
      ...createPage(),
      title: en ? 'Mixed practice' : 'Gemischte Übung',
      kicker,
      type: 'uebung',
      form: 'allein',
      blocks: [...(recall ? [createBlock('warmup', warmupProps(lang, recall))] : []), ...copyBlocks(tasks.map((t) => t.block)), ...(words ? [words] : []), createBlock('control', en ? { title: CONTROL_EN } : undefined)],
    },
  ];
}

/** The „Weißt du noch?“ of a practice sheet: questions of the same lessons that its tasks do not ask already. `words`: the
 *  sheet has a Knicktest, which asks the vocabulary and shows its solutions. */
export function practiceRecall(earlier: EarlierLesson[], tasks: PracticeTask[], seed: number, lang: Lang, words = false): string {
  const asked = new Set(tasks.map((t) => slideText(str(t.block.props.prompt))));
  const free = recallQuestions(earlier, seed, RECALL_ITEMS + tasks.length, !words).filter((r) => !asked.has(r.q) && !ELSEWHERE.test(r.q));
  return warmupItems(free.slice(0, RECALL_ITEMS), lang);
}
