import { describe, expect, it } from 'vitest';
import { answersOf } from './selbstkontrolle';
import { BLOCK_TYPES } from './blockTypes';
import { crossword, wordSearch } from './puzzles';
import { makesOf, sentences, statementsOf, suggestGaps } from './daraus';
import { createBlock } from './ops';
import { lines, matchNumbers, num, rows, str } from './text';
import type { Block, BlockType, Lang } from './types';

const VOCAB = createBlock('vocab', {
  rows: 'to live | lɪv | wohnen, leben | I live in Stuttgart.\ntimetable | | Stundenplan | My timetable is on the wall.\nto borrow | | ausleihen | Can I borrow your ruler?\nto be late | | zu spät kommen | Sorry, I’m late.\nschool bag | | Schultasche | My school bag is very heavy today.\nto study | | lernen | She studies every evening.',
});
const TEXT = createBlock('text', {
  mat: 'M1',
  text: 'Der Ätna ist der höchste Vulkan Europas. Tief unter ihm sammelt sich heißes Gestein in einer Kammer. Bei einem Ausbruch steigt Magma im Schlot nach oben. An der Oberfläche heißt es Lava und fließt die Hänge hinunter. Am Fuß z. B. bei Catania leben trotzdem viele Menschen, denn die Böden sind fruchtbar.',
});
const make = (b: Block, id: string, lang: Lang = 'de') => makesOf(b, lang).find((m) => m.id === id)!;
const ids = (b: Block, lang: Lang = 'de') => makesOf(b, lang).map((m) => m.id);
const props = (b: Block, id: string, lang: Lang = 'de') => make(b, id, lang).blocks.at(-1)!.props;

describe('sentences', () => {
  it('keeps abbreviations and dates whole', () => {
    expect(sentences('Am 1. Mai fahren wir z. B. nach Ulm. Dort ist es schön!\nMr. Clark sagt: „Los.“ Alle gehen.')).toEqual(['Am 1. Mai fahren wir z. B. nach Ulm.', 'Dort ist es schön!', 'Mr. Clark sagt: „Los.“', 'Alle gehen.']);
  });
});

