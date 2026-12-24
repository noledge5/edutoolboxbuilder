import { describe, expect, it } from 'vitest';
import { needsSheet, questionsOf, recallQuestions, warmupItems, warmupRows, type EarlierLesson } from './abruf';
import { createBlock, createPage } from './ops';
import type { Block, Doc } from './types';

const doc = (...blocks: Block[]): Doc => ({ icon: 'globe', lang: 'de', help: true, footer: '', code: '', pages: [{ ...createPage(), blocks }] });
const lesson = (where: string, sameModule: boolean, ...blocks: Block[]): EarlierLesson => ({ where, sameModule, doc: doc(...blocks) });
const recall = (items: string) => createBlock('recall', { items });

describe('Abruf aus früheren Stunden', () => {
  it('nimmt keine Aufgabe, die ihr Blatt braucht', () => {
    for (const q of ['Lies M1. Nenne den höchsten Wert.', 'Beschreibe die Abbildung.', 'Kreuze die richtigen Aussagen an.', 'Werte das Diagramm oben aus.', 'Look at the picture. What can you see?', 'Read the text and answer.', 'Welche Aussage stimmt?', 'Was gibt das Programm aus?', 'Warum, glaubt ihr, war das so?', 'Woran lag das?'])
      expect(needsSheet(q), q).toBe(true);
    for (const q of ['Nenne zwei Treibhausgase.', 'Was hält die Folie zurück?', 'Wie heißt die Hauptstadt von Peru?', 'Erkläre, warum der Regenwald viel Wasser speichert.']) expect(needsSheet(q), q).toBe(false);
    const d = doc(createBlock('open', { prompt: 'Lies M1. Nenne, wo sich das Magma sammelt.', solution: 'In der Magmakammer.' }), createBlock('open', { prompt: 'Nenne ein Treibhausgas.', solution: 'CO₂' }));
    expect(questionsOf(d)).toEqual([['Nenne ein Treibhausgas.', 'CO₂']]);
  });

  it('fragt zuerst, was noch in keiner Wiederholung stand', () => {
    const last = lesson('Stunde 3', true, recall('Frage A? | a\nFrage B? | b'));
    expect(recallQuestions([last])[0].q).toBe('Frage A?');
    // Lesson 4 asked A already: lesson 5 starts with B.
    const between = lesson('Stunde 4', true, createBlock('warmup', { items: 'Frage A? | a | Stunde 3' }));
    expect(recallQuestions([between, last]).map((q) => q.q)).toEqual(['Frage B?', 'Frage A?']);
  });

  it('nimmt Vokabeln, wenn eine Stunde sonst nichts zum Fragen hat', () => {
    const words = lesson('Stunde 1', true, createBlock('vocab', { rows: 'to borrow | ˈbɒrəʊ | ausleihen | May I borrow it?\nruler | | Lineal |' }));
    const qs = recallQuestions([words]);
    expect(qs.map((q) => q.a)).toEqual(['to borrow', 'ruler']);
    expect(qs[0].q).toContain('ausleihen');
  });

  it('mischt in Englisch Fragen und Vokabeln und fragt in der Sprache des Blatts', () => {
    const e = lesson('Stunde 1', true, createBlock('merksatz', { text: 'We say [[past]] after the hour.' }), createBlock('open', { prompt: 'Name two subjects.', solution: 'Maths and Art' }), createBlock('vocab', { rows: 'ruler | | Lineal |\npencil | | Bleistift |' }));
    e.doc.lang = 'en';
    expect(recallQuestions([e]).map((q) => q.q)).toEqual(['Complete: We say … after the hour.', 'In English: Lineal', 'Name two subjects.']);
  });

  it('schreibt die Zeilen des Bausteins und liest sie wieder', () => {
    const items = warmupItems([{ q: 'Was ist A | B?', a: 'c', where: 'Modul 1 · Stunde 4' }, { q: 'Nenne D.', a: 'd', where: 'Stunde 2' }], 'de');
    expect(items).toBe('Was ist A / B? | c | Modul 1 · Stunde 4\nNenne D. | d | Stunde 2');
    expect(warmupRows(items)).toEqual([
      { q: 'Was ist A / B?', a: 'c', where: 'Modul 1 · Stunde 4' },
      { q: 'Nenne D.', a: 'd', where: 'Stunde 2' },
    ]);
    expect(warmupItems([{ q: 'Name two animals.', a: '', where: 'Modul 1 · Stunde 4' }], 'en')).toBe('Name two animals. |  | Module 1 · Lesson 4');
  });
});
