import { describe, expect, it } from 'vitest';
import { createBlock } from './ops';
import { addLine, NEW_LINE, removeLine } from './zeilen';

describe('lines added and taken out while writing on the page', () => {
  it('puts a new line after the one being written', () => {
    const b = createBlock('mc', { options: 'A\n\n*B\nC' });
    // "B" is the second line that counts; the empty one stays where it is.
    expect(addLine(b, 'options', 1)).toEqual({ options: `A\n\n*B\n${NEW_LINE}\nC` });
    expect(addLine(b, 'options', 2)).toEqual({ options: `A\n\n*B\nC\n${NEW_LINE}` });
  });

  it('keeps the solutions of a table with their rows', () => {
    const b = createBlock('table', { cols: 'Zeit\nA\nB', rows: '0\n3\n6', solution: '1 | 2\n3 | 4\n5 | 6' });
    expect(addLine(b, 'rows', 0)).toEqual({ rows: `0\n${NEW_LINE}\n3\n6`, solution: '1 | 2\n\n3 | 4\n5 | 6' });
    expect(removeLine(b, 'rows', 1)).toEqual({ rows: '0\n6', solution: '1 | 2\n5 | 6' });
    // A new column after "A": the cells of "B" move on.
    expect(addLine(b, 'cols', 1)).toEqual({ cols: `Zeit\nA\n${NEW_LINE}\nB`, solution: '1 |  | 2\n3 |  | 4\n5 |  | 6' });
    expect(removeLine(b, 'cols', 1)).toEqual({ cols: 'Zeit\nB', solution: '2\n4\n6' });
  });

  it('leaves a table without solutions alone', () => {
    const b = createBlock('table', { rows: '0\n3', solution: '' });
    expect(addLine(b, 'rows', 0)).toEqual({ rows: `0\n${NEW_LINE}\n3` });
  });

  it('keeps the pairs of a matching task', () => {
    const b = createBlock('match', { left: 'A\nB\nC', right: 'b\nc\na', solution: '2, 3, 1' });
    expect(addLine(b, 'left', 0)).toEqual({ left: `A\n${NEW_LINE}\nB\nC`, solution: '3, 4, 1' });
    expect(addLine(b, 'right', 0)).toEqual({ right: `b\n${NEW_LINE}\nc\na`, solution: '2, 0, 3, 1' });
    // At the end nothing moves.
    expect(addLine(b, 'right', 2)).toEqual({ right: `b\nc\na\n${NEW_LINE}` });
    expect(removeLine(b, 'left', 0)).toEqual({ left: 'B\nC', solution: '1, 2, 0' });
    expect(removeLine(b, 'right', 0)).toEqual({ right: 'c\na', solution: '3, 1' });
  });

  it('gives back what was there when a new line is taken out again', () => {
    for (const [type, props, key] of [
      ['match', { left: 'A\nB', right: 'b\na', solution: '2, 1' }, 'left'],
      ['match', { left: 'A\nB', right: 'b\na', solution: '2, 1' }, 'right'],
      ['table', { cols: 'x\ny\nz', rows: '1\n2', solution: 'a | b\nc | d' }, 'rows'],
      ['table', { cols: 'x\ny\nz', rows: '1\n2', solution: 'a | b\nc | d' }, 'cols'],
    ] as const) {
      const b = createBlock(type, props);
      const more = { ...b, props: { ...b.props, ...addLine(b, key, 0) } };
      expect({ ...more.props, ...removeLine(more, key, 1) }).toEqual(b.props);
    }
  });

  it('keeps the pictures of a word list with their words', () => {
    const b = createBlock('vocab', { rows: 'cat | | Katze\ndog | | Hund\nbird | | Vogel', pics: 'id1\nid2', picwords: '\n\n' });
    expect(addLine(b, 'rows', 0)).toEqual({ rows: `cat | | Katze\n${NEW_LINE}\ndog | | Hund\nbird | | Vogel`, pics: 'id1\n\nid2' });
    expect(removeLine(b, 'rows', 0)).toEqual({ rows: 'dog | | Hund\nbird | | Vogel', pics: 'id2' });
    // After the last picture nothing moves.
    expect(addLine(b, 'rows', 2)).toEqual({ rows: `cat | | Katze\ndog | | Hund\nbird | | Vogel\n${NEW_LINE}` });
  });

  it('adds no line where others would lose their place', () => {
    // The steps of a worked example have the pupils' lines beside them.
    expect(addLine(createBlock('example'), 'steps', 0)).toBeNull();
    expect(addLine(createBlock('image', { labels: 'Krater | 10 | 20' }), 'labels', 0)).toBeNull();
    // Groups of a Sortieren may be named by their number.
    expect(addLine(createBlock('sort'), 'groups', 0)).toBeNull();
    expect(addLine(createBlock('mc'), 'options', 9)).toBeNull();
  });
});
