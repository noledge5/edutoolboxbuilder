import { describe, expect, it } from 'vitest';
import { groesse, schritt, wurf } from './teilchen';

/** A dice that always falls the same. */
const wuerfel = (saat = 7) => () => (saat = (saat * 16807) % 2147483647) / 2147483647;

describe('flying pieces', () => {
  it('throws them up in a fan, each a little different', () => {
    const t = wurf({ art: 'muenze', n: 40, x: 100, y: 200, winkel: -90, faecher: 30, tempo: 600, r: 8, farben: ['a', 'b'] }, wuerfel());
    expect(t).toHaveLength(40);
    for (const x of t) {
      expect(x.vy).toBeLessThan(0);
      expect(Math.abs(x.vx)).toBeLessThanOrEqual(-x.vy * Math.tan(Math.PI / 6) + 1e-6);
      expect(Math.hypot(x.vx, x.vy)).toBeGreaterThanOrEqual(600 * 0.55 - 1e-6);
      expect(Math.hypot(x.vx, x.vy)).toBeLessThanOrEqual(600 + 1e-6);
    }
    expect(new Set(t.map((x) => x.r)).size).toBeGreaterThan(30);
  });

  it('lets coins fall, bounce lower each time on the floor and lie still, and takes them away', () => {
    const [m] = wurf({ art: 'muenze', n: 1, x: 0, y: 0, winkel: -90, faecher: 0, tempo: 500, r: 8, farben: ['a'], grund: 50, leben: 4 }, wuerfel());
    const hoch: number[] = [];
    let oben = 0;
    let lebt = true;
    let bilder = 0;
    while (lebt && bilder < 2000) {
      const vorher = m.vy;
      lebt = schritt(m, 1 / 60);
      bilder++;
      expect(m.y).toBeLessThanOrEqual(50);
      oben = Math.min(oben, m.y);
      if (vorher > 0 && m.vy <= 0) {
        hoch.push(50 - oben);
        oben = 50;
      }
    }
    expect(hoch.length).toBeGreaterThan(2);
    for (let i = 1; i < hoch.length; i++) expect(hoch[i]).toBeLessThan(hoch[i - 1]);
    expect(bilder).toBeLessThan(60 * 5.1);
  });

  it('waits its turn without moving', () => {
    const [t] = wurf({ art: 'funke', n: 1, x: 5, y: 5, tempo: 100, r: 4, farben: ['a'], ueber: 1 }, () => 0.5);
    schritt(t, 0.1);
    expect([t.x, t.y, t.alter]).toEqual([5, 5, 0]);
  });

  it('ends small, so nothing vanishes with a jump', () => {
    for (const art of ['muenze', 'funke', 'staub', 'splitter', 'blatt'] as const) {
      const [t] = wurf({ art, n: 1, x: 0, y: 0, tempo: 1, r: 4, farben: ['a'] }, () => 0.5);
      t.alter = t.leben * 0.995;
      expect(groesse(t), art).toBeLessThan(0.35);
      for (let k = 0; k < 1; k += 0.05) {
        t.alter = t.leben * k;
        expect(groesse(t), art).toBeLessThanOrEqual(1.01);
      }
    }
  });
});
