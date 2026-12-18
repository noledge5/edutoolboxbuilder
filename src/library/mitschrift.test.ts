import { describe, expect, it } from 'vitest';
import { entriesOf, mergeRemote, toSend } from '../sync/merge';
import { libraryImages } from '../sync/engine';
import { boardFromInk, type Stroke } from '../model/ink';
import { packageFromModules } from './package';
import { newLesson, newModule, seedLibrary, syncLibrary } from './model';
import { readLesson } from './read';
import { boardOf, hasContent, mitschriftFiles, mitschriftenOf, orphanMitschriften, readMitschrift, readMitschriften, runningOf, slidesChanged, startMitschrift, withInk, withMitschrift } from './mitschrift';
import type { Lesson, Library, Mitschrift } from './types';

const T = new Date(2026, 11, 17, 9, 41).getTime();
const stroke = (x = 10): Stroke => ({ tool: 'pen', color: 'dark', size: 9, points: [x, 20, 0.5, x + 30, 40, 0.7], pressure: true, line: false, arrow: false });

function lib(): Library {
  const l = seedLibrary();
  const m = { ...newModule(l, 'Englisch', 5), id: 'm1', number: 1, title: 'Hello', updatedAt: 100 };
  const base = newLesson(l, m);
  const oldBoard = { id: 'tb1', name: 'Tafelbild 1.12.2026', at: 50, pages: [{ id: 'p1', slideId: 's1', after: '', paper: 'white', strokes: [stroke()] }] };
  const a: Lesson = readLesson({
    ...base,
    id: 'a',
    moduleId: 'm1',
    number: 1,
    title: 'Greetings',
    slides: [
      { id: 's1', layout: 'image', title: 'Hello', image: 'img-slide' },
      { id: 's2', layout: 'title', title: 'Bye' },
    ],
    boards: [oldBoard],
    updatedAt: 100,
  })!;
  return { ...l, modules: [m], lessons: [a], reviews: [], mine: [], mitschriften: [], deleted: {} };
}

/** A session: two strokes on slide 1 and a grid Tafel after it with one stroke. */
function written(l: Library, now = T): Mitschrift {
  const lesson = l.lessons[0];
  const m = startMitschrift(lesson.id, lesson.slides, lesson.slideDesign, false, 'mac', now);
  const board = boardFromInk({ s1: [stroke(), stroke(200)], t1: [stroke(400)] }, [{ id: 't1', after: 's1', paper: 'grid' }], ['s1', 's2'], m.name, now);
  return withInk(m, board, 't1', now + 1000);
}

