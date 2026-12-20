import { describe, expect, it } from 'vitest';
import { glaetten, Glaetter, glaettungPx, schnurPx, Stabilisierer } from './glaetten';

/** A straight line along x with a zigzag of the given size: the hand's wobble. */
const zitterLinie = (zitter: number, n = 200, schritt = 1) => {
  const p: number[] = [];
  for (let i = 0; i < n; i++) p.push(i * schritt, (i % 2 ? zitter : -zitter), 0.3 + (i % 2) * 0.4);
  return p;
};
const maxAbweichung = (p: number[], von = 0, bis = p.length / 3) => {
  let m = 0;
  for (let i = von; i < bis; i++) m = Math.max(m, Math.abs(p[i * 3 + 1]));
  return m;
};

describe('Glättung', () => {
  it('nimmt das Zittern spürbar heraus und lässt Anfang und Ende am Stift', () => {
    const roh = zitterLinie(1.5);
    const g = glaetten(roh, 4);
    expect(maxAbweichung(g, 20, 180)).toBeLessThan(0.15);
    expect(g.slice(0, 3)).toEqual(roh.slice(0, 3));
    expect(g.slice(-3)).toEqual(roh.slice(-3));
    // the pressure is evened out too
    expect(Math.abs(g[100 * 3 + 2] - 0.5)).toBeLessThan(0.05);
  });

  it('glättet nach der Länge, nicht nach der Zahl der Punkte', () => {
    const dicht = glaetten(zitterLinie(1.5, 400, 0.5), 4);
    const locker = glaetten(zitterLinie(1.5, 100, 2), 4);
    expect(maxAbweichung(dicht, 40, 360)).toBeLessThan(0.15);
    expect(maxAbweichung(locker, 10, 90)).toBeLessThan(0.3);
  });

  it('lässt ohne Glättung alles, wie es ist', () => {
    const roh = zitterLinie(1.5, 20);
    expect(glaetten(roh, 0)).toEqual(roh);
  });

  it('gibt beim Wachsen dasselbe wie auf einmal', () => {
    const roh = zitterLinie(2, 300);
    const g = new Glaetter(3);
    let letzt: number[] = [];
    for (let n = 3; n <= 300; n += 7) letzt = g.punkte(roh.slice(0, n * 3)).slice();
    letzt = g.punkte(roh).slice();
    const ganz = glaetten(roh, 3);
    expect(letzt.length).toBe(ganz.length);
    for (let i = 0; i < ganz.length; i++) expect(letzt[i]).toBeCloseTo(ganz[i], 9);
  });

  it('wird mit dem Regler stärker', () => {
    expect(glaettungPx(0)).toBe(0);
    expect(glaettungPx(35)).toBeGreaterThan(2);
    expect(glaettungPx(100)).toBe(16);
    expect(glaettungPx(80)).toBeGreaterThan(glaettungPx(50));
  });
});

describe('Stabilisierung', () => {
  it('Schnur: Wackeln innerhalb der Schnur kommt nicht an', () => {
    const s = new Stabilisierer('schnur', 50, 0, 0, 0);
    const r = schnurPx(50);
    expect(s.weiter(r * 0.6, 0, 4)).toBeNull();
    expect(s.weiter(-r * 0.6, r * 0.5, 8)).toBeNull();
    const p = s.weiter(r + 10, 0, 12)!;
    expect(p.x).toBeCloseTo(10, 6);
    expect(p.y).toBeCloseTo(0, 6);
  });

  it('Nachlauf: die Spitze läuft dem Stift nach und holt ihn ein', () => {
    const s = new Stabilisierer('nachlauf', 60, 0, 0, 0);
    const a = s.weiter(100, 0, 8)!;
    expect(a.x).toBeGreaterThan(0);
    expect(a.x).toBeLessThan(50);
    const b = s.weiter(100, 0, 16)!;
    expect(b.x).toBeGreaterThan(a.x);
    const ende = s.einholen(100, 0);
    expect(ende.at(-1)).toEqual({ x: 100, y: 0 });
    expect(ende.length).toBeGreaterThan(1);
  });

  it('Nachlauf: ein schneller Haken am Ende bleibt ein Haken', () => {
    const s = new Stabilisierer('nachlauf', 100, 0, 0, 0);
    // right along, then a quick hook down at the end
    for (let i = 1; i <= 20; i++) s.weiter(i * 10, 0, i * 4);
    for (let i = 1; i <= 5; i++) s.weiter(200, i * 10, 80 + i * 4);
    const ende = s.einholen(200, 50);
    // on the way the tip passes near the corner (200, 0) instead of cutting straight to (200, 50)
    expect(Math.min(...ende.map((p) => Math.hypot(p.x - 200, p.y)))).toBeLessThan(15);
    expect(ende.at(-1)).toEqual({ x: 200, y: 50 });
  });

  it('aus: jeder Punkt kommt an, wie er ist', () => {
    const s = new Stabilisierer('schnur', 0, 0, 0, 0);
    expect(s.weiter(0.3, 0.2, 4)).toEqual({ x: 0.3, y: 0.2 });
    expect(s.einholen(0.3, 0.2)).toEqual([]);
  });
});
