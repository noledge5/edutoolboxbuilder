import { describe, expect, it } from 'vitest';
import { anzahlStriche, BAND_BREITE, bandAn, bandEcken, farbWert, inMm, MARKER_BREITE, punkt, rahmen, STIFT_BREITE, strichLesen, teststriche, tinteLesen, tinteSpeichern, trifft, trifftWeg, umriss, type Strich } from './tinte';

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
        s1: [strich([1, 2, 0.5]), { punkte: [1, 2] }, { punkte: [1, 'x', 0.5] }, null, strich([5, 5, 0.5], { id: 'b', farbe: 'violett', art: 'marker', breite: -3 })],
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
    expect(s?.breite).toBe(STIFT_BREITE.std);
  });

  it('zählt alle Striche', () => {
    expect(anzahlStriche({ a: [strich([1, 1, 1])], b: [strich([1, 1, 1]), strich([2, 2, 1])] })).toBe(3);
  });
});

describe('Farben, Glättung und Abdeckband', () => {
  it('kennt die ganze Palette und eigene Farben bei Stift und Band', () => {
    expect(farbWert('stift', 'lila')).toBe('#7442c0');
    expect(farbWert('stift', '#12AB34')).toBe('#12ab34');
    // a marker never takes a colour of its own (dark marker would grey the text); a tape may
    expect(farbWert('marker', '#12ab34')).toBe('#ffe14a');
    expect(farbWert('band', 'mint')).toBe('#bfe4cf');
    expect(farbWert('band', '#ABCDEF')).toBe('#abcdef');
    expect(strichLesen({ punkte: [1, 2, 1, 50, 2, 1], art: 'band', farbe: '#abcdef' })?.farbe).toBe('#abcdef');
    expect(strichLesen({ punkte: [1, 2, 0.5], farbe: '#a1b2c3' })?.farbe).toBe('#a1b2c3');
    expect(strichLesen({ punkte: [1, 2, 0.5], farbe: '#a1b2c3', art: 'marker' })?.farbe).toBe('gelb');
    expect(strichLesen({ punkte: [1, 2, 0.5], farbe: 'url(x)' })?.farbe).toBe('schwarz');
  });

  it('behält Glättung und offenes Band über Speichern und Lesen', () => {
    const t = { s: [strich([1, 2, 0.5], { glatt: 0.123 }), strich([0, 0, 1, 80, 0, 1], { id: 'b', art: 'band', farbe: 'rosa', breite: 28, druck: false, offen: true })] };
    const zurueck = tinteLesen(JSON.parse(JSON.stringify(tinteSpeichern(t))));
    expect(zurueck.s[0].glatt).toBe(0.12);
    expect(zurueck.s[1]).toMatchObject({ art: 'band', farbe: 'rosa', offen: true });
    // old strokes have no smoothing of their own; nonsense is clamped
    expect(strichLesen({ punkte: [1, 2, 0.5] })?.glatt).toBeUndefined();
    expect(strichLesen({ punkte: [1, 2, 0.5], glatt: 7 })?.glatt).toBe(1);
    expect(strichLesen({ punkte: [1, 2, 0.5], offen: true })?.offen).toBeUndefined();
    expect(strichLesen({ punkte: [1, 2, 0.5], art: 'band' })?.breite).toBe(BAND_BREITE.std);
  });

  it('behält Muster und Fläche eines Bands, nur bei Bändern', () => {
    const t = { s: [strich([0, 0, 1, 80, 40, 1], { art: 'band', breite: 40, druck: false, muster: 'karo', flaeche: true })] };
    expect(tinteLesen(JSON.parse(JSON.stringify(tinteSpeichern(t)))).s[0]).toMatchObject({ muster: 'karo', flaeche: true });
    expect(strichLesen({ punkte: [1, 2, 0.5], muster: 'karo', flaeche: true })).not.toHaveProperty('muster');
    expect(strichLesen({ punkte: [1, 2, 1, 9, 9, 1], art: 'band', muster: 'tarn' })).not.toHaveProperty('muster');
    // a wide tape keeps its width
    expect(strichLesen({ punkte: [1, 2, 1, 9, 9, 1], art: 'band', breite: 150 })?.breite).toBe(150);
  });

  it('trifft eine Fläche überall innen und hat ihre Ecken im Uhrzeigersinn', () => {
    const f = strich([100, 80, 1, 20, 10, 1], { art: 'band', breite: 70, flaeche: true });
    expect(trifft(f, 60, 45, 0)).toBe(true);
    expect(trifft(f, 15, 45, 0)).toBe(false);
    expect(bandEcken(f)).toEqual([
      [20, 80],
      [100, 80],
      [100, 10],
      [20, 10],
    ]);
    expect(rahmen(f)).toEqual({ x: 16, y: 6, b: 88, h: 78 });
  });

  it('rechnet Seiteneinheiten in Millimeter auf dem A4-Blatt', () => {
    expect(inMm(794)).toBe(210);
    expect(inMm(STIFT_BREITE.std)).toBeCloseTo(0.63, 2);
  });

  it('findet das oberste Band unter einem Punkt, nur auf dem Streifen', () => {
    const a = strich([0, 0, 1, 100, 0, 1], { id: 'a', art: 'band', breite: 20 });
    const b = strich([50, -50, 1, 50, 50, 1], { id: 'b', art: 'band', breite: 20 });
    const stift = strich([0, 0, 1, 100, 0, 1], { id: 's' });
    expect(bandAn([a, b, stift], 50, 0)?.id).toBe('b');
    expect(bandAn([a, b], 10, 8)?.id).toBe('a');
    expect(bandAn([a, b], 10, 14)).toBeNull();
    // past its end the tape is not there (a straight strip, not a line with round caps)
    expect(bandAn([a], 108, 0)).toBeNull();
    expect(bandAn([stift], 50, 0)).toBeNull();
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
