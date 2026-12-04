// The Advent calendar's rules (04.12.2026).
import { describe, expect, it } from 'vitest';
import { adventTag, offeneTueren, tuerZustand } from './advent';

const d = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;

describe('Advent calendar', () => {
  it('knows the days 1 to 24 of December only', () => {
    expect(adventTag('2026-12-01')).toBe(1);
    expect(adventTag('2026-12-24')).toBe(24);
    expect(adventTag('2026-12-25')).toBeNull();
    expect(adventTag('2026-11-30')).toBeNull();
  });

  it('opens the doors of learning days up to today', () => {
    expect([...offeneTueren([d(1), d(3), d(9), '2026-11-30'], d(4), false)].sort((a, b) => a - b)).toEqual([1, 3]);
    expect(offeneTueren([d(1)], '2026-11-30', false).size).toBe(0);
    expect(offeneTueren(['2025-12-02'], d(4), false).size).toBe(0);
  });

  it('with „nachholen“ opens one missed door per learning day, never in advance', () => {
    // learned on 1, 4 and 5: 2 and 3 were missed; day 4 brings back 2, day 5 brings back 3
    expect([...offeneTueren([d(1), d(4), d(5)], d(5), true)].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
    // learned on 1 and 2 only: nothing to bring back, and nothing opens ahead
    expect([...offeneTueren([d(1), d(2)], d(4), true)].sort((a, b) => a - b)).toEqual([1, 2]);
    // a learning day brings back only doors before it
    expect([...offeneTueren([d(3)], d(6), true)].sort((a, b) => a - b)).toEqual([1, 3]);
  });

  it('shows each door as open, waiting today, missed or not yet', () => {
    const offen = offeneTueren([d(1)], d(3), false);
    expect([1, 2, 3, 4].map((n) => tuerZustand(n, offen, d(3)))).toEqual(['offen', 'verpasst', 'heute', 'zu']);
  });
});
