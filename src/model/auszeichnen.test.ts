import { describe, expect, it } from 'vitest';
import { marksOf, toggleMark, type Mark } from './auszeichnen';
import { createBlock } from './ops';

/** "Der |Ätna| ist": the bars are the choice, before and after. */
const press = (s: string, mark: Mark) => {
  const start = s.indexOf('|');
  const end = s.lastIndexOf('|') === start ? start : s.lastIndexOf('|') - 1;
  const r = toggleMark(s.replaceAll('|', ''), start, end, mark);
  return `${r.text.slice(0, r.start)}|${r.text.slice(r.start, r.end)}|${r.text.slice(r.end)}`;
};

describe('toggleMark', () => {
  it('makes the chosen words bold and back again', () => {
    expect(press('Der |Ätna| ist hoch.', 'bold')).toBe('Der **|Ätna|** ist hoch.');
    expect(press('Der **|Ätna|** ist hoch.', 'bold')).toBe('Der |Ätna| ist hoch.');
    expect(press('Der |**Ätna**| ist hoch.', 'bold')).toBe('Der |Ätna| ist hoch.');
  });
  it('takes the word at the cursor, and leaves out spaces chosen with it', () => {
    expect(press('viel CO|₂ in der Luft', 'mark')).toBe('viel {{|CO₂|}} in der Luft');
    expect(press('Der| Ätna |ist hoch.', 'gap')).toBe('Der [[|Ätna|]] ist hoch.');
    expect(press('Ende. |', 'bold')).toBe('Ende. ||');
  });
  it('opens a gap from anywhere in it', () => {
    expect(press('Der [[Ät|na]] ist hoch.', 'gap')).toBe('Der |Ätna| ist hoch.');
    expect(press('Der [[Ät|na]] ist hoch.', 'bold')).toBe('Der [[Ät||na]] ist hoch.');
  });
  it('leaves other signs whole', () => {
    expect(press('|Der **Ätna** ist| hoch.', 'gap')).toBe('[[|Der Ätna ist|]] hoch.');
    expect(press('|Der [[Ätna]] ist| hoch.', 'bold')).toBe('|**Der** [[Ätna]] **ist**| hoch.');
    expect(press('Der **Ät|na** ist| hoch.', 'bold')).toBe('Der **Ät|na** ist| hoch.');
  });
  it('marks line by line', () => {
    expect(press('|eins\nzwei|', 'bold')).toBe('|**eins**\n**zwei**|');
  });
});

describe('marksOf', () => {
  it('offers gaps in the cells of a table with values only', () => {
    expect(marksOf(createBlock('table'), 'solution', 0)).toEqual([]);
    expect(marksOf(createBlock('table', { fill: 'werte' }), 'solution', 0)).toContain('gap');
    expect(marksOf(createBlock('text'), 'text')).toEqual(['bold', 'mark']);
  });
});
