// Bold, marked and gap words by a press instead of typing ** ** , {{ }} and [[ ]]: which texts of a block print them,
// and what a press does to the chosen words.
import { hasValues } from './tabelle';
import type { Block } from './types';

export type Mark = 'bold' | 'mark' | 'gap';

const SIGNS: Record<Mark, [string, string]> = { bold: ['**', '**'], mark: ['{{', '}}'], gap: ['[[', ']]'] };

/** Texts that print no bold words, or that are taken apart or compared as they stand (puzzle words, solutions). */
const PLAIN = new Set([
  'chart:title', 'code:code', 'open:solution', 'mediation:solution', 'image:caption', 'image:labels.0', 'sort:groups', 'sort:items.0', 'timeline:items.0', 'timeline:items.1', 'wordsearch:words',
  'warmup:items.1', 'warmup:items.2', 'vocab:rows.0', 'vocab:rows.1', 'vocab:rows.2', 'forms:cols', 'transform:items.1', 'transform:items.2', 'listening:track', 'reading:glossary.0', 'crossword:words.0',
  'wordbank:words', 'foldtest:rows.0', 'foldtest:rows.1', 'picvocab:items.1', 'jumble:items', 'match:left', 'match:right', 'wordweb:center', 'wordweb:branches.0', 'wordweb:branches.1',
]);
/** Texts whose words can be gaps with their solution. */
const GAPS = new Set([
  'gap:text', 'merksatz:text', 'timeline:items.0', 'timeline:items.1', 'wordweb:branches.1', 'profile:rows.1', 'rolecards:textA', 'rolecards:textB',
  ...['forms', 'syntax'].flatMap((t) => [0, 1, 2, 3, 4].map((k) => `${t}:rows.${k}`)),
]);

/** What the words of a text on the sheet can be. */
export function marksOf(b: Block, key: string, cell?: number): Mark[] {
  if (b.type === 'table' && key === 'solution') return hasValues(b.props) ? ['bold', 'mark', 'gap'] : [];
  const name = `${b.type}:${key}${cell === undefined ? '' : `.${cell}`}`;
  return [...(PLAIN.has(name) ? [] : (['bold', 'mark'] as const)), ...(GAPS.has(name) ? (['gap'] as const) : [])];
}

export interface Marked {
  text: string;
  start: number;
  end: number;
}

const LETTER = /[\p{L}\p{N}₀-₉⁰-⁹'’-]/u;
const without = (s: string, [open, close]: [string, string]) => s.replaceAll(open, '').replaceAll(close, '');

/** The gap around a place, with its signs, or null. */
function gapAround(text: string, a: number, b: number): [number, number] | null {
  for (const m of text.matchAll(/\[\[[^\]\n]*\]\]/g)) if (m.index <= a && b <= m.index + m[0].length) return [m.index, m.index + m[0].length];
  return null;
}

/** The chosen words (without a choice: the word at the cursor) become `mark`, or stop being it; the choice stays on them. */
export function toggleMark(text: string, start: number, end: number, mark: Mark): Marked {
  let [a, b] = [start, end];
  if (a === b) {
    while (a > 0 && LETTER.test(text[a - 1])) a--;
    while (b < text.length && LETTER.test(text[b])) b++;
  }
  while (a < b && /\s/.test(text[a])) a++;
  while (b > a && /\s/.test(text[b - 1])) b--;
  const same = { text, start, end };
  if (a >= b) return same;
  const signs = SIGNS[mark];
  const [open, close] = signs;
  const put = (from: number, to: number, words: string, lead = 0, trail = 0): Marked => ({ text: text.slice(0, from) + words + text.slice(to), start: from + lead, end: from + words.length - trail });
  const gap = gapAround(text, a, b);
  // The words of a gap are its solution, printed plain.
  if (gap) return mark === 'gap' ? put(gap[0], gap[1], without(text.slice(...gap), signs)) : same;
  const words = text.slice(a, b);
  if (words.length > open.length + close.length && words.startsWith(open) && words.endsWith(close)) return put(a, b, without(words, signs));
  if (text.slice(a - open.length, a) === open && text.slice(b, b + close.length) === close) return put(a - open.length, b + close.length, words);
  // Half of something that is marked already: the signs would not match any more.
  const count = (s: string) => words.split(s).length - 1;
  if (count('**') % 2 || count('{{') !== count('}}') || count('[[') !== count(']]')) return same;
  const plain = mark === 'gap' ? Object.values(SIGNS).reduce(without, words) : without(words, signs);
  const wrap = (s: string) => s.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, x: string, y: string, z: string) => (/[\p{L}\p{N}]/u.test(y) ? x + open + y + close + z : x + y + z));
  const out = plain
    .split('\n')
    // Bold words stand beside a gap, not around it.
    .map((l) => (mark === 'gap' ? wrap(l) : l.split(/(\[\[[^\]\n]*\]\]|_{3,})/).map((s, k) => (k % 2 ? s : wrap(s))).join('')))
    .join('\n');
  const single = out === open + plain + close;
  return put(a, b, out, single ? open.length : 0, single ? close.length : 0);
}
