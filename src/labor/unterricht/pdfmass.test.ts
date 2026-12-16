import { describe, expect, it } from 'vitest';
import { detailAusschnitt, GRUND_FLAECHE, MAX_FLAECHE, renderMass, scharfGenug } from './pdfmass';

describe('Größe der PDF-Bilder', () => {
  it('zeichnet in voller Schärfe, solange es passt', () => {
    expect(renderMass(1000, 1400, 2)).toEqual({ breite: 2000, hoehe: 2800, dichte: 2 });
  });

  it('bleibt unter der Grenze von iOS und behält das Seitenverhältnis', () => {
    // three times the width on an iPad: 3500 × 4950 CSS pixels at density 2
    const m = renderMass(3500, 4950, 2);
    expect(m.breite * m.hoehe).toBeLessThanOrEqual(MAX_FLAECHE);
    expect(m.breite / m.hoehe).toBeCloseTo(3500 / 4950, 2);
    expect(m.dichte).toBeLessThan(2);
    expect(scharfGenug(m.dichte, 2)).toBe(false);
  });

  it('hält das Budget für das ganze Blatt ein', () => {
    const m = renderMass(1156, 1635, 2, GRUND_FLAECHE);
    expect(m.breite * m.hoehe).toBeLessThanOrEqual(GRUND_FLAECHE);
  });

  it('macht nie ein leeres Bild', () => {
    expect(renderMass(0, 0, 2)).toEqual({ breite: 2, hoehe: 2, dichte: 2 });
  });
});

describe('Ausschnitt für das scharfe Bild', () => {
  const ansicht = { x: 0, y: 0, b: 1000, h: 800 };
  it('deckt den sichtbaren Teil mit Vorrat ab, nicht mehr als die Seite', () => {
    const seite = { x: -2000, y: -3000, b: 5000, h: 7000 };
    expect(detailAusschnitt(seite, ansicht)).toEqual({ x: 1750, y: 2800, b: 1500, h: 1200 });
  });
  it('schneidet an den Seitenrändern ab', () => {
    const seite = { x: 100, y: 50, b: 500, h: 600 };
    expect(detailAusschnitt(seite, ansicht)).toEqual({ x: 0, y: 0, b: 500, h: 600 });
  });
  it('gibt nichts für eine Seite außer Sicht', () => {
    expect(detailAusschnitt({ x: 0, y: 5000, b: 500, h: 600 }, ansicht)).toBeNull();
  });
});
