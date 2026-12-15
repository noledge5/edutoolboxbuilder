import { describe, expect, it } from 'vitest';
import { CROSS_MAX, crossword, puzzleWord, wordSearch } from './puzzles';

/** How often a word reads in the grid, in any of the eight directions (a palindrome on the same boxes once). */
function times(grid: string[][], word: string): number {
  const n = grid.length;
  const seen = new Set<string>();
  for (const dr of [-1, 0, 1])
    for (const dc of [-1, 0, 1]) {
      if (!dr && !dc) continue;
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++) {
          const cells = [...word].map((_, k) => [r + dr * k, c + dc * k]);
          if (cells.every(([y, x], k) => grid[y]?.[x] === word[k])) seen.add([cells[0], cells.at(-1)!].map(([y, x]) => y * n + x).sort((a, b) => a - b).join('-'));
        }
    }
  return seen.size;
}

const WORDS = [
  { answer: 'Fuchs', clue: 'Rotes Raubtier mit buschigem Schwanz' },
  { answer: 'Dachs', clue: 'Gräbt Baue, schwarz-weißer Kopf' },
  { answer: 'Eichhörnchen', clue: 'Sammelt Nüsse für den Winter' },
  { answer: 'Reh', clue: 'Scheues Tier am Waldrand' },
  { answer: 'Specht', clue: 'Klopft an Bäume' },
  { answer: 'Wildschwein', clue: 'Lebt in der Rotte' },
];

/** Every letter of every entry sits in its box, and no two words lie side by side without crossing. */
function checkGrid(cw: ReturnType<typeof crossword>) {
  for (const e of cw.entries)
    for (let k = 0; k < e.word.length; k++) expect(cw.cells[e.row + (e.down ? k : 0)][e.col + (e.down ? 0 : k)]).toBe(e.word[k]);
  const covered = new Set(cw.entries.flatMap((e) => [...e.word].map((_, k) => `${e.row + (e.down ? k : 0)},${e.col + (e.down ? 0 : k)}`)));
  cw.cells.forEach((line, r) => line.forEach((ch, c) => expect(ch !== null).toBe(covered.has(`${r},${c}`))));
  // Across: a run of letters is exactly one word (no glued words).
  cw.cells.forEach((line, r) => {
    let run = '';
    let start = 0;
    line.concat(null).forEach((ch, c) => {
      if (ch) {
        if (!run) start = c;
        run += ch;
      } else {
        if (run.length > 1) expect(cw.entries.some((e) => !e.down && e.row === r && e.col === start && e.word === run)).toBe(true);
        run = '';
      }
    });
  });
}

describe('puzzleWord', () => {
  it('keeps letters only, in capitals', () => {
    expect(puzzleWord('Eich-hörnchen')).toBe('EICHHÖRNCHEN');
    expect(puzzleWord("rock 'n' roll")).toBe('ROCKNROLL');
    expect(puzzleWord('Straße')).toBe('STRASSE');
  });
});

describe('crossword', () => {
  it('places all words, crossing, the same way every time', () => {
    const a = crossword(WORDS);
    const b = crossword(WORDS);
    expect(a).toEqual(b);
    expect(a.missing).toEqual([]);
    expect(a.entries).toHaveLength(6);
    checkGrid(a);
    // The longest word lies across in the first row.
    expect(a.entries.find((e) => e.word === 'EICHHÖRNCHEN')?.down).toBe(false);
  });
  it('numbers the first boxes row by row; across and down from one box share a number', () => {
    const cw = crossword(WORDS);
    const starts = cw.entries.map((e) => [e.num, e.row * 100 + e.col] as const).sort((x, y) => x[0] - y[0]);
    for (let i = 1; i < starts.length; i++) {
      if (starts[i][0] === starts[i - 1][0]) expect(starts[i][1]).toBe(starts[i - 1][1]);
      else expect(starts[i][1]).toBeGreaterThan(starts[i - 1][1]);
    }
    expect(cw.entries.map((e) => e.down)).toEqual([...cw.entries.map((e) => e.down)].sort());
  });
  it('another seed can give another layout, still valid', () => {
    const b = crossword(WORDS, 'B');
    checkGrid(b);
    expect(b.missing).toEqual([]);
  });
  it('lays group B out differently also when no two words have the same length', () => {
    const words = [
      { answer: 'Eichhörnchen', clue: '' },
      { answer: 'Wildschwein', clue: '' },
      { answer: 'Specht', clue: '' },
      { answer: 'Fuchs', clue: '' },
      { answer: 'Reh', clue: '' },
    ];
    const a = crossword(words);
    const b = crossword(words, 'B');
    checkGrid(b);
    expect(b.missing).toEqual(a.missing);
    expect(b.cells).not.toEqual(a.cells);
  });
  it('reports words without a common letter, one letter or too long', () => {
    const cw = crossword([
      { answer: 'Haus', clue: '' },
      { answer: 'Maus', clue: '' },
      { answer: 'Xylo', clue: '' },
      { answer: 'A', clue: '' },
      { answer: 'Donaudampfschifffahrt', clue: '' },
    ]);
    expect(cw.missing).toEqual([2, 3, 4]);
    checkGrid(cw);
  });
  it('stays within the largest size', () => {
    const cw = crossword(WORDS, '', 12);
    expect(cw.rows).toBeLessThanOrEqual(12);
    expect(cw.cols).toBeLessThanOrEqual(12);
  });
  it('is empty without words', () => {
    expect(crossword([])).toEqual({ rows: 0, cols: 0, cells: [], entries: [], missing: [], twice: [] });
  });
  it('lays out a single word across', () => {
    const cw = crossword([{ answer: 'Igel', clue: 'Hat Stacheln' }]);
    expect(cw).toMatchObject({ rows: 1, cols: 4, missing: [], twice: [] });
    expect(cw.entries).toEqual([expect.objectContaining({ word: 'IGEL', num: 1, down: false, row: 0, col: 0 })]);
  });
  it('takes a word listed twice only once', () => {
    const cw = crossword([...WORDS, { answer: 'fuchs', clue: 'Noch einmal' }]);
    expect(cw.twice).toEqual([6]);
    expect(cw.entries.filter((e) => e.word === 'FUCHS')).toHaveLength(1);
    expect(cw.missing).toEqual([]);
  });
  it('keeps umlauts in one box and writes ß as SS', () => {
    const cw = crossword([
      { answer: 'Größe', clue: '' },
      { answer: 'Straße', clue: '' },
    ]);
    expect(cw.entries.map((e) => e.word).sort()).toEqual(['GRÖSSE', 'STRASSE']);
    checkGrid(cw);
  });
  it('stays the same for long lists and keeps every grid valid', () => {
    const many = 'Ahorn Birke Buche Eiche Esche Fichte Kiefer Linde Pappel Tanne Ulme Weide Erle Eibe Robinie'.split(' ').map((answer) => ({ answer, clue: '' }));
    const a = crossword(many);
    expect(crossword(many)).toEqual(a);
    checkGrid(a);
    expect(a.rows).toBeLessThanOrEqual(CROSS_MAX);
    expect(a.cols).toBeLessThanOrEqual(CROSS_MAX);
    expect(a.entries.length + a.missing.length).toBe(many.length);
  });
});

