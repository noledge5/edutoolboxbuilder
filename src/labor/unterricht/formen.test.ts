import { describe, expect, it } from 'vitest';
import { formErkennen, formPunkte, type Form } from './formen';

/** A hand-drawn line through the given points: a little wobble, a pressure, a point every 3 units. */
function hand(ecken: [number, number][], wackeln = 1.2, samen = 3): number[] {
  let z = samen;
  const zufall = () => {
    z = (z * 16807) % 2147483647;
    return (z - 1) / 2147483646 - 0.5;
  };
  const out: number[] = [];
  for (let i = 0; i + 1 < ecken.length; i++) {
    const [ax, ay] = ecken[i];
    const [bx, by] = ecken[i + 1];
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
    for (let k = i ? 1 : 0; k <= n; k++) out.push(ax + ((bx - ax) * k) / n + zufall() * wackeln, ay + ((by - ay) * k) / n + zufall() * wackeln, 0.5);
  }
  return out;
}

const kreis = (cx: number, cy: number, rx: number, ry: number, von = -Math.PI / 2, umlauf = 1.04, n = 60): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = von + (i / n) * Math.PI * 2 * umlauf;
    return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry] as [number, number];
  });

describe('Formen erkennen (Stift halten)', () => {
  it('macht einen fast geraden Strich zur Linie von Anfang bis Ende', () => {
    const f = formErkennen(hand([[100, 100], [180, 130], [300, 162]], 2));
    expect(f?.art).toBe('linie');
    const l = f as Extract<Form, { art: 'linie' }>;
    expect(l.x0).toBeCloseTo(100, -1);
    expect(l.y1).toBeCloseTo(162, -1);
  });

  it('macht einen runden Strich zum Kreis', () => {
    const f = formErkennen(hand(kreis(300, 300, 80, 76)));
    expect(f?.art).toBe('ellipse');
    const e = f as Extract<Form, { art: 'ellipse' }>;
    // nearly as wide as high: a true circle
    expect(e.rx).toBe(e.ry);
    expect(Math.abs(e.cx - 300)).toBeLessThan(6);
    expect(Math.abs(e.rx - 78)).toBeLessThan(8);
  });

  it('lässt eine flache Ellipse flach', () => {
    const f = formErkennen(hand(kreis(300, 300, 140, 60)));
    expect(f?.art).toBe('ellipse');
    const e = f as Extract<Form, { art: 'ellipse' }>;
    expect(e.rx / e.ry).toBeGreaterThan(2);
  });

  it('macht ein schiefes Viereck zum Rechteck', () => {
    const f = formErkennen(hand([[100, 100], [304, 104], [300, 222], [98, 218], [102, 108]]));
    expect(f?.art).toBe('rechteck');
    const r = f as Extract<Form, { art: 'rechteck' }>;
    expect(Math.abs(r.x - 100)).toBeLessThan(6);
    expect(Math.abs(r.b - 204)).toBeLessThan(10);
    expect(Math.abs(r.h - 118)).toBeLessThan(10);
  });

  it('erkennt auch einen Kreis, der nicht ganz geschlossen ist', () => {
    expect(formErkennen(hand(kreis(200, 200, 60, 60, 0, 0.9)))?.art).toBe('ellipse');
  });

  it('lässt Schrift, Haken, Dreiecke und Punkte, wie sie sind', () => {
    // a tick
    expect(formErkennen(hand([[100, 100], [120, 130], [170, 60]]))).toBeNull();
    // a zigzag
    expect(formErkennen(hand([[0, 0], [30, 40], [60, 0], [90, 40], [120, 0]]))).toBeNull();
    // a triangle
    expect(formErkennen(hand([[100, 200], [200, 40], [300, 200], [100, 200]]))).toBeNull();
    // a dot, a tiny scribble
    expect(formErkennen([5, 5, 0.5])).toBeNull();
    expect(formErkennen(hand([[10, 10], [13, 12]]))).toBeNull();
    // a spiral
    const spirale: [number, number][] = Array.from({ length: 80 }, (_, i) => [200 + Math.cos(i / 6) * i, 200 + Math.sin(i / 6) * i]);
    expect(formErkennen(hand(spirale))).toBeNull();
  });
});

describe('Punkte einer Form', () => {
  it('legt eine Linie mit gleichem Druck von Ende zu Ende', () => {
    const p = formPunkte({ art: 'linie', x0: 0, y0: 0, x1: 60, y1: 0 }, 0.4);
    expect(p.slice(0, 3)).toEqual([0, 0, 0.4]);
    expect(p.slice(-3)).toEqual([60, 0, 0.4]);
    expect(p.length / 3).toBeGreaterThan(5);
    for (let k = 2; k < p.length; k += 3) expect(p[k]).toBe(0.4);
  });

  it('schließt Kreis und Rechteck und trifft die Ecken genau', () => {
    const k = formPunkte({ art: 'ellipse', cx: 100, cy: 100, rx: 50, ry: 50 }, 0.5);
    for (let i = 0; i < k.length; i += 3) expect(Math.hypot(k[i] - 100, k[i + 1] - 100)).toBeCloseTo(50, 1);
    const r = formPunkte({ art: 'rechteck', x: 10, y: 20, b: 100, h: 50 }, 0.5);
    const punkte = Array.from({ length: r.length / 3 }, (_, i) => `${r[i * 3]},${r[i * 3 + 1]}`);
    for (const e of ['10,20', '110,20', '110,70', '10,70']) expect(punkte).toContain(e);
    // it comes back past its start, so the line closes without a gap
    expect(punkte.at(-1)).not.toBe('10,20');
    expect(r[r.length - 2]).toBe(20);
  });
});
