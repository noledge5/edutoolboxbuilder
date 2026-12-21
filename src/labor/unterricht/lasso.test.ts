import { describe, expect, it } from 'vitest';
import { ablageEinfuegen, ablageVon, anteilDrin, auswaehlen, bildGewandelt, eckWandel, feldGewandelt, imVieleck, istLeer, MIN_GROESSE, rahmenGewandelt, rahmenUm, stufeFuer, strichGefaerbt, strichGewandelt } from './lasso';
import type { Bild } from './bilder';
import type { Strich } from './tinte';

const strich = (id: string, pts: [number, number][], extra: Partial<Strich> = {}): Strich => ({ id, art: 'stift', farbe: 'schwarz', breite: 2, punkte: pts.flatMap(([x, y]) => [x, y, 0.5]), druck: true, ...extra });
/** A loop round the box x0, y0 … x1, y1, as a hand draws it: a little wobbly, not quite closed. */
const schleife = (x0: number, y0: number, x1: number, y1: number) => {
  const out: number[] = [];
  for (let i = 0; i < 40; i++) {
    const t = (i / 40) * Math.PI * 2 * 0.96;
    out.push((x0 + x1) / 2 + Math.cos(t) * ((x1 - x0) / 2) * (1 + 0.03 * Math.sin(5 * t)), (y0 + y1) / 2 + Math.sin(t) * ((y1 - y0) / 2));
  }
  return out;
};

describe('Lasso: Punkt im Vieleck', () => {
  it('weiß, was innen liegt, auch bei einer Schleife, die sich kreuzt', () => {
    const q = [0, 0, 100, 0, 100, 100, 0, 100];
    expect(imVieleck(50, 50, q)).toBe(true);
    expect(imVieleck(150, 50, q)).toBe(false);
    expect(imVieleck(-1, 50, q)).toBe(false);
    // an L-shaped loop: the notch is outside
    const l = [0, 0, 40, 0, 40, 60, 100, 60, 100, 100, 0, 100];
    expect(imVieleck(70, 30, l)).toBe(false);
    expect(imVieleck(20, 30, l)).toBe(true);
    expect(imVieleck(1, 1, [0, 0, 1, 1])).toBe(false);
  });
});

describe('Lasso: Auswahl', () => {
  it('nimmt Striche, die zum größten Teil innen liegen, und Textfelder und Bilder mit der Mitte innen', () => {
    const drin = strich('a', [[110, 110], [150, 120], [190, 115]]);
    const halb = strich('b', [[150, 150], [260, 150], [300, 150], [350, 150]]);
    const meist = strich('c', [[120, 180], [150, 180], [180, 180], [230, 180]]);
    const draussen = strich('d', [[400, 400], [450, 420]]);
    const band: Strich = { id: 'e', art: 'band', farbe: 'sand', breite: 20, punkte: [120, 140, 1, 180, 140, 1], druck: false };
    const bild: Bild = { id: 'b1', x: 120, y: 120, b: 60, h: 40, drehung: 30, datei: 'd' };
    const fern: Bild = { id: 'b2', x: 150, y: 150, b: 300, h: 300, drehung: 0, datei: 'd' };
    const felder = [
      { id: 't1', x: 130, y: 150, b: 40, h: 20 },
      { id: 't2', x: 180, y: 150, b: 200, h: 20 },
    ];
    const a = auswaehlen(schleife(100, 100, 240, 220), [drin, halb, meist, draussen, band], felder, [bild, fern]);
    expect(a).toEqual({ striche: ['a', 'c', 'e'], textfelder: ['t1'], bilder: ['b1'] });
    expect(anteilDrin(halb, schleife(100, 100, 240, 220))).toBeLessThanOrEqual(0.5);
    expect(istLeer(auswaehlen(schleife(500, 500, 600, 600), [drin], felder, [bild]))).toBe(true);
    expect(istLeer(auswaehlen([0, 0, 10, 10], [drin], felder, [bild]))).toBe(true);
  });
});

