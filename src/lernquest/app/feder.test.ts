// The springs and flights behind the touch (feder.ts), the pull-down of a sheet, the climbing bells.
import { describe, expect, it } from 'vitest';
import { gehtWeg } from './blatt';
import { feder, LEBENDIG, RUHIG, wege } from './feder';
import { lift } from './ton';

const werte = (easing: string) => easing.slice('linear('.length, -1).split(', ').map(Number);

describe('springs', () => {
  it.each([LEBENDIG, RUHIG])('start at 0, end at 1, short enough not to be waited for', (art) => {
    const f = feder(art);
    const w = werte(f.easing);
    expect(w[0]).toBe(0);
    expect(w.at(-1)).toBe(1);
    expect(f.duration).toBeGreaterThan(150);
    expect(f.duration).toBeLessThan(800);
  });
  it('the lively one overshoots more than the calm one', () => {
    const hoch = (a: typeof LEBENDIG) => Math.max(...werte(feder(a).easing));
    expect(hoch(LEBENDIG)).toBeGreaterThan(1.02);
    expect(hoch(LEBENDIG)).toBeGreaterThan(hoch(RUHIG));
  });
});

describe('flights', () => {
  const lage = (o: Record<string, [number, number]>) => new Map(Object.entries(o).map(([k, [x, y]]) => [k, { x, y }]));
  it('goes from the old place to the new one, only for what moved and was there before', () => {
    expect([...wege(lage({ a: [10, 200], b: [50, 50] }), lage({ a: [30, 20], b: [50.2, 50], neu: [0, 0] }))]).toEqual([['a', { dx: -20, dy: 180 }]]);
  });
});

describe('the sheet', () => {
  it('leaves when pulled far or flicked, stays after a small tug or when pushed back up', () => {
    expect(gehtWeg(200, 500, 0)).toBe(true);
    expect(gehtWeg(40, 500, 1.2)).toBe(true);
    expect(gehtWeg(40, 500, 0.1)).toBe(false);
    expect(gehtWeg(200, 500, -0.8)).toBe(false);
    expect(gehtWeg(0, 500, 2)).toBe(false);
  });
});

it('bells climb with a streak, but not for ever', () => {
  expect(lift(0)).toBe(1);
  expect(lift(3)).toBeGreaterThan(lift(2));
  expect(lift(50)).toBe(lift(5));
  expect(1568 * lift(50)).toBeLessThan(5000);
});
