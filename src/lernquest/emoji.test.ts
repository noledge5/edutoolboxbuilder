import { describe, expect, it } from 'vitest';
import chars from '@iconify-json/fluent-emoji-flat/chars.json';
import { emojiName, emojiPfad, emojiTeile } from './emoji';

describe('Bilder statt Geräte-Emojis', () => {
  it('finds each emoji in a text', () => {
    expect(emojiTeile('Der 🐶 und die 🐱!')).toEqual([
      { text: 'Der ', emoji: false },
      { text: '🐶', emoji: true },
      { text: ' und die ', emoji: false },
      { text: '🐱', emoji: true },
      { text: '!', emoji: false },
    ]);
    expect(emojiTeile('🍎🍐').map((t) => t.text)).toEqual(['🍎', '🍐']);
    expect(emojiTeile('🌧️ rain')[0]).toEqual({ text: '🌧️', emoji: true });
    expect(emojiTeile('👩🏽‍🍳')).toHaveLength(1);
  });
  it('leaves plain text, digits, signs and flags alone', () => {
    for (const t of ['', '3 + 4 = 7', '✓ richtig', '© 2026', '3 * #', '🇩🇪 Deutschland']) expect(emojiTeile(t).some((x) => x.emoji)).toBe(false);
    expect(emojiTeile('🇩🇪 Deutschland').map((x) => x.text).join('')).toBe('🇩🇪 Deutschland');
  });
  it('names the file by code points, without selector and skin tone', () => {
    expect(emojiPfad('🐶')).toBe('../assets/emoji/1f436.svg');
    expect(emojiName('🌧️')).toBe('1f327');
    expect(emojiName('👋🏽')).toBe('1f44b');
  });
  it('has a picture for what the exercises of a school use', () => {
    const da = chars as Record<string, string>;
    const fehlt = [...'🐶🐱🐦🐟🍎🍐📚🚲🏠🚗🌳☀️⭐⛄☂️✏️📏🎒🪑🚪🐴🐭🐰🐄🐷🍌🍞🥛🧀🥚🎂⚽🎸🚌✈️🚢🌍🏫👩‍🍳👨‍🏫👮😀😢😡🥶🌞🌧️❄️🌈⛅👟👕👖🧢🧥🧦👓🖐️👂👃👄👁️🦶🛏️🚿🍽️🕐'.matchAll(/./gu)]
      .map((m) => m[0])
      .filter((z) => !/[\uFE0F\u200D]/u.test(z))
      .filter((z) => !da[emojiName(z)]);
    expect(fehlt).toEqual([]);
  });
});
