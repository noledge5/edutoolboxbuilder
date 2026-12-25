import { describe, expect, it } from 'vitest';
import { anzahlEingaben, eingabenLesen, MAX_TEXT, ohneSeiten, setzeEingabe, stellenName, umziehen } from './eingaben';

describe('eingaben', () => {
  it('reads stored text leniently', () => {
    expect(eingabenLesen(null)).toEqual({});
    expect(eingabenLesen([1])).toEqual({});
    expect(eingabenLesen({ 'blatt-0': { 'b1:0': '12 °C', 'b1:1': 3, 'b1:2': '  ' }, 'blatt-1': 'x', 'blatt-2': {} })).toEqual({ 'blatt-0': { 'b1:0': '12 °C' } });
    expect(eingabenLesen({ s: { k: 'a'.repeat(MAX_TEXT + 5) } }).s.k).toHaveLength(MAX_TEXT);
  });

  it('sets and clears a place, keeping the object when nothing changes', () => {
    const a = setzeEingabe({}, 'blatt-0', 'b:0', 'Glas B');
    expect(a).toEqual({ 'blatt-0': { 'b:0': 'Glas B' } });
    expect(setzeEingabe(a, 'blatt-0', 'b:0', 'Glas B')).toBe(a);
    const b = setzeEingabe(a, 'blatt-0', 'b:1', '20');
    expect(anzahlEingaben(b)).toBe(2);
    expect(setzeEingabe(setzeEingabe(b, 'blatt-0', 'b:0', ''), 'blatt-0', 'b:1', '')).toEqual({});
    expect(setzeEingabe({}, 's', 'k', '')).toEqual({});
  });

  it('moves text typed under the old counted keys to the places, once', () => {
    const stellen = [{ key: '1:t0-0', alt: '1:0' }, { key: '1:t0-1', alt: '1:1' }, { key: '3:frei0', alt: '3:0' }, { key: 'kopf:0' }];
    const alt = { 'blatt-0': { '1:0': '21 °C', '1:1': 'alt', '1:t0-1': 'neu', '3:0': 'Merke', 'kopf:0': 'Ada' }, 'blatt-1': { '1:0': 'bleibt' } };
    const neu = umziehen(alt, 'blatt-0', stellen);
    expect(neu).toEqual({ 'blatt-0': { '1:t0-0': '21 °C', '1:t0-1': 'neu', '3:frei0': 'Merke', 'kopf:0': 'Ada' }, 'blatt-1': { '1:0': 'bleibt' } });
    expect(umziehen(neu, 'blatt-0', stellen)).toBe(neu);
    expect(umziehen({}, 'blatt-0', stellen)).toEqual({});
  });

  it('drops the pages of a PDF taken away', () => {
    expect(ohneSeiten({ 'pdf-a-1': { k: 'x' }, 'blatt-0': { k: 'y' } }, 'pdf-a-')).toEqual({ 'blatt-0': { k: 'y' } });
  });

  it('names a place from what stands around it', () => {
    expect(stellenName({ art: 'zelle', aufgabe: '2', nr: 1, anzahl: 1, zeile: '3 min', spalte: ' Glas A (offen) ' })).toBe('Aufgabe 2, 3 min, Glas A (offen)');
    expect(stellenName({ art: 'luecke', aufgabe: '4', nr: 1, anzahl: 1 })).toBe('Aufgabe 4, Lücke');
    expect(stellenName({ art: 'luecke', nr: 2, anzahl: 3 })).toBe('Lücke 2');
    expect(stellenName({ art: 'linien', aufgabe: '3', nr: 1, anzahl: 1 })).toBe('Aufgabe 3, Antwort');
    expect(stellenName({ art: 'name', nr: 1, anzahl: 1, feld: 'Namen:' })).toBe('Namen');
  });
});
