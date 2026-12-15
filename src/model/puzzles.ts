// Kreuzworträtsel and Wortgitter: laid out from the teacher's words, the same way every time. A seed changes the
// layout (another block, group B of a test); nothing here is random in the browser's sense.
import { seeded, shuffle } from './language';

/** A word as it goes into the boxes: capitals, letters only (no spaces, hyphens, apostrophes); ß becomes SS. */
export function puzzleWord(w: string): string {
  return [...w.normalize('NFC')]
    .filter((c) => /\p{L}/u.test(c))
    .join('')
    .toUpperCase();
}

export interface CrossEntry {
  /** The word in the boxes (see puzzleWord) and the teacher's clue. */
  word: string;
  clue: string;
  /** Number of the word in the teacher's list (0-based). */
  index: number;
  row: number;
  col: number;
  down: boolean;
  /** Number in the first box; across and down words starting in the same box share it. */
  num: number;
}

export interface Crossword {
  rows: number;
  cols: number;
  /** The letter of each box, null where there is none. */
  cells: (string | null)[][];
  /** Across words first, then down words, each by number. */
  entries: CrossEntry[];
  /** Words of the list that found no place (or were too short or too long), by their number in the list. */
  missing: number[];
  /** Words listed a second time (the same letters as one before), left out, by their number in the list. */
  twice: number[];
}

/** Largest number of boxes across and down: on a full-width block a box stays at least about 30 px. */
export const CROSS_MAX = 20;

interface Cell {
  ch: string;
  across: boolean;
  down: boolean;
}

/**
 * Lays out a crossword: the longest word first, every other word where it crosses the most letters and the puzzle stays
 * smallest. Words never touch side by side; words that fit nowhere come back in `missing` (the editor warns).
 */
export function crossword(list: { answer: string; clue: string }[], seed = '', max = CROSS_MAX): Crossword {
  const { all, twice } = withoutTwins(list.map((w, index) => ({ word: puzzleWord(w.answer), clue: w.clue.trim(), index })));
  const usable = all.filter((w) => w.word.length >= 2 && w.word.length <= max);
  const missing = all.filter((w) => !usable.includes(w)).map((w) => w.index);
  // Longest first; a seed (group B) shuffles words of the same length and lays the first word down: another grid.
  const queue = (seed ? shuffle(usable, seeded('kreuzwort:' + seed)) : usable).sort((a, b) => b.word.length - a.word.length);
  const grid = new Map<string, Cell>();
  const key = (r: number, c: number) => r + ',' + c;
  const placed: Omit<CrossEntry, 'num'>[] = [];
  let r0 = 0, r1 = -1, c0 = 0, c1 = -1;

  const fits = (w: string, r: number, c: number, down: boolean): number | null => {
    const dr = down ? 1 : 0;
    const dc = down ? 0 : 1;
    if (grid.has(key(r - dr, c - dc)) || grid.has(key(r + dr * w.length, c + dc * w.length))) return null;
    let crossings = 0;
    for (let k = 0; k < w.length; k++) {
      const rr = r + dr * k;
      const cc = c + dc * k;
      const cell = grid.get(key(rr, cc));
      if (cell) {
        if (cell.ch !== w[k] || (down ? cell.down : cell.across)) return null;
        crossings++;
      } else if (down ? grid.has(key(rr, cc - 1)) || grid.has(key(rr, cc + 1)) : grid.has(key(rr - 1, cc)) || grid.has(key(rr + 1, cc))) return null;
    }
    return crossings;
  };
  const put = (e: Omit<CrossEntry, 'num'>) => {
    for (let k = 0; k < e.word.length; k++) {
      const r = e.row + (e.down ? k : 0);
      const c = e.col + (e.down ? 0 : k);
      const cell = grid.get(key(r, c)) ?? { ch: e.word[k], across: false, down: false };
      if (e.down) cell.down = true;
      else cell.across = true;
      grid.set(key(r, c), cell);
    }
    placed.push(e);
    r0 = Math.min(r0, e.row);
    c0 = Math.min(c0, e.col);
    r1 = Math.max(r1, e.row + (e.down ? e.word.length - 1 : 0));
    c1 = Math.max(c1, e.col + (e.down ? 0 : e.word.length - 1));
  };

  const tryPlace = (w: (typeof queue)[number]): boolean => {
    if (!placed.length) {
      put({ word: w.word, clue: w.clue, index: w.index, row: 0, col: 0, down: Boolean(seed) });
      return true;
    }
    let best: { row: number; col: number; down: boolean; crossings: number; area: number } | null = null;
    for (const p of placed)
      for (let k = 0; k < p.word.length; k++) {
        const pr = p.row + (p.down ? k : 0);
        const pc = p.col + (p.down ? 0 : k);
        const down = !p.down;
        for (let j = 0; j < w.word.length; j++) {
          if (w.word[j] !== p.word[k]) continue;
          const row = down ? pr - j : pr;
          const col = down ? pc : pc - j;
          const crossings = fits(w.word, row, col, down);
          if (!crossings) continue;
          const nr0 = Math.min(r0, row), nc0 = Math.min(c0, col);
          const nr1 = Math.max(r1, row + (down ? w.word.length - 1 : 0));
          const nc1 = Math.max(c1, col + (down ? 0 : w.word.length - 1));
          if (nr1 - nr0 + 1 > max || nc1 - nc0 + 1 > max) continue;
          const area = (nr1 - nr0 + 1) * (nc1 - nc0 + 1);
          // More crossings, then a smaller and squarer puzzle; the first found wins a tie (the same every time).
          const squareness = Math.abs(nr1 - nr0 - (nc1 - nc0));
          const score = crossings * 1000 - area - squareness;
          const bestScore = best ? best.crossings * 1000 - best.area : -Infinity;
          if (score > bestScore) best = { row, col, down, crossings, area: area + squareness };
        }
      }
    if (!best) return false;
    put({ word: w.word, clue: w.clue, index: w.index, row: best.row, col: best.col, down: best.down });
    return true;
  };

  let waiting = queue;
  // A word that found no place yet may find one once others are in: up to three rounds.
  for (let round = 0; round < 3 && waiting.length; round++) {
    const next = waiting.filter((w) => !tryPlace(w));
    if (next.length === waiting.length) break;
    waiting = next;
  }
  missing.push(...waiting.map((w) => w.index));

  const rows = placed.length ? r1 - r0 + 1 : 0;
  const cols = placed.length ? c1 - c0 + 1 : 0;
  const cells: (string | null)[][] = Array.from({ length: rows }, () => Array<string | null>(cols).fill(null));
  for (const [k, cell] of grid) {
    const [r, c] = k.split(',').map(Number);
    cells[r - r0][c - c0] = cell.ch;
  }
  const shifted = placed.map((e) => ({ ...e, row: e.row - r0, col: e.col - c0 }));
  const starts = [...new Set(shifted.map((e) => e.row * 1000 + e.col))].sort((a, b) => a - b);
  const entries = shifted
    .map((e) => ({ ...e, num: starts.indexOf(e.row * 1000 + e.col) + 1 }))
    .sort((a, b) => Number(a.down) - Number(b.down) || a.num - b.num);
  return { rows, cols, cells, entries, missing: missing.sort((a, b) => a - b), twice };
}