describe('suggestGaps', () => {
  it('takes one weighty word a sentence, not the first sentence', () => {
    const t = suggestGaps(str(TEXT.props.text), 'de');
    expect(t).toMatch(/^Der Ätna ist der höchste Vulkan Europas\./);
    expect(t.match(/\[\[/g)).toHaveLength(4);
    // The word a sentence explains, and no everyday word where there is a better one.
    expect(t).toContain('An der Oberfläche heißt es [[Lava]]');
    expect(t).not.toContain('[[Menschen]]');
    expect(t.replace(/\[\[|\]\]/g, '')).toBe(TEXT.props.text);
  });
  it('takes the marked words where there are some, and the words of the unit in English', () => {
    expect(suggestGaps('**Magma** heißt oben {{Lava}}. Es kühlt ab.', 'de')).toBe('[[Magma]] heißt oben [[Lava]]. Es kühlt ab.');
    expect(suggestGaps('My timetable is great. I like Hillside School.', 'en', ['timetable'])).toContain('[[timetable]]');
    expect(suggestGaps('My timetable is great. I like Hillside School.', 'en')).not.toContain('[[Hillside');
  });
});

describe('makesOf', () => {
  it('makes tasks out of a word list', () => {
    expect(ids(VOCAB, 'en')).toEqual(['fold', 'match', 'cross', 'search', 'cloze', 'jumble', 'own']);
    const m = props(VOCAB, 'match', 'en');
    const [left, right, sol] = [lines(m.left), lines(m.right), matchNumbers(m.solution)];
    const list = rows(VOCAB.props.rows);
    right.forEach((de, k) => expect(list.find((r) => r[2] === de)![0]).toBe(left[sol[k] - 1]));
    expect(sol).not.toEqual([1, 2, 3, 4, 5, 6]);
    expect(str(props(VOCAB, 'cloze', 'en').text).split('\n').sort()).toEqual(['Can I [[borrow]] your ruler?', 'I [[live]] in Stuttgart.', 'My [[school bag]] is very heavy today.', 'My [[timetable]] is on the wall.', 'She [[studies]] every evening.', 'Sorry, I’m [[late]].']);
    expect(make(VOCAB, 'cloze', 'en').blocks[0]).toMatchObject({ type: 'wordbank', props: { words: 'borrow\nlate\nlive\nschool bag\nstudies\ntimetable' } });
    expect(props(VOCAB, 'cross', 'en').words).toContain('school bag | Schultasche (2 words)');
    expect(rows(props(VOCAB, 'fold', 'en').rows).every(([de, en]) => list.some((r) => r[0] === en && r[2] === de))).toBe(true);
  });

  it('makes puzzles every word fits into', () => {
    const c = props(VOCAB, 'cross', 'en');
    const list = rows(c.words).map(([answer, clue]) => ({ answer, clue }));
    expect(crossword(list).missing).toEqual([]);
    const s = props(VOCAB, 'search', 'en');
    expect(wordSearch(lines(s.words), num(s.size, 0), 'mittel', 'x').missing).toEqual([]);
  });

  it('turns a text into a cloze or an order, and asks for it by its number', () => {
    expect(ids(TEXT)).toEqual(['retell', 'cloze', 'order']);
    expect(props(TEXT, 'retell').prompt).toBe('Erkläre das Wichtigste aus M1 in eigenen Sätzen. Schau dabei nicht in den Text.');
    expect(make(TEXT, 'cloze').instead).toBe(true);
    expect(lines(props(TEXT, 'order').items)).toHaveLength(5);
    expect(ids(createBlock('text'))).toEqual([]);
    const reading = createBlock('reading', { title: 'Etna', text: str(TEXT.props.text) });
    expect(make(reading, 'cloze', 'en').blocks.map((b) => b.type)).toEqual(['heading', 'wordbank', 'gap']);
  });

  it('reads a table: values become a diagram, terms become pairs', () => {
    const climate = createBlock('table', {
      cols: 'Monat\nTemperatur (°C)\nNiederschlag (mm)',
      rows: 'Januar\nFebruar\nMärz\nApril\nMai\nJuni\nJuli\nAugust\nSeptember\nOktober\nNovember\nDezember',
      solution: '2,1 | 58\n3,3 | 56\n7,1 | 62\n10,5 | 70\n14,8 | 96\n18,0 | 105\n20,1 | 93\n19,6 | 92\n15,9 | 72\n11,2 | 72\n6,0 | 70\n3,0 | 71',
      fill: 'werte',
    });
    expect(ids(climate)).toEqual(['chart', 'draw', 'truth']);
    expect(props(climate, 'chart')).toMatchObject({ kind: 'klima', values: expect.stringMatching(/^J \| 2,1 \| 58\nF \|/) });
    const people = createBlock('table', { cols: 'Land\nEinwohner (in Mio.)', rows: 'Indien\nChina\nUSA', solution: '1429\n1412\n340', fill: 'werte' });
    expect(props(people, 'chart')).toMatchObject({ kind: 'saeulen', title: 'Einwohner', unit: 'in Mio.', values: 'Indien | 1429\nChina | 1412\nUSA | 340' });
    const two = createBlock('table', { cols: 'Jahr\nHöhe (m)\nLava (Mio. m³)', rows: '1981\n2002\n2021', solution: '3350 | 30\n3329 | 40\n3357 | 80', fill: 'werte' });
    expect(props(two, 'truth').prompt).toMatch(/^Lies die Tabelle genau\./);
    expect(lines(props(two, 'truth').items).every((s) => s.startsWith('Höhe: '))).toBe(true);
    const terms = createBlock('table', { cols: 'Begriff\nErklärung', rows: 'Magma\nLava\nSchlot', solution: 'Gestein, unten flüssig\nMagma an der Oberfläche\nWeg nach oben', fill: 'werte' });
    expect(ids(terms)).toContain('match');
  });

  it('asks before a program runs, follows it and orders its lines', () => {
    const code = createBlock('code');
    expect(ids(code)).toEqual(['predict', 'trace', 'order']);
    expect(props(code, 'trace').cols).toBe('Schritt\nsumme\ni\nAusgabe');
    expect(str(props(code, 'order').items)).toContain('\n    summe = summe + i\n');
  });

  it('swaps solutions of a cloze for a text with mistakes', () => {
    const gap = createBlock('gap', { text: 'Unten heißt es [[Magma]], oben [[Lava]]. Es wird [[fest]].' });
    expect(props(gap, 'errors')).toMatchObject({ text: 'Unten heißt es Lava, oben Magma. Es wird fest.', fixes: 'Lava | Magma\nMagma | Lava', prompt: expect.stringContaining('zwei Fehler') });
  });

  it('gives every task its solution, whatever the block', () => {
    // Writing and drawing have no single answer; a word grid prints its words.
    const free = new Set(['search', 'retell', 'own', 'explain', 'predict', 'trace', 'draw', 'chart']);
    for (const type of Object.keys(BLOCK_TYPES) as BlockType[])
      for (const lang of ['de', 'en'] as const)
        for (const b of [createBlock(type), VOCAB, TEXT])
          for (const m of makesOf(b, lang)) {
            const made = m.blocks.at(-1)!;
            expect(made.type).toBe(m.type);
            if (!free.has(m.id) && BLOCK_TYPES[made.type].task) expect(answersOf(made, lang).answers.length, `${type} → ${m.id}`).toBeGreaterThan(0);
          }
  });
});

describe('statementsOf', () => {
  const chart = BLOCK_TYPES.chart.defaults;
  it('says what the diagram shows, right and wrong in turns', () => {
    const all = statementsOf(chart, 'de');
    expect(all).toHaveLength(5);
    expect(new Set(all.map((s) => s.slice(-1)))).toEqual(new Set(['T', 'F']));
    const warm = all.find((s) => s.startsWith('Der wärmste'))!;
    expect(/Juli\. \| T|(?<!Juli)\. \| F/.test(warm)).toBe(true);
    expect(statementsOf(chart, 'de')).toEqual(all);
  });
  it('says nothing about values that are missing or all alike', () => {
    expect(statementsOf({ kind: 'saeulen', values: 'A | 3\nB | 3\nC | 3' }, 'de')).toEqual([]);
    expect(statementsOf({ kind: 'saeulen', values: 'A | 3\nB | \nC | 5' }, 'de')).toEqual([]);
  });
});
