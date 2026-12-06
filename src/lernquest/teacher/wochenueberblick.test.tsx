// The weekly overview at the top of a class (06.12.2026): readable without a click.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Library } from '../../library/types';
import type { KlasseInfo } from '../server';
import { Wochenueberblick } from './Wochenueberblick';

const rf = (id: string, aussage: string) => ({ art: 'richtigfalsch' as const, id, frage: 'Stimmt das?', aussage, richtig: true });
const lib = {
  modules: [{ id: 'm1', number: 1, title: 'Numbers', icon: '', subject: 'Englisch', grade: 5, lang: 'en', competences: [{ id: 'c1', area: 'Zahlen verstehen', lessons: '1', g: '', m: '', e: '', domain: '' }] }],
  lessons: [{ id: 'l1', moduleId: 'm1', number: 1, title: 'Numbers 1–20', doc: { pages: [] }, pool: [rf('a', '12 = twelve'), rf('b', '13 = thirteen')].map((u) => ({ frei: true, u })) }],
  extras: [],
} as unknown as Library;
const kind = (name: string, a: number, tage: string[], zuletzt: string | null) => ({ id: name, name, gesperrt: false, zuletzt, geloescht: null, xp: 0, bestwerte: {}, tage, leitner: { 'l1/a': [a, 1] as [number, number] } });
const klasse = {
  id: 'k',
  name: '5c',
  code: 'X',
  geloescht: null,
  stunden: ['l1'],
  kinder: [kind('Ali', 1, ['2026-11-30', '2026-12-01', '2026-12-02'], '2026-12-04T09:00:00Z'), kind('Bea', 1, [], null), kind('Can', 2, ['2026-12-01'], '2026-12-01T09:00:00Z')],
} as unknown as KlasseInfo;
const jetzt = new Date('2026-12-06T10:00:00Z');

describe('Wochenüberblick card', () => {
  it('shows weekly goals, help, absence and the wobbling exercise at once', () => {
    const html = renderToStaticMarkup(<Wochenueberblick lib={lib} klasse={klasse} jetzt={jetzt} />);
    expect(html).toContain('Wochenüberblick');
    expect(html).toMatch(/Wochenziel geschafft.*1 <small>von 3<\/small>/);
    expect(html).toContain('Brauchen Hilfe');
    expect(html).toContain('title="Ali: Zahlen verstehen"');
    expect(html).toContain('Bea (noch nie)');
    expect(html).toContain('12 = twelve → stimmt');
    expect(html).toContain('2 von 3 falsch');
  });

  it('stays away in a class without children', () => {
    expect(renderToStaticMarkup(<Wochenueberblick lib={lib} klasse={{ ...klasse, kinder: [] }} jetzt={jetzt} />)).toBe('');
  });
});
