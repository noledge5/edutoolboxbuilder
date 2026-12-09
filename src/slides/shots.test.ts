import { describe, expect, it } from 'vitest';
import { coversRange, snippet } from './shots';

describe('Folien als Bild', () => {
  it('takes only the font files a German or English slide needs', () => {
    const latin = 'U+0000-00FF, U+0131, U+0152-0153, U+2000-206F';
    const latinExt = 'U+0100-02BA, U+02BD-02C5, U+1E00-1E9F';
    const cyrillic = 'U+0301, U+0400-045F, U+0490-0491';
    expect(coversRange(latin, 0x41)).toBe(true);
    expect(coversRange(latinExt, 0x254)).toBe(true);
    expect(coversRange(cyrillic, 0x41) || coversRange(cyrillic, 0x254)).toBe(false);
    expect(coversRange('', 0x41)).toBe(true);
    expect(coversRange('U+00??', 0x41)).toBe(true);
  });

  it('names a text in short', () => {
    expect(snippet('  On Monday   I have Maths first. ')).toBe('„On Monday I have Maths first.“');
    expect(snippet('My favourite subject is Art because I like drawing and painting', 30)).toBe('„My favourite subject is Art …“');
  });
});
