import { describe, expect, it } from 'vitest';
import { begrenzt, blick, INSEL_BREITE, scrollNach } from './dorfblick';
import { insel, KARTE_BREITE, meer, rahmen, wasser } from './dorfplan';

describe('Dorf im Vollbild', () => {
  it.each([[320, 568], [390, 844], [820, 1180], [1180, 820], [1366, 768], [2560, 1440]])('füllt %i × %i in jedem Zoom', (w, h) => {
    const b = blick(w, h);
    expect(b.min).toBeLessThanOrEqual(b.start);
    expect(b.start).toBeLessThan(b.max);
    expect(b.breite * b.min).toBeGreaterThanOrEqual(w - 1);
    expect(b.breite).toBeGreaterThanOrEqual(INSEL_BREITE);
    expect(b.breite).toBeLessThanOrEqual(1301);
    // the smallest village is still higher than the screen or about as high
    expect(rahmen(6, true, b.breite)[3] * b.start).toBeGreaterThan(h);
  });
  it('hält beim Zoomen den Punkt unter dem Finger fest', () => {
    const s = scrollNach(300, 120, 1, 2);
    expect((s + 120) / 2).toBe(300 + 120);
    expect(begrenzt(9, { min: 1, max: 3 })).toBe(3);
    expect(begrenzt(0, { min: 1, max: 3 })).toBe(1);
  });
  it('stellt nur auf breite Karten etwas ins Meer, nie an Land', () => {
    expect(meer(12, true, KARTE_BREITE)).toEqual([]);
    expect(meer(12, true, INSEL_BREITE)).toEqual([]);
    const m = meer(30, true, 1240);
    expect(m.length).toBeGreaterThan(8);
    expect(new Set(m.map((x) => x.art)).size).toBe(5);
    const i = insel(30, true);
    const [x0, y0, w, h] = rahmen(30, true, 1240);
    for (const { p } of m) {
      expect(Math.abs(p[0] - i.mitte(p[1]))).toBeGreaterThan(i.halb(p[1]) + 24);
      expect(p[0]).toBeGreaterThan(x0 + 40);
      expect(p[0]).toBeLessThan(x0 + w - 40);
      expect(p[1]).toBeGreaterThan(y0 + 20);
      expect(p[1]).toBeLessThan(y0 + h);
    }
    // the same neighbours at the bottom when the class grows
    expect(meer(6, true, 1240)[0]).toEqual(meer(30, true, 1240)[0]);
    expect(wasser(30, true, 1240).length).toBeLessThanOrEqual(150);
  });
});
