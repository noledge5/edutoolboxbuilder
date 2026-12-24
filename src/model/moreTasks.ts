// Contents of the task blocks Reihenfolge, Fehlertext, Zeitstrahl and Sortieren: what the sheet prints and what the
// solution shows. Pure, so it is tested without a browser.
import { seeded, shuffle } from './language';
import { crossword, puzzleWord, wordSearch, type SearchLevel, type WordSearch } from './puzzles';
import { lines, num, rows, segments, str } from './text';
import type { BlockProps, PropValue } from './types';

export interface OrderStep {
  text: string;
  /** The step's place in the right order (1-based). */
  pos: number;
}

/** The lines of a Reihenfolge; those of a program (`code`) keep their indentation, a tab counts as four spaces. */
export function stepLines(p: BlockProps): string[] {
  if (str(p.code) !== '1') return lines(p.items);
  const all = str(p.items)
    .split('\n')
    .map((l) => l.replace(/\t/g, '    ').trimEnd())
    .filter(Boolean);
  const indent = Math.min(...all.map((l) => l.length - l.trimStart().length));
  return all.map((l) => l.slice(indent));
}

/** The steps of a Reihenfolge as printed: shuffled with a seed, never in the right order (from two steps on). */
export function orderSteps(p: BlockProps, seed: string): OrderStep[] {
  const steps = stepLines(p).map((text, i) => ({ text, pos: i + 1 }));
  if (steps.length < 2) return steps;
  for (let t = 0; t < 12; t++) {
    const s = shuffle(steps, seeded(`reihenfolge:${seed}:${t}`));
    if (s.some((step, i) => step.pos !== i + 1)) return s;
  }
  return [...steps.slice(1), steps[0]];
}

export interface PrintedStep {
  text: string;
  /** The place in the right order (1-based); null in a test copy, where only the example keeps its number. */
  pos: number | null;
  /** The example: its number is printed (Erster Schritt „Als Beispiel“). */
  given: boolean;
}

/**
 * The steps of a Reihenfolge in the order the sheet prints them. A test copy for the students (`orderTestCopy`) keeps
 * them in that order without the right one: `printed` is set, `given` holds the printed place of the example.
 */
export function printedSteps(p: BlockProps, seed: string): PrintedStep[] {
  if (str(p.printed) === '1') {
    const at = str(p.given) === '' ? -1 : num(p.given, -1);
    return stepLines(p).map((text, k) => ({ text, pos: k === at ? 1 : null, given: k === at }));
  }
  const example = str(p.first) === '1';
  return orderSteps(p, seed).map((s) => ({ text: s.text, pos: s.pos, given: example && s.pos === 1 }));
}

/** A Reihenfolge for a test copy: the steps as printed, the right order taken out. */
export function orderTestCopy(p: BlockProps, seed: string): BlockProps {
  const steps = printedSteps(p, seed);
  const at = steps.findIndex((s) => s.given);
  return { ...p, items: steps.map((s) => s.text).join('\n'), printed: '1', given: at < 0 ? '' : String(at), first: '' };
}

export interface ErrorFix {
  wrong: string;
  right: string;
}

/** The mistakes of a Fehlertext: "falsch | richtig", in the order they come in the text. */
export const errorFixes = (x: PropValue | undefined): ErrorFix[] =>
  rows(x)
    .map(([wrong = '', right = '']) => ({ wrong, right }))
    .filter((f) => f.wrong);

export type ErrorPart = { text: string; fix?: undefined } | { text: string; fix: ErrorFix; n: number };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The text of a Fehlertext cut at its mistakes: each wrong word (a whole word, after the one before) becomes a part
 * with its correction. `missing` lists the wrong words not found in the text (the editor warns).
 */
