import { describe, expect, it } from 'vitest';
import { benutzteBilder, LEERER_STAND, ohneFehlendeBilder, ohneFehlendePdfs, standLesen, standSpeichern, type Stand } from './speicher';

describe('Stand speichern und lesen', () => {
  it('kommt gleich zurück', () => {
    const s: Stand = {
      tinte: { 'blatt-0': [{ id: 'a', art: 'stift', farbe: 'rot', breite: 2.4, punkte: [1, 2, 0.5], druck: true }] },
      eingaben: { 'blatt-0': { 'b1:0': '21 °C', 'kopf:0': 'Ada' } },
      textfelder: { 'blatt-0': [{ id: 'tf1', x: 120.5, y: 300, stufe: 'gross', text: 'Treibhaus\nEffekt' }] },
      bilder: { 'blatt-0': [{ id: 'b1', x: -20, y: 300.5, b: 476.4, h: 357.3, drehung: 90, datei: 'd1' }] },
      fotos: [{ id: 'f1', name: 'image.jpg', b: 1536, h: 2048 }],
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
        zuletzt: 'bild',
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
    expect(s.bilder).toEqual({});
    expect(s.fotos).toEqual([]);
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

describe('Bilder ohne gespeicherte Bytes', () => {
  const strich = (id: string) => ({ id, art: 'stift' as const, farbe: 'rot', breite: 2.4, punkte: [1, 2, 0.5], druck: true });
  const bild = (id: string, datei: string) => ({ id, x: 10, y: 10, b: 100, h: 80, drehung: 0, datei });
  const s: Stand = {
    ...LEERER_STAND,
    tinte: { 'blatt-0': [strich('a')], 'foto-f2': [strich('b')] },
    textfelder: { 'foto-f2': [{ id: 't', x: 1, y: 1, stufe: 'mittel', text: 'x' }] },
    bilder: { 'blatt-0': [bild('b1', 'da'), bild('b2', 'weg')], tafel: [bild('b3', 'weg')], 'foto-f1': [bild('b4', 'da')] },
    fotos: [
      { id: 'f1', name: 'a.jpg', b: 100, h: 200 },
      { id: 'f2', name: 'b.jpg', b: 100, h: 200 },
    ],
    ansicht: { seite: 'foto-f2', y: 0, faktor: 1, eingepasst: true },
  };

  it('fallen weg, ein Foto als Seite mit allem darauf', () => {
    const r = ohneFehlendeBilder(s, new Set(['da', 'f1']));
    expect(r.fotos.map((f) => f.id)).toEqual(['f1']);
    expect(r.bilder).toEqual({ 'blatt-0': [bild('b1', 'da')], 'foto-f1': [bild('b4', 'da')] });
    expect(Object.keys(r.tinte)).toEqual(['blatt-0']);
    expect(r.textfelder).toEqual({});
    expect(r.ansicht).toBeNull();
  });

  it('lassen den Stand gleich, wenn alle da sind, und kennen die benutzten Bytes', () => {
    expect(ohneFehlendeBilder(s, new Set(['da', 'weg', 'f1', 'f2']))).toBe(s);
    expect([...benutzteBilder(s)].sort()).toEqual(['da', 'f1', 'f2', 'weg']);
  });
});
