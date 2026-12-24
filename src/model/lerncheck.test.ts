import { describe, expect, it } from 'vitest';
import { addForLearning, lernCheck, minutesText, taskMinutes } from './lerncheck';
import { controlEntries } from './selbstkontrolle';
import { createBlock, createPage } from './ops';
import { seedDoc } from './seed';
import type { Block, Doc, Page } from './types';

const page = (blocks: Block[], p: Partial<Page> = {}): Page => ({ ...createPage(), blocks, ...p });
const doc = (...pages: Page[]): Doc => ({ icon: 'globe', lang: 'de', help: true, footer: '', code: '', pages });
const sign = (d: Doc, key: string, canRecall = true) => lernCheck(d, { canRecall }).signs.find((s) => s.key === key);

const mc = () => createBlock('mc', { prompt: 'Kreuze an.', options: '*a\nb\nc' });
const gap = () => createBlock('gap', { prompt: 'Ergänze.', text: 'Eins [[zwei]] drei [[vier]].' });
const explain = () => createBlock('open', { prompt: 'Begründe deine Wahl.', lines: 2, solution: 'Weil a.' });

describe('Zeit', () => {
  it('rechnet mit dem, was geschrieben, gelesen und eingetragen wird', () => {
    const short = createBlock('open', { prompt: 'Nenne …', lines: 1 });
    const long = createBlock('open', { prompt: 'Nenne …', lines: 8 });
    expect(taskMinutes(long, 2)).toBeGreaterThan(taskMinutes(short, 2) * 3);
    // Grades 5 and 6 read and write more slowly.
    expect(taskMinutes(long, 1)).toBeGreaterThan(taskMinutes(long, 2));
    expect(taskMinutes(createBlock('text', { text: 'Wort '.repeat(280) }), 2)).toBeCloseTo(2, 0);
    // A picture without anything to do costs next to nothing, a teacher block nothing.
    expect(taskMinutes(createBlock('plan', {}), 2)).toBe(0);
  });

  it('sagt es grob, auf fünf Minuten gerundet, und zählt die Lehrkraft-Seite nicht mit', () => {
    expect(minutesText(0)).toBe('');
    expect(minutesText(2)).toBe('etwa 5 Min.');
    expect(minutesText(23.4)).toBe('etwa 25 Min.');
    const d = seedDoc();
    const m = lernCheck(d, { canRecall: false }).minutes;
    expect(m).toBeGreaterThan(10);
    expect(m).toBeLessThan(45);
    expect(lernCheck({ ...d, pages: [page([explain()], { type: 'lehrkraft' }), ...d.pages] }, { canRecall: false }).minutes).toBe(m);
  });

  it('warnt, wenn das Blatt nicht in eine Stunde passt', () => {
    expect(sign(doc(page([mc()])), 'zeit')).toMatchObject({ ok: true });
    expect(sign(doc(page(Array.from({ length: 12 }, () => createBlock('open', { prompt: 'Beschreibe.', lines: 5 })))), 'zeit')).toMatchObject({ ok: false });
  });
});

