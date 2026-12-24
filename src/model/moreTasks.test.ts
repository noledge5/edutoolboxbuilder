import { describe, expect, it } from 'vitest';
import { BOTH, crosswordClues, errorFixes, errorParts, NONE, orderSteps, orderTestCopy, printedSteps, sortBank, sortCards, stepLines, timelineEntries, timelineView } from './moreTasks';

it('behält die Einrückung von Programmzeilen, auch in der Testfassung', () => {
  const p = { items: '  for i in range(3):\n\n  \tprint(i)  \n  print("fertig")', code: '1' };
  expect(stepLines(p)).toEqual(['for i in range(3):', '    print(i)', 'print("fertig")']);
  const copy = orderTestCopy(p, 'x');
  expect(printedSteps(copy, 'x').map((s) => s.text)).toEqual(printedSteps(p, 'x').map((s) => s.text));
  // Without the switch, lines are sentences.
  expect(stepLines({ ...p, code: '' })[1]).toBe('print(i)');
});

describe('orderSteps', () => {
  const steps = 'Wasser verdunstet\nWasserdampf steigt auf\nWolken bilden sich\nEs regnet';
  it('shuffles, never in the right order, the same way every time', () => {
    const a = orderSteps({ items: steps }, 'b1');
    expect(a).toEqual(orderSteps({ items: steps }, 'b1'));
    expect(a.map((s) => s.pos)).not.toEqual([1, 2, 3, 4]);
    expect([...a].sort((x, y) => x.pos - y.pos).map((s) => s.text)).toEqual(steps.split('\n'));
  });
  it('leaves one step as it is', () => {
    expect(orderSteps({ items: 'Nur einer' }, 'x')).toEqual([{ text: 'Nur einer', pos: 1 }]);
  });
  it('another seed (group B) can change the order', () => {
    const seeds = ['b1', 'b1B', 'b2', 'b3'].map((s) => orderSteps({ items: steps }, s).map((x) => x.pos).join());
    expect(new Set(seeds).size).toBeGreaterThan(1);
  });
});

describe('errorParts', () => {
  const text = 'Der Rhein mündet in die Ostsee. Er ist 1233 km lang und fließt durch die Schweiz, Österreich und die Niederlande.';
  const fixes = errorFixes('Ostsee | Nordsee\nÖsterreich | Deutschland');
  it('cuts the text at whole words, in order', () => {
    const { parts, missing } = errorParts(text, fixes);
    expect(missing).toEqual([]);
    expect(parts.map((p) => p.text).join('')).toBe(text);
    expect(parts.filter((p) => p.fix).map((p) => [p.text, p.fix?.right])).toEqual([
      ['Ostsee', 'Nordsee'],
      ['Österreich', 'Deutschland'],
    ]);
  });
  it('does not take a word inside another one', () => {
    const { parts } = errorParts('He goes to school. They go home.', errorFixes('go | went'));
    expect(parts.map((p) => p.text)).toEqual(['He goes to school. They ', 'go', ' home.']);
  });
  it('reports wrong words not in the text', () => {
    expect(errorParts(text, errorFixes('Elbe | Rhein')).missing).toEqual(['Elbe']);
  });
  it('finds the same word twice when listed twice', () => {
    const { parts } = errorParts('I has a dog and she has a cat.', errorFixes('has | have\nhas | has'));
    expect(parts.filter((p) => p.fix).length).toBe(2);
    expect(parts[1].text).toBe('has');
  });
});

describe('Zeitstrahl', () => {
  const entries = timelineEntries('1492 | Kolumbus erreicht Amerika\n1789 | Französische Revolution\n1990 | [[Deutsche]] Einheit');
  it('reads time and event', () => {
    expect(entries[0]).toEqual({ time: '1492', event: 'Kolumbus erreicht Amerika' });
  });
  it('makes the events gaps and a word bank', () => {
    const v = timelineView(entries, 'ereignisse', 's');
    expect(v.entries.map((e) => e.event)).toEqual(['[[Kolumbus erreicht Amerika]]', '[[Französische Revolution]]', '[[Deutsche]] Einheit']);
    expect([...v.bank].sort()).toEqual(['Deutsche', 'Französische Revolution', 'Kolumbus erreicht Amerika']);
  });
  it('puts only the words of the gaps into the bank', () => {
    const own = timelineEntries('1941 | Konrad [[Zuse]] baut den ersten Computer.\n1969 | ___ landet auf dem Mond.\n1989 | Mauerfall');
    expect([...timelineView(own, 'ereignisse', 's').bank].sort()).toEqual(['Mauerfall', 'Zuse']);
  });
  it('makes the times gaps', () => {
    expect(timelineView(entries, 'zeiten', 's').entries.map((e) => e.time)).toEqual(['[[1492]]', '[[1789]]', '[[1990]]']);
  });
});

describe('crosswordClues', () => {
  it('keeps a clue that holds a |', () => {
    const clues = crosswordClues({ words: 'Fuchs | Rotes Tier | mit Schwanz\nDachs | Gräbt Baue', mix: '' });
    expect(clues.find((c) => c.answer === 'Fuchs')?.clue).toBe('Rotes Tier | mit Schwanz');
  });
});

describe('sortCards', () => {
  const groups = ['Säugetiere', 'Vögel'];
  it('reads the group by name or number, both and none', () => {
    expect(sortCards(groups, 'Fuchs | Säugetiere\nAmsel | 2\nFledermaus | beide\nPinguin | vögel\nStein')).toEqual([
      { text: 'Fuchs', group: 0 },
      { text: 'Amsel', group: 1 },
      { text: 'Fledermaus', group: BOTH },
      { text: 'Pinguin', group: 1 },
      { text: 'Stein', group: NONE },
    ]);
  });
  it('shuffles the bank with a seed', () => {
    const cards = sortCards(groups, 'a | 1\nb | 1\nc | 2\nd | 2\ne | 1');
    expect(sortBank(cards, 'x')).toEqual(sortBank(cards, 'x'));
    expect(sortBank(cards, 'x').map((c) => c.text).sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});
