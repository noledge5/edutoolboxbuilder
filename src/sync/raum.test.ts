import { describe, expect, it } from 'vitest';
import { newFigur } from '../library/figuren';
import { newLesson, newModule, seedLibrary } from '../library/model';
import type { Lesson, Library, MeineFassung, Mitschrift, Nachbereitung } from '../library/types';
import type { Board } from '../model/ink';
import { agreed, mergeRemote, toSend } from './merge';
import { forgetLeft, mergeRoom, roomEntries, roomLibrary, roomSend, type RoomScope } from './raum';

const EN5: RoomScope = { subject: 'Englisch', grade: 5 };
const board = { id: 'b1', at: 1, slideTitle: 'Hello', strokes: [] } as unknown as Board;

/** The teacher's library: Englisch 5 (shared) with a lesson that has a Tafelbild, Bio 7 (not shared), and private
 *  entries of all kinds. */
function teacher(): Library {
  const l = seedLibrary();
  const m = { ...newModule(l, 'Englisch', 5), id: 'en-m1', title: 'Hello', updatedAt: 100 };
  const lesson: Lesson = { ...newLesson(l, m), id: 'en-l1', moduleId: 'en-m1', title: 'Greetings', boards: [board], updatedAt: 100 };
  const bio = { ...newModule(l, 'Biologie', 7), id: 'bio-m1', title: 'Zelle', updatedAt: 100 };
  const bioLesson = { ...newLesson(l, bio), id: 'bio-l1', moduleId: 'bio-m1', title: 'Mikroskop', updatedAt: 100 };
  const figur = { ...newFigur('Englisch', 5, 1, 100), id: 'fig-en', name: 'Lena' };
  const bioFigur = { ...newFigur('Biologie', 7, 1, 100), id: 'fig-bio', name: 'Zelli' };
  const review: Nachbereitung = { id: 'nb-en-l1', lessonId: 'en-l1', status: 'ja', note: 'privat', at: 100, updatedAt: 100 };
  const mine = { id: 'mf-en-l1', lessonId: 'en-l1', doc: lesson.doc, slides: [], slideDesign: lesson.slideDesign, boards: [], seen: 100, updatedAt: 100 } as MeineFassung;
  const ms = { id: 'ms-1', lessonId: 'en-l1', name: '5a', v: 1, startedAt: 1, endedAt: 2, at: '', device: 'mac', snapshot: { slides: [], slideDesign: lesson.slideDesign, mine: false }, pages: [], updatedAt: 100 } as Mitschrift;
  return {
    ...l,
    settings: { ...l.settings, principles: 'geheim', classProfiles: { 'Englisch|5': 'LRS' }, updatedAt: 100 },
    modules: [m, bio],
    lessons: [lesson, bioLesson],
    figuren: [figur, bioFigur],
    reviews: [review],
    mine: [mine],
    mitschriften: [ms],
    handouts: [{ id: 'h1', updatedAt: 100 } as unknown as Library['handouts'][number]],
    deleted: { 'nb-alt': 50, 'bio-weg': 60 },
  };
}

/** A fake server room: key → value (the newest), as the real one keeps it encrypted. */
function send(server: Map<string, unknown>, from: Library, base: Record<string, number>) {
  for (const e of roomSend(from, base, EN5)) {
    server.set(e.key, JSON.parse(JSON.stringify(e.value)));
    agreed(base, e);
  }
}

