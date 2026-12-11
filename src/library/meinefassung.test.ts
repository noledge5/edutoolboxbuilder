import { describe, expect, it } from 'vitest';
import { mergeRemote, toSend } from '../sync/merge';
import { libraryImages } from '../sync/engine';
import { lastChange, newLesson, newModule, seedLibrary, syncLibrary } from './model';
import { readLesson } from './read';
import { asMine, makeMine, mineFiles, mineId, mineOf, newsText, orphanMines, readMine, readMines, sharedNews, withMine } from './meinefassung';
import type { Lesson, Library, MeineFassung } from './types';
import type { Block } from '../model/types';

const DAY = new Date(2026, 11, 3, 10).getTime();
const picture = (id: string, image: string): Block => ({ id, type: 'image', span: 12, props: { image } }) as Block;

function lib(): Library {
  const l = seedLibrary();
  const m = { ...newModule(l, 'Englisch', 5), id: 'm1', number: 1, title: 'Hello', updatedAt: 100 };
  const base = newLesson(l, m);
  // Read like a stored lesson, so the sheet and slides have all their fields.
  const a: Lesson = readLesson({
    ...base,
    id: 'a',
    moduleId: 'm1',
    number: 1,
    title: 'Greetings',
    doc: { ...base.doc, pages: [{ ...base.doc.pages[0], blocks: [picture('b1', 'img-shared')] }] },
    slides: [{ id: 's1', layout: 'image', title: 'Hello', image: 'img-slide' } as Lesson['slides'][number]],
    changedBy: 'Anna',
    updatedAt: 100,
  })!;
  return { ...l, modules: [m], lessons: [a], reviews: [], mine: [], deleted: {} };
}

