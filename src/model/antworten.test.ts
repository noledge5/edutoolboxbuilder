import { describe, expect, it } from 'vitest';
import { markAnswer, withStar } from './antworten';
import { createBlock } from './ops';

describe('right answers marked on the page', () => {
  const mc = createBlock('mc', { options: 'London\n\n*Paris\nRome' });
  it('marks and unmarks an answer to tick', () => {
    expect(markAnswer(mc, 'options', 0)).toEqual({ options: '*London\n\n*Paris\nRome' });
    expect(markAnswer(mc, 'options', 1)).toEqual({ options: 'London\n\nParis\nRome' });
    expect(markAnswer(mc, 'options', 7)).toEqual({});
  });
  it('sets true, false or not in the text, and takes it back', () => {
    const tf = createBlock('truefalse', { items: 'Emma is eleven. | richtig\nBen has got a sister.' });
    expect(markAnswer(tf, 'items', 1, 'NG')).toEqual({ items: 'Emma is eleven. | richtig\nBen has got a sister. | NG' });
    expect(markAnswer(tf, 'items', 0, 'F')).toEqual({ items: 'Emma is eleven. | F\nBen has got a sister.' });
    expect(markAnswer(tf, 'items', 0, 'T')).toEqual({ items: 'Emma is eleven.\nBen has got a sister.' });
  });
  it('keeps the star of an answer while its text is written', () => {
    expect(withStar(mc, 'options', 1, 'Paris!')).toBe('*Paris!');
    expect(withStar(mc, 'options', 0, 'Lond')).toBe('Lond');
    expect(withStar(mc, 'options', 1, '*Paris')).toBe('*Paris');
    expect(withStar(mc, 'options', 1, '')).toBe('');
    expect(withStar(createBlock('order', { items: '*a' }), 'items', 0, 'b')).toBe('b');
  });
  it('leaves other tasks alone', () => {
    expect(markAnswer(createBlock('order'), 'items', 0)).toEqual({});
  });
});
