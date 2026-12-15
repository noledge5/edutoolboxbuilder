import { describe, expect, it } from 'vitest';
import { createBlock } from '../model/ops';
import { seedDoc } from '../model/seed';
import { handoutPages, handoutTasks, handoutTitle, readAssignment, studentPages, type Handout, type Submission } from './assignment';
import { newKeyPair, open, randomId, seal } from './crypto';
import { evaluate, latestSubmissions } from './evaluate';
import { gradeTask, isRight, normalize, stripSolutions, taskSlots, wordBanks } from './grade';
import { readHandout } from '../library/read';

const gap = createBlock('gap', { prompt: 'Ergänze.', text: 'Die [[Sonne]] wärmt die [[Erde / Erdoberfläche]]. Dann ___.' });
const mc = createBlock('mc', { prompt: 'Welches Glas?', options: 'Glas A\n*Glas B\ngleich' });
const multi = createBlock('mc', { prompt: 'Treibhausgase?', options: '*CO₂\nStickstoff\n*Methan' });
const tf = createBlock('truefalse', { prompt: 'Richtig oder falsch?', items: 'CO₂ ist ein Gas. | R\nDer Mond ist warm. | F', mode: 'tf' });
const match = createBlock('match', { prompt: 'Verbinde.', left: 'Wetter\nKlima', right: 'langfristig\nkurzfristig', solution: '2, 1' });
const table = createBlock('table', { prompt: 'Trage ein.', cols: 'Zeit\nGlas A\nGlas B', rows: '0 min\n15 min', solution: '20 | 20\n24 | 27' });
const jumble = createBlock('jumble', { prompt: 'Order.', items: 'I go to school.' });
const open1 = createBlock('open', { prompt: 'Erkläre.', solution: 'Weil …' });

describe('slots and grading', () => {
  it('cuts tasks into parts with their solutions', () => {
    expect(taskSlots(gap).map((s) => s.expected)).toEqual(['Sonne', 'Erde / Erdoberfläche', '']);
    expect(taskSlots(mc)[0]).toMatchObject({ kind: 'choice', expected: '1' });
    expect(taskSlots(multi)[0]).toMatchObject({ kind: 'multi', expected: '0|2' });
    expect(taskSlots(tf).map((s) => [s.expected, s.options?.length])).toEqual([
      ['T', 2],
      ['F', 2],
    ]);
    expect(taskSlots(match).map((s) => s.expected)).toEqual(['2', '1']);
    expect(taskSlots(table).map((s) => s.key)).toEqual(['t0-0', 't0-1', 't1-0', 't1-1']);
    expect(taskSlots(jumble)[0]).toMatchObject({ kind: 'order', expected: 'I go to school.' });
    expect(taskSlots(open1)[0].kind).toBe('free');
  });

  it('compares typed answers kindly: case, spaces, end punctuation, alternatives', () => {
    expect(normalize('  Die  Sonne. ')).toBe('die sonne');
    const [sun, earth, free] = taskSlots(gap);
    expect(isRight(sun, 'sonne')).toBe(true);
    expect(isRight(earth, 'Erdoberfläche')).toBe(true);
    expect(isRight(earth, 'Mond')).toBe(false);
    expect(isRight(free, 'egal')).toBeNull();
    expect(isRight(taskSlots(multi)[0], '2|0')).toBe(true);
    expect(isRight(taskSlots(multi)[0], '0')).toBe(false);
    expect(isRight(taskSlots(jumble)[0], 'I go to school')).toBe(true);
    const g = gradeTask(gap, { g0: 'Sonne', g1: 'Luft' });
    expect([g.right, g.total]).toEqual([1, 2]);
  });

  it('takes the solutions out for a test, keeping the structure', () => {
    expect(stripSolutions(gap).props.text).toBe('Die [[]] wärmt die [[]]. Dann ___.');
    expect(stripSolutions(mc).props.options).toBe('Glas A\nGlas B\ngleich');
    expect(stripSolutions(tf).props.items).toBe('CO₂ ist ein Gas.\nDer Mond ist warm.');
    expect(stripSolutions(match).props.solution).toBe('');
    expect(stripSolutions(table).props.solution).toBe('');
    const merk = createBlock('merksatz', { text: 'Die [[Sonne]] wärmt.' });
    expect(stripSolutions(merk).props.text).toBe('Die [[]] wärmt.');
    expect(stripSolutions(createBlock('listening', { transcript: 'A: Hi!' })).props.transcript).toBe('');
    expect(stripSolutions(createBlock('image', { labels: 'Krater | 10 | 20', labelStyle: 'luecken' })).props.labels).toBe(' | 10 | 20');
    expect(stripSolutions(createBlock('image', { labels: 'Krater | 10 | 20' })).props.labels).toBe('Krater | 10 | 20');
    const parts = String(stripSolutions(jumble).props.items);
    expect(parts).toContain(' / ');
    expect(parts).not.toContain('=');
    // The parts stay answerable: same slots, no expected answers.
    expect(taskSlots(stripSolutions(gap)).map((s) => s.expected)).toEqual(['', '', '']);
    expect(taskSlots(stripSolutions(jumble))[0].options?.length).toBe(5);
  });
});

