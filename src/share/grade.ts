// Digital tasks: each task block is cut into parts the student answers (slots), with the answers stored on the
// worksheet as the expected ones. The student view draws the slots, the teacher's evaluation grades them; a test
// copy for the students has the solutions taken out (`stripSolutions`). Pure, so it is tested without a browser.
import { warmupRows } from '../model/abruf';
import { exampleRows, exampleTestCopy } from '../model/beispiel';
import { labelsWithoutWords } from '../model/labels';
import { BLOCK_TYPES } from '../model/blockTypes';
import { jumble, statements } from '../model/language';
import { BOTH, crosswordAnswer, crosswordClues, crosswordTestCopy, orderTestCopy, printedSteps, sortCards, timelineEntries, timelineGaps, timelineTestCopy, timelineView } from '../model/moreTasks';
import { hasValues, tableCells } from '../model/tabelle';
import { choices, lines, matchNumbers, rows, segments, str } from '../model/text';
import type { Block } from '../model/types';
import { normalize } from './normalize';

export { normalize } from './normalize';

export type SlotKind =
  /** A word or phrase to type. */
  | 'text'
  /** One of `options` (radio buttons). */
  | 'choice'
  /** Several of `options` (check boxes); the answer is the chosen values joined by "|". */
  | 'multi'
  /** Parts put in order; the answer is the sentence. */
  | 'order'
  /** Free writing, not graded. */
  | 'free';

export interface Slot {
  key: string;
  kind: SlotKind;
  /** The expected answer ('' when there is none: then the slot is not graded). */
  expected: string;
  /** For choice and multi: the values with their labels. For order: the parts. */
  options?: { v: string; l: string }[];
  /** What the slot is about, for the list of frequent mistakes ("Glas A …", "2. Lücke"). */
  label: string;
}

/** Task blocks that can be answered on a device; others show as on the sheet (or "auf Papier"). */
export const DIGITAL_TASKS = new Set(['mc', 'gap', 'truefalse', 'match', 'table', 'open', 'jumble', 'transform', 'foldtest', 'picvocab', 'wordweb', 'syntax', 'mediation', 'writing', 'order', 'sort', 'timeline', 'profile', 'crossword', 'warmup', 'example']);

/** The middle of two circles (Sortieren as Venn): the value of the choice "beide". */
export const SORT_BOTH = 'b';

/** Sortieren with two circles: each term goes left, in the middle or right (one choice). */
const sortVenn = (p: Block['props']) => str(p.mode) === 'venn' && lines(p.groups).slice(0, 4).length === 2;

/**
 * Sortieren where a term may go under several groups: a table to tick, or a term in every column ("beide"). A test copy
 * has no groups at its terms, so it keeps the answer in `several`, and its slots stay the same.
 */
const sortSeveral = (p: Block['props']) =>
  str(p.several) ? str(p.several) === '1' : str(p.mode) === 'ankreuzen' || sortCards(lines(p.groups).slice(0, 4), p.items).some((c) => c.group === BOTH);

/** Gaps in a line: `[[answer]]`, or `___` without an answer. */
const gapsOf = (text: string) => segments(text).filter((s) => s.blank);

/** An answer to compare letter by letter: a word or two, a number. */
const isShort = (a: string) => !!a && a.length <= 30 && a.split(/\s+/).length <= 3;

