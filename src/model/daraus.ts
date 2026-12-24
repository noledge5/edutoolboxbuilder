// „Daraus machen“: tasks out of what stands on the sheet already, without AI. A word list becomes a Knicktest, a text a
// cloze, a table a diagram, a diagram true or false statements with their answers. Everything made is a normal block:
// the teacher reads it, changes it or takes it back.
import { chartRows, formatNum, parseNum } from './chart';
import { shuffle, vocabTestRows, type VocabEntry } from './language';
import { gapWords } from './luecken';
import { createBlock } from './ops';
import { puzzleWord } from './puzzles';
import { hasValues } from './tabelle';
import { cellRows, flat, flowSteps, lines, matchNumbers, rows, str } from './text';
import type { Block, BlockProps, BlockType, Lang } from './types';
import { seeded } from './zufall';

export interface Make {
  id: string;
  label: string;
  type: BlockType;
  /** It holds the whole text itself, so it takes the block's place; the others stand below it. */
  instead?: boolean;
  blocks: Block[];
}

const plain = (s: string) => flat(s.replace(/\*\*|\{\{|\}\}|\[\[|\]\]/g, ''));
const START = /[\p{Lu}\p{N}„“"'‚(¿¡]/u;
/** A full stop that ends no sentence: "z. B.", "am 1. Mai", "Mr. Clark". */
const NO_END = /(?:^|[\s(])(?:\p{L}|\d{1,2}|ca|bzw|usw|etc|Mr|Mrs|Ms|Dr|St|Nr|Abb|vgl|Std|Min|Mio|Mrd|inkl|evtl|ggf)\.$/u;

/** The sentences of a text, line by line. */
export function sentences(text: string): string[] {
  const out: string[] = [];
  for (const line of lines(text)) {
    let open = '';
    for (const part of line.split(/(?<=[.!?…]["“”'’)]?)\s+/)) {
      open = open ? `${open} ${part}` : part;
      if (NO_END.test(open)) continue;
      // A small letter goes on with the sentence before.
      if (!START.test(open[0]) && out.length && !/^[•–-]/.test(open) && line.indexOf(open) > 0) out.push(`${out.pop()} ${open}`);
      else out.push(open);
      open = '';
    }
    if (open) out.push(open);
  }
  return out;
}

// — Gaps that a text suggests —

/** Words that carry no content, also where they start a sentence. */
const SMALL = new Set(
  (
    'aber alle allem allen aller alles also andere anderen anders auch auf aus außerdem beim beide beiden beispiel beispielsweise bereits besonders bevor dabei dadurch dafür dagegen daher damit danach daneben dann daran darauf daraus darin darüber darum dass davon davor dazu deren deshalb dessen deswegen diese diesem diesen dieser dieses doch dort durch eine einem einen einer eines einige einigen etwa etwas ' +
    'für ganz gegen genau haben hatte hatten heute heutzutage hier hinter ihre ihrem ihren ihrer immer inzwischen jede jedem jeden jeder jedes jedoch jetzt kann können könnte manche manchmal mehr meist meisten meistens nach nachdem neben nicht nichts noch nun nur ob oben oder oft ohne rund schließlich schon sehr sein seine seinem seinen seiner seit sich sind sobald sodass sogar solche sollte sondern sonst sowie statt ' +
    'über trotz trotzdem überall unser unsere unter viele vielen vieler vielleicht vom von vor vorher während waren warum weil weit weitere welche wenig wenige weniger wenn werden wieder will wird wobei wurde wurden zahlreiche zuerst zudem zuletzt zum zunächst zur zusammen zwar zwischen ' +
    'about above after again also always another because been before being below between both could does doing done down during each even every first from have having here into just like many more most much must never often only other over same should some something sometimes such than that their them then there these they thing things this those through today together under until very want were what when where which while will with would your yours'
  ).split(' '),
);

/** Everyday nouns: a gap for them checks nothing. */
const COMMON = new Set(
  (
    'mensch menschen leute jahr jahre jahren tag tage tagen zeit zeiten teil teile teilen land länder ländern stadt städte städten seite seiten ende anfang grund gründe gründen frage fragen form formen ding dinge dingen welt kind kinder kindern mann frau haus häuser weg wege stelle stellen ' +
    'rolle zahl zahlen menge name namen bild bilder text thema folge folgen möglichkeit möglichkeiten bereich bereiche hälfte prozent meter kilometer people person year years time times thing things place places country countries world children example part parts'
  ).split(' '),
);
/** The word a sentence explains: "heißt es Lava", "nennt man das Magma", "is called lava". */
const NAMED = /(?<!\p{L})(?:heißt|heißen|nennt man|nennen wir|genannt|bezeichnet man als|is called|are called|called|known as)(?:\s+(?:es|man|sie|das|dies|dann|auch|the|an?|die|der))*\s+["„“]?$/iu;

const WORD = /[\p{L}][\p{L}\p{N}₀-₉]*(?:-[\p{L}\p{N}]+)*/gu;

/** The text with gaps for a cloze: the marked and bold words, else one weighty word in most sentences. `known`: words of the unit, taken first. */
export function suggestGaps(text: string, lang: Lang, known: string[] = []): string {
  const max = 8;
  const marked = [...text.matchAll(/\*\*([^*\n]+)\*\*|\{\{([^}\n]+)\}\}/g)].filter((m) => /\p{L}{2}/u.test(m[1] ?? m[2]));
  if (marked.length >= 2) {
    let left = max;
    return text.replace(/\*\*([^*\n]+)\*\*|\{\{([^}\n]+)\}\}/g, (_, a?: string, b?: string) => (/\p{L}{2}/u.test(a ?? b ?? '') && left-- > 0 ? `[[${a ?? b}]]` : (a ?? b ?? '')));
  }
  const clean = text.replace(/\*\*|\{\{|\}\}/g, '');
  const times = new Map<string, number>();
  for (const [w] of clean.matchAll(WORD)) times.set(w.toLowerCase(), (times.get(w.toLowerCase()) ?? 0) + 1);
  const unit = new Set(known.map((w) => w.toLowerCase()));
  const all = sentences(clean);
  const taken = new Set<string>();
  let done = 0;
  let from = 0;
  let out = '';
  all.forEach((s, k) => {
    const at = clean.indexOf(s, from);
    // Joined over a line break: left as it stands.
    if (at < 0) return;
    // The first sentence of a longer text stays whole: it says what the text is about.
    if ((k === 0 && all.length > 3) || done >= max) return;
    let best: { index: number; word: string; score: number } | null = null;
    for (const m of s.matchAll(WORD)) {
      const word = m[0];
      const low = word.toLowerCase();
      if (word.length < 4 || SMALL.has(low) || taken.has(low)) continue;
      const capital = /^\p{Lu}/u.test(word);
      const first = !/\p{L}/u.test(s.slice(0, m.index));
      const noun = lang === 'de' && capital && !first;
      // An English name says nothing about the text.
      if (lang === 'en' && capital && !first) continue;
      if (!noun && !unit.has(low) && word.length < (first ? 6 : 5)) continue;
      const score = (unit.has(low) ? 30 : 0) + (NAMED.test(s.slice(0, m.index)) ? 15 : 0) - (COMMON.has(low) ? 10 : 0) + (noun ? 8 : 0) + Math.min(12, word.length) + Math.min(3, times.get(low)! - 1) * 2 - (first ? 6 : 0);
      if (!best || score > best.score) best = { index: m.index, word, score };
    }
    if (!best) return;
    taken.add(best.word.toLowerCase());
    done++;
    out += clean.slice(from, at + best.index) + `[[${best.word}]]`;
    from = at + best.index + best.word.length;
  });
  return out + clean.slice(from);
}

// — Pairs: a term and what it means —

type Pair = [term: string, meaning: string];

const numeric = (s: string) => parseNum(s) !== null;

/** Terms with their meaning, translation or event, wherever a block holds some. */
function pairsOf(b: Block): Pair[] {
  const p = b.props;
  const two = (x: string[][], a = 0, z = 1): Pair[] => x.map((r) => [plain(r[a] ?? ''), plain(r[z] ?? '')]);
  const all = ((): Pair[] => {
    switch (b.type) {
      case 'vocab':
        return two(rows(p.rows), 0, 2);
      case 'phrases':
        return two(rows(p.items));
      case 'crossword':
        return two(rows(p.words));
      case 'foldtest':
        return two(rows(p.rows), 1, 0);
      case 'reading':
        return two(rows(p.glossary));
      case 'timeline':
        return two(rows(p.items));
      case 'flow':
        return flowSteps(p.steps).map((s): Pair => [plain(s.title), plain(s.sub)]);
      case 'match': {
        const right = lines(p.right);
        return matchNumbers(p.solution).map((n, k): Pair => [plain(lines(p.left)[n - 1] ?? ''), plain(right[k] ?? '')]);
      }
      case 'table': {
        if (lines(p.cols).length !== 2) return [];
        const cells = cellRows(p.solution);
        const pairs = lines(p.rows).map((r, k): Pair => [plain(r), plain(cells[k]?.[0] ?? '')]);
        // Measured values are no meanings.
        return pairs.some(([, m]) => numeric(m)) ? [] : pairs;
      }
      default:
        return [];
    }
  })();
  const seen = new Set<string>();
  return all.filter(([t, m]) => {
    if (!t || !m || /^[…–_\s]*$/.test(t + m) || seen.has(t.toLowerCase()) || seen.has(m.toLowerCase())) return false;
    seen.add(t.toLowerCase()).add(m.toLowerCase());
    return true;
  });
}

/** A term as it goes into a puzzle: without article or "to", one or two words. */
const forPuzzle = (term: string) => term.replace(/^(?:to|the|an?|der|die|das|ein|eine)\s+/i, '').replace(/\s*\(.*?\)\s*/g, ' ').split(/\s*[,/;]\s*/)[0].trim();

const puzzleWords = (terms: string[]) =>
  terms.filter((t) => {
    const n = [...puzzleWord(t)].length;
    return n >= 3 && n <= 14 && t.split(/\s+/).length <= 2 && !/\d/.test(t);
  });

// — What the class reads in a diagram —

const MONTHS: Record<Lang, string[]> = {
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

/** Statements about a diagram with their answer (T or F), read off its values. `about`: which values, where there are several. */
export function statementsOf(p: BlockProps, lang: Lang, about = ''): string[] {
  const en = lang === 'en';
  const all = chartRows(p.values);
  const climate = str(p.kind) === 'klima';
  const rand = seeded(`aussagen-${str(p.values)}`);
  const names = climate && all.length === 12 ? MONTHS[lang] : all.map((r) => r.label);
  const out: [string, boolean][] = [];
  let truth = rand() < 0.5;
  /** The next statement: true and false take turns, so no answer can be guessed from the number of them. */
  const say = (make: (right: boolean) => string | null) => {
    const s = make(truth);
    if (!s) return;
    out.push([s, truth]);
    truth = rand() < 0.3 ? truth : !truth;
  };
  const other = (not: number) => {
    const rest = names.map((_, k) => k).filter((k) => k !== not);
    return rest[Math.floor(rand() * rest.length)];
  };
  const column = (c: number) => all.map((r) => r.values[c] ?? null);
  /** The place of the highest (or lowest) value, if only one has it. */
  const peak = (v: (number | null)[], pick: (...n: number[]) => number): number => {
    const top = pick(...v.filter((x): x is number => x !== null));
    const at = v.flatMap((x, k) => (x === top ? [k] : []));
    return at.length === 1 ? at[0] : -1;
  };
  const extreme = (v: (number | null)[], pick: (...n: number[]) => number, text: (name: string) => string) => {
    const at = peak(v, pick);
    if (at >= 0) say((right) => text(names[right ? at : other(at)]));
  };
  /** Two places far enough apart to be told from each other on paper. */
  const compare = (v: (number | null)[], text: (more: string, less: string) => string) => {
    const seen = v.filter((x): x is number => x !== null);
    const least = (Math.max(...seen) - Math.min(...seen)) / 5;
    for (let t = 0; t < 30; t++) {
      const a = Math.floor(rand() * v.length);
      const b = other(a);
      const [x, y] = [v[a], v[b]];
      if (x === null || y === null || x - y < least || !least) continue;
      return say((right) => (right ? text(names[a], names[b]) : text(names[b], names[a])));
    }
  };
  if (new Set(names).size !== names.length || names.length < 3) return [];
  if (climate) {
    const [t, r] = [column(0), column(1)];
    if (t.includes(null) || r.includes(null)) return [];
    extreme(t, Math.max, (m) => (en ? `The warmest month is ${m}.` : `Der wärmste Monat ist der ${m}.`));
    extreme(r, Math.max, (m) => (en ? `Most rain falls in ${m}.` : `Der meiste Niederschlag fällt im ${m}.`));
    extreme(t, Math.min, (m) => (en ? `The coldest month is ${m}.` : `Der kälteste Monat ist der ${m}.`));
    compare(r, (a, b) => (en ? `There is more rain in ${a} than in ${b}.` : `Im ${a} fällt mehr Niederschlag als im ${b}.`));
    const span = Math.max(...(t as number[])) - Math.min(...(t as number[]));
    if (span >= 4)
      say((right) => {
        const n = formatNum(right ? span : span / 2, lang, 0);
        return en ? `The temperature changes by about ${n} °C over the year.` : `Zwischen dem wärmsten und dem kältesten Monat liegen rund ${n} °C.`;
      });
  } else {
    const v = column(0);
    if (v.includes(null)) return [];
    const values = v as number[];
    extreme(v, Math.max, (m) => (en ? `The highest value is at ${m}.` : `Der höchste Wert steht bei ${m}.`));
    extreme(v, Math.min, (m) => (en ? `The lowest value is at ${m}.` : `Der niedrigste Wert steht bei ${m}.`));
    compare(v, (a, b) => (en ? `The value at ${a} is higher than at ${b}.` : `Der Wert bei ${a} ist höher als bei ${b}.`));
    const [a, b] = [values[0], values[values.length - 1]];
    if (str(p.kind) === 'linie' && Math.abs(b - a) > (Math.max(...values) - Math.min(...values)) / 5) {
      const [from, to] = [names[0], names[names.length - 1]];
      say((right) => {
        const up = b > a === right;
        return en ? `From ${from} to ${to} the value ${up ? 'goes up' : 'goes down'}.` : `Von ${from} bis ${to} ${up ? 'steigt' : 'sinkt'} der Wert insgesamt.`;
      });
    }
    const [top, low] = [peak(v, Math.max), peak(v, Math.min)];
    if (top >= 0 && low >= 0 && values[low] > 0) {
      const ratio = values[top] / values[low];
      const times = ratio > 2.2 ? 2 : 0;
      if (times) say((right) => (en ? `The highest value is ${right ? 'more' : 'less'} than twice the lowest one.` : `Der höchste Wert ist ${right ? 'mehr' : 'weniger'} als doppelt so groß wie der niedrigste.`));
    }
  }
  return out.map(([s, right]) => `${about && `${about}: `}${s} | ${right ? 'T' : 'F'}`);
}

/** The values of a table as a diagram: a climate diagram for temperature and rain, a line for years, else columns. */
function chartOf(p: BlockProps, lang: Lang): BlockProps | null {
  const cols = lines(p.cols);
  const labels = lines(p.rows);
  const cells = cellRows(p.solution).map((r) => r.map(plain));
  if (labels.length < 3 || cells.length < labels.length || !hasValues(p)) return null;
  const column = (k: number) => labels.map((_, i) => cells[i]?.[k] ?? '');
  const usable = cols.slice(1).map((_, k) => k).filter((k) => column(k).every(numeric));
  if (!usable.length) return null;
  const head = (k: number) => plain(cols[k + 1] ?? '');
  const t = usable.find((k) => /°|temp/i.test(head(k)));
  const r = usable.find((k) => /\bmm\b|niederschl|precip|rain/i.test(head(k)));
  if (labels.length === 12 && t !== undefined && r !== undefined) return { title: '', kind: 'klima', values: labels.map((l, i) => `${MONTHS[lang].some((m) => m.startsWith(plain(l).slice(0, 3))) ? plain(l)[0] : plain(l)} | ${column(t)[i]} | ${column(r)[i]}`).join('\n') };
  const k = usable[0];
  const unit = /[([]\s*([^)\]]+?)\s*[)\]]|\bin\s+(.+)$/.exec(head(k));
  return {
    title: flat(head(k).replace(unit?.[0] ?? '', '')),
    unit: unit?.[1] ?? unit?.[2] ?? '',
    kind: labels.every((l) => /^(?:1[5-9]|20)\d\d$/.test(plain(l))) ? 'linie' : 'saeulen',
    values: labels.map((l, i) => `${plain(l)} | ${column(k)[i]}`).join('\n'),
  };
}

// — The list for a block —

/** What can be made out of a block in one press. `known`: words of the unit, first choice for gaps. */
export function makesOf(b: Block, lang: Lang, known: string[] = []): Make[] {
  const en = lang === 'en';
  const say = (de: string, english: string) => (en ? english : de);
  const p = b.props;
  const out: Make[] = [];
  const add = (id: string, label: string, type: BlockType, props: BlockProps, more: { before?: Block[]; instead?: boolean; span?: number } = {}) =>
    out.push({ id, label, type, ...(more.instead ? { instead: true } : {}), blocks: [...(more.before ?? []), createBlock(type, props, more.span)] });
  const seed = `${b.type}-${str(p.rows)}${str(p.items)}${str(p.text)}`;
  const rand = () => seeded(seed);
  const source = str(p.mat).trim();
  /** What the task points at: "M1", else the block by its name. */
  const it = (de: string, english: string) => source || say(de, english);

  const pairs = pairsOf(b);
  if (pairs.length >= 3) {
    const foreign = b.type === 'vocab' || b.type === 'phrases' || b.type === 'reading';
    const terms = pairs.map(([t]) => t);
    if (b.type !== 'foldtest' && b.type !== 'match' && b.type !== 'flow')
      add('fold', 'Knicktest', 'foldtest', {
        prompt: foreign ? say('Falte das Blatt. Schreibe die englischen Wörter. Prüfe dann.', 'Fold the page. Write the English words. Then check.') : say('Falte das Blatt am Rand nach hinten. Schreibe die Begriffe auf. Prüfe dann.', 'Fold the page. Write the terms. Then check.'),
        rows: vocabTestRows(pairs.map(([en, de]): VocabEntry => ({ en, de, ipa: '', example: '' })), 14, 'de-en', rand()),
      });
    if (b.type !== 'match') {
      const few = pairs.slice(0, 8);
      // Never the order of the list: a straight line for every pair would be no task.
      const order = shuffle(few.map((_, k) => k), rand());
      if (order.every((n, k) => n === k)) order.push(order.shift()!);
      add('match', 'Zuordnen', 'match', { prompt: say('Verbinde, was zusammengehört.', 'Match the words with their meaning.'), left: few.map(([t]) => t).join('\n'), right: order.map((k) => few[k][1]).join('\n'), solution: order.map((k) => k + 1).join(', ') });
    }
    const cross = pairs.map(([t, m]): Pair => [forPuzzle(t), m]).filter(([t, m]) => puzzleWords([t]).length && !m.toLowerCase().includes(t.toLowerCase()));
    if (cross.length >= 4 && b.type !== 'crossword')
      add('cross', 'Kreuzworträtsel', 'crossword', {
        prompt: say('Löse das Kreuzworträtsel.', 'Do the crossword.'),
        words: cross.slice(0, 12).map(([t, m]) => `${t} | ${m}${/\s/.test(t) ? say(' (2 Wörter)', ' (2 words)') : ''}`).join('\n'),
      });
    const search = puzzleWords(terms.map(forPuzzle)).slice(0, 10);
    if (search.length >= 5 && (b.type === 'vocab' || b.type === 'crossword')) add('search', 'Wortgitter', 'wordsearch', searchProps(search, foreign ? say('Finde die Wörter im Gitter. Schreibe daneben, was sie auf Deutsch heißen.', 'Find the words in the grid. Then write down what they mean in German.') : say('Finde die Begriffe im Wortgitter. Erkläre dann drei davon in eigenen Worten.', 'Find the words in the grid. Then explain three of them.')));
  }

  switch (b.type) {
    case 'vocab': {
      const list = rows(p.rows);
      const cloze = shuffle(list.flatMap(([word = '', , , example = '']) => exampleGap(plain(word), plain(example)) ?? []), rand()).slice(0, 8);
      if (cloze.length >= 3) {
        const text = cloze.join('\n');
        add('cloze', 'Lückensätze', 'gap', { prompt: say('Ergänze die Sätze. Schau dabei nicht in die Liste.', 'Complete the sentences. Do not look at the list.'), text }, { before: [createBlock('wordbank', { words: gapWords(text, lang).join('\n') })] });
      }
      jumbled(list.map((r) => r[3] ?? ''));
      const own = list.map(([w = '']) => plain(w)).filter(Boolean).slice(0, 5);
      if (own.length >= 3) add('own', 'Eigene Sätze', 'table', { prompt: say('Schreibe zu jedem Wort einen Satz über dich.', 'Write a sentence about you with every word.'), cols: say('Wort\nMein Satz', 'word\nmy sentence'), rows: own.join('\n') });
      break;
    }
    case 'grammar': {
      const examples = lines(p.examples);
      const ends = examples.filter((l) => /\{\{[^}]+\}\}/.test(l)).length;
      if (ends >= 2) add('ends', 'Endungen ergänzen', 'gap', { prompt: say('Ergänze die Endungen.', 'Complete the words.'), text: examples.map((l) => l.replace(/\{\{([^}]+)\}\}/g, '[[$1]]').replace(/\*\*/g, '')).join('\n') });
      jumbled(examples);
      break;
    }
    case 'phrases':
      jumbled(rows(p.items).map((r) => r[0] ?? ''));
      break;
    case 'forms': {
      const table = cellRows(p.rows);
      if (/\[\[|_{3,}/.test(str(p.rows)) || table.length < 2) break;
      // One form of every line stays as a help, each time another one.
      const cells = table.map((r, i) => r.map((c, k) => (k === 0 || !c.trim() || (r.length > 2 && k - 1 === i % (r.length - 1)) ? c : `[[${plain(c)}]]`)).join(' | '));
      add('forms', 'Formen abfragen', 'forms', { title: str(p.title), cols: str(p.cols), rows: cells.join('\n'), variant: str(p.variant) });
      break;
    }
    case 'text':
    case 'hint':
    case 'reading': {
      const text = str(p.text);
      const parts = sentences(text).map(plain);
      if (parts.length < 2 || text.length < 80) break;
      add('retell', b.type === 'reading' ? 'Zusammenfassen' : 'Frei erklären', 'open', {
        prompt: b.type === 'reading' ? say(`Fasse ${it('den Text', '')} in drei Sätzen zusammen. Schau dabei nicht in den Text.`, `What is ${it('', 'the text')} about? Write three sentences. Do not look at the text.`) : say(`Erkläre das Wichtigste aus ${it('dem Text', '')} in eigenen Sätzen. Schau dabei nicht in den Text.`, `Explain the most important things in ${it('', 'the text')} in your own words. Do not look at the text.`),
        lines: 4,
      });
      const gaps = suggestGaps(text, lang, known);
      const words = gapWords(gaps, lang);
      const title = plain(str(p.title));
      const head = title ? [createBlock('heading', { text: title })] : [];
      if (words.length >= 2) add('cloze', 'Lückentext', 'gap', { prompt: say('Ergänze die Lücken.', 'Fill in the gaps.'), text: gaps }, { before: [...head, createBlock('wordbank', { words: words.join('\n') })], instead: true });
      if (parts.length >= 4 && parts.length <= 8 && parts.every((s) => s.length <= 180)) add('order', 'Sätze ordnen', 'order', { prompt: say('Bringe die Sätze in die richtige Reihenfolge. Nummeriere sie.', 'Put the sentences in the right order. Number them.'), items: parts.join('\n') }, { before: head, instead: true });
      break;
    }
    case 'merksatz': {
      const text = str(p.text);
      if (/\[\[|_{3,}/.test(text) || text.length < 30) break;
      const gaps = suggestGaps(text, lang, known);
      if (gapWords(gaps, lang).length) add('gaps', 'Merksatz mit Lücken', 'merksatz', { text: gaps, variant: str(p.variant) }, { instead: true });
      break;
    }
    case 'gap': {
      const swap = swapped(str(p.text));
      if (swap) add('errors', 'Fehler finden', 'errors', { prompt: say(`Im Text sind ${['zwei', 'drei', 'vier'][swap.fixes.length - 2]} Fehler. Streiche sie durch und verbessere sie.`, `There are ${['two', 'three', 'four'][swap.fixes.length - 2]} mistakes in the text. Cross them out and correct them.`), text: swap.text, fixes: swap.fixes.join('\n') }, { instead: true });
      break;
    }
    case 'wordbank': {
      const terms = lines(p.words).flatMap((l) => l.split(',')).map(plain).filter(Boolean);
      if (terms.length < 3) break;
      const few = terms.slice(0, 6).join('\n');
      if (en) add('own', 'Eigene Sätze', 'table', { prompt: 'Write a sentence with every word.', cols: 'word\nmy sentence', rows: few });
      else add('explain', 'Begriffe erklären', 'table', { prompt: 'Erkläre die Begriffe in eigenen Worten.', cols: 'Begriff\nErklärung', rows: few });
      const search = puzzleWords(terms.map(forPuzzle)).slice(0, 10);
      if (search.length >= 5) add('search', 'Wortgitter', 'wordsearch', searchProps(search, say('Finde die Begriffe im Wortgitter. Erkläre dann drei davon in eigenen Worten.', 'Find the words in the grid. Then explain three of them.')));
      break;
    }
    case 'flow':
    case 'timeline': {
      const steps = b.type === 'flow' ? flowSteps(p.steps).map((s) => plain(s.title)) : rows(p.items).map((r) => plain(r[1] ?? ''));
      if (steps.length >= 3 && steps.length <= 10 && steps.every(Boolean)) add('order', b.type === 'flow' ? 'Schritte ordnen' : 'Ereignisse ordnen', 'order', { prompt: b.type === 'flow' ? say('Bringe die Schritte in die richtige Reihenfolge. Nummeriere sie.', 'Put the steps in the right order. Number them.') : say('Was war zuerst? Bringe die Ereignisse in die richtige Reihenfolge.', 'What came first? Put the events in the right order.'), items: steps.join('\n') });
      break;
    }
    case 'table': {
      const chart = chartOf(p, lang);
      if (chart) {
        add('chart', chart.kind === 'klima' ? 'Klimadiagramm' : 'Diagramm', 'chart', chart, { span: 12 });
        add('draw', 'Diagramm zum Zeichnen', 'chart', { ...chart, mode: 'zeichnen' }, { span: 12 });
        // Several columns: the statements say which one they are about.
        truths(chart, it('die Tabelle', 'the table'), chart.kind !== 'klima' && lines(p.cols).length > 2 ? str(chart.title) : '');
      }
      break;
    }
    case 'chart':
      if (str(p.mode) !== 'zeichnen') truths(p, it('das Diagramm', 'the diagram'));
      break;
    case 'code': {
      const code = str(p.code).split('\n').filter((l) => l.trim());
      if (code.length < 2) break;
      add('predict', 'Ausgabe vorhersagen', 'open', { prompt: say(`Lies ${it('das Programm', '')}, ohne es zu starten. Was gibt es aus? Begründe deine Vermutung.`, `Read ${it('', 'the program')} without running it. What does it print? Say why.`), lines: 3 });
      const names = [...new Set(code.flatMap((l) => [...l.matchAll(/^\s*([\p{L}_]\w*)\s*(?:[-+*/]|\/\/)?=(?!=)|\bfor\s+([\p{L}_]\w*)\s+in\b/gu)].map((m) => m[1] ?? m[2])))].slice(0, 4);
      if (names.length) add('trace', 'Schritt für Schritt', 'table', { prompt: say('Verfolge das Programm Schritt für Schritt. Trage ein, welche Werte die Variablen haben.', 'Follow the program step by step. Write down the values of the variables.'), cols: [say('Schritt', 'step'), ...names, ...(/\bprint\s*\(/.test(str(p.code)) ? [say('Ausgabe', 'output')] : [])].join('\n'), rows: '1\n2\n3\n4\n5' });
      if (code.length >= 4 && code.length <= 12) add('order', 'Zeilen ordnen', 'order', { prompt: say('Bringe die Zeilen des Programms in die richtige Reihenfolge.', 'Put the lines of the program in the right order.'), items: str(p.code).replace(/\s+$/, ''), code: '1' }, { instead: true });
      break;
    }
  }
  return out;

  function searchProps(words: string[], prompt: string): BlockProps {
    const sizes = words.map((w) => [...puzzleWord(w)].length);
    // Room for every word: about twice their letters, and the longest one across.
    return { prompt, words: words.join('\n'), size: Math.min(16, Math.max(10, Math.max(...sizes) + 1, Math.ceil(Math.sqrt(sizes.reduce((a, n) => a + n, 0) * 2)))) };
  }

  function jumbled(all: string[]) {
    const items = all.map(plain).filter((s) => s.split(' ').length >= 4 && s.split(' ').length <= 12 && !/[/=…|]/.test(s)).slice(0, 6);
    if (items.length >= 2) add('jumble', 'Wörter ordnen', 'jumble', { prompt: say('Bringe die Wörter in die richtige Reihenfolge.', 'Put the words in the right order.'), items: items.join('\n') });
  }

  function truths(props: BlockProps, where: string, about = '') {
    const items = statementsOf(props, lang, about);
    if (items.length >= 3) add('truth', 'Richtig oder falsch', 'truefalse', { prompt: say(`Lies ${where} genau. Kreuze an. Verbessere die falschen Aussagen.`, `Look at ${where}. True or false? Correct the false sentences.`), items: items.join('\n'), mode: 'tf' });
  }
}

/** The example sentence with its word as a gap: "to live", "I live in Stuttgart." → "I [[live]] in Stuttgart." */
function exampleGap(word: string, sentence: string): string | null {
  const core = word.replace(/^(?:to|the|an?)\s+/i, '').replace(/\s*\(.*?\)\s*/g, ' ').split(/\s*[,/;]\s*/)[0].trim();
  if (!core || !sentence) return null;
  // "to be late" stands in the sentence as "I'm late".
  for (const w of [core, ...core.split(' ').sort((a, b) => b.length - a.length)]) {
    if (w.length < 3 || SMALL.has(w.toLowerCase())) continue;
    const stem = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/(?:e|y)$/, '(?:$&|i)?');
    const m = new RegExp(`(?<!\\p{L})${stem}(?:s|es|d|ed|ing|r|er)?(?!\\p{L})`, 'iu').exec(sentence);
    if (m) return `${sentence.slice(0, m.index)}[[${m[0]}]]${sentence.slice(m.index + m[0].length)}`;
  }
  return null;
}

/** A solved cloze with some solutions changed places, and what is wrong with it. */
function swapped(text: string): { text: string; fixes: string[] } | null {
  const all = [...text.matchAll(/\[\[([^\]\n]+)\]\]/g)].map((m) => m[1]);
  if (/_{3,}/.test(text) || new Set(all.map((w) => w.toLowerCase())).size !== all.length) return null;
  const kind = (w: string) => `${/^\p{Lu}/u.test(w)}${numeric(w)}${w.includes(' ')}`;
  const to = all.map((_, k) => k);
  let changed = 0;
  // Only words of a kind change places, and at most two pairs: the rest of the text stays right.
  for (let a = 0; a < all.length && changed < 4; a++) {
    if (to[a] !== a) continue;
    const b = all.findIndex((w, k) => k > a && to[k] === k && kind(w) === kind(all[a]));
    if (b < 0) continue;
    [to[a], to[b]] = [b, a];
    changed += 2;
  }
  if (!changed) return null;
  let k = 0;
  const fixes = to.flatMap((n, i) => (n === i ? [] : [`${all[n]} | ${all[i]}`]));
  return { text: text.replace(/\[\[([^\]\n]+)\]\]/g, () => all[to[k++]]), fixes };
}
