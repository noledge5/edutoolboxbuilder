// Clips for the weekly goal (05.12.2026).
import { expect, it } from 'vitest';
import { clipFuerWoche, setzeLaborClips, wochenClips } from './clips';

it('shows the clips one after the other, week by week, and starts again after the last', () => {
  const c = ['a.mp4', 'b.mp4', 'c.mp4'];
  expect([1, 2, 3, 4, 7].map((n) => clipFuerWoche(n, c))).toEqual(['a.mp4', 'b.mp4', 'c.mp4', 'a.mp4', 'a.mp4']);
  expect(clipFuerWoche(0, c)).toBeNull();
  expect(clipFuerWoche(1, [])).toBeNull();
});

it('puts the lab clip first', () => {
  setzeLaborClips(['blob:probe']);
  expect(wochenClips()[0]).toBe('blob:probe');
  setzeLaborClips([]);
});
