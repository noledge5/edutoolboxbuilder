import { describe, expect, it } from 'vitest';
import { buildScaffold, scaffoldsFor, subjectBlocks, unfilled } from './geruest';
import { normalizeDoc } from './normalize';
import { seedDoc } from './seed';
import { gapTokens } from './luecken';
import { segments, str } from './text';
import type { Doc } from './types';

const SUBJECTS = [
  ['Englisch', 'en'],
  ['Geographie', 'de'],
  ['Informatik', 'de'],
  ['Biologie', 'de'],
] as const;

describe('scaffolds for an empty sheet', () => {
  it('has some for each subject, each with its own', () => {
    const names = SUBJECTS.map(([s, l]) => scaffoldsFor(s, l).map((x) => x.title));
    expect(names[0]).toContain('Lesen');
    expect(names[1]).toContain('Diagramm auswerten');
    expect(names[2]).toContain('Programm verstehen');
    for (const n of names) expect(n.length).toBeGreaterThanOrEqual(3);
  });

  it('writes English sheets in English and the others in German', () => {
    for (const s of scaffoldsFor('Englisch', 'en')) for (const b of buildScaffold(s, 'Englisch', 'en')) expect(str(b.props.prompt), s.title).not.toMatch(/\b(der|die|das|und|dein)\b/i);
    for (const s of scaffoldsFor('Informatik', 'de')) for (const b of buildScaffold(s, 'Informatik', 'de')) expect(str(b.props.prompt), s.title).not.toMatch(/\b(the|and|your)\b/i);
  });

  it('starts with questions from earlier lessons when there are some', () => {
    const [s] = scaffoldsFor('Geographie', 'de');
    expect(buildScaffold(s, 'Geographie', 'de', 'Was ist Magma? | Schmelze | Stunde 1')[0]).toMatchObject({ type: 'warmup', props: { items: 'Was ist Magma? | Schmelze | Stunde 1' } });
    expect(buildScaffold(s, 'Geographie', 'de', '')[0].type).not.toBe('warmup');
  });

  it('makes blocks a sheet can keep, with thinking after reading', () => {
    for (const [subject, lang] of SUBJECTS)
      for (const s of scaffoldsFor(subject, lang)) {
        const blocks = buildScaffold(s, subject, lang);
        const doc: Doc = { ...seedDoc(), lang, pages: [{ ...seedDoc().pages[0], blocks }] };
        expect(normalizeDoc(JSON.parse(JSON.stringify(doc))).pages[0].blocks.map((b) => b.type), s.title).toEqual(blocks.map((b) => b.type));
        expect(new Set(blocks.map((b) => b.id)).size).toBe(blocks.length);
        // At least one task asks for a sentence of one's own.
        expect(blocks.some((b) => ['open', 'writing', 'rolecards'].includes(b.type)), s.title).toBe(true);
      }
  });

  it('gives every gap its solution', () => {
    for (const [subject, lang] of SUBJECTS)
      for (const s of scaffoldsFor(subject, lang)) for (const b of buildScaffold(s, subject, lang)) for (const g of segments(b.props.text).filter((x) => x.blank)) expect(g.solution, `${s.title}: ${str(b.props.text)}`).toBeTruthy();
    expect(gapTokens('').length).toBe(0);
  });
});

describe('sample text left on a sheet', () => {
  const page = (blocks: Doc['pages'][number]['blocks']): Doc => ({ ...seedDoc(), pages: [{ ...seedDoc().pages[0], blocks }] });

  it('finds what a scaffold still waits for, and nothing once it is written', () => {
    const [s] = scaffoldsFor('Geographie', 'de').filter((x) => x.title === 'Text und Fachwörter');
    const blocks = buildScaffold(s, 'Geographie', 'de');
    expect(unfilled(page(blocks)).length).toBeGreaterThan(1);
    const written = blocks.map((b) => ({ ...b, props: { ...b.props, text: 'Magma steigt auf.', left: 'Magma\nLava', right: 'über der Erde\nunter der Erde', words: 'Magma' } }));
    expect(unfilled(page(written))).toEqual([]);
  });

  it('says nothing about the ready sheets of the first start', () => {
    expect(unfilled(seedDoc())).toEqual([]);
  });
});

describe('blocks of a subject', () => {
  it('names the usual ones, those for a language only in English', () => {
    expect(subjectBlocks('Englisch')).toContain('vocab');
    expect(subjectBlocks('Informatik')).toContain('code');
    expect(subjectBlocks('Geographie')).toContain('chart');
    expect(subjectBlocks('Biologie')).not.toContain('vocab');
  });
});
