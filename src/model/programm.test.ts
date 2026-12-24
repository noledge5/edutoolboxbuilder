import { describe, expect, it } from 'vitest';
import { codeKey } from './programm';

/** "|" marks the cursor, two of them what is chosen. */
const press = (marked: string, key: string, shift = false) => {
  const start = marked.indexOf('|');
  const end = marked.lastIndexOf('|') - (marked.indexOf('|') === marked.lastIndexOf('|') ? 0 : 1);
  const r = codeKey(marked.replace(/\|/g, ''), start, end, key, shift);
  return r.text.slice(0, r.start) + '|' + (r.end > r.start ? r.text.slice(r.start, r.end) + '|' : '') + r.text.slice(r.end);
};

describe('codeKey', () => {
  it('indents to the next step of four', () => {
    expect(press('|print(1)', 'Tab')).toBe('    |print(1)');
    expect(press('ab|c', 'Tab')).toBe('ab  |c');
  });
  it('keeps the indentation with Enter and goes one step in after a colon', () => {
    expect(press('for i in range(3):|', 'Enter')).toBe('for i in range(3):\n    |');
    expect(press('if x:  # klein|', 'Enter')).toBe('if x:  # klein\n    |');
    expect(press('for i in x:\n    print(i)|', 'Enter')).toBe('for i in x:\n    print(i)\n    |');
    expect(press('a = 1|\nb = 2', 'Enter')).toBe('a = 1\n|\nb = 2');
  });
  it('takes indentation back, one line or several', () => {
    expect(press('    x = 1|', 'Tab', true)).toBe('x = 1|');
    expect(press('  |x', 'Tab', true)).toBe('|x');
    expect(press('|a\n    b|\nc', 'Tab')).toBe('    |a\n        b|\nc');
    expect(press('|    a\n        b|', 'Tab', true)).toBe('|a\n    b|');
  });
});
