import { describe, expect, it } from 'vitest';
import type { EarlierLesson } from './abruf';
import { createBlock, createPage } from './ops';
import type { Block, Doc, Page } from './types';
import { mixPractice, practicePages, practiceRecall, practiceTasks, practiceWords } from './uebung';

const page = (blocks: Block[], p: Partial<Page> = {}): Page => ({ ...createPage(), blocks, ...p });
const doc = (...pages: Page[]): Doc => ({ icon: 'globe', lang: 'de', help: true, footer: '', code: '', pages });
const earlier = (where: string, blocks: Block[], sameModule = true, p: Partial<Page> = {}): EarlierLesson => ({ where, sameModule, doc: doc(page(blocks, p)) });

const mc = (prompt = 'Welcher Fluss ist länger?') => createBlock('mc', { prompt, options: '*Rhein\nNeckar' });
const gap = (prompt = 'Ergänze den Text.') => createBlock('gap', { prompt, text: 'Der [[Rhein]] fließt nach Norden.' });
const open = (prompt: string, solution = 'Weil es dort regnet.') => createBlock('open', { prompt, solution, lines: 2 });
const prompts = (list: { block: Block }[]) => list.map((t) => t.block.props.prompt);

describe('Aufgaben für die gemischte Übung', () => {
  it('nimmt nur, was sich prüfen lässt und ohne das alte Blatt geht', () => {
    const tasks = practiceTasks([
      earlier('Stunde 1', [
        mc(),
        gap(),
        open('Warum ist es im Schwarzwald grün?'),
        open('Was meinst du?', ''),
        open('Beschreibe das Diagramm.'),
        open('Was zeigt M1?'),
        mc('Was gibt das Programm aus?'),
        open('Warum, glaubt ihr, war das so?'),
        mc('Unsere Vorhersage: Welches Glas wird wärmer?'),
        mc('Was steht in Aufgabe 2?'),
        createBlock('truefalse', { prompt: 'Richtig, falsch oder nicht im Text?', items: 'a | T\nb | NG' }),
        createBlock('draw', {}),
        createBlock('warmup', {}),
        createBlock('text', {}),
      ]),
    ]);
    expect(prompts(tasks)).toEqual(['Welcher Fluss ist länger?', 'Ergänze den Text.', 'Warum ist es im Schwarzwald grün?']);
    expect(tasks[0]).toMatchObject({ where: 'Stunde 1', sameModule: true });
    expect(tasks[0].minutes).toBeGreaterThan(0);
  });

  it('lässt Tests und Lehrkraft-Seiten aus und nimmt jede Aufgabe nur einmal', () => {
    expect(practiceTasks([earlier('Stunde 1', [mc()], true, { type: 'test' }), earlier('Stunde 2', [mc()], true, { type: 'lehrkraft' })])).toEqual([]);
    expect(practiceTasks([earlier('Stunde 3', [mc()]), earlier('Stunde 1', [mc()])]).map((t) => t.where)).toEqual(['Stunde 1']);
  });
});

describe('Mischen', () => {
  const many = practiceTasks([
    earlier('Stunde 3', [mc('A1?'), mc('A2?'), gap('A3.')]),
    earlier('Stunde 2', [mc('B1?'), gap('B2.'), open('B3?')]),
    earlier('Stunde 1', [mc('C1?'), gap('C2.')]),
  ]);

  it('nimmt aus jeder Stunde etwas, bis die Zeit voll ist', () => {
    const short = mixPractice(many, 5, 0);
    expect(new Set(short.map((t) => t.where)).size).toBeGreaterThan(1);
    expect(mixPractice(many, 100, 0)).toHaveLength(many.length);
    expect(short.length).toBeLessThan(many.length);
    expect(mixPractice(many, 0.1, 0)).toHaveLength(1);
    expect(mixPractice([], 20, 0)).toEqual([]);
  });

  it('wechselt Stunde und Aufgabentyp ab, soweit es geht', () => {
    for (let seed = 0; seed < 6; seed++) {
      const list = mixPractice(many, 100, seed);
      const same = list.filter((t, i) => i > 0 && t.where === list[i - 1].where && t.block.type === list[i - 1].block.type);
      expect(same, String(seed)).toEqual([]);
    }
  });

  it('mischt mit einer anderen Zahl anders, mit derselben gleich', () => {
    const order = (seed: number) => prompts(mixPractice(many, 100, seed)).join();
    expect(order(1)).toBe(order(1));
    expect(new Set([0, 1, 2, 3, 4].map(order)).size).toBeGreaterThan(1);
  });
});

