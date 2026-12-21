import { describe, expect, it } from 'vitest';
import { LEERER_STAND, ohneFehlendePdfs, standLesen, standSpeichern, type Stand } from './speicher';

describe('Stand speichern und lesen', () => {
  it('kommt gleich zurück', () => {
    const s: Stand = {
      tinte: { 'blatt-0': [{ id: 'a', art: 'stift', farbe: 'rot', breite: 2.4, punkte: [1, 2, 0.5], druck: true }] },
      eingaben: { 'blatt-0': { 'b1:0': '21 °C', 'kopf:0': 'Ada' } },
      textfelder: { 'blatt-0': [{ id: 'tf1', x: 120.5, y: 300, stufe: 'gross', text: 'Treibhaus\nEffekt' }] },
      aufgedeckt: ['loesung-0'],
      pdfs: [{ id: 'p', name: 'x.pdf', groessen: [[595, 842]] }],
      ansicht: { seite: 'blatt-0', y: 300, faktor: 2, eingepasst: false },
      stift: {
        werkzeug: 'band',
        stiftFarbe: '#12ab34',
        stiftBreite: 5.5,
        glaettung: 80,
        stabil: 40,
        markerFarbe: 'lila',
        markerBreite: 24,
        markerGlaettung: 10,
        markerStabil: 60,
        formen: false,
        bandFarbe: '#ffd0a0',
        bandBreite: 90,
        bandMuster: 'karo',
        bandForm: 'flaeche',
        bandEinrasten: false,
        textFarbe: '#aa3300',
        textGroesse: 140,
        textSchrift: 'hand',
        textFett: true,
        textKursiv: true,
        textMitte: true,
        textKorrektur: true,
        textfeldStufe: 'klein',
        laserArt: 'spot',
        laserFarbe: 'gruen',
        laserGroesse: 10,
        laserSpur: 0,
        radiererGroesse: 30,
        radiererNur: 'marker',
        radiererBaender: false,
        zuletzt: 'band',
      },
      finger: false,
      stiftGesehen: true,
    };
    expect(standLesen(JSON.parse(JSON.stringify(standSpeichern(s))))).toEqual(s);
  });

  it('nimmt für Unlesbares den Standard', () => {
    expect(standLesen(null)).toEqual(LEERER_STAND);
    const s = standLesen({ tinte: 'x', aufgedeckt: [1, 'a'], pdfs: [{ id: 'p', name: 'n', groessen: [[0, 1]] }], ansicht: { seite: 'a', y: 'x' }, stift: { werkzeug: 'kreide', stiftFarbe: 'violett', glaettung: 'extrem', formen: 'ja', bandFarbe: 'url(x)', zuletzt: 'stift' }, finger: 'ja' });
    expect(s.tinte).toEqual({});
    expect(s.eingaben).toEqual({});
    expect(s.aufgedeckt).toEqual(['a']);
    expect(s.pdfs).toEqual([]);
    expect(s.ansicht).toBeNull();
    expect(s.stift).toEqual(LEERER_STAND.stift);
    expect(s.finger).toBeNull();
  });

  it('übernimmt Breiten und Glättung von vor den Reglern und hält Zahlen in ihrem Bereich', () => {
    const alt = standLesen({ stift: { stiftBreite: 'kraeftig', glaettung: 'stark', bandBreite: 'breit' } }).stift;
    expect(alt).toMatchObject({ stiftBreite: 4.6, glaettung: 70, bandBreite: 52 });
    const wild = standLesen({ stift: { stiftBreite: 999, glaettung: -5, stabil: 'viel', markerBreite: 1, bandBreite: Infinity, bandMuster: 'tarn', bandForm: 'kreis' } }).stift;
    expect(wild).toMatchObject({ stiftBreite: 15, glaettung: 0, stabil: 0, markerBreite: 6, bandBreite: 28, bandMuster: 'streifen', bandForm: 'streifen' });
  });

  it('liest Text, Laser und Radierer nachsichtig (vor Etappe 3.2 gab es sie nicht)', () => {
    const vorher = standLesen({ stift: { werkzeug: 'laser' } }).stift;
    expect(vorher).toMatchObject({ textFarbe: 'blau', textGroesse: 100, textSchrift: 'blatt', laserArt: 'punkt', laserFarbe: 'rot', laserSpur: 650, radiererGroesse: 11, radiererNur: 'alles', radiererBaender: true });
    const wild = standLesen({ stift: { textFarbe: 'url(x)', textGroesse: 900, textSchrift: 'comic', textFett: 1, laserArt: 'laser', laserFarbe: '#ff0000', laserGroesse: 0, laserSpur: -1, radiererGroesse: 'gross', radiererNur: 'band' } }).stift;
    expect(wild).toMatchObject({ textFarbe: 'blau', textGroesse: 170, textSchrift: 'blatt', textFett: false, laserArt: 'punkt', laserFarbe: 'rot', laserGroesse: 3, laserSpur: 0, radiererGroesse: 11, radiererNur: 'alles' });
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
