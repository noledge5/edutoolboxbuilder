import { describe, expect, it } from 'vitest';
import { demoLibrary } from '../../demo/demoLibrary';
import { createBlock } from '../../model/ops';
import type { Lesson } from '../../library/types';
import { blattDoc, blattListe, blattSuche, festhalten, festLesen, neuerImBaukasten } from './blaetter';
import { blattBeschrieben, hatInhalt, LEERER_STAND, standSchluessel } from './speicher';

const lib = demoLibrary();
const modul = lib.modules[0];
const muster = lib.lessons.find((l) => l.moduleId === modul.id && l.doc.pages.some((p) => p.type !== 'lehrkraft' && p.blocks.length))!;
const stunde = (x: Partial<Lesson>): Lesson => ({ ...muster, takenOut: undefined, ...x });

describe('Blätter aus dem Baukasten', () => {
  it('lists lessons with a worksheet, in order, and leaves the others out', () => {
    const seite = muster.doc.pages.find((p) => p.type !== 'lehrkraft')!;
    const liste = blattListe(
      [modul],
      [
        stunde({ id: 'b', number: 2, title: 'Zwei' }),
        stunde({ id: 'a', number: 1, title: 'Eins' }),
        stunde({ id: 'raus', number: 3, takenOut: 5 }),
        stunde({ id: 'leer', number: 4, doc: { ...muster.doc, pages: [{ ...seite, blocks: [] }] } }),
        stunde({ id: 'nur-lehrkraft', number: 5, doc: { ...muster.doc, pages: [{ ...seite, type: 'lehrkraft', blocks: [createBlock('text')] }] } }),
        stunde({ id: 'fremd', number: 6, moduleId: 'gibt-es-nicht' }),
      ],
    );
    expect(liste).toHaveLength(1);
    expect(liste[0].stunden.map((s) => s.id)).toEqual(['a', 'b']);
    expect(liste[0].titel).toContain(modul.title);
    expect(liste[0].stunden[0].blaetter).toBeGreaterThan(0);
  });

  it('puts the module worked on last at the top', () => {
    const m2 = { ...modul, id: 'm2', title: 'Neu' };
    const liste = blattListe([modul, m2], [stunde({ id: 'a', updatedAt: 10 }), stunde({ id: 'b', moduleId: 'm2', updatedAt: 20 })]);
    expect(liste.map((m) => m.id)).toEqual(['m2', modul.id]);
  });

  it('finds by every word, in the lesson, the module or the subject', () => {
    const liste = blattListe([modul], [stunde({ id: 'a', number: 1, title: 'Der Treibhauseffekt' }), stunde({ id: 'b', number: 2, title: 'Klimazonen' })]);
    expect(blattSuche(liste, ' treibHAUS ').flatMap((m) => m.stunden.map((s) => s.id))).toEqual(['a']);
    expect(blattSuche(liste, `${modul.subject} klima`).flatMap((m) => m.stunden.map((s) => s.id))).toContain('b');
    expect(blattSuche(liste, 'xyz')).toEqual([]);
    expect(blattSuche(liste, '')).toBe(liste);
  });

  it('keeps the sheet as it was written on, without slides, and reads it back', () => {
    const fest = festhalten(modul, stunde({ id: 'a', updatedAt: 10 }));
    expect(fest.stunde.slides).toEqual([]);
    const zurueck = festLesen(JSON.parse(JSON.stringify(fest)))!;
    expect(blattDoc(zurueck).pages).toEqual(blattDoc({ modul, stunde: stunde({ id: 'a' }) }).pages);
    expect(festLesen(null)).toBeNull();
    expect(festLesen({ modul: {}, stunde: 3 })).toBeNull();
  });

  it('knows when the lesson was changed since', () => {
    const fest = festhalten(modul, stunde({ id: 'a', updatedAt: 10 }));
    expect(neuerImBaukasten(fest, { modul, stunde: stunde({ id: 'a', updatedAt: 99 }) })).toBe(false);
    const seite = muster.doc.pages[0];
    const anders = stunde({ id: 'a', updatedAt: 99, doc: { ...muster.doc, pages: [{ ...seite, blocks: [...seite.blocks, createBlock('text')] }, ...muster.doc.pages.slice(1)] } });
    expect(neuerImBaukasten(fest, { modul, stunde: anders })).toBe(true);
    // taken out of the Baukasten: what was written on stays, nothing newer to show
    expect(neuerImBaukasten(fest, null)).toBe(false);
  });
});

describe('Stand je Blatt', () => {
  it('keeps the example under its old key and every sheet under its own', () => {
    expect(standSchluessel(null)).toBe('stand');
    expect(standSchluessel('abc')).toBe('stand:abc');
  });

  it('finds a sheet again that has something only beside it: a board, a PDF, a photo', () => {
    expect(hatInhalt(LEERER_STAND)).toBe(false);
    // looked at, a solution shown, the pen changed: nothing to lose
    expect(hatInhalt({ ...LEERER_STAND, aufgedeckt: ['loesung-0'], stiftGesehen: true, tinte: { tafel: [] } })).toBe(false);
    expect(hatInhalt({ ...LEERER_STAND, tinte: { tafel: [{ id: 'a', art: 'stift', farbe: 'rot', breite: 2, punkte: [1, 2, 0.5], druck: true }] } })).toBe(true);
    expect(hatInhalt({ ...LEERER_STAND, pdfs: [{ id: 'p', name: 'x.pdf', groessen: [[595, 842]] }] })).toBe(true);
    expect(hatInhalt({ ...LEERER_STAND, fotos: [{ id: 'f', name: 'x.jpg', b: 10, h: 10 }] })).toBe(true);
    expect(hatInhalt({ ...LEERER_STAND, tafeln: [{ id: 't', vorlage: 'kariert' }] })).toBe(true);
  });

  it('counts a sheet as written on only by what lies on its pages', () => {
    expect(blattBeschrieben(LEERER_STAND)).toBe(false);
    expect(blattBeschrieben({ ...LEERER_STAND, tafeln: [{ id: 't', vorlage: 'leer' }], tinte: { 'tafel-t': [{ id: 'a', art: 'stift', farbe: 'rot', breite: 2, punkte: [1, 2, 0.5], druck: true }] } })).toBe(false);
    expect(blattBeschrieben({ ...LEERER_STAND, tinte: { 'blatt-0': [] } })).toBe(false);
    expect(blattBeschrieben({ ...LEERER_STAND, eingaben: { 'blatt-0': { 'x:g0': 'Sonne' } } })).toBe(true);
    expect(blattBeschrieben({ ...LEERER_STAND, tinte: { 'loesung-1': [{ id: 'a', art: 'stift', farbe: 'rot', breite: 2, punkte: [1, 2, 0.5], druck: true }] } })).toBe(true);
  });
});
