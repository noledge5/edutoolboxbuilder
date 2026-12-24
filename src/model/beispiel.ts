// Lösungsbeispiel: a task done step by step, beside it the same steps for the pupils, with fewer and fewer given (gaps,
// or only lines). Studying a worked example before practising helps beginners more than practising at once
// (Barbieri et al. 2023, mathematics: g = 0.48), and without a question to explain each step.
import { rows, str } from './text';
import type { BlockProps } from './types';

export interface ExampleRow {
  /** What the step is about ("Umrechnen"). */
  head: string;
  /** The step as done in the example. */
  done: string;
  /** The pupils' step with its gaps (`[[…]]` or `___`). */
  yours: string;
}

const hasGap = (s: string) => /\[\[|_{3,}/.test(s);

export function exampleRows(p: BlockProps): ExampleRow[] {
  const own = str(p.yours).split('\n').map((l) => l.trim());
  const linesOnly = str(p.fade) === 'linien';
  return rows(p.steps).map(([head = '', done = ''], k) => {
    const line = own[k] ?? '';
    if (!line || /^_{3,}$/.test(line)) return { head, done, yours: '___' };
    if (!linesOnly) return { head, done, yours: line };
    const plain = line.replace(/\[\[(.*?)\]\]/g, '$1').replace(/_{3,}/g, '…').trim();
    return { head, done, yours: plain ? `[[${plain}]]` : '___' };
  });
}

/** The props of a copy for a test: with „nur Linien“ the given parts of the pupils' steps would give the answer away. */
export const exampleTestCopy = (p: BlockProps): BlockProps =>
  str(p.fade) === 'linien'
    ? {
        yours: exampleRows(p)
          .map(() => '___')
          .join('\n'),
      }
    : {};

/** Whether a line of the pupils is nothing but one gap: then it is a writing line over the whole width. */
export const isWholeGap = (line: string) => /^(?:\[\[[^\]\n]*\]\]|_{3,})$/.test(line) && hasGap(line);
