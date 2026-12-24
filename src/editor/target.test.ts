import { describe, expect, it } from 'vitest';
import { caretIn, lineTarget, readTarget } from './target';

describe('texts of a page by name', () => {
  it('reads blocks, header bands, lines and cells', () => {
    expect(readTarget('b1:prompt')).toEqual({ id: 'b1', p: -1, key: 'prompt' });
    expect(readTarget('page2:title')).toEqual({ id: null, p: 2, key: 'title' });
    expect(readTarget('b1:options#3')).toEqual({ id: 'b1', p: -1, key: 'options', mark: '#', line: 3 });
    expect(readTarget('b1:solution!0.2')).toEqual({ id: 'b1', p: -1, key: 'solution', mark: '!', line: 0, cell: 2 });
    expect(readTarget('nichts')).toBeNull();
    expect(lineTarget(readTarget('b1:rows#1.0')!, 2)).toBe('b1:rows#2.0');
    expect(lineTarget(readTarget('b1:options#1')!, 2)).toBe('b1:options#2');
  });
});

describe('the cursor where the teacher clicked', () => {
  it('is the same place in plain text', () => {
    expect(caretIn('Ordne die Wörter.', { before: 'Ordne ', after: 'die Wörter.' })).toBe(6);
  });
  it('is found again in a text with gaps and markings', () => {
    const value = 'Am **wärmsten** ist es im [[Juli]] mit ___ °C.';
    expect(caretIn(value, { before: 'Am wärmsten ist es ', after: 'im Juli mit  °C.' })).toBe(value.indexOf('im [['));
    expect(caretIn(value, { before: '', after: 'Am wärmsten' })).toBe(0);
    expect(caretIn(value, { before: 'Am wärmsten …', after: '' })).toBe(value.length);
  });
  it('gives up instead of guessing', () => {
    expect(caretIn('ab ab', { before: 'xx', after: 'yy' })).toBe(-1);
  });
});
