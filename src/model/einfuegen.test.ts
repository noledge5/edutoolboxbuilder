import { describe, expect, it } from 'vitest';
import { blocksFrom, isCode, pasteInto, pastedRows, piecesOf, tableProps, vocabLines } from './einfuegen';
import { createBlock } from './ops';

const kinds = (text: string, lang: 'de' | 'en' = 'de') => blocksFrom(piecesOf(text), lang).map((b) => b.type);

describe('pastedRows', () => {
  it('reads the cells of Excel and leaves out empty rows', () => {
    expect(pastedRows('dog\tHund\r\ncat\tKatze\r\n\r\n')).toEqual([['dog', 'Hund'], ['cat', 'Katze']]);
  });
  it('takes the bullets or numbers off when every line has one', () => {
    expect(pastedRows('• Magma\n• Lava')).toEqual([['Magma'], ['Lava']]);
    expect(pastedRows('1. Magma\n2) Lava')).toEqual([['Magma'], ['Lava']]);
    expect(pastedRows('- 5 °C\nminus')).toEqual([['- 5 °C'], ['minus']]);
  });
});

describe('piecesOf and blocksFrom', () => {
  it('parts an old worksheet into heading, text and tasks', () => {
    const text = 'Der Ätna\n\nDer Ätna ist der höchste Vulkan Europas. Er liegt auf Sizilien.\n\n1. Beschreibe die Lage des Ätna.\n2. Warum leben dort so viele Menschen?';
    const blocks = blocksFrom(piecesOf(text), 'de');
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'text', 'open', 'open']);
    expect(blocks[3].props.prompt).toBe('Warum leben dort so viele Menschen?');
  });
  it('makes answers to tick of a), b), c) with the question before them', () => {
    const [b] = blocksFrom(piecesOf('Was ist Magma?\na) Gestein unter der Erde\nb) Asche\nc) Wasser'), 'de');
    expect(b).toMatchObject({ type: 'mc', props: { prompt: 'Was ist Magma?', options: 'Gestein unter der Erde\nAsche\nWasser' } });
    const two = blocksFrom(piecesOf('1. Was ist Magma?\na) Gestein\nb) Asche\n2. Was ist Lava?\na) Gestein\nb) Asche'), 'de');
    expect(two.map((x) => [x.type, x.props.prompt])).toEqual([['mc', 'Was ist Magma?'], ['mc', 'Was ist Lava?']]);
  });
  it('makes a cloze of a text with gaps, dots too', () => {
    expect(blocksFrom(piecesOf('Der ______ kühlt ab und wird zu ........ .'), 'de')[0]).toMatchObject({ type: 'gap', props: { text: 'Der ___ kühlt ab und wird zu ___ .' } });
  });
  it('keeps a bulleted list as text', () => {
    expect(blocksFrom(piecesOf('• Lava\n• Asche'), 'de')[0].props.text).toBe('• Lava\n• Asche');
  });
  it('makes a long English text a reading text with its heading as title', () => {
    const [b, more] = blocksFrom(piecesOf(`A new school\n\n${'Emma likes her new school in Bristol. '.repeat(12)}`), 'en');
    expect(b).toMatchObject({ type: 'reading', props: { title: 'A new school', glossary: '' } });
    expect(more).toBeUndefined();
  });
  it('prints the values of a table, and leaves an empty one to fill in', () => {
    const [b] = blocksFrom(piecesOf('Monat\tTemperatur\tNiederschlag\nJanuar\t2 °C\t78 mm\nJuli\t19 °C\t54 mm'), 'de');
    expect(b).toMatchObject({ type: 'table', props: { cols: 'Monat\nTemperatur\nNiederschlag', rows: 'Januar\nJuli', solution: '2 °C | 78 mm\n19 °C | 54 mm', fill: 'werte' } });
    expect(tableProps([['', 'A'], ['x', '']])).toEqual({ cols: '–\nA', rows: 'x', solution: '', fill: '' });
  });
  it('makes a word list of an English table, not of figures', () => {
    expect(kinds('dog\tHund\ncat\tKatze', 'en')).toEqual(['vocab']);
    expect(kinds('Year\tVisitors\n2019\t5000\n2020\t1200', 'en')).toEqual(['table']);
    expect(kinds('dog\tHund\ncat\tKatze')).toEqual(['table']);
  });
});

