import { describe, expect, it } from 'vitest';
import { anzahlStriche, MARKER_BREITE, punkt, rahmen, STIFT_BREITEN, strichLesen, teststriche, tinteLesen, tinteSpeichern, trifft, trifftWeg, umriss, type Strich } from './tinte';

const strich = (punkte: number[], extra: Partial<Strich> = {}): Strich => ({ id: 'a', art: 'stift', farbe: 'blau', breite: 2.4, punkte, druck: true, ...extra });

describe('Striche speichern und lesen', () => {
  it('rundet Punkte auf ein Hundertstel und kappt den Druck', () => {
    expect(punkt(12.3456, 7.891, 1.4)).toEqual([12.35, 7.89, 1]);
    expect(punkt(0, 0, -0.2)).toEqual([0, 0, 0]);
  });

  it('kommt nach Speichern und Lesen gleich zurück', () => {
    const t = { 'blatt-1': [strich([10, 20, 0.5, 30.123, 40.987, 0.61])], leer: [] };
    const gespeichert = JSON.parse(JSON.stringify(tinteSpeichern(t)));
    expect(gespeichert.v).toBe(1);
    expect(tinteLesen(gespeichert)).toEqual({ 'blatt-1': [strich([10, 20, 0.5, 30.12, 40.99, 0.61])] });
  });

  it('lässt kaputte Striche weg, nicht die ganze Seite', () => {
    const roh = {
      v: 1,
      seiten: {
        s1: [strich([1, 2, 0.5]), { punkte: [1, 2] }, { punkte: [1, 'x', 0.5] }, null, strich([5, 5, 0.5], { id: 'b', farbe: 'lila', art: 'marker', breite: -3 })],
        s2: 'kaputt',
      },
    };
    const t = tinteLesen(roh);
    expect(Object.keys(t)).toEqual(['s1']);
    expect(t.s1).toHaveLength(2);
    // unknown colour and width: the defaults of its kind
    expect(t.s1[1]).toMatchObject({ art: 'marker', farbe: 'gelb', breite: MARKER_BREITE });
  });

  it('liest eine unbekannte Fassung nicht (nie falsch zeichnen)', () => {
    expect(tinteLesen({ v: 2, seiten: { s1: [strich([1, 2, 0.5])] } })).toEqual({});
    expect(tinteLesen(null)).toEqual({});
    expect(tinteLesen('x')).toEqual({});
  });

  it('gibt einem Strich ohne Kennung eine neue', () => {
    const s = strichLesen({ punkte: [1, 2, 0.5] });
    expect(s?.id).toBeTruthy();
    expect(s?.breite).toBe(STIFT_BREITEN[0].wert);
  });

  it('zählt alle Striche', () => {
    expect(anzahlStriche({ a: [strich([1, 1, 1])], b: [strich([1, 1, 1]), strich([2, 2, 1])] })).toBe(3);
  });
});

describe('Radierer', () => {
  const s = strich([0, 0, 0.5, 100, 0, 0.5]);
  it('trifft einen Strich nah an der Linie', () => {
    expect(trifft(s, 50, 3, 2)).toBe(true);
    expect(trifft(s, 50, 10, 2)).toBe(false);
    expect(trifft(strich([5, 5, 0.5]), 6, 6, 1)).toBe(true);
  });
  it('fängt auch einen schnellen Wisch quer über den Strich', () => {
    expect(trifft(s, 50, -40, 3) || trifft(s, 50, 40, 3)).toBe(false);
    expect(trifftWeg(s, 50, -40, 50, 40, 3)).toBe(true);
  });
});

describe('Umriss und Rahmen', () => {
  it('ergibt eine Fläche für Stift und Marker', () => {
    const pts = [0, 0, 0.3, 20, 5, 0.5, 40, 0, 0.7, 60, 8, 0.4];
    expect(umriss(strich(pts)).length).toBeGreaterThan(4);
    expect(umriss(strich(pts, { art: 'marker', breite: MARKER_BREITE, druck: false })).length).toBeGreaterThan(4);
  });
  it('schließt die Breite in den Rahmen ein', () => {
    const r = rahmen(strich([10, 10, 0.5, 20, 30, 0.5], { breite: 4 }));
    expect(r.x).toBeLessThan(10 - 2);
    expect(r.y + r.h).toBeGreaterThan(30 + 2);
  });
});

describe('Teststriche', () => {
  it('liefert 300 Striche auf der Seite, jedes Mal gleich', () => {
    const a = teststriche(300, 794, 1123);
    const b = teststriche(300, 794, 1123);
    expect(a).toHaveLength(300);
    expect(a.map((s) => s.punkte)).toEqual(b.map((s) => s.punkte));
    for (const s of a) {
      const r = rahmen(s);
      expect(r.x).toBeGreaterThan(0);
      expect(r.y + r.h).toBeLessThan(1123);
    }
  });
});