describe('Meine Fassung', () => {
  it('starts as a copy of the shared lesson that changing does not touch the shared one', () => {
    const l = lib();
    const a = l.lessons[0];
    const f = makeMine(a, 500);
    expect(f).toMatchObject({ id: 'mf-a', lessonId: 'a', slideDesign: a.slideDesign, boards: [], seen: 100, updatedAt: 500 });
    expect(f.id).toBe(mineId('a'));
    f.doc.pages[0].blocks[0].props.image = 'img-mine';
    f.slides[0].title = 'Hi';
    expect(a.doc.pages[0].blocks[0].props.image).toBe('img-shared');
    expect(a.slides[0].title).toBe('Hello');
    // Shown as the lesson: her sheet and slides, everything else of the shared lesson.
    const shown = asMine(a, f);
    expect(shown).toMatchObject({ id: 'a', title: 'Greetings', number: 1, changedBy: 'Anna' });
    expect(shown.slides[0].title).toBe('Hi');
    expect(mineFiles([f]).sort()).toEqual(['img-mine', 'img-slide']);
  });

  it('reads what is stored, one per lesson', () => {
    const f = makeMine(lib().lessons[0], 500);
    expect(readMine(JSON.parse(JSON.stringify(f)))).toEqual(f);
    expect(readMine({ ...f, lessonId: '' })).toBeNull();
    // Older or partial entries get defaults; one without a sheet is broken.
    expect(readMine({ lessonId: 'a', doc: f.doc })).toMatchObject({ id: 'mf-a', slides: [], slideDesign: 'organisch', boards: [], seen: 0 });
    expect(readMine({ lessonId: 'a' })).toBeNull();
    expect(readMines([f, null, { doc: {} }])).toHaveLength(1);
    const list = withMine([f], { ...f, seen: 300 });
    expect(list).toHaveLength(1);
    expect(list[0].seen).toBe(300);
    expect(mineOf({ ...lib(), mine: list }, 'a')?.seen).toBe(300);
    expect(mineOf(lib(), 'a')).toBeNull();
  });

  it('points out when a colleague changed the shared lesson after it', () => {
    const a = lib().lessons[0];
    const f = makeMine(a, 500);
    expect(sharedNews(a, f, 'Lena')).toBeNull();
    const later = { ...a, updatedAt: DAY, changedBy: 'Anna' };
    expect(sharedNews(later, f, 'Lena')).toEqual({ by: 'Anna', at: DAY });
    expect(newsText({ by: 'Anna', at: DAY })).toBe('Anna hat die gemeinsame Stunde am 3.12. geändert, nachdem du deine Fassung angelegt hast.');
    // Her own change, or one without a name, is not news; nor after „Gesehen“.
    expect(sharedNews({ ...later, changedBy: 'Lena' }, f, 'Lena')).toBeNull();
    expect(sharedNews({ ...later, changedBy: undefined }, f, 'Lena')).toBeNull();
    expect(sharedNews(later, { ...f, seen: DAY }, 'Lena')).toBeNull();
  });

  it('syncs between her own devices as its own entry: the newer wins, a deletion stays', () => {
    const here = lib();
    const f = makeMine(here.lessons[0], 500);
    const withF = { ...here, mine: [f] };
    expect(toSend(withF, {}).map((e) => e.key)).toContain('f:mf-a');
    expect(libraryImages(withF)).toEqual(expect.arrayContaining(['img-shared', 'img-slide']));
    expect(lastChange(withF)).toBe(500);

    // From the other device: newer wins, older is left.
    const newer: MeineFassung = { ...f, seen: 400, updatedAt: 600 };
    const r = mergeRemote(withF, new Map([['f:mf-a', newer]]), {});
    expect(r.mine).toEqual([newer]);
    expect(r.library.mine?.[0].updatedAt).toBe(600);
    expect(r.base['f:mf-a']).toBe(600);
    const old = mergeRemote(withF, new Map([['f:mf-a', { ...f, updatedAt: 300 }]]), {});
    expect(old.mine).toEqual([]);
    expect(old.library.mine?.[0].updatedAt).toBe(500);

    // Deleted there after it was last changed here: gone here too.
    const gone = mergeRemote(withF, new Map([['d', { 'mf-a': 700 }]]), {});
    expect(gone.removedMine).toEqual(['mf-a']);
    expect(gone.library.mine).toEqual([]);

    // The backup file of the library carries it too.
    const merged = syncLibrary({ ...here, mine: [] }, withF);
    expect(merged.library.mine).toEqual([f]);
  });

  it('a change on both devices is reported, and „Gesehen“ on one never undoes the other', () => {
    const here = lib();
    const f = makeMine(here.lessons[0], 500);
    // Changed here since the last agreement (base 500, now 800), and there too (900): the newer wins, it is reported,
    // and what was marked seen here stays seen.
    const changed = { ...here, mine: [{ ...f, seen: 700, updatedAt: 800 }] };
    const r = mergeRemote(changed, new Map([['f:mf-a', { ...f, seen: 100, updatedAt: 900 }]]), { 'f:mf-a': 500 });
    expect(r.mineConflicts).toEqual(['a']);
    expect(r.library.mine?.[0]).toMatchObject({ updatedAt: 900, seen: 700 });
    // Only seen there: the content here stays, it takes the later seen without counting as a change.
    const seenThere = mergeRemote({ ...here, mine: [f] }, new Map([['f:mf-a', { ...f, seen: 650 }]]), { 'f:mf-a': 500 });
    expect(seenThere.mineConflicts).toEqual([]);
    expect(seenThere.library.mine?.[0]).toMatchObject({ updatedAt: 500, seen: 650 });
  });

  it('goes when its lesson is gone for good, not while the lesson is in the trash', () => {
    const l = { ...lib(), mine: [makeMine(lib().lessons[0], 500), { ...makeMine(lib().lessons[0], 500), id: 'mf-x', lessonId: 'x' }, { ...makeMine(lib().lessons[0], 500), id: 'mf-y', lessonId: 'y' }] };
    expect(orphanMines(l, ['y'])).toEqual(['mf-x']);
  });
});
