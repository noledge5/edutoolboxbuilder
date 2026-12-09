import { describe, expect, it } from 'vitest';
import { lessonContext } from '../ai/context';
import { mergeRemote, toSend } from '../sync/merge';
import { newLesson, newModule, seedLibrary, syncLibrary } from './model';
import { lessonBefore, readReview, readReviews, reviewBefore, reviewId, reviewOf, reviewText, withReview } from './nachbereitung';
import type { Library, Nachbereitung } from './types';

const DAY = new Date(2026, 11, 3, 10).getTime();

function lib(): Library {
  const l = seedLibrary();
  const m1 = { ...newModule(l, 'Englisch', 5), id: 'm1', number: 1, title: 'Hello', updatedAt: 100 };
  const m2 = { ...newModule(l, 'Englisch', 5), id: 'm2', number: 2, title: 'Family', updatedAt: 100 };
  const a = { ...newLesson(l, m1), id: 'a', moduleId: 'm1', number: 1, title: 'Greetings', updatedAt: 100 };
  const b = { ...newLesson(l, m1), id: 'b', moduleId: 'm1', number: 2, title: 'Telling the time', updatedAt: 100 };
  const c = { ...newLesson(l, m2), id: 'c', moduleId: 'm2', number: 1, title: 'My family', updatedAt: 100 };
  return { ...l, modules: [m1, m2], lessons: [a, b, c], reviews: [], deleted: {} };
}
const review = (lessonId: string, over: Partial<Nachbereitung> = {}): Nachbereitung => ({ id: reviewId(lessonId), lessonId, status: 'teilweise', note: 'Aufgabe 4 fehlt noch.\nquarter to üben', at: DAY, updatedAt: 200, ...over });

describe('Nachbereitung', () => {
  it('reads what it holds, one per lesson, and says it in one line', () => {
    expect(readReview({ lessonId: 'a', status: 'ja', note: '', at: DAY })).toMatchObject({ id: 'nb-a', status: 'ja' });
    expect(readReview({ lessonId: 'a', status: 'vielleicht', note: '  ' })).toBeNull();
    expect(readReview({ lessonId: 'a', status: 'quatsch', note: 'nur Notiz' })).toMatchObject({ status: '', note: 'nur Notiz' });
    expect(readReviews([{ lessonId: 'a', status: 'nein' }, null, { status: 'ja' }])).toHaveLength(1);
    expect(reviewText(review('a'))).toBe('Teilweise geschafft (3.12.): Aufgabe 4 fehlt noch. / quarter to üben');
    expect(reviewText(review('a', { status: '', at: 0 }))).toBe('Notiz: Aufgabe 4 fehlt noch. / quarter to üben');
    const list = withReview([review('a')], review('a', { status: 'ja' }));
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('ja');
  });

  it('the next lesson shows the one before, across the end of a module', () => {
    const l = { ...lib(), reviews: [review('a'), review('b', { status: 'nein', note: '' })] };
    const [a, b, c] = l.lessons;
    expect(lessonBefore(l, a)).toBeNull();
    expect(lessonBefore(l, b)?.id).toBe('a');
    expect(lessonBefore(l, c)?.id).toBe('b');
    expect(reviewBefore(l, b)?.review.status).toBe('teilweise');
    expect(reviewBefore(l, c)?.lesson.id).toBe('b');
    expect(reviewBefore(l, a)).toBeNull();
    // A lesson taken out into the Materialpool is not held in between.
    const out = { ...l, lessons: l.lessons.map((x) => (x.id === 'b' ? { ...x, takenOut: 5 } : x)) };
    expect(lessonBefore(out, out.lessons[2])?.id).toBe('a');
  });

  it('the KI knows how the lessons went and picks up what stayed open', () => {
    const l = { ...lib(), reviews: [review('a'), review('b', { status: 'ja', note: 'lief gut' })] };
    const [, b, c] = l.lessons;
    const text = lessonContext(l, l.modules[0], b);
    expect(text).toContain('## Nachbereitung der Lehrkraft');
    expect(text).toContain('- Stunde 1 „Greetings“: Teilweise geschafft (3.12.): Aufgabe 4 fehlt noch.');
    expect(text).toContain('Diese Stunde, als sie zuletzt gehalten wurde: Geschafft (3.12.): lief gut');
    expect(text).toContain('Greife das Offene am Anfang dieser Stunde auf');
    const next = lessonContext(l, l.modules[1], c);
    expect(next).toContain('- Vorheriges Modul, Stunde 2 „Telling the time“: Geschafft');
    expect(next).not.toContain('Greife das Offene');
    expect(lessonContext({ ...l, reviews: [] }, l.modules[0], b)).not.toContain('Nachbereitung');
  });

  it('syncs as its own entry: newer wins, deletions carry over', () => {
    const l = { ...lib(), reviews: [review('a', { updatedAt: 300, note: 'hier' })] };
    expect(toSend(l, {}).map((e) => e.key)).toContain('n:nb-a');
    const r = mergeRemote(l, new Map<string, unknown>([['n:nb-a', review('a', { updatedAt: 400, note: 'dort' })], ['n:nb-b', review('b')]]), { 'n:nb-a': 100 });
    expect(reviewOf(r.library, 'a')?.note).toBe('dort');
    expect(r.reviews.map((x) => x.id).sort()).toEqual(['nb-a', 'nb-b']);
    const older = mergeRemote(l, new Map<string, unknown>([['n:nb-a', review('a', { updatedAt: 250, note: 'alt' })]]), { 'n:nb-a': 100 });
    expect(reviewOf(older.library, 'a')?.note).toBe('hier');
    const gone = mergeRemote(l, new Map<string, unknown>([['d', { 'nb-a': 500 }]]), {});
    expect(gone.library.reviews).toEqual([]);
    expect(gone.removedReviews).toEqual(['nb-a']);
  });

  it('goes into a backup and back', () => {
    const here = { ...lib(), reviews: [review('a', { updatedAt: 300 })] };
    const file = { ...lib(), reviews: [review('a', { updatedAt: 400, note: 'aus der Datei' }), review('b')] };
    const merged = syncLibrary(here, file).library;
    expect(reviewOf(merged, 'a')?.note).toBe('aus der Datei');
    expect(reviewOf(merged, 'b')).not.toBeNull();
  });
});