it('fragt im Rückblick nichts, was schon als Aufgabe auf dem Blatt steht', () => {
  const lessons = [earlier('Stunde 1', [mc('Welche Stadt ist größer?'), open('Warum regnet es am Westhang?')])];
  const [first] = practiceTasks(lessons);
  expect(practiceRecall(lessons, [first], 0, 'de')).toBe('Warum regnet es am Westhang? | Weil es dort regnet. | Stunde 1');
  expect(practiceRecall(lessons, practiceTasks(lessons), 0, 'de')).toBe('');
  // What only its old sheet explains is asked nowhere.
  const versuch = [earlier('Stunde 1', [mc('Unsere Vorhersage: Welches Glas wird wärmer?'), open('Welches Glas war am Ende wärmer?')])];
  expect(practiceTasks(versuch)).toEqual([]);
  expect(practiceRecall(versuch, [], 0, 'de')).not.toContain('Vorhersage');
  // With a Knicktest on the sheet the recall leaves the words to it.
  const words = [earlier('Stunde 1', [createBlock('vocab', { rows: 'ruler | | Lineal |' })])];
  expect(practiceRecall(words, [], 0, 'de')).not.toBe('');
  expect(practiceRecall(words, [], 0, 'de', true)).toBe('');
});

it('nimmt in Englisch Wörter aus den Vokabellisten dazu, wenn es genug sind', () => {
  const vocab = (n: number) => createBlock('vocab', { rows: Array.from({ length: n }, (_, i) => `word${i} | | Wort${i} | `).join('\n') });
  const fold = createBlock('foldtest', { rows: 'Lineal | ruler\nPause | break' });
  expect(practiceTasks([earlier('Stunde 1', [fold])])).toHaveLength(1);
  expect(practiceTasks([earlier('Stunde 1', [fold, vocab(5)])])).toEqual([]);
  expect(practiceWords([earlier('Stunde 1', [vocab(3)])], 0)).toBeNull();
  const b = practiceWords([earlier('Stunde 2', [vocab(5)]), earlier('Stunde 1', [vocab(12)])], 1)!;
  expect(b.type).toBe('foldtest');
  expect(String(b.props.rows).split('\n')).toHaveLength(8);
  expect(String(b.props.rows)).toMatch(/^Wort\d+ \| word\d+/);
  expect(practicePages([], { lang: 'en', kicker: '', recall: '', words: b })[0].blocks.map((x) => x.type)).toEqual(['foldtest', 'control']);
});

it('baut daraus ein Blatt mit Rückblick, neuen Bausteinen und Selbstkontrolle', () => {
  const tasks = practiceTasks([earlier('Stunde 1', [mc(), gap()])]);
  const [pg, ...rest] = practicePages(tasks, { lang: 'de', kicker: 'Klasse 7 · Flüsse', recall: 'Frage? | Antwort | Stunde 1' });
  expect(rest).toEqual([]);
  expect(pg).toMatchObject({ title: 'Gemischte Übung', kicker: 'Klasse 7 · Flüsse', type: 'uebung', form: 'allein' });
  expect(pg.blocks.map((b) => b.type)).toEqual(['warmup', 'mc', 'gap', 'control']);
  expect(pg.blocks[1].id).not.toBe(tasks[0].block.id);
  const en = practicePages(tasks, { lang: 'en', kicker: '', recall: '' })[0];
  expect(en.title).toBe('Mixed practice');
  expect(en.blocks.map((b) => b.type)).toEqual(['mc', 'gap', 'control']);
  expect(en.blocks.at(-1)!.props.title).toBe('Check yourself');
});
