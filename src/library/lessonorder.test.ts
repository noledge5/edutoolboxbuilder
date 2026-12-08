import { describe, expect, it } from 'vitest';
import { createBlock } from '../model/ops';
import { createSlide } from '../model/slides';
import { insertLesson, moveLesson, moveLessonTo, orderHints } from './lessonorder';
import { lessonCode, newLesson, seedLibrary } from './model';
import type { Lesson, LessonRole, Module } from './types';

const lib = seedLibrary();
const mod = (id: string, number: number, title: string): Module => ({ ...lib.modules[0], id, number, title, grade: 9, competences: [{ id: id + '-k1', area: '', g: '', m: '', e: '' } as Module['competences'][number]] });
const m1 = mod('a', 1, 'Das Klima kippt');
const m2 = mod('b', 2, 'Die Erde in Bewegung');
const lesson = (m: Module, number: number, title = 'S' + number, role: LessonRole | '' = ''): Lesson => {
  const l = newLesson({ ...lib, lessons: [] }, m, title);
  return { ...l, id: `${m.id}${number}`, number, role, doc: { ...l.doc, code: lessonCode(m, number) } };
};
const four = (m: Module) => [1, 2, 3, 4].map((n) => lesson(m, n));

describe('order of lessons', () => {
  it('moves a lesson to another place and numbers and codes the lessons again', () => {
    const ls = four(m1);
    const out = moveLesson(m1, ls, 'a4', 1, 9);
    expect(out.map((l) => [l.id, l.number, l.doc.code])).toEqual([
      ['a1', 1, 'K9 · M1 · S1'],
      ['a4', 2, 'K9 · M1 · S2'],
      ['a2', 3, 'K9 · M1 · S3'],
      ['a3', 4, 'K9 · M1 · S4'],
    ]);
    expect(out[0]).toBe(ls[0]);
    expect(out[1].updatedAt).toBe(9);
    expect(moveLesson(m1, ls, 'a2', 1)).toBe(ls);
    expect(moveLesson(m1, ls, 'a1', 99).map((l) => l.id)).toEqual(['a2', 'a3', 'a4', 'a1']);
  });

  it('moves a lesson into another module, at a place, with both modules numbered again', () => {
    const from = four(m1);
    from[2] = { ...from[2], competences: ['a-k1'], doc: { ...from[2].doc, pages: from[2].doc.pages.map((p) => ({ ...p, kicker: 'Klasse 9 · Das Klima kippt' })) } };
    const to = [lesson(m2, 1), lesson(m2, 2)];
    const changed = moveLessonTo(m1, from, m2, to, 'a3', 1, 5);
    const byId = new Map(changed.map((l) => [l.id, l]));
    // Lesson 4 of module 1 closes the gap; lesson 2 of module 2 makes room.
    expect([...byId.keys()].sort()).toEqual(['a3', 'a4', 'b2']);
    expect(byId.get('a4')!.number).toBe(3);
    expect(byId.get('a3')).toMatchObject({ moduleId: 'b', number: 2, competences: [] });
    expect(byId.get('a3')!.doc.code).toBe('K9 · M2 · S2');
    expect(byId.get('a3')!.doc.pages[0].kicker).toBe('Klasse 9 · Die Erde in Bewegung');
    expect(byId.get('b2')).toMatchObject({ number: 3, doc: { code: 'K9 · M2 · S3' } });
    // Past the end: last.
    expect(moveLessonTo(m1, from, m2, to, 'a1', 99).find((l) => l.id === 'a1')!.number).toBe(3);
    // Within the same module it is a move there.
    expect(moveLessonTo(m1, from, m1, from, 'a1', 3).map((l) => l.id)).toEqual(['a2', 'a3', 'a4', 'a1']);
  });

  it('puts a new lesson in between', () => {
    const ls = four(m1);
    const fresh = { ...lesson(m1, 5, 'Neu'), id: 'neu' };
    const out = insertLesson(m1, ls, fresh, 2);
    expect(out.map((l) => [l.id, l.number])).toEqual([
      ['neu', 3],
      ['a3', 4],
      ['a4', 5],
    ]);
  });

  it('hints at an order that looks wrong for teaching, without stopping it', () => {
    const roles: LessonRole[] = ['erarbeitung', 'einstieg', 'leistung', 'uebung', 'rueckgabe'];
    const ls = roles.map((r, i) => lesson(m1, i + 1, ['Klima', 'Start', 'Klassenarbeit', 'Übung', 'Rückgabe'][i], r));
    expect(orderHints(ls).map((h) => [h.lessonId, h.text])).toEqual([
      ['a2', 'Der Einstieg S2 „Start“ kommt erst nach Erarbeitung S1.'],
      ['a3', 'Der Leistungsnachweis S3 „Klassenarbeit“ liegt vor der letzten Übung (S4).'],
    ]);
    // A Rückgabe before the Leistungsnachweis.
    const back = [lesson(m1, 1, 'Rückgabe', 'rueckgabe'), lesson(m1, 2, 'KA', 'leistung')];
    expect(orderHints(back)[0].text).toBe('Die Rückgabe S1 „Rückgabe“ liegt vor dem Leistungsnachweis S2.');
    // In the usual order: nothing.
    const fine = (['einstieg', 'erarbeitung', 'uebung', 'wiederholung', 'leistung', 'rueckgabe'] as LessonRole[]).map((r, i) => lesson(m1, i + 1, r, r));
    expect(orderHints(fine)).toEqual([]);
  });

  it('notices a recall on the slides that asks about a lesson that now comes later', () => {
    const source = lesson(m1, 1, 'Treibhaus');
    source.doc = { ...source.doc, pages: [{ ...source.doc.pages[0], blocks: [createBlock('recall', { items: 'Welches Gas verstärkt den Treibhauseffekt? | CO₂' })] }] };
    const asking = lesson(m1, 2, 'Folgen');
    asking.slides = [{ ...createSlide('list'), phase: 'Abrufphase', title: 'Aus dem Gedächtnis', items: 'Welches Gas verstärkt den Treibhauseffekt? | CO₂' }];
    expect(orderHints([source, asking])).toEqual([]);
    const swapped = moveLesson(m1, [source, asking], asking.id, 0);
    expect(orderHints(swapped)).toEqual([{ lessonId: asking.id, text: 'Die Folien von S1 „Folgen“ fragen im Abruf Stoff aus S2 ab, die jetzt später kommt.' }]);
  });
});
