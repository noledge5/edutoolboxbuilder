// Writing program code on the page: Tab and Enter as in a code editor (Python, four spaces).
const STEP = '    ';

export interface CodeEdit {
  text: string;
  start: number;
  end: number;
}

/** The text after Tab (indent, with Shift back) or Enter (a new line as far in as the one before, after ":" one step more). */
export function codeKey(text: string, start: number, end: number, key: 'Tab' | 'Enter' | (string & {}), shift = false): CodeEdit {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  if (key === 'Enter') {
    const before = text.slice(from, start);
    const indent = /^ */.exec(before)![0] + (/:\s*(#.*)?$/.test(before) ? STEP : '');
    const at = start + 1 + indent.length;
    return { text: `${text.slice(0, start)}\n${indent}${text.slice(end)}`, start: at, end: at };
  }
  if (!shift && !text.slice(start, end).includes('\n')) {
    const add = STEP.slice((start - from) % STEP.length);
    return { text: text.slice(0, start) + add + text.slice(end), start: start + add.length, end: start + add.length };
  }
  // Every chosen line one step in or out.
  const stop = end > start && text[end - 1] === '\n' ? end - 1 : end;
  const till = text.indexOf('\n', stop) < 0 ? text.length : text.indexOf('\n', stop);
  let first = 0;
  let all = 0;
  const moved = text
    .slice(from, till)
    .split('\n')
    .map((l, k) => {
      const next = shift ? l.replace(/^ {1,4}/, '') : l ? STEP + l : l;
      if (!k) first = next.length - l.length;
      all += next.length - l.length;
      return next;
    });
  return { text: text.slice(0, from) + moved.join('\n') + text.slice(till), start: Math.max(from, start + first), end: Math.max(from, end + all) };
}