export function errorParts(text: string, fixes: ErrorFix[]): { parts: ErrorPart[]; missing: string[] } {
  const parts: ErrorPart[] = [];
  const missing: string[] = [];
  let at = 0;
  fixes.forEach((fix, n) => {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escape(fix.wrong)}(?![\\p{L}\\p{N}])`, 'gu');
    re.lastIndex = at;
    const m = re.exec(text);
    if (!m) {
      missing.push(fix.wrong);
      return;
    }
    if (m.index > at) parts.push({ text: text.slice(at, m.index) });
    parts.push({ text: m[0], fix, n });
    at = m.index + m[0].length;
  });
  if (at < text.length) parts.push({ text: text.slice(at) });
  return { parts, missing };
}

export interface TimelineEntry {
  time: string;
  event: string;
}

/** Entries of a Zeitstrahl: "Zeit | Ereignis". */
export const timelineEntries = (x: PropValue | undefined): TimelineEntry[] =>
  rows(x)
    .map(([time = '', ...rest]) => ({ time, event: rest.join(' | ').trim() }))
    .filter((e) => e.time || e.event);

const asGap = (s: string) => (!s || s.includes('[[') || s.includes('___') ? s : `[[${s}]]`);

/** The Zeitstrahl as printed: in mode "ereignisse" the events, in mode "zeiten" the times become gaps (unless an
 *  entry has its own). The words of the gaps of mode "ereignisse" go into a word bank, shuffled. */
export function timelineView(entries: TimelineEntry[], mode: string, seed: string): { entries: TimelineEntry[]; bank: string[] } {
  if (mode === 'ereignisse')
    return {
      entries: entries.map((e) => ({ ...e, event: asGap(e.event) })),
      bank: shuffle(
        entries.flatMap((e) => segments(asGap(e.event)).flatMap((s) => (s.blank && s.solution?.trim() ? [s.solution.trim()] : []))),
        seeded(`zeitstrahl:${seed}`),
      ),
    };
  if (mode === 'zeiten') return { entries: entries.map((e) => ({ ...e, time: asGap(e.time) })), bank: [] };
  return { entries, bank: [] };
}

/** The gaps of a Zeitstrahl in reading order (per entry its time, then its event), with what each is about. */
export function timelineGaps(entries: TimelineEntry[]): { solution: string; about: string }[] {
  const plain = (s: string) => s.replace(/\[\[([^\]\n]*)\]\]/g, '$1').replace(/_{3,}/g, '…').trim();
  return entries.flatMap((e) => [
    ...segments(e.time)
      .filter((s) => s.blank)
      .map((s) => ({ solution: s.solution ?? '', about: plain(e.event) })),
    ...segments(e.event)
      .filter((s) => s.blank)
      .map((s) => ({ solution: s.solution ?? '', about: plain(e.time) })),
  ]);
}

/** A Zeitstrahl for a test copy: the gaps of its mode written into the entries (their words go with the solutions). */
export function timelineTestCopy(p: BlockProps): BlockProps {
  const view = timelineView(timelineEntries(p.items), str(p.mode), '');
  return { ...p, items: view.entries.map((e) => `${e.time} | ${e.event}`).join('\n') };
}

export interface CrosswordClue {
  /** Number of the word in the teacher's list (0-based). */
  index: number;
  num: number;
  down: boolean;
  /** Boxes of the word. */
  len: number;
  clue: string;
  /** The answer as the teacher wrote it; '' in a test copy. */
  answer: string;
}

/** The clues of a Kreuzworträtsel as numbered in its grid (across first), from its words or from a test copy. */
export function crosswordClues(p: BlockProps): CrosswordClue[] {
  if (str(p.clues).trim())
    return rows(p.clues).map(([index = '', n = '', dir = '', len = '', ...clue]) => ({ index: num(index, 0), num: num(n, 0), down: dir === 'd', len: num(len, 0), clue: clue.join(' | '), answer: '' }));
  const words = rows(p.words).map(([answer = '', ...clue]) => ({ answer, clue: clue.join(' | ') }));
  return crossword(words, str(p.mix)).entries.map((e) => ({ index: e.index, num: e.num, down: e.down, len: e.word.length, clue: e.clue, answer: words[e.index].answer }));
}

/** A Kreuzworträtsel for a test copy: the numbered clues and the length of each word, no words. */
export function crosswordTestCopy(p: BlockProps): BlockProps {
  const clues = crosswordClues(p).map((c) => `${c.index} | ${c.num} | ${c.down ? 'd' : 'a'} | ${c.len} | ${c.clue}`);
  return { ...p, words: '', clues: clues.join('\n') };
}

/** The answer of a crossword word as graded: as written, or as it stands in the boxes ("Straße" or "Strasse"). */
export function crosswordAnswer(answer: string): string {
  const boxes = puzzleWord(answer).toLowerCase();
  const typed = answer.trim();
  return boxes && boxes !== typed.toLowerCase() ? `${typed} / ${boxes}` : typed;
}

/** Group of a card: its index, BOTH for the overlap of a Venn diagram, NONE when the line names no group. */
export const BOTH = -1;
export const NONE = -2;

export interface SortCard {
  text: string;
  group: number;
}

const BOTH_WORDS = /^(beide|beides|both|1\s*\+\s*2|a\s*\+\s*b)$/i;

/** Cards of a Sortieren task: "Begriff | Gruppe", the group by its name or number (1, 2 …); "beide" for the middle
 *  of a Venn diagram. */
export function sortCards(groups: string[], x: PropValue | undefined): SortCard[] {
  return rows(x)
    .filter(([text]) => text)
    .map(([text, g = '']) => {
      const n = Number(g);
      const byName = groups.findIndex((name) => name.trim().toLowerCase() === g.trim().toLowerCase());
      const group = BOTH_WORDS.test(g.trim()) ? BOTH : Number.isInteger(n) && n >= 1 && n <= groups.length ? n - 1 : g && byName >= 0 ? byName : NONE;
      return { text, group };
    });
}

/** The cards in the order of the word bank: shuffled with a seed. */
export const sortBank = (cards: SortCard[], seed: string): SortCard[] => shuffle(cards, seeded(`sortieren:${seed}`));

/** Size of a Wortgitter: 6 to 16 squares a side, 12 when not set. */
export const searchSize = (p: BlockProps) => Math.min(16, Math.max(6, num(p.size, 12)));

/** The Wortgitter of a block as the sheet prints it; `seed` is the block's (its id and Gruppe B). */
export function blockWordSearch(p: BlockProps, seed: string): WordSearch {
  const level = (['leicht', 'mittel', 'schwer'].includes(str(p.dirs)) ? str(p.dirs) : 'mittel') as SearchLevel;
  return wordSearch(lines(p.words), searchSize(p), level, seed);
}

/** The words a Wortgitter really hides, each once, in the order of the list. */
export function hiddenWords(p: BlockProps, seed: string): string[] {
  const words = lines(p.words);
  return blockWordSearch(p, seed)
    .words.map((w) => w.index)
    .sort((a, b) => a - b)
    .map((i) => words[i]);
}