describe('vocabLines', () => {
  it('finds the columns in whatever order they stand', () => {
    expect(vocabLines([['Hund', 'dog'], ['die Schule', 'school']])).toEqual(['dog |  | Hund', 'school |  | die Schule']);
    expect(vocabLines([['1', 'school', '[skuːl]', 'Schule', 'I like my new school.'], ['2', 'break', '[breɪk]', 'Pause', 'We play in the break.']])).toEqual([
      'school | skuːl | Schule | I like my new school.',
      'break | breɪk | Pause | We play in the break.',
    ]);
  });
  it('reads the head of the table and leaves it out', () => {
    expect(vocabLines([['Deutsch', 'Englisch', 'Beispiel'], ['wohnen', 'to live', 'I live here.']])).toEqual(['to live |  | wohnen | I live here.']);
  });
});

describe('isCode', () => {
  it('knows a program from a text', () => {
    expect(isCode('summe = 0\nfor i in range(1, 6):\n    summe = summe + i\nprint(summe)')).toBe(true);
    expect(isCode('Der Ätna ist ein Vulkan.\nEr liegt auf Sizilien.')).toBe(false);
    expect(isCode('Die Erde (Lithosphäre) ist fest.\nFor example: this is a text.')).toBe(false);
  });
});

describe('pasteInto', () => {
  it('takes the place of the example, with what belonged to it', () => {
    const b = createBlock('match', { solution: '2, 3, 1' });
    expect(pasteInto(b, 'left', { line: 0 }, [['Magma'], ['Lava']], { fresh: true })).toEqual({ props: { left: 'Magma\nLava', solution: '' }, line: 1 });
  });
  it('puts two copied columns into a word list as English and German', () => {
    const b = createBlock('vocab', { rows: 'house | haʊs | Haus' });
    expect(pasteInto(b, 'rows', { line: 0, cell: 0 }, [['dog', 'Hund'], ['cat', 'Katze']], { fresh: true })!.props.rows).toBe('dog |  | Hund\ncat |  | Katze');
    const more = pasteInto(b, 'rows', { line: 0, cell: 0 }, [['dog', 'Hund'], ['cat', 'Katze']], { over: false })!;
    expect(more).toEqual({ props: expect.objectContaining({ rows: 'house | haʊs | Haus\ndog |  | Hund\ncat |  | Katze' }), line: 2 });
  });
  it('fills cells down and to the right, and adds lines at the end', () => {
    const b = createBlock('foldtest', { rows: 'a | b\nc | d' });
    expect(pasteInto(b, 'rows', { line: 1, cell: 0 }, [['Hund', 'dog'], ['Katze', 'cat']])).toEqual({ props: { rows: 'a | b\nHund | dog\nKatze | cat' }, line: 2 });
    expect(pasteInto(b, 'rows', { line: 0, cell: 1 }, [['x'], ['y']])!.props.rows).toBe('a | x\nc | y');
  });
  it('puts plain lines in one after the other', () => {
    const b = createBlock('order', { items: 'eins\nvier' });
    expect(pasteInto(b, 'items', { line: 0 }, [['zwei'], ['drei']], { over: false })).toEqual({ props: { items: 'eins\nzwei\ndrei\nvier' }, line: 2 });
  });
  it('keeps the parts of a line that has some', () => {
    const b = createBlock('crossword', { words: 'Fuchs | Raubtier' });
    expect(pasteInto(b, 'words', { line: 0 }, [['Lava', 'fließt'], ['Asche', 'fällt']], { over: false })!.props.words).toBe('Fuchs | Raubtier\nLava | fließt\nAsche | fällt');
  });
  it('fills a table from the cell that is open', () => {
    const b = createBlock('table', { cols: 'Zeit\nA', rows: '0\n3', solution: '1\n2' });
    expect(pasteInto(b, 'solution', { line: 1, cell: 0 }, [['7', '8'], ['9', '10']])!.props).toEqual({ cols: 'Zeit\nA\n–', rows: '0\n3\n–', solution: '1\n7 | 8\n9 | 10' });
    expect(pasteInto(b, 'cols', { line: 0 }, [['Ort', 'Höhe'], ['Ätna', '3357 m']], { fresh: true })!.props).toEqual({ cols: 'Ort\nHöhe', rows: 'Ätna', solution: '3357 m', fill: 'werte' });
  });
});
