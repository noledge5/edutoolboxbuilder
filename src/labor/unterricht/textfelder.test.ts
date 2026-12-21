import { describe, expect, it } from 'vitest';
import { anzahlTextfelder, naechsteStufe, ohneLeere, platzFuer, stufePx, textfeldAendern, textfeldDazu, textfelderLesen, textfelderOhne, textfeldWeg, MAX_FELDER, type Textfelder } from './textfelder';
import { MAX_TEXT } from './eingaben';

const feld = (id: string, text = 'Hallo') => ({ id, x: 10, y: 20, stufe: 'mittel' as const, text });

describe('Textfelder', () => {
  it('legt Felder an, ändert und nimmt sie weg, ohne das Alte anzufassen', () => {
    const a: Textfelder = {};
    const b = textfeldDazu(a, 'blatt-0', feld('t1'));
    expect(a).toEqual({});
    expect(b['blatt-0']).toHaveLength(1);
    // the same id twice: nothing
    expect(textfeldDazu(b, 'blatt-0', feld('t1'))).toBe(b);
    const c = textfeldAendern(b, 'blatt-0', 't1', { text: 'Neu', x: 50 });
    expect(c['blatt-0'][0]).toMatchObject({ text: 'Neu', x: 50, y: 20 });
    expect(b['blatt-0'][0].text).toBe('Hallo');
    // unchanged or unknown: the same object
    expect(textfeldAendern(c, 'blatt-0', 't1', { text: 'Neu' })).toBe(c);
    expect(textfeldAendern(c, 'blatt-0', 'x', { text: 'a' })).toBe(c);
    expect(textfeldAendern(c, 'blatt-1', 't1', { text: 'a' })).toBe(c);
    expect(textfeldAendern(c, 'blatt-0', 't1', { text: 'x'.repeat(MAX_TEXT + 5) })['blatt-0'][0].text).toHaveLength(MAX_TEXT);
    // the last box goes with its page
    expect(textfeldWeg(c, 'blatt-0', 't1')).toEqual({});
    expect(textfeldWeg(c, 'blatt-0', 'x')).toBe(c);
  });

  it('zählt nur Felder mit Text und hört bei einer vollen Seite auf', () => {
    let t: Textfelder = {};
    for (let i = 0; i < MAX_FELDER + 3; i++) t = textfeldDazu(t, 's', feld('t' + i, i % 2 ? 'x' : ' '));
    expect(t.s).toHaveLength(MAX_FELDER);
    expect(anzahlTextfelder(t)).toBe(MAX_FELDER / 2);
  });

  it('liest Gespeichertes nachsichtig', () => {
    const t = textfelderLesen({
      'blatt-0': [feld('a'), feld('a', 'zweimal'), { ...feld('b'), stufe: 'riesig' }, { ...feld('c'), x: 'x' }, feld('d', '   '), 'kaputt', { ...feld('e'), text: 'y'.repeat(MAX_TEXT + 1) }],
      'blatt-1': 'nein',
      'blatt-2': [],
    });
    expect(Object.keys(t)).toEqual(['blatt-0']);
    expect(t['blatt-0'].map((f) => f.id)).toEqual(['a', 'b', 'e']);
    expect(t['blatt-0'][0].text).toBe('Hallo');
    expect(t['blatt-0'][1].stufe).toBe('mittel');
    expect(t['blatt-0'][2].text).toHaveLength(MAX_TEXT);
    expect(textfelderLesen(null)).toEqual({});
  });

  it('räumt leer gelassene Felder weg', () => {
    const t = { a: [feld('x', ''), feld('y')], b: [feld('z', '  ')] };
    expect(ohneLeere(t)).toEqual({ a: [feld('y')] });
    const voll = { a: [feld('y')] };
    expect(ohneLeere(voll)).toBe(voll);
  });

  it('lässt die Felder eines entfernten PDFs gehen', () => {
    const t = { 'pdf-a-1': [feld('x')], 'blatt-0': [feld('y')] };
    expect(textfelderOhne(t, 'pdf-a-')).toEqual({ 'blatt-0': [feld('y')] });
  });

  it('hat drei Größen im Kreis und setzt ein neues Feld auf die Seite', () => {
    expect(naechsteStufe('klein')).toBe('mittel');
    expect(naechsteStufe('mittel')).toBe('gross');
    expect(naechsteStufe('gross')).toBe('klein');
    expect(stufePx('gross')).toBeGreaterThan(stufePx('mittel'));
    // the first line's middle at the tap
    const p = platzFuer(200, 300, 'mittel', 794, 1123);
    expect(p.y + stufePx('mittel') * 0.65).toBeCloseTo(300);
    expect(p.x).toBeLessThan(200);
    // at the edges: inside the page
    expect(platzFuer(-5, -5, 'gross', 794, 1123)).toEqual({ x: 0, y: 0 });
    const r = platzFuer(800, 1200, 'gross', 794, 1123);
    expect(r.x).toBeLessThanOrEqual(794 - stufePx('gross') * 2);
    expect(r.y).toBeLessThanOrEqual(1123 - stufePx('gross') * 1.3);
  });
});
