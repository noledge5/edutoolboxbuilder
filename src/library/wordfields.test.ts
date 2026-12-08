import { describe, expect, it } from 'vitest';
import { createBlock } from '../model/ops';
import { lessonContext } from '../ai/context';
import { addPackage, packageFromModule, readPackage } from './package';
import { newLesson, seedLibrary } from './model';
import { readModule } from './read';
import { fieldsContext, fieldsFromVocab, mergeFields, newWordField, parseWord, parseWords, readWordFields, wordCount, wordLine } from './wordfields';
import type { Module } from './types';

const lib = seedLibrary();
const eng: Module = { ...lib.modules[0], id: 'e1', subject: 'Englisch', grade: 5, number: 1, title: 'Hello', lang: 'en', competences: [] };

describe('Wortfelder', () => {
  it('reads a pasted list in the usual forms', () => {
    expect(parseWord('mother = Mutter | My mother is a nurse.')).toEqual({ en: 'mother', de: 'Mutter', example: 'My mother is a nurse.' });
    expect(parseWord('- to live – wohnen, leben')).toEqual({ en: 'to live', de: 'wohnen, leben', example: '' });
    expect(parseWord('aunt; Tante')).toEqual({ en: 'aunt', de: 'Tante', example: '' });
    expect(parseWord('uncle\tOnkel\tMy uncle is funny.')).toEqual({ en: 'uncle', de: 'Onkel', example: 'My uncle is funny.' });
    expect(parseWord('well-known = bekannt')).toEqual({ en: 'well-known', de: 'bekannt', example: '' });
    expect(parseWord('3. cousin')).toEqual({ en: 'cousin', de: '', example: '' });
    expect(parseWord('   ')).toBeNull();
    // Each English word once, „to live“ is „live“.
    expect(parseWords('to live = wohnen\n\nlive = leben\nhouse = Haus').map((w) => w.en)).toEqual(['to live', 'house']);
    expect(parseWord(wordLine({ en: 'tall', de: 'groß', example: 'He is tall.' }))).toEqual({ en: 'tall', de: 'groß', example: 'He is tall.' });
  });

  it('merges fields by name and keeps each word once', () => {
    const a = [newWordField('family', parseWords('mother = Mutter\nfather = Vater'))];
    const out = mergeFields(a, [newWordField('Family', parseWords('father = Vater\naunt = Tante')), newWordField('pets', parseWords('dog = Hund'))]);
    expect(out.map((f) => [f.name, f.words.map((w) => w.en).join(',')])).toEqual([
      ['family', 'mother,father,aunt'],
      ['pets', 'dog'],
    ]);
    expect(wordCount(out)).toBe(4);
  });

  it('keeps them through storage and sync, without empty fields', () => {
    const m = { ...eng, wordFields: [newWordField('family', parseWords('mother = Mutter')), newWordField('', [])] };
    const back = readModule(JSON.parse(JSON.stringify(m)))!;
    expect(back.wordFields).toEqual([m.wordFields[0]]);
    expect('wordFields' in readModule(JSON.parse(JSON.stringify(eng)))!).toBe(false);
    expect(readWordFields([{ name: 'x', words: ['a = b', { en: '', de: 'nur deutsch' }, 7] }], true)[0].words).toEqual([
      { en: 'a', de: 'b', example: '' },
      { en: '', de: 'nur deutsch', example: '' },
    ]);
  });

  it('travel in a Stundenpaket and add up when it comes back', () => {
    const m = { ...eng, wordFields: [newWordField('family', parseWords('mother = Mutter | My mother is a nurse.'))] };
    const file = packageFromModule(m, [newLesson({ ...lib, lessons: [] }, m)]);
    expect(file.modules[0].wordFields).toEqual([{ name: 'family', words: ['mother = Mutter | My mother is a nurse.'] }]);
    const parsed = readPackage(JSON.parse(JSON.stringify({ ...file, modules: [{ ...file.modules[0], wordFields: [{ name: 'family', words: ['mother = Mutter', 'aunt = Tante'] }, { name: 'home', words: ['kitchen = Küche'] }] }] })));
    expect(parsed.notes).toEqual([]);
    const library = { ...lib, modules: [m], lessons: [] };
    const done = addPackage(library, parsed);
    expect(done.modules[0].id).toBe(m.id);
    expect(done.modules[0].wordFields!.map((f) => [f.name, f.words.map((w) => w.en)])).toEqual([
      ['family', ['mother', 'aunt']],
      ['home', ['kitchen']],
    ]);
  });

  it('come from the vocabulary lists of the sheets, and Claude reads them', () => {
    const l = newLesson({ ...lib, lessons: [] }, eng);
    l.doc = { ...l.doc, pages: [{ ...l.doc.pages[0], blocks: [createBlock('vocab', { title: 'At school', rows: 'board | bɔːd | Tafel | Look at the {{board}}.\nruler | ˈruːlə | Lineal |' })] }] };
    const fields = fieldsFromVocab([l.doc]);
    expect(fields.map((f) => [f.name, f.words])).toEqual([
      [
        'At school',
        [
          { en: 'board', de: 'Tafel', example: 'Look at the board.' },
          { en: 'ruler', de: 'Lineal', example: '' },
        ],
      ],
    ]);
    expect(fieldsContext(fields)).toEqual(['- At school: board = Tafel, ruler = Lineal']);
    const m = { ...eng, wordFields: fields };
    const text = lessonContext({ ...lib, modules: [m], lessons: [l] }, m, l);
    expect(text).toContain('## Wortfelder des Moduls');
    expect(text).toContain('- At school: board = Tafel, ruler = Lineal');
  });
});