/** The words without a second copy of the same letters (a word to find or fill in twice has no clear answer). */
function withoutTwins<T extends { word: string; index: number }>(list: T[]): { all: T[]; twice: number[] } {
  const seen = new Set<string>();
  const all: T[] = [];
  const twice: number[] = [];
  for (const w of list) {
    if (w.word && seen.has(w.word)) twice.push(w.index);
    else {
      seen.add(w.word);
      all.push(w);
    }
  }
  return { all, twice };
}

export type SearchLevel = 'leicht' | 'mittel' | 'schwer';

/** Directions of the words in the grid: across and down, then diagonal, then also backwards. */
const DIRECTIONS: Record<SearchLevel, [number, number][]> = {
  leicht: [
    [0, 1],
    [1, 0],
  ],
  mittel: [
    [0, 1],
    [1, 0],
    [1, 1],
  ],
  schwer: [
    [0, 1],
    [1, 0],
    [1, 1],
    [-1, 1],
    [0, -1],
    [-1, 0],
    [-1, -1],
    [1, -1],
  ],
};

export interface SearchWord {
  word: string;
  index: number;
  row: number;
  col: number;
  dr: number;
  dc: number;
}

export interface WordSearch {
  size: number;
  /** One letter per box, row by row. */
  grid: string[][];
  words: SearchWord[];
  /** Words that did not fit, by their number in the list. */
  missing: number[];
  /** Words listed a second time, left out, by their number in the list. */
  twice: number[];
}

const FILL = 'ABCDEFGHIJKLMNOPRSTUVWZ';

/** All eight directions: a word found backwards or diagonally counts too, whatever the level. */
const EVERY_WAY = DIRECTIONS.schwer;

/** How often a word can be read in the grid, in any direction; boxes with '' never match. A palindrome read both ways
 *  on the same boxes counts once. */
