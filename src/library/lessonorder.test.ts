import { describe, expect, it } from 'vitest';
import { createBlock } from '../model/ops';
import { createSlide } from '../model/slides';
import { readLesson } from './read';
import { insertLesson, moveLesson, moveLessonTo, orderHints, putBack, takeOut } from './lessonorder';
import { earlierLessons, inOrder, lessonCode, lessonsOf, newLesson, restoreFromTrash, seedLibrary, takenOutOf, toTrash } from './model';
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

  it('deletes a lesson of the order: the rest closes up, the trash and „Rückgängig“ give it back at its place', () => {
    const ls = four(m1);
    const [out, ...moved] = takeOut(m1, ls, 'a2', 7);
    expect(moved.map((l) => [l.id, l.number, l.doc.code])).toEqual([
      ['a3', 2, 'K9 · M1 · S2'],
      ['a4', 3, 'K9 · M1 · S3'],
    ]);
    // Into the trash as a lesson of the Materialpool with its last number …
    const before = { ...lib, modules: [m1], lessons: ls };
    const after = { ...before, lessons: [ls[0], ...moved] };
    const trash = toTrash({ ...before, lessons: ls.map((l) => (l.id === out.id ? out : l)) }, [], ['a2'], 8);
    expect(trash[0].lessons[0]).toMatchObject({ id: 'a2', number: 2, takenOut: 7 });
    // … so bringing it back never takes the number of the lesson that moved up: it comes back into the Materialpool.
    const r = restoreFromTrash(after, trash, trash[0].id, 9);
    if ('error' in r) throw new Error(r.error);
    const back = { ...after, lessons: [...after.lessons, ...r.lessons] };
    expect(lessonsOf(back, 'a').map((l) => [l.id, l.number])).toEqual([
      ['a1', 1],
      ['a3', 2],
      ['a4', 3],
    ]);
    expect(takenOutOf(back, 'a').map((l) => l.id)).toEqual(['a2']);
    // „Rückgängig“ puts it back where it was.
    const again = putBack(m1, m1, lessonsOf(back, 'a'), r.lessons[0], undefined, 10);
    const ids = new Map(again.map((l) => [l.id, l.number]));
    expect(Object.fromEntries(ids)).toEqual({ a2: 2, a3: 3, a4: 4 });
    expect(again[0].takenOut).toBeUndefined();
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

  it('takes a lesson out into the Materialpool and puts it back where it was', () => {
    const ls = four(m1);
    const out = takeOut(m1, ls, 'a2', 7);
    expect(out.map((l) => [l.id, l.number, l.takenOut ?? 0])).toEqual([
      ['a2', 2, 7],
      ['a3', 2, 0],
      ['a4', 3, 0],
    ]);
    expect(out[1].doc.code).toBe('K9 · M1 · S2');
    const now = [...ls.filter((l) => !out.some((x) => x.id === l.id)), ...out];
    const library = { ...lib, modules: [m1, m2], lessons: now };
    // The module goes on without it; the pool has it; Lernquest and the KI do not see it.
    expect(lessonsOf(library, 'a').map((l) => [l.id, l.number])).toEqual([
      ['a1', 1],
      ['a3', 2],
      ['a4', 3],
    ]);
    expect(takenOutOf(library, 'a').map((l) => l.id)).toEqual(['a2']);
    expect(inOrder(library).lessons.map((l) => l.id)).not.toContain('a2');
    expect(inOrder(library).lessons).toBe(inOrder(library).lessons);
    expect(newLesson(library, m1).number).toBe(4);
    // Back at its old place, without the mark.
    const back = putBack(m1, m1, lessonsOf(library, 'a'), out[0], undefined, 8);
    expect(back.map((l) => [l.id, l.number])).toEqual([
      ['a2', 2],
      ['a3', 3],
      ['a4', 4],
    ]);
    expect('takenOut' in back[0]).toBe(false);
    // Into another module at a chosen place, like moving it there.
    const there = putBack(m1, m2, [lesson(m2, 1)], { ...out[0], competences: ['a-k1'] }, 0, 8);
    expect(there[0]).toMatchObject({ moduleId: 'b', number: 1, competences: [], doc: { code: 'K9 · M2 · S1' } });
    expect(there[1]).toMatchObject({ id: 'b1', number: 2 });
  });

  it('keeps the mark through storage and sync, and in the trash', () => {
    const [taken] = takeOut(m1, four(m1), 'a2', 7);
    expect(readLesson(JSON.parse(JSON.stringify(taken)))!.takenOut).toBe(7);
    expect('takenOut' in readLesson(JSON.parse(JSON.stringify(four(m1)[0])))!).toBe(false);
    // Deleted from the pool and brought back: into the pool again, with its number even when that is taken.
    const library = { ...lib, modules: [m1], lessons: four(m1).map((l) => (l.id === taken.id ? taken : l)) };
    const rest = { ...library, lessons: library.lessons.filter((l) => l.id !== 'a2') };
    const entries = toTrash(library, [], ['a2'], 1);
    const r = restoreFromTrash(rest, entries, entries[0].id, 2);
    expect('error' in r ? r : r.lessons[0]).toMatchObject({ id: 'a2', number: 2, takenOut: 7 });
    // Earlier lessons (the recall on the slides) leave it out.
    const worked = (l: Lesson): Lesson => ({ ...l, doc: { ...l.doc, pages: [{ ...l.doc.pages[0], blocks: [createBlock('text')] }] } });
    const all = { ...library, lessons: [worked(lesson(m1, 1)), worked(taken), worked(lesson(m1, 3))] };
    expect(earlierLessons(all, m1, all.lessons[2].number).map((x) => x.where)).toEqual(['Stunde 1']);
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