describe('Mitschrift', () => {
  it('holds what was written per page, with the slides as they were shown', () => {
    const l = lib();
    const m = written(l);
    expect(m.id).toMatch(/^ms-/);
    expect(m.name).toBe('Mitschrift 17.12.2026');
    expect(m.endedAt).toBe(0);
    expect(m.at).toBe('t1');
    expect(m.snapshot.slides.map((s) => s.id)).toEqual(['s1', 's2']);
    expect(m.pages.map((p) => [p.kind, p.slideId, p.after, p.paper, p.strokes.length, p.w, p.h])).toEqual([
      ['folie', 's1', '', 'white', 2, 1920, 1080],
      ['tafel', '', 's1', 'grid', 1, 1920, 1080],
    ]);
    expect(hasContent(m)).toBe(true);
    // The snapshot is a copy: changing the lesson later does not change it.
    l.lessons[0].slides[0].title = 'Changed';
    expect(m.snapshot.slides[0].title).toBe('Hello');
    expect(slidesChanged(m, l.lessons[0].slides, l.lessons[0].slideDesign)).toBe(true);
    expect(slidesChanged(m, m.snapshot.slides, m.snapshot.slideDesign)).toBe(false);
  });

  it('goes back to the presenter as a Tafelbild with the same pages', () => {
    const m = written(lib());
    const b = boardOf(m);
    expect(b.id).toBe(m.id);
    expect(b.pages.map((p) => [p.slideId, p.after, p.paper, p.strokes.length])).toEqual([
      ['s1', '', 'white', 2],
      ['', 's1', 'grid', 1],
    ]);
    // Written again from that board: the same page ids (no new ones on every save).
    const again = withInk(m, b, 's1', T + 2000);
    expect(again.pages.map((p) => p.id)).toEqual(m.pages.map((p) => p.id));
  });

  it('keeps text boxes and pictures of a page when the strokes change, and anchors', () => {
    const m = written(lib());
    const withText: Mitschrift = { ...m, pages: m.pages.map((p, k) => (k === 0 ? { ...p, texts: [{ id: 't', x: 1, y: 2, w: 300, text: 'Hi', size: 'gross', color: 'red', anchor: { block: 'b1', dx: 4, dy: 5 } }] } : p)) };
    const b = boardFromInk({}, [], ['s1', 's2'], m.name, T);
    const next = withInk(withText, b, 's1', T + 5000);
    expect(next.pages).toHaveLength(1);
    expect(next.pages[0].strokes).toEqual([]);
    expect(next.pages[0].texts[0].text).toBe('Hi');
    const read = readMitschrift(JSON.parse(JSON.stringify(next)))!;
    expect(read.pages[0].texts[0]).toEqual({ id: 't', x: 1, y: 2, w: 300, text: 'Hi', size: 'gross', color: 'red', anchor: { block: 'b1', dx: 4, dy: 5 } });
  });

  it('reads what is stored, leaves out broken ones and newer formats', () => {
    const m = written(lib());
    expect(readMitschrift(JSON.parse(JSON.stringify(m)))).toEqual(m);
    expect(readMitschrift({ ...m, v: 2 })).toBeNull();
    expect(readMitschrift({ ...m, lessonId: '' })).toBeNull();
    expect(readMitschrift(null)).toBeNull();
    // A page of an unknown kind stays out, the rest is kept.
    const odd = readMitschrift({ ...m, pages: [...m.pages, { id: 'x', kind: 'pdf', strokes: [] }] })!;
    expect(odd.pages).toHaveLength(2);
    expect(readMitschriften([m, 'kaputt', {}])).toHaveLength(1);
  });

  it('knows the one that was not ended, and lists the newest first', () => {
    const l = lib();
    const ended = { ...written(l, T - 86400000), endedAt: T - 86000000 };
    const running = written(l, T);
    const empty = startMitschrift('a', [], 'organisch', false, 'mac', T + 9);
    const list = [ended, running, empty];
    expect(runningOf(list, 'a', 'mac')?.id).toBe(running.id);
    expect(runningOf([ended], 'a', 'mac')).toBeNull();
    // Not ended on the iPad: the Mac does not offer to go on with it (the iPad may still write into it).
    expect(runningOf(list, 'a', 'ipad')).toBeNull();
    const withAll = { ...l, mitschriften: list };
    expect(mitschriftenOf(withAll, 'a').map((m) => m.id)).toEqual([running.id, empty.id, ended.id]);
    expect(withMitschrift([ended], { ...ended, name: '7a' })).toEqual([{ ...ended, name: '7a' }]);
  });

  it('is not part of the lesson: the old Tafelbilder stay as they are, the lesson is not changed', () => {
    const l = lib();
    const before = JSON.stringify(l.lessons[0]);
    const m = written(l);
    const next = { ...l, mitschriften: withMitschrift(l.mitschriften ?? [], m) };
    expect(JSON.stringify(next.lessons[0])).toBe(before);
    expect(next.lessons[0].boards.map((b) => b.id)).toEqual(['tb1']);
    // Read again (as after a reload), the old Tafelbild is unchanged.
    expect(readLesson(JSON.parse(before))!.boards).toEqual(l.lessons[0].boards);
  });

  it('never goes into a lesson entry, a Stundenpaket or anything but its own entry', () => {
    const l = lib();
    const m = { ...written(l), name: 'GEHEIM-7a' };
    const next = { ...l, mitschriften: [m] };
    const entries = entriesOf(next);
    const own = entries.filter((e) => JSON.stringify(e.value).includes('GEHEIM-7a'));
    expect(own.map((e) => e.key)).toEqual([`u:${m.id}`]);
    const pkg = JSON.stringify(packageFromModules([{ module: next.modules[0], lessons: next.lessons }]));
    expect(pkg).not.toContain('GEHEIM-7a');
    expect(pkg).not.toContain(m.id);
  });

  it('goes from one device to the other through the server, and a deletion goes too', () => {
    const mac = lib();
    const ipad = lib();
    const server = new Map<string, unknown>();
    const push = (from: Library, base: Record<string, number>) => {
      for (const e of toSend(from, base)) server.set(e.key, JSON.parse(JSON.stringify(e.value)));
    };
    // Written on the iPad, saved while presenting, then ended with a name.
    const m = { ...written(ipad), name: '7a', endedAt: T + 3000, updatedAt: T + 3000 };
    const ipadLib = { ...ipad, mitschriften: [m] };
    push(ipadLib, {});
    const r = mergeRemote(mac, server, {});
    expect(r.mitschriften.map((x) => x.id)).toEqual([m.id]);
    expect(r.library.mitschriften).toEqual([m]);
    expect(r.lessons).toEqual([]);
    // The Mac renames it later; the iPad takes the newer one.
    const renamed = { ...m, name: '7a Gruppe B', updatedAt: T + 9000 };
    push({ ...r.library, mitschriften: [renamed] }, r.base);
    const back = mergeRemote(ipadLib, server, {});
    expect(back.library.mitschriften?.[0].name).toBe('7a Gruppe B');
    // An older one from the server does not undo a newer one here.
    const stale = mergeRemote({ ...ipadLib, mitschriften: [{ ...m, name: 'neuer', updatedAt: T + 99999 }] }, server, {});
    expect(stale.mitschriften).toEqual([]);
    // Deleted on the Mac: gone on the iPad too.
    const deleted = { ...back.library.deleted, [m.id]: T + 20000 };
    push({ ...back.library, mitschriften: [], deleted }, back.base);
    const gone = mergeRemote(back.library, server, back.base);
    expect(gone.removedMitschriften).toEqual([m.id]);
    expect(gone.library.mitschriften).toEqual([]);
  });

  it('goes along in the file sync of a backup', () => {
    const here = lib();
    const m = written(here);
    const r = syncLibrary(here, { ...lib(), mitschriften: [m] });
    expect(r.library.mitschriften?.map((x) => x.id)).toEqual([m.id]);
  });

  it('keeps the pictures of its slides and pages, and goes with its lesson', () => {
    const l = lib();
    const m = written(l);
    const withPic = { ...m, pages: [{ ...m.pages[0], images: [{ id: 'i', file: 'img-page', x: 0, y: 0, w: 10, h: 10 }] }] };
    expect(mitschriftFiles([withPic]).sort()).toEqual(['img-page', 'img-slide']);
    // The slide's picture is needed by the Mitschrift even when the lesson no longer has it.
    const lessonWithout = { ...l, lessons: [{ ...l.lessons[0], slides: [] }], mitschriften: [withPic] };
    expect(libraryImages(lessonWithout)).toEqual(expect.arrayContaining(['img-slide', 'img-page']));
    expect(orphanMitschriften({ ...l, mitschriften: [m] }, [])).toEqual([]);
    expect(orphanMitschriften({ ...l, lessons: [], mitschriften: [m] }, ['a'])).toEqual([]);
    expect(orphanMitschriften({ ...l, lessons: [], mitschriften: [m] }, [])).toEqual([m.id]);
  });
});
