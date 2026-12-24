// The right answers of tasks with circles to tick, marked with a click on the circle (sheet/inlineEdit.tsx, Tick) or
// kept while the text beside it is written.
import { choices, setPart, str } from './text';
import { statements } from './language';
import type { Block, BlockProps } from './types';

const isStar = (b: Block, key: string) => b.type === 'mc' && key === 'options';

/** The props once the circle of line `line` (with several circles: the one for `answer`) was clicked; again takes it back. */
export function markAnswer(b: Block, key: string, line: number, answer = ''): BlockProps {
  const text = str(b.props[key]);
  if (isStar(b, key)) {
    const c = choices(text)[line];
    return c ? { [key]: setPart(text, line, c.correct ? c.text : `*${c.text}`) } : {};
  }
  if (b.type === 'truefalse' && key === 'items') {
    const s = statements(text)[line];
    return s ? { [key]: setPart(text, line, s.answer === answer ? '' : answer, 1) } : {};
  }
  return {};
}

/** A line as it is stored: the page shows an answer without the star that marks it as right, so writing keeps it. */
export const withStar = (b: Block, key: string, line: number, value: string): string =>
  isStar(b, key) && value.trim() && !value.startsWith('*') && choices(str(b.props[key]))[line]?.correct ? `*${value}` : value;