describe('choices instead of typing', () => {
  it('offers the answers of a task as a word bank, sorted, without twins, padded from other tasks', () => {
    const banks = wordBanks([gap, table, mc, open1]);
    // The gap without an answer stays typed; alternatives show their first form.
    expect(banks[gap.id].slots).toEqual(['g0', 'g1']);
    expect(banks[gap.id].words).toEqual(['20', 'Erde', 'Sonne']);
    expect(banks[table.id]).toEqual({ slots: ['t0-0', 't0-1', 't1-0', 't1-1'], words: ['20', '24', '27'] });
    expect(banks[mc.id]).toBeUndefined();
    expect(banks[open1.id]).toBeUndefined();
    // A chosen word is graded like a typed one.
    expect(isRight(taskSlots(gap)[1], 'Erde')).toBe(true);
  });

  it('keeps typing when there is nothing to choose between', () => {
    const one = createBlock('gap', { text: 'Die [[Sonne]] scheint.' });
    expect(wordBanks([one])).toEqual({});
    const twins = createBlock('gap', { text: '[[ja]] oder [[Ja]]' });
    expect(wordBanks([twins])).toEqual({});
  });

  it('survives into the test copy and back from the net', () => {
    const pages = [{ title: '', kicker: '', type: 'uebung' as const, blocks: [gap, table] }];
    const banks = wordBanks(pages.flatMap((p) => p.blocks));
    const test = studentPages(pages, 'test');
    // The test copy has no solutions but the same slot keys, so the bank still fits.
    expect(taskSlots(test[0].blocks[0]).map((s) => s.key)).toEqual(expect.arrayContaining(banks[gap.id].slots));
    const raw = { format: 'baukasten-auftrag', id: 'x', pages: test, key: {}, picks: banks };
    expect(readAssignment(raw)?.picks).toEqual(banks);
    expect(readAssignment({ ...raw, picks: undefined })?.picks).toEqual({});
    expect(readAssignment({ ...raw, picks: { [gap.id]: { slots: 'g0', words: [1] } } })?.picks).toEqual({});
  });
});

describe('handing out', () => {
  it('takes the chosen blocks or all pages for the class, without teacher blocks', () => {
    const doc = seedDoc();
    const all = handoutPages(doc, null);
    expect(all.every((p) => p.type !== 'lehrkraft')).toBe(true);
    expect(all.flatMap((p) => p.blocks).some((b) => ['plan', 'goal', 'expect', 'recall'].includes(b.type))).toBe(false);
    const one = doc.pages.flatMap((p) => p.blocks).find((b) => b.type === 'mc')!;
    const pages = handoutPages(doc, [one.id]);
    expect(pages).toHaveLength(1);
    expect(pages[0].blocks).toEqual([one]);
    expect(handoutTitle(pages, 'Stunde')).toBe(String(one.props.prompt));
    expect(handoutTasks(all).length).toBeGreaterThan(2);
    expect(studentPages(pages, 'test')[0].blocks[0].props.options).not.toContain('*');
    expect(studentPages(pages, 'uebung')).toBe(pages);
    expect(readAssignment({ format: 'baukasten-auftrag', id: 'x', pages: [], key: {} })?.mode).toBe('uebung');
    expect(readAssignment({ format: 'anders' })).toBeNull();
  });

  it('hands out a solution sheet with its solutions, and keeps it one when read back', () => {
    const pages = handoutPages(seedDoc(), null);
    expect(studentPages(pages, 'loesung')).toBe(pages);
    expect(readAssignment({ format: 'baukasten-auftrag', id: 'x', pages: [], key: {}, mode: 'loesung' })?.mode).toBe('loesung');
    expect(readHandout({ id: 'h', privateKey: {}, pages, mode: 'loesung' })?.mode).toBe('loesung');
  });
});

