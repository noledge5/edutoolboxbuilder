import { describe, expect, it } from 'vitest';
import { gapTokens, gapWords, toggleGap } from './luecken';

const at = (text: string, word: string) => gapTokens(text).findIndex((t) => t.text === word);

describe('gaps made by tapping words', () => {
  it('makes a word a gap with its solution, and a gap a word again', () => {
    const text = 'Vulkane entstehen an Plattengrenzen.';
    const once = toggleGap(text, at(text, 'Plattengrenzen'));
    expect(once).toBe('Vulkane entstehen an [[Plattengrenzen]].');
    expect(toggleGap(once, at(once, 'Plattengrenzen'))).toBe(text);
  });

  it('keeps words with a hyphen or an apostrophe whole, and numbers with their sign', () => {
    const text = "She doesn’t like the CO₂-Gehalt at −18 °C or 3,5 km. It's fine";
    expect(gapTokens(text).filter((t) => t.word).map((t) => t.text)).toEqual(['She', 'doesn’t', 'like', 'the', 'CO₂-Gehalt', 'at', '−18', 'C', 'or', '3,5', 'km', "It's", 'fine']);
  });

  it('joins words side by side into one gap when the space between them is tapped', () => {
    const text = 'Tom [[went]] [[to]] school.';
    const space = gapTokens(text).findIndex((t) => t.joins);
    expect(toggleGap(text, space)).toBe('Tom [[went to]] school.');
  });

  it('leaves an open gap as it is and keeps markings and lines', () => {
    const text = 'He play{{s}} **football** ___.\nThen he goes.';
    const next = toggleGap(text, at(text, 'football'));
    expect(next).toBe('He play{{s}} **[[football]]** ___.\nThen he goes.');
    expect(gapTokens(text).filter((t) => t.gap)).toEqual([expect.objectContaining({ text: '___', open: true })]);
    // Tapping an open gap changes nothing: nobody knows the word.
    expect(toggleGap(text, at(text, '___'))).toBe(text);
  });

  it('puts all the text back together', () => {
    const text = 'a  b\n\n„c“ [[d e]] ___ f! {{g}}';
    expect(gapTokens(text).map((t) => t.raw).join('')).toBe(text);
  });

  it('lists the words of the gaps once, in the order of the alphabet', () => {
    expect(gapWords('[[Magma]] steigt auf, [[Asche]] fällt. [[Magma]] und ___.', 'de')).toEqual(['Asche', 'Magma']);
  });
});
