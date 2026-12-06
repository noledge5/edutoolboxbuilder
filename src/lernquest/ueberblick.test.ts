// Wochenüberblick for the teacher (06.12.2026): weekly goals, who needs help, what wobbles, who has been away.
import { describe, expect, it } from 'vitest';
import type { Lesson, Library, Module } from '../library/types';
import { klassenAuswertung } from './auswertung';
import { wochenUeberblick } from './ueberblick';

const rf = (id: string) => ({ art: 'richtigfalsch' as const, id, frage: 'Stimmt das?', aussage: `${id} = ?`, richtig: true });
const modul = {
  id: 'm1', number: 1, title: 'Numbers', icon: '', description: '', subject: 'Englisch', grade: 5, lang: 'en',
  competences: [{ id: 'c1', area: 'Zahlen verstehen', lessons: '1', g: '', m: '', e: '', domain: '' }],
} as unknown as Module;
const lib = {
  modules: [modul],
  lessons: [{ id: 'l1', moduleId: 'm1', number: 1, title: 'Numbers', doc: { pages: [] }, pool: ['a', 'b', 'c', 'd'].map((x) => ({ frei: true, u: rf(x) })) } as unknown as Lesson],
  extras: [],
} as unknown as Library;
const box = (b: number) => [b, 1] as [number, number];
// Sunday 06.12.2026; this week starts on Monday 30.11., last week on 23.11.
const jetzt = new Date('2026-12-06T10:00:00Z');
const kinder: { id: string; name: string; tage: string[]; zuletzt: string | null; leitner: Record<string, [number, number]> }[] = [
  { id: 'ali', name: 'Ali', tage: ['2026-11-30', '2026-12-01', '2026-12-04'], zuletzt: '2026-12-05T08:00:00Z', leitner: { 'l1/a': box(1), 'l1/b': box(1), 'l1/c': box(3) } },
  { id: 'bea', name: 'Bea', tage: ['2026-11-23', '2026-11-24', '2026-11-26'], zuletzt: '2026-11-28T08:00:00Z', leitner: { 'l1/a': box(1), 'l1/b': box(1), 'l1/c': box(1) } },
  { id: 'can', name: 'Can', tage: [], zuletzt: null, leitner: { 'l1/a': box(1), 'l1/b': box(3) } },
  { id: 'dana', name: 'Dana', tage: ['2026-12-01'], zuletzt: '2026-11-29T11:00:00Z', leitner: { 'l1/a': box(4), 'l1/b': box(4), 'l1/c': box(4) } },
];

describe('Wochenüberblick', () => {
  const u = wochenUeberblick(kinder, klassenAuswertung(lib, ['l1'], kinder), jetzt);

  it('counts the weekly goal this week and last week', () => {
    expect(u.kinder).toBe(4);
    expect(u.ziel).toBe(1);
    expect(u.zielLetzteWoche).toBe(1);
  });

  it('names who needs help, as „Brauchen Hilfe“ in the evaluation, with the competence', () => {
    // Ali: 2 of 3 last wrong, Bea: all, Can: 1 of 2 (half is enough); Dana: nothing wrong
    expect(u.hilfe).toEqual([
      { name: 'Ali', wo: ['Zahlen verstehen'] },
      { name: 'Bea', wo: ['Zahlen verstehen'] },
      { name: 'Can', wo: ['Zahlen verstehen'] },
    ]);
  });

  it('shows at most three wobbling exercises, the highest share wrong first', () => {
    expect(u.wackelt.map((s) => [s.u.id, s.falsch, s.geuebt])).toEqual([
      ['a', 3, 4],
      ['b', 2, 4],
    ]);
  });

  it('counts children away for seven days or more, and those never there', () => {
    // Bea 8 days, Can never; Dana 6 days 23 hours: still there
    expect(u.weg).toEqual([
      { name: 'Bea', nie: false },
      { name: 'Can', nie: true },
    ]);
  });

  it('is empty without children', () => {
    const leer = wochenUeberblick([], [], jetzt);
    expect([leer.kinder, leer.ziel, leer.hilfe.length, leer.wackelt.length, leer.weg.length]).toEqual([0, 0, 0, 0, 0]);
  });
});
