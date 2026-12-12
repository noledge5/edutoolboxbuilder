import { describe, expect, it } from 'vitest';
import { favoriteBlocks, seedLibrary } from './model';
import { readSettings } from './read';
import { readSubjectColors, SUBJECT_COLORS, SUBJECT_HUE, subjectColor, subjectTint, subjectVars, swatch } from './subjectColor';
import type { Lesson } from './types';

describe('subject colours', () => {
  const settings = readSettings({});

  it('have fitting defaults and can be chosen', () => {
    expect(subjectColor(settings, 'Englisch')).toBe('accent-3');
    expect(subjectColor(settings, 'Geographie')).toBe('accent-2');
    expect(subjectColor(settings, 'Biologie')).toBe('accent-6');
    // Unknown subjects always get the same colour.
    expect(subjectColor(settings, 'Ukulele')).toBe(subjectColor(settings, 'Ukulele'));
    expect(subjectColor({ ...settings, subjectColors: { Englisch: 'accent-7' } }, 'Englisch')).toBe('accent-7');
    expect(readSubjectColors({ Englisch: 'accent-4', Deutsch: 'lila', Mathe: 3 })).toEqual({ Englisch: 'accent-4' });
  });

  it('become accent variables for the app (orange needs none)', () => {
    expect(subjectVars('accent')).toEqual({});
    expect(subjectVars('accent-3')).toMatchObject({ '--color-accent': 'var(--color-accent-3-600)', '--color-accent-100': 'var(--color-accent-3-100)' });
    expect(subjectVars('accent-2')).toMatchObject({ '--color-accent': 'var(--color-accent-2)' });
  });
});

describe('favourite blocks of a subject', () => {
  it('are those used in at least two lessons', () => {
    const lib = seedLibrary();
    const [lesson] = lib.lessons;
    expect(favoriteBlocks(lib, 'Geographie')).toEqual([]);
    const copy: Lesson = { ...lesson, id: 'kopie', number: 3 };
    const types = favoriteBlocks({ ...lib, lessons: [lesson, copy] }, 'Geographie');
    expect(types.length).toBeGreaterThan(0);
    expect(types.length).toBeLessThanOrEqual(6);
    expect(favoriteBlocks({ ...lib, lessons: [lesson, copy] }, 'Englisch')).toEqual([]);
  });
});

describe('subjectTint', () => {
  it("gives the subject its own ink for every signal, at the mode's lightness", () => {
    expect(subjectTint('accent-3')).toMatchObject({
      '--ui-accent': 'oklch(var(--sa-l) var(--sa-c) 250)',
      '--ui-accent-deep': 'oklch(var(--sa-deep-l) var(--sa-c) 250)',
      '--ui-focus': 'var(--ui-accent)',
      '--color-accent': 'var(--ui-accent)',
      '--subject-mark': 'oklch(var(--sa-mark-l) var(--sa-mark-c) 250)',
    });
    expect(swatch('accent-2')).toBe('oklch(var(--sa-mark-l) var(--sa-mark-c) 140)');
  });

  it('keeps the seven colours at least 30° apart, so subjects are told apart', () => {
    const hues = SUBJECT_COLORS.map((c) => SUBJECT_HUE[c.key]);
    for (const a of hues) for (const b of hues) if (a !== b) expect(Math.min(Math.abs(a - b), 360 - Math.abs(a - b))).toBeGreaterThanOrEqual(30);
  });
});
