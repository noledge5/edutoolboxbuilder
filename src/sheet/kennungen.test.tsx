// The contract behind typing, checking and uncovering on a sheet: every place of a task that the digital version knows
// (taskSlots) carries the same key on the printed page, as data-slot. A new task block, or a new way to print one, that
// forgets its keys fails here.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createBlock } from '../model/ops';
import type { Block, BlockProps, BlockType } from '../model/types';
import { DIGITAL_TASKS, taskSlots } from '../share/grade';
import { BlockContent } from './BlockContent';
import type { SolutionView } from './sheetMode';
import { SheetModeContext } from './sheetMode';

/** Ways to print a task that differ from its first example, and what teachers write that is easy to miscount. */
const VARIANTS: [BlockType, string, BlockProps][] = [
  ['gap', 'gaps with and without an answer', { text: 'Die [[Sonne]] wärmt ___.\n\nDann [[Regen]].' }],
  ['mc', 'several right', { options: '*A\nB\n*C' }],
  ['open', 'no lines', { lines: 0 }],
  ['table', 'given values', { cols: 'Ort | Mai | Juni'.split(' | ').join('\n'), rows: 'Rom\nOslo', fill: 'werte', solution: '12 | [[24]]\n[[3]] und [[4]] | ___' }],
  ['foldtest', 'as a test', { mode: 'test' }],
  ['wordweb', 'an empty word, two gaps in one, a gap in a label', { branches: '[[Obst]] | Apfel, , [[Birne]], ___ und [[Kiwi]]\nGemüse | [[Lauch]]' }],
  ['warmup', 'short, long and no answers', { items: 'Hauptstadt? | Paris\nWarum? |\nWie? | Weil die Sonne im Sommer viel höher steht als im Winter' }],
  ['example', 'gaps, a whole line, nothing', { steps: 'Eins | a\nZwei | b\nDrei | c', yours: 'x [[1]] und [[2]]\n[[ganz]]\n' }],
  ['example', 'lines only', { steps: 'Eins | a\nZwei | b', yours: 'x [[1]]\ny', fade: 'linien' }],
  ['order', 'the first one given', { items: 'A\nB\nC\nD', first: '1' }],
  ['order', 'to cut out', { items: 'A\nB\nC', show: 'schneiden' }],
  ['order', 'code', { items: 'a = 1\nprint(a)', code: '1' }],
  ['sort', 'to tick, mixed', { groups: 'X\nY', items: 'a | X\nb | Y\n| X\nc | beide', mode: 'ankreuzen', mix: '3' }],
  ['sort', 'Venn', { groups: 'X\nY', items: 'a | X\nb | Y\nc | beide', mode: 'venn' }],
  ['sort', 'columns', { groups: 'X\nY\nZ', items: 'a | X\nb | Y\nc | ?' }],
  ...['', 'ereignisse', 'zeiten'].flatMap((mode): [BlockType, string, BlockProps][] =>
    ['', 'hoch'].map((dir): [BlockType, string, BlockProps] => ['timeline', `${mode || 'shown'} ${dir || 'across'}`, { mode, dir, items: '1492 | Kolumbus [[segelt]]\n[[1517]] | Luther\n1789 | ___ in [[Paris]]' }]),
  ),
  ['profile', 'given, gaps, a whole gap, empty', { pic: 'ohne', rows: 'Name | Wal\nGröße | [[30 m]]\nNahrung | [[Krill]] und ___\nFeinde |\nAlter' }],
  ['syntax', 'empty cells and gaps', { cols: 'S\nV\nO', rows: 'I | | tea\n[[She]] | drinks | ___ and [[milk]]' }],
  ['match', 'more on one side', { left: 'a\nb\nc', right: '1\n2', solution: '2, 1' }],
  ['truefalse', 'not in the text', { mode: 'ng', items: 'A | T\nB | F\nC | NG' }],
  ['crossword', 'across and down', { words: 'Sonne | wärmt\nOase | Wasser\nx |\nSonne | doppelt' }],
];

const make = (type: BlockType, props?: BlockProps): Block => ({ ...createBlock(type, type === 'profile' ? { pic: 'ohne', ...props } : props), id: 'b' });

const keysOnPage = (block: Block, solutions: SolutionView): string[] =>
  [
    ...renderToStaticMarkup(
      <SheetModeContext value={{ solutions, bw: false }}>
        <BlockContent block={block} taskNum={1} editing={false} />
      </SheetModeContext>,
    ).matchAll(/data-slot="([^"]*)"/g),
  ].map((m) => m[1]);

/** Two gaps in one place ("t1-0" and "t1-0.1"): the digital version asks for both at once. */
const place = (key: string) => key.replace(/\.\d+$/, '');

const cases: [string, Block][] = [
  ...([...DIGITAL_TASKS] as BlockType[]).map((t): [string, Block] => [t, make(t)]),
  ...VARIANTS.map(([t, what, props]): [string, Block] => [`${t}: ${what}`, make(t, props)]),
];

describe('the keys of the places to fill in', () => {
  it.each(cases)('%s: on the page as in the digital version', (_, block) => {
    const page = keysOnPage(block, 'hidden');
    expect(new Set(page).size, 'a key twice').toBe(page.length);
    expect([...new Set(page.map(place))].sort()).toEqual(
      taskSlots(block)
        .map((s) => s.key)
        .sort(),
    );
    // The solution sheet and the editor name the same places.
    expect(keysOnPage(block, 'shown')).toEqual(page);
    expect(keysOnPage(block, 'ghost')).toEqual(page);
  });

  // A crossword answer stands in the grid, not at its clue.
  it.each(cases.filter(([, b]) => b.type !== 'crossword'))('%s: each answer stands at its key', (_, block) => {
    const html = renderToStaticMarkup(
      <SheetModeContext value={{ solutions: 'shown', bw: false }}>
        <BlockContent block={block} taskNum={1} editing={false} />
      </SheetModeContext>,
    );
    // From one key to the next, without the tags.
    const at = (key: string) =>
      html
        .split('data-slot="')
        .filter((part) => place(part.slice(0, part.indexOf('"'))) === key)
        .map((part) => part.slice(part.indexOf('>') + 1).replace(/<[^>]*>/g, ' ').replace(/’/g, "'"))
        .join(' ');
    for (const s of taskSlots(block)) if (s.kind === 'text') for (const answer of s.expected.split(', ')) expect(at(s.key), s.key).toContain(answer);
  });
});