describe('encryption', () => {
  it('only the handout key opens what a student sealed', async () => {
    const keys = await newKeyPair();
    const other = await newKeyPair();
    const sealed = await seal({ name: 'Lea M.', answers: { a: { g0: 'Sonne' } } }, keys.publicKey);
    expect(sealed).not.toContain('Lea');
    expect(await open(sealed, keys.privateKey)).toEqual({ name: 'Lea M.', answers: { a: { g0: 'Sonne' } } });
    await expect(open(sealed, other.privateKey)).rejects.toThrow();
    expect(randomId()).toMatch(/^[A-Za-z0-9]{10}$/);
  });
});

describe('evaluation', () => {
  const handout: Handout = {
    id: 'h1',
    lessonId: 'l1',
    title: 'Test',
    mode: 'uebung',
    url: '',
    privateKey: {},
    createdAt: 0,
    updatedAt: 0,
    pages: [{ title: 'S1', kicker: '', type: 'uebung', blocks: [{ ...mc, props: { ...mc.props, competence: 'k1' } }, gap] }],
  };
  const sub = (name: string, at: number, answers: Submission['answers'], done = true): Submission => ({ name, done, answers, first: {}, checks: {}, started: 0, at });

  it('takes the last state per student and finds frequent mistakes', () => {
    const latest = latestSubmissions([
      { abgabe: 'a', data: sub('Lea M.', 1, {}, false) },
      { abgabe: 'b', data: sub('Tom K.', 2, { [mc.id]: { a: '0' }, [gap.id]: { g0: 'Mond', g1: 'Erde' } }) },
      { abgabe: 'a', data: sub('Lea M.', 3, { [mc.id]: { a: '1' }, [gap.id]: { g0: 'Sonne', g1: 'Erde' } }) },
      { abgabe: 'c', data: sub('Ali S.', 4, { [mc.id]: { a: '0' } }) },
    ]);
    expect(latest.size).toBe(3);
    const r = evaluate(handout, latest);
    expect(r.students.map((s) => [s.name, s.right, s.total])).toEqual([
      ['Ali S.', 0, 3],
      ['Lea M.', 3, 3],
      ['Tom K.', 1, 3],
    ]);
    const [mcSum, gapSum] = r.summaries;
    expect(mcSum.answered).toBe(3);
    expect(mcSum.share).toBeCloseTo(1 / 3);
    expect(mcSum.mistakes[0]).toMatchObject({ expected: 'Glas B', wrong: [{ answer: 'Glas A', count: 2 }] });
    expect(gapSum.mistakes[0]).toMatchObject({ slotLabel: '1. Lücke', wrong: [{ answer: 'Mond', count: 1 }] });
    expect(r.competences[0].id).toBe('k1');
    expect(r.competences[0].byStudent[latest.keys().next().value!]).toBe(1);
  });
});

describe('evaluation of practice', () => {
  it('counts mistakes from the first check', () => {
    const handout: Handout = {
      id: 'h',
      lessonId: 'l',
      title: 'Ü',
      mode: 'uebung',
      url: '',
      privateKey: {},
      createdAt: 0,
      updatedAt: 0,
      pages: [{ title: '', kicker: '', type: 'uebung', blocks: [mc] }],
    };
    const s: Submission = { name: 'Lea M.', done: true, answers: { [mc.id]: { a: '1' } }, first: { [mc.id]: { a: '2' } }, checks: { [mc.id]: 2 }, started: 0, at: 1 };
    const r = evaluate(handout, new Map([['a', s]]));
    expect(r.summaries[0].share).toBe(1);
    expect(r.summaries[0].firstShare).toBe(0);
    expect(r.summaries[0].mistakes[0].wrong).toEqual([{ answer: 'gleich', count: 1 }]);
    expect(r.students[0].firstTry[0]?.right).toBe(0);
  });
});