/** All slots of a task block, in reading order. */
export function taskSlots(b: Block): Slot[] {
  const p = b.props;
  switch (b.type) {
    case 'gap': {
      return gapsOf(str(p.text)).map((g, i) => ({ key: `g${i}`, kind: 'text', expected: g.solution ?? '', label: `${i + 1}. Lücke` }));
    }
    case 'mc': {
      const cs = choices(p.options);
      const right = cs.flatMap((c, i) => (c.correct ? [String(i)] : []));
      const options = cs.map((c, i) => ({ v: String(i), l: c.text }));
      return [{ key: 'a', kind: right.length > 1 ? 'multi' : 'choice', expected: right.join('|'), options, label: str(p.prompt) || 'Ankreuzen' }];
    }
    case 'truefalse': {
      const keys = str(p.mode) !== 'tf' ? ['T', 'F', 'NG'] : ['T', 'F'];
      const labels: Record<string, string> = { T: 'richtig', F: 'falsch', NG: 'steht nicht im Text' };
      return statements(str(p.items)).map((s, i) => ({ key: `s${i}`, kind: 'choice', expected: s.answer, options: keys.map((k) => ({ v: k, l: labels[k] })), label: s.text }));
    }
    case 'match': {
      const left = lines(p.left);
      const sol = matchNumbers(p.solution);
      return lines(p.right).map((r, j) => ({
        key: `m${j}`,
        kind: 'choice',
        expected: sol[j] ? String(sol[j]) : '',
        options: left.map((l, i) => ({ v: String(i + 1), l })),
        label: r,
      }));
    }
    case 'table': {
      const cols = lines(p.cols);
      const cells = tableCells(p);
      return lines(p.rows).flatMap((r, k) => cells[k].flatMap((c, j) => (c.open ? [{ key: `t${k}-${j}`, kind: 'text' as const, expected: c.solution, label: `${r} · ${cols[j + 1]}` }] : [])));
    }
    case 'warmup':
      // Short answers count as right or wrong; for longer ones there is more than one way to say it.
      return warmupRows(p.items).map((r, i) => (isShort(r.a) ? { key: `q${i}`, kind: 'text', expected: r.a, label: r.q } : { key: `q${i}`, kind: 'free', expected: '', label: r.q }));
    case 'example':
      return exampleRows(p).flatMap((r, i) => gapsOf(r.yours).map((g, k) => ({ key: `e${i}-${k}`, kind: 'text' as const, expected: g.solution ?? '', label: r.head || `${i + 1}. Schritt` })));
    case 'open':
    case 'mediation':
      return [{ key: 'a', kind: 'free', expected: '', label: str(p.prompt) || BLOCK_TYPES[b.type].label }];
    case 'writing':
      return [{ key: 'a', kind: 'free', expected: '', label: str(p.prompt) || 'Schreibrahmen' }];
    case 'jumble':
      return lines(p.items).map((line, i) => {
        const j = jumble(line);
        return { key: `j${i}`, kind: 'order', expected: j.solution, options: j.parts.map((part, k) => ({ v: String(k), l: part })), label: j.solution || j.parts.join(' / ') };
      });
    case 'transform':
      return rows(p.items).map(([source = '', target = '', solution = ''], i) => ({ key: `x${i}`, kind: 'text', expected: solution, label: target ? `${source} → ${target}` : source }));
    case 'foldtest':
      return rows(p.rows).map(([given = '', wanted = ''], i) => ({ key: `f${i}`, kind: 'text', expected: wanted, label: given }));
    case 'picvocab':
      return rows(p.items).map(([, word = ''], i) => ({ key: `p${i}`, kind: 'text', expected: word, label: `${i + 1}. Bild` }));
    case 'wordweb':
      return rows(p.branches).flatMap(([head = '', words = ''], i) =>
        words
          .split(',')
          .map((w) => w.trim())
          .flatMap((w, k) => (gapsOf(w).length ? [{ key: `w${i}-${k}`, kind: 'text' as const, expected: gapsOf(w)[0].solution ?? '', label: head }] : [])),
      );
    case 'order': {
      // One number per printed step; the example keeps its number and is not asked.
      const steps = printedSteps(p, b.id + str(p.mix));
      const nums = steps.map((_, k) => String(k + 1)).filter((n) => !steps.some((s) => s.given && String(s.pos) === n));
      return steps.flatMap((s, k) => (s.given ? [] : [{ key: `o${k}`, kind: 'choice' as const, expected: s.pos ? String(s.pos) : '', options: nums.map((n) => ({ v: n, l: n })), label: s.text }]));
    }
    case 'sort': {
      const groups = lines(p.groups).slice(0, 4);
      const venn = sortVenn(p);
      const several = !venn && sortSeveral(p);
      const options = venn
        ? [
            { v: '0', l: groups[0] },
            { v: SORT_BOTH, l: 'beide' },
            { v: '1', l: groups[1] },
          ]
        : groups.map((g, k) => ({ v: String(k), l: g }));
      return sortCards(groups, p.items).map((c, i) => {
        const expected = c.group === BOTH ? (venn ? SORT_BOTH : groups.map((_, k) => String(k)).join('|')) : c.group >= 0 ? String(c.group) : '';
        return { key: `k${i}`, kind: several ? ('multi' as const) : ('choice' as const), expected, options, label: c.text };
      });
    }
    case 'timeline':
      return timelineGaps(timelineView(timelineEntries(p.items), str(p.mode), '').entries).map((g, i) => ({ key: `l${i}`, kind: 'text', expected: g.solution, label: g.about || `${i + 1}. Lücke` }));
    case 'profile': {
      let n = 0;
      return rows(p.rows).flatMap(([label = '', ...rest], k): Slot[] => {
        const value = rest.join(' | ').trim();
        if (!value) return [{ key: `r${k}`, kind: 'free', expected: '', label }];
        return gapsOf(value).map((g) => ({ key: `p${n++}`, kind: 'text', expected: g.solution ?? '', label }));
      });
    }
    case 'crossword':
      return crosswordClues(p).map((c) => ({ key: `c${c.index}`, kind: 'text', expected: c.answer ? crosswordAnswer(c.answer) : '', label: `${c.num} ${c.down ? 'senkrecht' : 'waagerecht'}: ${c.clue}` }));
    case 'syntax': {
      const cols = lines(p.cols);
      return rows(p.rows).flatMap((cells, i) =>
        cells.flatMap((c, k) =>
          c === '' || gapsOf(c).length ? [{ key: `y${i}-${k}`, kind: 'text' as const, expected: gapsOf(c)[0]?.solution ?? '', label: `${i + 1}. Satz · ${cols[k] ?? ''}` }] : [],
        ),
      );
    }
    default:
      return [];
  }
}

