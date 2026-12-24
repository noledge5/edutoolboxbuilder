// Selbstkontrolle: the solutions of the tasks on the same sheet (front and back), read from the tasks themselves, so
// they are right even after a change. Printed upside down with the task numbers, or as mixed words to cross out.
// Feedback that says what is right helps most (Wisniewski, Zierer & Hattie 2020: d = 0.48 on average).
import { expectedText, taskSlots } from '../share/grade';
import { errorFixes, hiddenWords, printedSteps } from './moreTasks';
import { warmupRows } from './abruf';
import { frontOf, taskNumbers, taskStart } from './ops';
import { lines, richParts, segments, str } from './text';
import type { Block, Doc } from './types';
import { seeded, shuffle } from './zufall';

export interface ControlEntry {
  /** Number of the task on the sheet; 0 is the Merksatz with its gaps, which has none. */
  num: number;
  /** Its answers in reading order; empty when there is nothing to check (a drawing, a long text, no solution). */
  answers: string[];
  /** Short words only: they can be mixed. */
  words: boolean;
}

/** Longer solutions of open questions do not fit on the strip. */
const LONGEST = 160;

const plain = (s: string) =>
  richParts(s.replace(/\[\[(.*?)\]\]/g, '$1'))
    .map((p) => p.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
/** One after the other in a line: a full stop at the end would stand before the next sign. */
export const controlLine = (answers: string[]) => {
  const list = answers.map((a) => (/[^.]\.$/.test(a) ? a.slice(0, -1) : a).replace(/ – /g, '\u00a0–\u00a0'));
  return list.join(list.some((a) => /[,:;]/.test(a)) || answers.some((a) => a.split(' ').length > 3) ? '; ' : ', ');
};
const isWord = (a: string) => a.length <= 24 && a.split(' ').length <= 3;

/** The answers of one task, short enough to print, and whether they are single words. */
export function answersOf(b: Block, lang: Doc['lang']): { answers: string[]; words: boolean } {
  const p = b.props;
  const as = (list: string[], words?: boolean) => {
    const answers = list.map(plain).filter(Boolean);
    return { answers, words: words ?? (answers.length > 0 && answers.every(isWord)) };
  };
  switch (b.type) {
    case 'open':
    case 'mediation': {
      const sol = plain(str(p.solution));
      return as(sol && sol.length <= LONGEST ? [sol] : []);
    }
    case 'warmup':
      return as(warmupRows(p.items).map((r) => r.a));
    case 'truefalse': {
      const text: Record<string, string> = lang === 'en' ? { T: 'true', F: 'false', NG: 'not in the text' } : { T: 'richtig', F: 'falsch', NG: 'steht nicht im Text' };
      return as(taskSlots(b).map((s) => text[s.expected] ?? '–'), false);
    }
    case 'match': {
      const left = lines(p.left);
      const right = taskSlots(b);
      return as(left.flatMap((l, i) => right.filter((r) => r.expected === String(i + 1)).map((r) => `${l} – ${r.label}`)), false);
    }
    case 'order':
      return as(printedSteps(p, b.id + str(p.mix)).map((s) => (s.pos ? String(s.pos) : '')), false);
    case 'sort': {
      const groups = new Map<string, string[]>();
      for (const s of taskSlots(b)) {
        const g = expectedText(s);
        if (g) groups.set(g, [...(groups.get(g) ?? []), s.label]);
      }
      return as([...groups].map(([g, terms]) => `${g}: ${terms.join(', ')}`), false);
    }
    case 'errors':
      return as(errorFixes(p.fixes).map((f) => f.right));
    case 'wordsearch':
      // The words are printed beside the grid unless it is left out: then there is something to check.
      return as(str(p.list) === 'ohne' ? hiddenWords(p, b.id + str(p.mix)) : []);
    default:
      return as(taskSlots(b).filter((s) => s.kind !== 'free').map(expectedText));
  }
}

/** The tasks on the sheet that begins at page `front` (front and back) with their answers. */
function sheetEntries(doc: Doc, front: number): ControlEntry[] {
  const out: ControlEntry[] = [];
  for (let p = front; p < doc.pages.length && (p === front || doc.pages[p].back); p++) {
    const nums = taskNumbers(doc.pages[p], taskStart(doc.pages, p));
    doc.pages[p].blocks.forEach((b, i) => {
      // A Knicktest shows its own solutions behind the fold.
      if (b.type === 'foldtest' && str(b.props.mode) !== 'test') return;
      if (nums[i]) out.push({ num: nums[i], ...answersOf(b, doc.lang) });
      else if (b.type === 'merksatz') {
        const answers = segments(str(b.props.text)).flatMap((s) => (s.solution ? [plain(s.solution)] : []));
        if (answers.length) out.push({ num: 0, answers, words: answers.every(isWord) });
      }
    });
  }
  return out;
}

/**
 * The tasks a Selbstkontrolle (block `id`) belongs to, with their answers: those on its own sheet, or, when it slid
 * alone onto a new one, those of the sheet before.
 */
export function controlEntries(doc: Doc, id: string): ControlEntry[] {
  const at = doc.pages.findIndex((pg) => pg.blocks.some((b) => b.id === id));
  if (at < 0) return [];
  const front = frontOf(doc.pages, at) ?? at;
  const own = sheetEntries(doc, front);
  if (own.length || !front || doc.pages[front - 1].type === 'lehrkraft') return own;
  return sheetEntries(doc, frontOf(doc.pages, front - 1) ?? front - 1);
}

export interface ControlWords {
  /** The answers mixed, with the extra words; one used twice shows how often. */
  words: string[];
  /** Words that fit nowhere. */
  left: number;
  /** Tasks whose answers are no words to mix. */
  missing: number[];
}

export function controlWords(doc: Doc, block: Block): ControlWords {
  const entries = controlEntries(doc, block.id);
  const count = new Map<string, number>();
  // An answer with alternatives ("a / b") counts by its first form.
  for (const e of entries) if (e.words) for (const a of e.answers) count.set(a.split(/\s+\/\s+/)[0], (count.get(a.split(/\s+\/\s+/)[0]) ?? 0) + 1);
  const taken = new Set([...count.keys()].map((w) => w.toLowerCase()));
  const extra = lines(block.props.extra).filter((w) => !taken.has(w.toLowerCase()));
  // Sorted before shuffling, so the order says nothing about the tasks.
  const all = [...[...count].map(([w, n]) => (n > 1 ? `${w} (${n}×)` : w)), ...extra].sort((a, b) => a.localeCompare(b, 'de'));
  return { words: shuffle(all, seeded(block.id)), left: extra.length, missing: entries.filter((e) => e.num && !e.words).map((e) => e.num) };
}
