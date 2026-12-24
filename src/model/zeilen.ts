// A line of a list field added or taken out while writing right on the page (Enter, or a line left empty). What stands
// beside the lines moves with them: the solutions of a table, the pairs of a matching task, the pictures of a word list.
import { matchNumbers, str } from './text';
import type { Block, BlockProps } from './types';

/** What a new line holds until something is written there; left like that it goes away again. */
export const NEW_LINE = '…';

/** Fields whose lines belong to those of another field, or are named by their number: no line in between. */
const FIXED = new Set(['example:steps', 'image:labels', 'sort:groups', 'crossword:words']);

/** Fields with one line for each line of another one: the pictures of a word list and the words to search them with. */
const BESIDE: Record<string, string[]> = { 'vocab:rows': ['pics', 'picwords'], 'picvocab:items': ['pics'] };

/** Those fields once line `at` is new or gone; what holds nothing stays empty. */
function besideOf(b: Block, key: string, at: number, add: boolean): BlockProps {
  const out: BlockProps = {};
  for (const f of BESIDE[`${b.type}:${key}`] ?? []) {
    const all = str(b.props[f]).split('\n');
    if (at >= all.length || all.every((x) => !x.trim())) continue;
    all.splice(at, add ? 0 : 1, ...(add ? [''] : []));
    out[f] = all.join('\n');
  }
  return out;
}

/** Position in the text of the `line`-th line that is not empty, or -1. */
function rawLine(all: string[], line: number): number {
  for (let k = 0, n = -1; k < all.length; k++) if (all[k].trim() && ++n === line) return k;
  return -1;
}

/** A cell put into (`add`) or taken out of every row of a table's solution. */
const cells = (solution: string, at: number, add: boolean) =>
  solution
    .split('\n')
    .map((row) => {
      if (!row.trim()) return row;
      const c = row.split('|').map((x) => x.trim());
      while (c.length < at) c.push('');
      if (add) c.splice(at, 0, '');
      else c.splice(at, 1);
      while (c.length > 1 && !c[c.length - 1]) c.pop();
      return c.join(' | ');
    })
    .join('\n');

/** The solution of a table or matching task once line `at` of `key` is new (`add`) or gone. */
function solutionOf(b: Block, key: string, at: number, add: boolean): BlockProps {
  const solution = str(b.props.solution);
  if (!solution.trim()) return {};
  let next = solution;
  if (b.type === 'table' && key === 'rows') {
    const all = solution.split('\n');
    if (at < all.length) all.splice(at, add ? 0 : 1, ...(add ? [''] : []));
    next = all.join('\n');
  } else if (b.type === 'table' && key === 'cols') {
    // The first column holds the row labels.
    if (at > 0) next = cells(solution, at - 1, add);
  } else if (b.type === 'match') {
    const nums = matchNumbers(solution);
    // 0: this right-hand item has no partner yet.
    if (key === 'left') next = nums.map((n) => (add ? (n > at ? n + 1 : n) : n === at + 1 ? 0 : n > at + 1 ? n - 1 : n)).join(', ');
    else if (key === 'right' && at < nums.length) next = (add ? [...nums.slice(0, at), 0, ...nums.slice(at)] : nums.filter((_, k) => k !== at)).join(', ');
  }
  return next === solution ? {} : { solution: next };
}

/** The props with a new line after line `line` of `key`, or null where no line can be added. */
export function addLine(b: Block, key: string, line: number): BlockProps | null {
  if (FIXED.has(`${b.type}:${key}`)) return null;
  const all = str(b.props[key]).split('\n');
  const i = rawLine(all, line);
  if (i < 0) return null;
  all.splice(i + 1, 0, NEW_LINE);
  return { [key]: all.join('\n'), ...solutionOf(b, key, line + 1, true), ...besideOf(b, key, line + 1, true) };
}

/** The props without line `line` of `key`. */
export function removeLine(b: Block, key: string, line: number): BlockProps {
  const all = str(b.props[key]).split('\n');
  const i = rawLine(all, line);
  if (i < 0) return {};
  all.splice(i, 1);
  return { [key]: all.join('\n'), ...solutionOf(b, key, line, false), ...besideOf(b, key, line, false) };
}