describe('wordSearch', () => {
  const words = ['Fuchs', 'Dachs', 'Reh', 'Specht', 'Igel', 'Hase', 'Biber', 'Elster'];
  it('hides every word in the grid, the same way every time', () => {
    const a = wordSearch(words, 10, 'mittel', 'x');
    expect(wordSearch(words, 10, 'mittel', 'x')).toEqual(a);
    expect(a.missing).toEqual([]);
    expect(a.grid).toHaveLength(10);
    for (const line of a.grid) expect(line.every((ch) => ch.length === 1)).toBe(true);
    for (const w of a.words) expect([...w.word].map((_, k) => a.grid[w.row + w.dr * k][w.col + w.dc * k]).join('')).toBe(w.word);
  });
  it('keeps to the directions of the level', () => {
    const easy = wordSearch(words, 12, 'leicht', 'y');
    expect(easy.words.every((w) => (w.dr === 0 && w.dc === 1) || (w.dr === 1 && w.dc === 0))).toBe(true);
    const mid = wordSearch(words, 12, 'mittel', 'y');
    expect(mid.words.every((w) => w.dr >= 0 && w.dc >= 0)).toBe(true);
  });
  it('another seed, another grid', () => {
    expect(wordSearch(words, 10, 'schwer', 'A').grid).not.toEqual(wordSearch(words, 10, 'schwer', 'B').grid);
  });
  it('reports words longer than the grid', () => {
    expect(wordSearch(['Eichhörnchen', 'Reh'], 8, 'leicht', 'z').missing).toEqual([0]);
  });
  it('hides each word exactly once, also short ones, for many seeds and sizes', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])
      for (const size of [8, 10, 12, 16]) {
        const ws = wordSearch(words, size, 'schwer', seed);
        for (const w of ws.words) expect(times(ws.grid, w.word), `${w.word} in ${seed}/${size}`).toBe(1);
      }
  });
  it('never lays a word wholly on top of another', () => {
    const ws = wordSearch(['Rehe', 'Reh', 'Ehe'], 6, 'leicht', 'x');
    expect(ws.missing).toEqual([]);
    const cells = (w: (typeof ws.words)[number]) => [...w.word].map((_, k) => `${w.row + w.dr * k},${w.col + w.dc * k}`).join(' ');
    const rehe = cells(ws.words[0]);
    expect(rehe.includes(cells(ws.words[1]))).toBe(false);
    expect(rehe.includes(cells(ws.words[2]))).toBe(false);
  });
  it('takes a word listed twice only once', () => {
    const ws = wordSearch(['Igel', 'Hase', 'igel'], 8, 'mittel', 'x');
    expect(ws.twice).toEqual([2]);
    expect(ws.words.map((w) => w.word)).toEqual(['IGEL', 'HASE']);
  });
  it('handles umlauts and ß, empty lists and words without letters', () => {
    const ws = wordSearch(['Bär', 'Größe', 'Fuß'], 8, 'leicht', 'u');
    expect(ws.words.map((w) => w.word)).toEqual(['BÄR', 'GRÖSSE', 'FUSS']);
    expect(wordSearch([], 6, 'leicht', 'x')).toMatchObject({ size: 6, words: [], missing: [], twice: [] });
    expect(wordSearch(['123', '–'], 6, 'leicht', 'x').missing).toEqual([0, 1]);
  });
  it('fills with umlauts only when a word has them', () => {
    const plain = wordSearch(['Fuchs', 'Dachs'], 10, 'leicht', 'q');
    expect(plain.grid.flat().some((ch) => /[ÄÖÜ]/.test(ch))).toBe(false);
  });
});