/** Whether an answer is right; null when the slot is not graded (free writing, no expected answer). */
export function isRight(slot: Slot, given: string | undefined): boolean | null {
  if (slot.kind === 'free' || !slot.expected) return null;
  const g = given ?? '';
  if (slot.kind === 'multi') {
    const want = slot.expected.split('|').sort().join('|');
    return g.split('|').filter(Boolean).sort().join('|') === want;
  }
  if (slot.kind === 'choice') return g === slot.expected;
  // Typed or ordered: alternatives in the solution as "a / b" count each.
  const alts = slot.kind === 'text' ? slot.expected.split(/\s+\/\s+/) : [slot.expected];
  return alts.some((a) => normalize(a) === normalize(g));
}

/** Choices for typed slots: the slots that get a list to choose from, and the words in it. */
export interface WordBank {
  slots: string[];
  words: string[];
}

/** At least this many words in a list, padded from the other tasks when a task has fewer answers. */
const BANK_MIN = 3;

/**
 * Word banks for the typed slots of the tasks handed out, so students choose instead of typing (a typo or another
 * word would count as wrong). Each list holds the answers of its task (an alternative "a / b" by its first form),
 * without twins and sorted, so the order gives nothing away; a task with few answers takes more from the others.
 * Computed from the blocks with solutions; a task with fewer than two words to choose from stays typed.
 */
export function wordBanks(blocks: Block[]): Record<string, WordBank> {
  const typed = blocks.map((b) => ({ b, slots: taskSlots(b).filter((s) => s.kind === 'text' && s.expected.trim()) }));
  const first = (s: Slot) => s.expected.split(/\s+\/\s+/)[0].trim();
  const add = (into: string[], w: string) => {
    if (w && !into.some((x) => normalize(x) === normalize(w))) into.push(w);
  };
  const out: Record<string, WordBank> = {};
  for (const { b, slots } of typed) {
    if (!slots.length) continue;
    const words: string[] = [];
    for (const s of slots) add(words, first(s));
    // Padding: same kind of task first, then any other, in the order of the handout.
    const others = [...typed.filter((t) => t.b !== b && t.b.type === b.type), ...typed.filter((t) => t.b.type !== b.type)];
    for (const t of others) for (const s of t.slots) if (words.length < BANK_MIN) add(words, first(s));
    if (words.length < 2) continue;
    out[b.id] = { slots: slots.map((s) => s.key), words: words.sort((x, y) => x.localeCompare(y, 'de')) };
  }
  return out;
}

export type Answers = Record<string, string>;

export interface TaskGrade {
  /** Graded slots answered right, and all graded slots. */
  right: number;
  total: number;
  slots: { key: string; ok: boolean | null; given: string }[];
}

