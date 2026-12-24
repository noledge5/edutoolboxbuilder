import { describe, expect, it } from 'vitest';
import { controlEntries, controlLine, controlWords } from './selbstkontrolle';
import { createBlock, createPage } from './ops';
import { handoutPages, studentPages } from '../share/assignment';
import type { Block, Doc, Page } from './types';

const page = (blocks: Block[], p: Partial<Page> = {}): Page => ({ ...createPage(), blocks, ...p });
const doc = (...pages: Page[]): Doc => ({ icon: 'globe', lang: 'de', help: true, footer: '', code: '', pages });

const gap = createBlock('gap', { text: 'CO₂ hält [[Wärme]] zurück. Das heißt [[Treibhauseffekt]].' });
const mc = createBlock('mc', { options: 'sinkt\n*steigt\nbleibt gleich' });
const tf = createBlock('truefalse', { items: 'CO₂ ist ein Gas. | T\nDie Sonne ist kalt. | F', mode: 'tf' });
const match = createBlock('match', { left: 'Peru\nChile', right: 'Santiago\nLima', solution: '2, 1' });
const open = createBlock('open', { prompt: 'Begründe.', solution: 'Weil die {{Folie}} die Wärme hält.' });
const long = createBlock('open', { prompt: 'Begründe.', solution: 'Lorem '.repeat(60) });
const draw = createBlock('draw', {});

it('nimmt die Lücken des Merksatzes mit, der keine Nummer hat', () => {
  const c = createBlock('control', { mode: 'mix' });
  const d = doc(page([gap, createBlock('merksatz', { text: 'CO₂ [[verstärkt]] ihn ___.' }), createBlock('merksatz', { text: 'Ohne Lücke.' }), c]));
  expect(controlEntries(d, c.id)[1]).toEqual({ num: 0, answers: ['verstärkt'], words: true });
  expect(controlEntries(d, c.id)).toHaveLength(2);
  expect(controlWords(d, c).words.sort()).toEqual(['Treibhauseffekt', 'Wärme', 'verstärkt'].sort());
  expect(controlWords(d, c).missing).toEqual([]);
});

it('lässt den Knicktest aus, der seine Lösungen selbst zeigt', () => {
  const c = createBlock('control', {});
  const rows = 'Lineal | ruler\nPause | break';
  expect(controlEntries(doc(page([createBlock('foldtest', { rows }), gap, c])), c.id).map((e) => e.num)).toEqual([2]);
  expect(controlEntries(doc(page([createBlock('foldtest', { rows, mode: 'test' }), gap, c])), c.id).map((e) => e.num)).toEqual([1, 2]);
});

it('reiht Antworten ohne doppelte Satzzeichen auf', () => {
  expect(controlLine(['−18', '15'])).toBe('−18, 15');
  expect(controlLine(['Er ist stetig gestiegen.', 'das Glas mit der Folie'])).toBe('Er ist stetig gestiegen; das Glas mit der Folie');
  expect(controlLine(['Fell: Fuchs, Reh', 'Federn: Eule'])).toBe('Fell: Fuchs, Reh; Federn: Eule');
});

describe('Selbstkontrolle', () => {
  it('liest die Lösungen der Aufgaben auf demselben Blatt aus, mit ihren Nummern', () => {
    const c = createBlock('control', {});
    const d = doc(page([createBlock('text', {}), gap, mc, tf, match, open, long, draw, c]), page([createBlock('gap', { text: 'Andere [[Seite]]' })]));
    expect(controlEntries(d, c.id)).toEqual([
      { num: 1, answers: ['Wärme', 'Treibhauseffekt'], words: true },
      { num: 2, answers: ['steigt'], words: true },
      { num: 3, answers: ['richtig', 'falsch'], words: false },
      { num: 4, answers: ['Peru – Lima', 'Chile – Santiago'], words: false },
      { num: 5, answers: ['Weil die Folie die Wärme hält.'], words: false },
      // Too long for a strip, and nothing to check: the teacher sees which ones are missing.
      { num: 6, answers: [], words: false },
      { num: 7, answers: [], words: false },
    ]);
  });

  it('zählt auf der Rückseite weiter und nimmt die Vorderseite dazu', () => {
    const c = createBlock('control', {});
    const d = doc(page([gap]), page([mc, c], { back: true }));
    expect(controlEntries(d, c.id).map((e) => e.num)).toEqual([1, 2]);
  });

  it('mischt nur Wörter, mit den Wörtern, die übrig bleiben, und jedes Mal gleich', () => {
    const c = createBlock('control', { extra: 'Ozonloch\nWärme' });
    const d = doc(page([gap, mc, tf, c]));
    const w = controlWords(d, c);
    expect([...w.words].sort()).toEqual(['Ozonloch', 'Treibhauseffekt', 'Wärme', 'steigt'].sort());
    expect(w.left).toBe(1);
    expect(w.missing).toEqual([3]);
    expect(controlWords(d, c).words).toEqual(w.words);
  });

  it('verrät im digitalen Test nichts: der Baustein geht nicht mit hinaus', () => {
    const c = createBlock('control', {});
    const out = studentPages(handoutPages(doc(page([gap, c])), null), 'test');
    expect(out.flatMap((p) => p.blocks).map((b) => b.type)).toEqual(['gap']);
    expect(JSON.stringify(out)).not.toContain('Treibhauseffekt');
  });
});