describe('Raum eines gemeinsamen Curriculums', () => {
  it('sends only the curriculum: modules, lessons, Figuren, never private entries, settings or other subjects', () => {
    const keys = roomSend(teacher(), {}, EN5).map((e) => e.key);
    expect(keys.sort()).toEqual(['c:fig-en', 'l:en-l1', 'm:en-m1']);
    for (const e of roomEntries(teacher(), EN5)) expect(e.key).toMatch(/^([mlcx]:|d$)/);
  });

  it('eine Stunde mit Tafelbild geht ohne Tafelbild in den Raum', () => {
    const l = teacher();
    const sent = roomSend(l, {}, EN5).find((e) => e.key === 'l:en-l1')!.value as Lesson;
    expect(sent.boards).toEqual([]);
    expect(sent.title).toBe('Greetings');
    expect(sent.updatedAt).toBe(100);
    // The library itself keeps it.
    expect(l.lessons[0].boards).toHaveLength(1);
    expect(JSON.stringify(roomSend(l, {}, EN5))).not.toContain('b1');
  });

  it('sends a deletion only of what the room knows, never private ones', () => {
    const l = { ...teacher(), deleted: { 'nb-alt': 50, 'bio-weg': 60, 'en-l2': 200, 'mf-x': 210 } };
    const d = roomSend(l, { 'l:en-l2': 150, 'm:en-m1': 100, 'l:en-l1': 100, 'c:fig-en': 100 }, EN5);
    expect(d.map((e) => e.key)).toEqual(['d']);
    expect(d[0].value).toEqual({ 'en-l2': 200 });
  });

  it('takes a colleague’s change and keeps the Tafelbilder of this device', () => {
    const l = teacher();
    const theirs = { ...l.lessons[0], title: 'Greetings (Anna)', boards: [], changedBy: 'Anna', updatedAt: 300 };
    const r = mergeRoom(l, new Map([['l:en-l1', theirs]]), { 'l:en-l1': 100, 'm:en-m1': 100 }, EN5);
    expect(r.lessons).toHaveLength(1);
    expect(r.lessons[0].title).toBe('Greetings (Anna)');
    expect(r.lessons[0].boards).toEqual([board]);
    const there = r.library.lessons.find((x) => x.id === 'en-l1')!;
    expect(there.boards).toEqual([board]);
    expect(there.changedBy).toBe('Anna');
    // The rest of the library is untouched and in its place.
    expect(r.library.lessons.map((x) => x.id)).toEqual(['en-l1', 'bio-l1']);
    expect(r.library.modules.map((x) => x.id)).toEqual(['en-m1', 'bio-m1']);
    expect(r.library.mine).toEqual(l.mine);
    expect(r.library.mitschriften).toEqual(l.mitschriften);
    expect(r.library.reviews).toEqual(l.reviews);
    expect(r.library.settings).toBe(l.settings);
    expect(r.settings).toBe(false);
    expect(r.room).toBe('Englisch 5');
  });

  it('takes nothing outside the curriculum, nor a deletion of it, nor settings or private entries', () => {
    const l = teacher();
    const bioChanged = { ...l.modules[1], title: 'Überschrieben', updatedAt: 999 };
    const disguised = { ...l.modules[1], subject: 'Englisch', grade: 5, title: 'Getarnt', updatedAt: 999 };
    const otherLesson = { ...l.lessons[1], title: 'Fremd', updatedAt: 999 };
    const remote = new Map<string, unknown>([
      ['m:bio-m1', bioChanged],
      ['m:x', disguised],
      ['l:bio-l1', otherLesson],
      ['c:fig-bio', { ...l.figuren![1], name: 'Fremd', updatedAt: 999 }],
      ['s', { ...l.settings, principles: 'von Anna', updatedAt: 999 }],
      ['n:nb-en-l1', { ...l.reviews![0], note: 'von Anna', updatedAt: 999 }],
      ['f:mf-en-l1', { ...l.mine![0], updatedAt: 999 }],
      ['u:ms-1', { ...l.mitschriften![0], name: 'von Anna', updatedAt: 999 }],
      ['d', { 'bio-m1': 999, 'bio-l1': 999, 'fig-bio': 999, 'mf-en-l1': 999, 'ms-1': 999, 'nb-en-l1': 999 }],
    ]);
    const r = mergeRoom(l, remote, {}, EN5);
    expect(r.taken).toBe(0);
    expect(r.library.modules).toEqual(l.modules);
    expect(r.library.lessons).toEqual(l.lessons);
    expect(r.library.figuren).toEqual(l.figuren);
    expect(r.library.settings).toEqual(l.settings);
    expect(r.library.deleted).toEqual(l.deleted);
    expect(r.removedModules).toEqual([]);
    expect(r.removedLessons).toEqual([]);
  });

  it('a deletion in the curriculum arrives', () => {
    const l = teacher();
    const r = mergeRoom(l, new Map<string, unknown>([['d', { 'en-l1': 500 }]]), { 'l:en-l1': 100, 'm:en-m1': 100 }, EN5);
    expect(r.removedLessons).toEqual(['en-l1']);
    expect(r.library.lessons.map((x) => x.id)).toEqual(['bio-l1']);
    expect(r.library.deleted['en-l1']).toBe(500);
  });

  it('the first sync of a colleague removes her untouched sample of this curriculum only', () => {
    const anna = seedLibrary();
    const sampleEn = { ...newModule(anna, 'Englisch', 5), id: 'sample-en', updatedAt: 0 };
    const sampleBio = { ...newModule(anna, 'Biologie', 7), id: 'sample-bio', updatedAt: 0 };
    const annaLib = { ...anna, modules: [...anna.modules, sampleEn, sampleBio] };
    const server = new Map<string, unknown>();
    send(server, teacher(), {});
    const r = mergeRoom(annaLib, server, {}, EN5);
    expect(r.removedModules).toEqual(['sample-en']);
    expect(r.library.modules.map((m) => m.id)).toEqual([...anna.modules.map((m) => m.id), 'sample-bio', 'en-m1']);
  });

  it('a change on both sides keeps the other side as an earlier version, named for the room', () => {
    const l = teacher();
    const mine = { ...l, lessons: l.lessons.map((x) => (x.id === 'en-l1' ? { ...x, title: 'Meine', updatedAt: 200 } : x)) };
    const theirs = { ...l.lessons[0], title: 'Annas', boards: [], updatedAt: 300 };
    const r = mergeRoom(mine, new Map([['l:en-l1', theirs]]), { 'l:en-l1': 100 }, EN5);
    expect(r.conflicts).toEqual(['Annas']);
    expect(r.keep).toHaveLength(1);
    expect(r.keep[0].lesson.title).toBe('Meine');
    expect(r.keep[0].lesson.boards).toEqual([board]);
    expect(r.keep[0].reason).toBe('Deine Fassung (vor dem gemeinsamen Abgleich)');
  });

  it('a deletion that arrives later with an older time still goes on, to the room and to the own devices', () => {
    const l = teacher();
    // The room has agreed on a colleague's deletion at 300 (her clock may even run ahead).
    const roomBase: Record<string, number> = { 'm:en-m1': 100, 'l:en-l1': 100, 'l:en-l9': 100, d: 300, 'd:en-l9': 300 };
    // Now the deletion from the iPad arrives through the own sync, made at 250.
    const later = { ...l, lessons: [], deleted: { ...l.deleted, 'en-l9': 300, 'en-l1': 250 } };
    const d = roomSend(later, roomBase, EN5).find((e) => e.key === 'd');
    expect(d?.value).toEqual({ 'en-l9': 300, 'en-l1': 250 });
    agreed(roomBase, d!);
    expect(roomSend(later, roomBase, EN5).find((e) => e.key === 'd')).toBeUndefined();

    // The other way: a deletion from the room goes to the iPad, even if the own base saw a newer one already.
    const ownBase: Record<string, number> = { d: 400, 'd:nb-alt': 50, 'd:bio-weg': 60 };
    const fromRoom = mergeRoom(l, new Map<string, unknown>([['d', { 'en-l1': 250 }]]), { 'l:en-l1': 100 }, EN5);
    expect(toSend(fromRoom.library, ownBase).map((e) => e.key)).toContain('d');
    // And once the own server has it, it is agreed.
    const r = mergeRemote(fromRoom.library, new Map([['d', fromRoom.library.deleted]]), ownBase);
    expect(toSend(r.library, r.base).map((e) => e.key)).not.toContain('d');
  });

  it('a lesson moved out of the curriculum is private: a colleague’s deletion does not reach it, its deletion does not go', () => {
    const l = teacher();
    const base = { 'm:en-m1': 100, 'l:en-l1': 100, 'c:fig-en': 100 };
    const moved = { ...l, lessons: l.lessons.map((x) => (x.id === 'en-l1' ? { ...x, moduleId: 'bio-m1', updatedAt: 200 } : x)) };
    const r = mergeRoom(moved, new Map<string, unknown>([['d', { 'en-l1': 300 }]]), base, EN5);
    expect(r.removedLessons).toEqual([]);
    expect(r.library.deleted['en-l1']).toBeUndefined();
    expect(roomSend(moved, base, EN5).map((e) => e.key)).toEqual([]);
    const left = forgetLeft(moved, base, EN5);
    expect(left).toEqual({ 'm:en-m1': 100, 'c:fig-en': 100 });
    // Deleted later here: stays private.
    const gone = { ...moved, lessons: moved.lessons.filter((x) => x.id !== 'en-l1'), deleted: { ...moved.deleted, 'en-l1': 400 } };
    expect(roomSend(gone, left, EN5).map((e) => e.key)).toEqual([]);
  });

  it('joining keeps a sample module whose lessons were worked on', () => {
    const anna = seedLibrary();
    const sample = anna.modules[0];
    const worked = { ...anna, lessons: anna.lessons.map((x, i) => (i === 0 ? { ...x, title: 'Bearbeitet', updatedAt: 50 } : x)) };
    const scope = { subject: sample.subject, grade: sample.grade };
    const theirs = { ...newModule(anna, sample.subject, sample.grade), id: 'shared-m', updatedAt: 100 };
    const r = mergeRoom(worked, new Map([['m:shared-m', theirs]]), {}, scope);
    expect(r.removedModules).toEqual([]);
    expect(r.library.modules.map((m) => m.id).sort()).toEqual([sample.id, 'shared-m'].sort());
    // Untouched, it goes.
    const r2 = mergeRoom(anna, new Map([['m:shared-m', theirs]]), {}, scope);
    expect(r2.removedModules).toEqual([sample.id]);
  });

  it('goes from the teacher to a colleague and back through the room, without anything private', () => {
    const server = new Map<string, unknown>();
    const tBase: Record<string, number> = {};
    const t = teacher();
    send(server, t, tBase);
    expect([...server.keys()].sort()).toEqual(['c:fig-en', 'l:en-l1', 'm:en-m1']);
    const text = JSON.stringify([...server.values()]);
    for (const secret of ['privat', 'geheim', 'LRS', 'ms-1', 'mf-en-l1', 'Mikroskop', 'Zelli', 'b1']) expect(text).not.toContain(secret);

    // Anna joins, gets it, changes the lesson and sends it back.
    const anna = { ...seedLibrary(), settings: { ...seedLibrary().settings, name: 'Anna' } };
    const a = mergeRoom(anna, server, {}, EN5);
    expect(a.library.lessons.find((x) => x.id === 'en-l1')!.boards).toEqual([]);
    const aBase = { ...a.base };
    const changed = { ...a.library, lessons: a.library.lessons.map((x) => (x.id === 'en-l1' ? { ...x, title: 'Greetings 2', changedBy: 'Anna', updatedAt: 400 } : x)) };
    expect(roomSend(a.library, aBase, EN5)).toEqual([]);
    send(server, changed, aBase);
    expect(roomSend(changed, aBase, EN5)).toEqual([]);

    // Back at the teacher: Anna's title, her own Tafelbild.
    const back = mergeRoom(t, server, { ...tBase }, EN5);
    const lesson = back.library.lessons.find((x) => x.id === 'en-l1')!;
    expect(lesson.title).toBe('Greetings 2');
    expect(lesson.boards).toEqual([board]);
    expect(back.conflicts).toEqual([]);
    // Nothing to send back: no echo.
    expect(roomSend(back.library, back.base, EN5)).toEqual([]);
    expect(roomLibrary(back.library, EN5).lessons.every((x) => x.boards.length === 0)).toBe(true);
  });
});
