import { describe, expect, it } from 'vitest';
import { createBlock as b, createPage } from '../model/ops';
import type { Block, Doc, Page } from '../model/types';
import { grading } from './grading';

const page = (blocks: Block[], extra: Partial<Page> = {}): Page => ({ ...createPage(), type: 'test', blocks, ...extra });
const doc = (...pages: Page[]): Doc => ({ icon: '', lang: 'de', help: true, footer: '', code: '', pages });
const names = new Map([['k1', 'Klimadiagramme lesen']]);

describe('Korrekturbogen', () => {
  it('lists the tasks with points as numbered on the sheet, with their competence', () => {
    const d = doc(
      page([b('text', { text: 'Erwartungshorizont' })], { type: 'lehrkraft' }),
      page([b('text', { text: 'Info' }), b('open', { prompt: 'Beschreibe das **Klimadiagramm** von [[Hamburg]].', points: 6, competence: 'k1' }), b('open', { prompt: 'Ohne Punkte.' }), b('mc', { prompt: 'Kreuze an.', points: 2.5 }), b('gradescale', { thresholds: '90 | 80 | 65 | 50 | 25', half: 'ja' })]),
    );
    const g = grading(d, names);
    expect(g.rows.map((r) => [r.label, r.prompt, r.competence, r.points])).toEqual([
      ['1', 'Beschreibe das Klimadiagramm von ___.', 'Klimadiagramme lesen', 6],
      ['3', 'Kreuze an.', '', 2.5],
    ]);
    expect(g.total).toBe(8.5);
    // the sheet's own thresholds: a 1 from 90 % of 8.5 points, in half points
    expect(g.ranges[0]).toEqual({ grade: 1, from: 8, to: 8.5 });
  });

  it('names the page when pages number their tasks anew, and goes on over a back page', () => {
    const d = doc(page([b('open', { prompt: 'A', points: 2 })]), page([b('open', { prompt: 'B', points: 2 })], { back: true }), page([b('open', { prompt: 'C', points: 3, langPoints: 2 })]));
    const g = grading(d, names);
    // the back page has its own page number, its task goes on counting from the front
    expect(g.rows.map((r) => r.label)).toEqual(['S1 · 1', 'S2 · 2', 'S3 · 1']);
    expect([g.content, g.language, g.total]).toEqual([7, 2, 9]);
  });

  it('is empty without points', () => {
    expect(grading(doc(page([b('open', { prompt: 'A' })])), names).rows).toEqual([]);
  });
});