describe('Lern-Check', () => {
  it('sucht Abruf, Denken und Rückmeldung', () => {
    const plain = doc(page([mc(), gap()]));
    expect(lernCheck(plain, { canRecall: true }).signs.filter((s) => !s.ok).map((s) => [s.key, s.add])).toEqual([
      ['abruf', 'warmup'],
      ['denken', 'erklaeren'],
      ['rueckmeldung', 'control'],
    ]);
    const good = doc(page([createBlock('warmup', {}), mc(), explain(), createBlock('control', {})]));
    expect(lernCheck(good, { canRecall: true }).signs.every((s) => s.ok)).toBe(true);
  });

  it('erkennt Denkaufgaben am Auftrag, nicht an ähnlichen Wörtern', () => {
    const thinks = (prompt: string) => sign(doc(page([createBlock('mc', { prompt, options: '*a\nb' })])), 'denken')?.ok;
    for (const q of ['Werte das Diagramm aus.', 'Nimm Stellung zu der Aussage.', 'Begründe.', 'Warum steigt der Wert?', 'Entwickle einen Vorschlag.', 'Vergleiche die Tiere.', 'Explain why.']) expect(thinks(q), q).toBe(true);
    for (const q of ['Lies die Werte ab.', 'Wie hat sich der CO₂-Gehalt entwickelt?', 'Löse das Kreuzworträtsel.', 'Beschrifte die Gestalten.', 'Nimm einen Stift.', 'Kreuze an.']) expect(thinks(q), q).toBe(false);
  });

  it('fragt in Englisch nach dem freien Sprechen und Schreiben', () => {
    const en = (...blocks: Block[]) => sign({ ...doc(page(blocks)), lang: 'en' }, 'denken');
    const forms = createBlock('gap', { prompt: 'Complete the sentences.', text: 'She [[goes]] home.' });
    expect(en(forms)).toMatchObject({ ok: false, title: 'Sprache benutzen', add: 'erklaeren' });
    expect(en(forms, createBlock('open', { prompt: 'Ask your partner: What is your favourite day?', lines: 2 }))).toMatchObject({ ok: true });
    expect(en(forms, createBlock('rolecards', {}))).toMatchObject({ ok: true });
    expect(en(createBlock('match', { prompt: 'Match the partners.' }))).toMatchObject({ ok: false });
    const added = addForLearning({ ...doc(page([forms])), lang: 'en' }, 'erklaeren');
    expect(sign(added.doc, 'denken')).toMatchObject({ ok: true });
  });

  it('kennt die Denkaufgaben der Informatik', () => {
    const thinks = (prompt: string) => sign(doc(page([createBlock('open', { prompt })])), 'denken')?.ok;
    for (const q of ['Ändere das Programm so, dass es bis 100 zählt.', 'Was gibt das Programm aus?', 'Leite aus der Karte ab, wo es trocken ist.']) expect(thinks(q), q).toBe(true);
    expect(thinks('Schreibe die Zahlen ab.')).toBe(false);
  });

  it('verlangt keinen Abruf in der ersten Stunde, und nimmt die Abrufphase im Verlauf', () => {
    expect(sign(doc(page([mc()])), 'abruf', false)).toBeUndefined();
    const plan = page([createBlock('plan', { rows: '0–5 | Abrufphase | 3 Fragen | Einzel | Heft' })], { type: 'lehrkraft' });
    expect(sign(doc(plan, page([mc()])), 'abruf')).toMatchObject({ ok: true });
  });

  it('zeigt die schwere Aufgabe ohne Hilfe', () => {
    const hard = createBlock('writing', { prompt: 'Verfasse einen Bericht.', starters: '', lines: 6, checklist: '' });
    expect(sign(doc(page([mc(), hard])), 'hilfe')).toMatchObject({ ok: false, blockId: hard.id });
    expect(sign(doc(page([mc(), { ...hard, props: { ...hard.props, tip: 'Beginne mit dem Ort.' } }])), 'hilfe')).toMatchObject({ ok: true });
    expect(sign(doc(page([createBlock('wordbank', {}), hard])), 'hilfe')).toMatchObject({ ok: true });
    // Nothing demanding on the sheet: nothing to say.
    expect(sign(doc(page([mc()])), 'hilfe')).toBeUndefined();
  });

  it('sagt im Test nur die Zeit', () => {
    expect(lernCheck(doc(page([mc(), gap()], { type: 'test' })), { canRecall: true }).signs.map((s) => s.key)).toEqual(['zeit']);
  });

  it('sagt auf einem leeren Blatt nichts', () => {
    expect(lernCheck(doc(page([])), { canRecall: true })).toEqual({ minutes: 0, signs: [] });
  });
});

describe('Ein Klick', () => {
  it('setzt den Rückblick an den Anfang des ersten Schülerblatts', () => {
    const d = doc(page([], { type: 'lehrkraft' }), page([mc()]));
    const r = addForLearning(d, 'warmup', 'Frage? | Antwort | Stunde 1');
    expect(r.doc.pages[1].blocks.map((b) => b.type)).toEqual(['warmup', 'mc']);
    expect(r.doc.pages[1].blocks[0].props.items).toBe('Frage? | Antwort | Stunde 1');
    expect(sign(r.doc, 'abruf')).toMatchObject({ ok: true });
  });

  it('setzt auf jedes Blatt mit Lösungen eine Selbstkontrolle, auf die Rückseite, wenn es eine gibt', () => {
    const d = doc(page([mc()]), page([gap()], { back: true }), page([createBlock('text', {})]), page([mc(), createBlock('control', {})]), page([gap()]));
    const r = addForLearning(d, 'control');
    expect(r.doc.pages.map((p) => p.blocks.map((b) => b.type).join(' '))).toEqual(['mc', 'gap control', 'text', 'mc control', 'gap control']);
    expect(r.ids).toHaveLength(2);
    expect(controlEntries(r.doc, r.ids[0])).toHaveLength(2);
  });

  it('setzt die Erklär-Aufgabe vor die Selbstkontrolle', () => {
    const r = addForLearning(doc(page([mc(), createBlock('control', {})])), 'erklaeren');
    expect(r.doc.pages[0].blocks.map((b) => b.type)).toEqual(['mc', 'open', 'control']);
    expect(sign(r.doc, 'denken')).toMatchObject({ ok: true });
  });
});

it('findet die Lösungen auch, wenn die Selbstkontrolle allein auf das nächste Blatt rutscht', () => {
  const c = createBlock('control', {});
  expect(controlEntries(doc(page([mc()]), page([gap()], { back: true }), page([c])), c.id).map((e) => e.num)).toEqual([1, 2]);
});
