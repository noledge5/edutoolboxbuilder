import { describe, expect, it } from 'vitest';
import { LEERER_STAND, ohneFehlendePdfs, standLesen, standSpeichern, type Stand } from './speicher';

describe('Stand speichern und lesen', () => {
  it('kommt gleich zurück', () => {
    const s: Stand = {
      tinte: { 'blatt-0': [{ id: 'a', art: 'stift', farbe: 'rot', breite: 2.4, punkte: [1, 2, 0.5], druck: true }] },
      eingaben: { 'blatt-0': { 'b1:0': '21 °C', 'kopf:0': 'Ada' } },
      aufgedeckt: ['loesung-0'],
      pdfs: [{ id: 'p', name: 'x.pdf', groessen: [[595, 842]] }],
      ansicht: { seite: 'blatt-0', y: 300, faktor: 2, eingepasst: false },
      stift: { werkzeug: 'band', stiftFarbe: '#12ab34', stiftBreite: 'kraeftig', markerFarbe: 'lila', glaettung: 'stark', formen: false, bandFarbe: 'mint', bandBreite: 'breit', zuletzt: 'band' },
      finger: false,
      stiftGesehen: true,
    };
    expect(standLesen(JSON.parse(JSON.stringify(standSpeichern(s))))).toEqual(s);
  });

  it('nimmt für Unlesbares den Standard', () => {
    expect(standLesen(null)).toEqual(LEERER_STAND);
    const s = standLesen({ tinte: 'x', aufgedeckt: [1, 'a'], pdfs: [{ id: 'p', name: 'n', groessen: [[0, 1]] }], ansicht: { seite: 'a', y: 'x' }, stift: { werkzeug: 'kreide', stiftFarbe: 'violett', glaettung: 'extrem', formen: 'ja', bandFarbe: '#ffffff', zuletzt: 'stift' }, finger: 'ja' });
    expect(s.tinte).toEqual({});
    expect(s.eingaben).toEqual({});
    expect(s.aufgedeckt).toEqual(['a']);
    expect(s.pdfs).toEqual([]);
    expect(s.ansicht).toBeNull();
    expect(s.stift).toEqual(LEERER_STAND.stift);
    expect(s.finger).toBeNull();
  });
});

describe('PDFs ohne gespeicherte Datei', () => {
  const strich = (id: string) => ({ id, art: 'stift' as const, farbe: 'rot', breite: 2.4, punkte: [1, 2, 0.5], druck: true });
  const s: Stand = {
    ...LEERER_STAND,
    tinte: { 'blatt-0': [strich('a')], 'pdf-p1-1': [strich('b')], 'pdf-p2-3': [strich('c')] },
    eingaben: { 'blatt-0': { k: 'x' }, 'pdf-p2-1': { k: 'y' } },
    pdfs: [
      { id: 'p1', name: 'da.pdf', groessen: [[595, 842]] },
      { id: 'p2', name: 'weg.pdf', groessen: [[595, 842], [595, 842], [595, 842]] },
    ],
    ansicht: { seite: 'pdf-p2-3', y: 10, faktor: 1, eingepasst: true },
  };

  it('fallen mit ihren Strichen und der Ansicht auf ihnen weg', () => {
    const r = ohneFehlendePdfs(s, new Set(['p1']));
    expect(r.pdfs.map((p) => p.id)).toEqual(['p1']);
    expect(Object.keys(r.tinte)).toEqual(['blatt-0', 'pdf-p1-1']);
    expect(r.eingaben).toEqual({ 'blatt-0': { k: 'x' } });
    expect(r.ansicht).toBeNull();
  });

  it('lassen den Stand gleich, wenn alle da sind', () => {
    expect(ohneFehlendePdfs(s, new Set(['p1', 'p2']))).toBe(s);
  });
});