describe('the newer tasks on a device (Reihenfolge, Sortieren, Zeitstrahl, Steckbrief, Kreuzworträtsel)', () => {
  const order = createBlock('order', { items: 'Quelle\nOberlauf\nMittellauf\nUnterlauf\nMündung', first: '' });
  const example = createBlock('order', { items: 'Quelle\nOberlauf\nMittellauf\nUnterlauf\nMündung', first: '1' });
  const venn = createBlock('sort', { groups: 'Säugetiere\nVögel', items: 'Fell | 1\nFedern | Vögel\nWirbelsäule | beide\nStein', mode: 'venn' });
  const tick = createBlock('sort', { groups: 'Säugetiere\nVögel', items: 'Fell | 1\nWirbelsäule | beide', mode: 'ankreuzen' });
  const columns = createBlock('sort', { groups: 'A\nB\nC', items: 'x | 3\ny | 1', mode: 'tabelle' });
  const events = createBlock('timeline', { items: '1492 | Kolumbus erreicht Amerika\n1789 | Französische Revolution', mode: 'ereignisse' });
  const times = createBlock('timeline', { items: '1492 | Kolumbus erreicht Amerika\n1990 | [[Deutsche]] Einheit', mode: 'zeiten' });
  const shown = createBlock('timeline', { items: '1492 | Kolumbus', mode: 'zeigen' });
  const profile = createBlock('profile', { rows: 'Tiergruppe | Säugetier\nNahrung | [[Mäuse / Kaninchen]]\nGröße | etwa [[70]] cm\nBesonderheit | ' });
  const cross = createBlock('crossword', { words: 'Fuchs | Rotes Raubtier\nDachs | Gräbt Baue\nStraße | Weg in der Stadt\nFuchs | doppelt' });

  it('asks the number of each printed step, the example not', () => {
    const slots = taskSlots(order);
    expect(slots.map((s) => s.label).sort()).toEqual(['Mittellauf', 'Mündung', 'Oberlauf', 'Quelle', 'Unterlauf']);
    expect(slots.every((s) => s.kind === 'choice' && s.options?.length === 5)).toBe(true);
    // Answering each step with its place is right.
    const right = Object.fromEntries(slots.map((s) => [s.key, String(['Quelle', 'Oberlauf', 'Mittellauf', 'Unterlauf', 'Mündung'].indexOf(s.label) + 1)]));
    expect(gradeTask(order, right)).toMatchObject({ right: 5, total: 5 });
    const ex = taskSlots(example);
    expect(ex).toHaveLength(4);
    expect(ex.some((s) => s.label === 'Quelle')).toBe(false);
    expect(ex[0].options?.map((o) => o.v)).toEqual(['2', '3', '4', '5']);
  });

  it('keeps the printed order and the slots in a test copy, without the right order', () => {
    for (const b of [order, example]) {
      const test = stripSolutions(b);
      expect(taskSlots(test).map((s) => [s.key, s.label])).toEqual(taskSlots(b).map((s) => [s.key, s.label]));
      expect(taskSlots(test).every((s) => s.expected === '')).toBe(true);
      expect(String(test.props.items)).not.toBe(String(b.props.items));
    }
    // The example is still printed with its number.
    expect(String(stripSolutions(example).props.given)).not.toBe('');
  });

  it('sorts into two circles with one choice, else ticks the groups', () => {
    const v = taskSlots(venn);
    expect(v.map((s) => [s.kind, s.expected])).toEqual([
      ['choice', '0'],
      ['choice', '1'],
      ['choice', 'b'],
      ['choice', ''],
    ]);
    expect(v[0].options?.map((o) => o.l)).toEqual(['Säugetiere', 'beide', 'Vögel']);
    expect(gradeTask(venn, { k0: '0', k1: '0', k2: 'b', k3: '1' })).toMatchObject({ right: 2, total: 3 });
    expect(taskSlots(tick).map((s) => [s.kind, s.expected])).toEqual([
      ['multi', '0'],
      ['multi', '0|1'],
    ]);
    expect(isRight(taskSlots(tick)[1], '1|0')).toBe(true);
    expect(isRight(taskSlots(tick)[1], '0')).toBe(false);
    // A table where every term has one group: one choice; with a term in every group: several.
    expect(taskSlots(columns).map((s) => [s.kind, s.expected])).toEqual([
      ['choice', '2'],
      ['choice', '0'],
    ]);
    const both = createBlock('sort', { groups: 'A\nB', items: 'x | beide\ny | 1', mode: 'tabelle' });
    expect(taskSlots(both).map((s) => [s.kind, s.expected])).toEqual([
      ['multi', '0|1'],
      ['multi', '0'],
    ]);
    for (const b of [columns, both, tick]) expect(taskSlots(stripSolutions(b)).map((s) => s.kind)).toEqual(taskSlots(b).map((s) => s.kind));
    // A test copy has the terms and the same slots, no groups.
    const test = stripSolutions(venn);
    expect(taskSlots(test).map((s) => [s.key, s.kind, s.label])).toEqual(v.map((s) => [s.key, s.kind, s.label]));
    expect(taskSlots(test).every((s) => !s.expected)).toBe(true);
  });

  it('makes the gaps of a Zeitstrahl after its mode', () => {
    expect(taskSlots(events).map((s) => [s.key, s.expected, s.label])).toEqual([
      ['l0', 'Kolumbus erreicht Amerika', '1492'],
      ['l1', 'Französische Revolution', '1789'],
    ]);
    expect(taskSlots(times).map((s) => [s.expected, s.label])).toEqual([
      ['1492', 'Kolumbus erreicht Amerika'],
      ['1990', 'Deutsche Einheit'],
      ['Deutsche', '1990'],
    ]);
    expect(taskSlots(shown)).toEqual([]);
    expect(isRight(taskSlots(events)[0], 'kolumbus erreicht amerika')).toBe(true);
    for (const b of [events, times]) {
      const test = stripSolutions(b);
      expect(taskSlots(test).map((s) => s.key)).toEqual(taskSlots(b).map((s) => s.key));
      expect(JSON.stringify(test.props)).not.toContain('Kolumbus erreicht Amerika]]');
      expect(taskSlots(test).every((s) => !s.expected)).toBe(true);
    }
    expect(String(stripSolutions(times).props.items)).not.toContain('1492');
  });

  it('asks the gaps of a Steckbrief and lets empty lines be written freely', () => {
    expect(taskSlots(profile).map((s) => [s.key, s.kind, s.expected, s.label])).toEqual([
      ['p0', 'text', 'Mäuse / Kaninchen', 'Nahrung'],
      ['p1', 'text', '70', 'Größe'],
      ['r3', 'free', '', 'Besonderheit'],
    ]);
    expect(isRight(taskSlots(profile)[0], 'Kaninchen')).toBe(true);
    expect(taskSlots(stripSolutions(profile)).map((s) => [s.key, s.expected])).toEqual([
      ['p0', ''],
      ['p1', ''],
      ['r3', ''],
    ]);
  });

  it('asks each word of a Kreuzworträtsel by its clue; a test copy has clues and lengths, no words', () => {
    const slots = taskSlots(cross);
    expect(slots).toHaveLength(3);
    expect(slots.map((s) => s.key).sort()).toEqual(['c0', 'c1', 'c2']);
    const street = slots.find((s) => s.key === 'c2')!;
    expect(street.label).toMatch(/^\d+ (waagerecht|senkrecht): Weg in der Stadt$/);
    expect(isRight(street, 'Straße')).toBe(true);
    expect(isRight(street, 'strasse')).toBe(true);
    expect(isRight(street, 'Strase')).toBe(false);
    const test = stripSolutions(cross);
    expect(String(test.props.words)).toBe('');
    expect(JSON.stringify(test.props)).not.toMatch(/Fuchs|Dachs|Straße/);
    expect(taskSlots(test).map((s) => [s.key, s.label, s.expected])).toEqual(slots.map((s) => [s.key, s.label, '']));
  });

  it('gives the typed slots a word bank, and keeps the Fehlertext and a hidden Wortgitter out of a test copy', () => {
    const banks = wordBanks([events, cross]);
    expect(banks[events.id].slots).toEqual(['l0', 'l1']);
    expect(banks[events.id].words).toEqual(expect.arrayContaining(['Französische Revolution', 'Kolumbus erreicht Amerika']));
    expect(banks[cross.id].words).toEqual(['Dachs', 'Fuchs', 'Straße']);
    const errors = createBlock('errors', { text: 'Der Rhein mündet in die Ostsee.', fixes: 'Ostsee | Nordsee' });
    expect(stripSolutions(errors).props.fixes).toBe('');
    expect(stripSolutions(createBlock('wordsearch', { words: 'Fuchs\nDachs', list: 'ohne' })).props.words).toBe('');
    expect(stripSolutions(createBlock('wordsearch', { words: 'Fuchs\nDachs', list: 'zeigen' })).props.words).toBe('Fuchs\nDachs');
  });
});