function timesIn(grid: string[][], word: string): number {
  const n = grid.length;
  const seen = new Set<string>();
  for (const [dr, dc] of EVERY_WAY)
    for (let row = 0; row < n; row++)
      for (let col = 0; col < n; col++) {
        const er = row + dr * (word.length - 1);
        const ec = col + dc * (word.length - 1);
        if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
        let k = 0;
        while (k < word.length && grid[row + dr * k][col + dc * k] === word[k]) k++;
        if (k < word.length) continue;
        const ends = [row * n + col, er * n + ec].sort((a, b) => a - b).join('-');
        seen.add(ends);
      }
  return seen.size;
}

/** How often a word lies inside the other words (forwards or backwards), so it reads more than once in any grid. */
function inside(word: string, others: string[]): number {
  let n = 0;
  for (const o of others)
    for (const t of new Set([o, [...o].reverse().join('')])) for (let at = t.indexOf(word); at >= 0; at = t.indexOf(word, at + 1)) n++;
  return n;
}

/**
 * A square grid of `size` boxes with the words hidden in it (longest first, at a seeded place) and other letters
 * around them. Letters such as Ä or Ö fill the grid too when a word has them, so they give nothing away. A word never
 * lies wholly on top of another one, and each word reads exactly once (unless it is part of another word): placings
 * and filling letters are drawn again until no word appears a second time by chance.
 */
export function wordSearch(list: string[], size: number, level: SearchLevel, seed: string): WordSearch {
  const rand = seeded(`wortgitter:${seed}:${size}:${level}`);
  const { all, twice } = withoutTwins(list.map((w, index) => ({ word: puzzleWord(w), index })));
  const usable = all.filter((w) => w.word.length >= 2 && w.word.length <= size);
  const tooLong = all.filter((w) => !usable.includes(w)).map((w) => w.index);
  const dirs = DIRECTIONS[level];
  const order = [...usable].sort((a, b) => b.word.length - a.word.length || a.index - b.index);

  const place = () => {
    const grid: string[][] = Array.from({ length: size }, () => Array<string>(size).fill(''));
    const words: SearchWord[] = [];
    const missing: number[] = [];
    for (const w of order) {
      const spots: [number, number, number, number][] = [];
      for (const [dr, dc] of dirs)
        for (let row = 0; row < size; row++)
          for (let col = 0; col < size; col++) {
            const er = row + dr * (w.word.length - 1);
            const ec = col + dc * (w.word.length - 1);
            if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
            let shared = 0;
            let ok = true;
            for (let k = 0; k < w.word.length && ok; k++) {
              const ch = grid[row + dr * k][col + dc * k];
              if (ch === w.word[k]) shared++;
              else if (ch) ok = false;
            }
            if (ok && shared < w.word.length) spots.push([row, col, dr, dc]);
          }
      if (!spots.length) {
        missing.push(w.index);
        continue;
      }
      // Each direction about as often as the others: pick a direction first, then a spot in it.
      const open = dirs.filter(([dr, dc]) => spots.some((s) => s[2] === dr && s[3] === dc));
      const [dr, dc] = open[Math.floor(rand() * open.length)];
      const inDir = spots.filter((s) => s[2] === dr && s[3] === dc);
      const [row, col] = inDir[Math.floor(rand() * inDir.length)];
      for (let k = 0; k < w.word.length; k++) grid[row + dr * k][col + dc * k] = w.word[k];
      words.push({ word: w.word, index: w.index, row, col, dr, dc });
    }
    // Times a word reads more often than it must (its letters crossing others can spell it once more).
    const extra = words.reduce((n, w) => n + timesIn(grid, w.word) - 1 - inside(w.word, words.filter((o) => o !== w).map((o) => o.word)), 0);
    return { grid, words, missing, extra };
  };

  // Fewest words left out, then no word twice; drawn again up to 30 times (the same draws every time).
  let best = place();
  for (let round = 1; round < 30 && (best.missing.length || best.extra); round++) {
    const next = place();
    if (next.missing.length < best.missing.length || (next.missing.length === best.missing.length && next.extra < best.extra)) best = next;
  }
  const { grid, words } = best;
  const extra = [...new Set(usable.flatMap((w) => [...w.word]).filter((ch) => !FILL.includes(ch)))].join('');
  const letters = FILL + extra;
  // The filling must not spell a word once more than its own letters do.
  const own = words.map((w) => timesIn(grid, w.word));
  const free = grid.flatMap((line, r) => line.flatMap((ch, c) => (ch ? [] : [[r, c] as const])));
  for (let round = 0; round < 40; round++) {
    for (const [r, c] of free) grid[r][c] = letters[Math.floor(rand() * letters.length)];
    if (words.every((w, k) => timesIn(grid, w.word) === own[k])) break;
  }
  return { size, grid, words: [...words].sort((a, b) => a.index - b.index), missing: [...tooLong, ...best.missing].sort((a, b) => a - b), twice };
}
