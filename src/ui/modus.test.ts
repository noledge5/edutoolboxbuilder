import { describe, expect, it } from 'vitest';
import { isDark, readModus } from './modus';

describe('Hell, Dunkel oder wie das System', () => {
  it('reads only the two fixed choices, everything else follows the system', () => {
    expect(readModus('hell')).toBe('hell');
    expect(readModus('dunkel')).toBe('dunkel');
    expect(readModus('system')).toBe('system');
    expect(readModus(null)).toBe('system');
    expect(readModus('dark')).toBe('system');
  });

  it('is dark when chosen, or when the system is dark and nothing is chosen', () => {
    expect(isDark('dunkel', false)).toBe(true);
    expect(isDark('hell', true)).toBe(false);
    expect(isDark('system', true)).toBe(true);
    expect(isDark('system', false)).toBe(false);
  });
});