export function gradeTask(b: Block, answers: Answers = {}): TaskGrade {
  const slots = taskSlots(b).map((s) => ({ key: s.key, ok: isRight(s, answers[s.key]), given: answers[s.key] ?? '' }));
  const graded = slots.filter((s) => s.ok !== null);
  return { right: graded.filter((s) => s.ok).length, total: graded.length, slots };
}

/** How an answer reads for the teacher: the labels of chosen options, else the text. */
export function answerText(slot: Slot, given: string): string {
  if (!given) return '';
  if (slot.kind === 'choice' || slot.kind === 'multi') {
    return given
      .split('|')
      .map((v) => slot.options?.find((o) => o.v === v)?.l ?? v)
      .join(', ');
  }
  return given;
}

/** The expected answer as the teacher reads it. */
export const expectedText = (slot: Slot) => answerText(slot, slot.expected);

// — The copy for a test: the structure stays, the solutions go —

const noGapAnswers = (s: string) => s.replace(/\[\[[^\]\n]*\]\]/g, '[[]]');

/** A block without its solutions (for a test the students cannot look them up in the page source). */
export function stripSolutions(b: Block): Block {
  const p = { ...b.props };
  const set = (key: string, v: string) => (p[key] = v);
  switch (b.type) {
    case 'gap':
      set('text', noGapAnswers(str(p.text)));
      break;
    case 'mc':
      set(
        'options',
        choices(p.options)
          .map((c) => c.text)
          .join('\n'),
      );
      break;
    case 'truefalse':
      set(
        'items',
        statements(str(p.items))
          .map((s) => s.text)
          .join('\n'),
      );
      break;
    case 'warmup':
      set(
        'items',
        warmupRows(p.items)
          .map((r) => `${r.q} | | ${r.where}`)
          .join('\n'),
      );
      break;
    case 'example':
      Object.assign(p, exampleTestCopy(p));
      break;
    case 'table':
      set('solution', hasValues(p) ? noGapAnswers(str(p.solution)) : '');
      break;
    case 'match':
    case 'open':
    case 'mediation':
      set('solution', '');
      break;
    case 'jumble':
      // The parts in their printed order, without the sentence.
      set(
        'items',
        lines(p.items)
          .map((l) => jumble(l).parts.join(' / '))
          .join('\n'),
      );
      break;
    case 'transform':
      set(
        'items',
        rows(p.items)
          .map(([a = '', b2 = '']) => `${a} | ${b2}`)
          .join('\n'),
      );
      break;
    case 'foldtest':
      set(
        'rows',
        rows(p.rows)
          .map(([a = '']) => a)
          .join('\n'),
      );
      break;
    case 'picvocab':
      set(
        'items',
        rows(p.items)
          .map(([e = '']) => `${e} |`)
          .join('\n'),
      );
      break;
    case 'wordweb':
      set('branches', noGapAnswers(str(p.branches)));
      break;
    case 'listening':
      set('transcript', '');
      break;
    case 'order':
      // The steps in their printed order, so the page source does not give the right one away.
      Object.assign(p, orderTestCopy(p, b.id + str(p.mix)));
      break;
    case 'sort':
      // The terms without their groups; whether one may go under several stays.
      set('several', sortVenn(p) ? '' : sortSeveral(p) ? '1' : '0');
      set(
        'items',
        rows(p.items)
          .map(([t = '']) => t)
          .join('\n'),
      );
      break;
    case 'timeline':
      // The gaps of the mode written in, so the general rule below takes their words out.
      Object.assign(p, timelineTestCopy(p));
      break;
    case 'crossword':
      // The numbered clues and the length of each word, no words (the grid is not drawn on the device).
      Object.assign(p, crosswordTestCopy(p));
      break;
    case 'errors':
      // Finding the mistakes is the task: neither the wrong words nor the corrections.
      set('fixes', '');
      break;
    case 'wordsearch':
      if (str(p.list) === 'ohne') set('words', '');
      break;
    case 'image':
      // Labels to fill in: the pins stay, the words go.
      if (str(p.labelStyle) === 'luecken') set('labels', labelsWithoutWords(p.labels));
      break;
  }
  // Gaps with answers anywhere else too (Merksatz, Formentabelle, Wortnetz, Satzbaustellen, Rollenkarten …).
  for (const [k, v] of Object.entries(p)) if (typeof v === 'string' && v.includes('[[')) p[k] = noGapAnswers(v);
  return { ...b, props: p };
}
