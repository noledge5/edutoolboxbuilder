// Datenexport der Auswertung (06.12.2026): a CSV German Excel opens with a double click.
import { describe, expect, it } from 'vitest';
import type { Lesson, Library, Module } from '../library/types';
import { klassenAuswertung } from './auswertung';
import { auswertungCsv, csvDateiname } from './datenexport';

const rf = (id: string, aussage: string) => ({ art: 'richtigfalsch' as const, id, frage: 'Stimmt das?', aussage, richtig: true });
const kompetenz = (id: string, area: string, lessons: string) => ({ id, area, lessons, g: '', m: '', e: '', domain: '' });
const modul = { id: 'm1', number: 1, title: 'Numbers', icon: '', description: '', subject: 'Englisch', grade: 5, lang: 'en', competences: [kompetenz('c1', 'Zahlen verstehen', '1'), kompetenz('c2', 'Zahlen schreiben', '2')] } as unknown as Module;
const stunde = (id: string, number: number, ids: string[]) =>
  ({ id, moduleId: 'm1', number, title: `Stunde ${number}`, doc: { pages: [] }, pool: ids.map((x) => ({ frei: true, u: rf(x, `${x} = ?`) })) }) as unknown as Lesson;
const lib = { modules: [modul], lessons: [stunde('l1', 1, ['a', 'b']), stunde('l2', 2, ['c'])], extras: [] } as unknown as Library;
const box = (b: number) => [b, 1] as [number, number];
const kinder: { id: string; name: string; tage: string[]; leitner: Record<string, [number, number]> }[] = [
  // 3 days this week (Monday 30.11.), 4 in all; a sits, b wobbles; l2 not practised
  { id: 'k1', name: 'Mia K.', tage: ['2026-11-24', '2026-11-30', '2026-12-01', '2026-12-03'], leitner: { 'l1/a': box(3), 'l1/b': box(1) } },
  // a name with a semicolon and a quote, and one that looks like a formula
  { id: 'k2', name: 'Ali; "der Große"', tage: ['2026-12-02'], leitner: { 'l1/a': box(4), 'l1/b': box(3), 'l2/c': box(2) } },
  { id: 'k3', name: '=1+1', tage: [], leitner: {} },
];
const BOM = '\uFEFF';

describe('Datenexport (CSV)', () => {
  const csv = auswertungCsv(kinder, klassenAuswertung(lib, ['l1', 'l2'], kinder), '2026-12-06');
  const zeilen = csv.slice(1).split('\r\n');

  it('starts with a BOM, separates with semicolons and ends lines with CRLF', () => {
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    expect(zeilen).toHaveLength(kinder.length + 2);
    expect(zeilen.at(-1)).toBe('');
  });

  it('has one column per competence of every region, named with the region', () => {
    expect(zeilen[0].split(';')).toEqual([
      'Name',
      'Lerntage gesamt',
      'Lerntage diese Woche',
      'Wochenziel diese Woche',
      'Englisch 5 · Modul 1: Numbers – Zahlen verstehen (% sitzt)',
      'Englisch 5 · Modul 1: Numbers – Zahlen schreiben (% sitzt)',
    ]);
  });

  it('writes one row per child: days, weekly goal, share that sits (empty when not practised)', () => {
    expect(zeilen[1]).toBe('Mia K.;4;3;ja;50;');
    expect(zeilen[2]).toBe('"Ali; ""der Große""";1;1;nein;100;0');
    expect(zeilen[3]).toBe("'=1+1;0;0;nein;;");
  });

  it('names the file after the class and the day', () => {
    expect(csvDateiname('5c', '2026-12-06')).toBe('lernquest-5c-2026-12-06.csv');
    expect(csvDateiname('7b Englisch (Übung)', '2026-12-06')).toBe('lernquest-7b-englisch-uebung-2026-12-06.csv');
    expect(csvDateiname('  ', '2026-12-06')).toBe('lernquest-klasse-2026-12-06.csv');
  });
});