describe('Lasso: verschieben und skalieren', () => {
  it('verschiebt Striche und skaliert Punkte und Breite um die Ecke', () => {
    const s = strich('a', [[100, 100], [200, 150]], { breite: 3 });
    const v = strichGewandelt(s, { dx: 20, dy: -10, f: 1, ox: 0, oy: 0 });
    expect(v.punkte).toEqual([120, 90, 0.5, 220, 140, 0.5]);
    expect(v.breite).toBe(3);
    expect(v.id).toBe('a');
    const g = strichGewandelt(s, { dx: 0, dy: 0, f: 2, ox: 100, oy: 100 });
    expect(g.punkte).toEqual([100, 100, 0.5, 300, 200, 0.5]);
    expect(g.breite).toBe(6);
    expect(strichGewandelt(s, { dx: 0, dy: 0, f: 1, ox: 5, oy: 5 })).toBe(s);
    // a pen never gets wider than a stored stroke may be
    expect(strichGewandelt({ ...s, breite: 40 }, { dx: 0, dy: 0, f: 6, ox: 0, oy: 0 }).breite).toBe(60);
  });

  it('skaliert Bilder um ihre Mitte mit und wählt für Textfelder die nächste Größe', () => {
    const b: Bild = { id: 'b', x: 100, y: 100, b: 60, h: 40, drehung: 90, datei: 'd' };
    // its middle (130, 120) goes to (260, 240)
    const n = bildGewandelt(b, { dx: 0, dy: 0, f: 2, ox: 0, oy: 0 });
    expect(n).toMatchObject({ x: 200, y: 200, b: 120, h: 80, drehung: 90 });
    const f = feldGewandelt({ id: 't', x: 50, y: 60, stufe: 'mittel', text: 'Hallo' }, { dx: 10, dy: 0, f: 1.7, ox: 0, oy: 0 });
    expect(f).toMatchObject({ x: 95, y: 102, stufe: 'gross', text: 'Hallo' });
    expect(stufeFuer('mittel', 1)).toBe('mittel');
    expect(stufeFuer('gross', 0.4)).toBe('klein');
    expect(stufeFuer('klein', 1.2)).toBe('klein');
  });

  it('hält beim Skalieren an der Ecke die linke obere Ecke fest und bleibt in Grenzen', () => {
    const r = { x: 100, y: 100, b: 200, h: 100 };
    const t = eckWandel(r, { x: 500, y: 300 });
    expect(t.f).toBeCloseTo(2, 5);
    expect(rahmenGewandelt(r, t)).toEqual({ x: 100, y: 100, b: 400, h: 200 });
    expect(eckWandel(r, { x: 0, y: 0 }).f).toBeCloseTo(MIN_GROESSE / 200, 5);
    expect(eckWandel(r, { x: 1e5, y: 1e5 }).f).toBe(6);
  });

  it('legt den Rahmen um alles, mit der Breite der Striche', () => {
    expect(rahmenUm([], [])).toBeNull();
    const r = rahmenUm([strich('a', [[100, 100], [200, 100]])], [{ x: 150, y: 150, b: 100, h: 50 }])!;
    expect(r.x).toBeLessThan(100);
    expect(r.y).toBeLessThan(100);
    expect(r.x + r.b).toBe(250);
    expect(r.y + r.h).toBe(200);
  });
});

describe('Lasso: Farbe', () => {
  it('färbt Stift, den Marker nur in seinen hellen Farben und das Band nie', () => {
    const s = strich('a', [[0, 0]]);
    expect(strichGefaerbt(s, 'rot').farbe).toBe('rot');
    expect(strichGefaerbt(s, '#12ab34').farbe).toBe('#12ab34');
    expect(strichGefaerbt(s, 'gibtsnicht')).toBe(s);
    expect(strichGefaerbt(s, 'schwarz')).toBe(s);
    const m = strich('m', [[0, 0]], { art: 'marker', farbe: 'gelb' });
    expect(strichGefaerbt(m, 'blau').farbe).toBe('blau');
    expect(strichGefaerbt(m, 'schwarz')).toBe(m);
    const b = strich('b', [[0, 0]], { art: 'band', farbe: 'sand' });
    expect(strichGefaerbt(b, 'rot')).toBe(b);
  });
});

describe('Lasso: Kopieren und Einfügen', () => {
  it('legt Kopien mit neuen Ids um die Stelle, die Bytes der Bilder geteilt, und bleibt auf der Seite', () => {
    const s = strich('a', [[100, 100], [140, 120]]);
    const bild: Bild = { id: 'b1', x: 120, y: 90, b: 40, h: 30, drehung: 0, datei: 'd1' };
    const feld = { id: 'f1', x: 100, y: 130, stufe: 'mittel' as const, text: 'Hallo' };
    const ab = ablageVon({ striche: ['a', 'x'], textfelder: ['f1'], bilder: ['b1'] }, [s, strich('x', [[0, 0], [1, 1]])].slice(0, 1), [feld], [bild], { x: 100, y: 90, b: 60, h: 60 });
    expect(ab.striche).toHaveLength(1);
    ab.striche[0].punkte[0] = 999;
    expect(s.punkte[0]).toBe(100);
    let n = 0;
    const r = ablageEinfuegen(ablageVon({ striche: ['a'], textfelder: ['f1'], bilder: ['b1'] }, [s], [feld], [bild], { x: 100, y: 90, b: 60, h: 60 }), 400, 300, 794, 1123, (art) => art + n++);
    expect(r.striche[0].id).toBe('strich0');
    expect(r.striche[0].punkte.slice(0, 2)).toEqual([370, 280]);
    expect(r.bilder[0]).toMatchObject({ id: 'bild2', datei: 'd1', x: 390, y: 270 });
    expect(r.textfelder[0]).toMatchObject({ id: 'feld1', x: 370, y: 310, text: 'Hallo' });
    expect(r.auswahl).toEqual({ striche: ['strich0'], textfelder: ['feld1'], bilder: ['bild2'] });
    // at the edge it is moved in, not scaled
    const rand = ablageEinfuegen(ablageVon({ striche: ['a'], textfelder: [], bilder: [] }, [s], [], [], { x: 100, y: 90, b: 60, h: 60 }), 790, 5, 794, 1123, () => 'n');
    expect(rand.striche[0].punkte[0]).toBe(734);
    expect(rand.striche[0].punkte[1]).toBe(10);
  });
});
