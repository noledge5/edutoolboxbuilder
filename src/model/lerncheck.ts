// Lern-Check: what a sheet does for learning, without AI, and what is missing, each with one click to add it. The signs
// come from what research supports best in class: recalling earlier lessons (Yang et al. 2021, g = 0.50), help and
// worked examples before demanding tasks (Barbieri et al. 2023, g = 0.48), thinking instead of copying, and feedback
// that says what is right (Wisniewski et al. 2020, d = 0.48). Hints, never a rule: the teacher decides.
import { BLOCK_TYPES } from './blockTypes';
import { warmupRows } from './abruf';
import { exampleRows } from './beispiel';
import { errorFixes, timelineEntries, timelineGaps, timelineView } from './moreTasks';
import { createBlock, insertBlock, taskNumbers, taskStart } from './ops';
import { controlEntries } from './selbstkontrolle';
import { hasValues } from './tabelle';
import { choices, lines, num, rows, segments, str } from './text';
import { subjectStart } from './fachstart';
import type { Block, BlockProps, Doc, Lang } from './types';

// — Time —

/** Words a minute when reading a text on a sheet to understand it, not to skim it. Rules of thumb. */
const READ = { 1: 100, 2: 140 } as const;
/** Grades 5 and 6 write and think more slowly. */
const SLOWER = { 1: 1.25, 2: 1 } as const;

const wordsIn = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const gaps = (s: string) => segments(s).filter((x) => x.blank).length;

/** Minutes of doing a block, without reading it: how much is written, ticked, put in order. Rules of thumb. */
function doing(b: Block): number {
  const p = b.props;
  const n = (key: string) => lines(p[key]).length;
  switch (b.type) {
    case 'open':
      return 0.5 + Math.max(1, num(p.lines, 3));
    case 'mediation':
      return 1.5 + 1.1 * num(p.lines, 4);
    case 'writing':
      return 3 + 1.2 * Math.max(1, n('starters')) * Math.max(1, num(p.lines, 1));
    case 'mc':
      return 0.3 + 0.2 * choices(p.options).length;
    case 'truefalse':
      return 0.4 * n('items');
    case 'gap':
      return 0.4 * gaps(str(p.text));
    case 'merksatz':
      return 0.4 * gaps(str(p.text));
    case 'table':
      return hasValues(p) ? 0.5 + 0.6 * gaps(str(p.solution)) : 0.6 * n('rows') * Math.max(0, n('cols') - 1);
    case 'match':
      return 0.35 * n('right');
    case 'draw':
      return num(p.height, 160) / 40;
    case 'order':
      return 0.4 * n('items');
    case 'sort':
      return 0.25 * n('items');
    case 'timeline':
      return 0.5 * timelineGaps(timelineView(timelineEntries(p.items), str(p.mode), '').entries).length;
    case 'profile':
      return 0.6 * n('rows');
    case 'errors':
      return 1 + errorFixes(p.fixes).length;
    case 'crossword':
      return 0.8 * n('words');
    case 'wordsearch':
      return 0.5 * n('words');
    case 'warmup':
      return warmupRows(p.items).length;
    case 'example':
      return 1 + 0.8 * exampleRows(p).length;
    case 'foldtest':
    case 'picvocab':
      return 0.4 * Math.max(n('rows'), n('items'));
    case 'wordweb':
      return 0.4 * (gaps(str(p.branches)) || n('branches'));
    case 'jumble':
      return 0.7 * n('items');
    case 'transform':
      return 0.8 * n('items');
    case 'syntax':
      return 0.4 * (gaps(str(p.rows)) || n('rows'));
    case 'forms':
      return 0.3 * gaps(str(p.rows));
    case 'bingo':
      return 8;
    case 'rolecards':
      return 5;
    case 'listening':
      return 3;
    case 'image':
      return 0.3 + (str(p.labelStyle) === 'luecken' ? 0.4 * n('labels') : 0);
    case 'chart':
      return str(p.mode) === 'zeichnen' ? 8 : 0.7;
    case 'selfcheck':
      return 0.2 * n('items');
    case 'vocab':
      return 0.15 * n('rows');
    default:
      return 0;
  }
}

/** What is read of a block: its texts for the class (not solutions, tips or picture ids). */
const READ_KEYS = ['prompt', 'text', 'title', 'items', 'options', 'left', 'right', 'steps', 'given', 'own', 'source', 'code', 'rule', 'examples', 'words', 'cols', 'rows'];

/** About how many minutes a block takes the class (grade group 1: 5–6, 2: 7–10); blocks for the teacher take none. */
export function taskMinutes(b: Block, age: 1 | 2): number {
  const T = BLOCK_TYPES[b.type];
  if (!T || T.group === 6 || b.type === 'control' || b.type === 'gradescale' || b.type === 'tipcards') return 0;
  const read = READ_KEYS.reduce((k, key) => k + wordsIn(str(b.props[key])), 0) / READ[age];
  // Every task also takes a moment to turn to and to understand.
  return read + (T.task ? 0.5 : 0) + doing(b) * SLOWER[age];
}

/** "etwa 25 Min.", in steps of five: it is an estimate. */
export const minutesText = (m: number) => (m <= 0 ? '' : `etwa ${Math.max(5, Math.round(m / 5) * 5)} Min.`);

// — The signs —

/** What one click adds to the sheet. */
export type LearningAdd = 'warmup' | 'control' | 'erklaeren' | 'example';

export interface Sign {
  key: 'zeit' | 'abruf' | 'hilfe' | 'denken' | 'rueckmeldung';
  ok: boolean;
  title: string;
  text: string;
  add?: LearningAdd;
  /** The task it is about. */
  blockId?: string;
}

export interface LernCheck {
  /** Working time of all pages for the class. */
  minutes: number;
  signs: Sign[];
}

/** More than this is hardly possible in 45 minutes with a beginning and a discussion. */
const TOO_LONG = 40;

/** Operators and questions that ask for more than naming and filling in (AFB II and III). */
const THINK =
  /(?<!\p{L})(?:erklär|erläuter|begründ|vergleich|beurteil|bewerte|unterscheide|untersuch|analysier|interpretier|erörter|diskutier|vermute|überleg|überprüf|schlussfolger|widerleg|warum|wieso|weshalb|inwiefern|explain|compare|justify|why|discuss|evaluate|analyse|analyze|predict|give reasons|(?:entwickle|entwirf|entwerft|gestalte|formuliere|formuliert|berechne|berechnet|ändere|ändert|erweitere|erweitert|programmiere|programmiert|implementiere)(?!\p{L})|leitet?(?!\p{L})[^.!?]*(?<!\p{L})ab(?!\p{L})|was gibt[^.!?]*(?<!\p{L})aus(?!\p{L})|(?:nimm|nehmt)[^.!?]*stellung|wertet?(?!\p{L})[^.!?]*(?<!\p{L})aus(?!\p{L}))/iu;
/** Task types that ask for thinking whatever their instruction says. */
const THINK_TYPES = new Set(['errors', 'writing', 'mediation', 'example', 'transform']);

/** English lessons: tasks in which the class uses the language itself, not single words or forms. */
const USE = /(?<!\p{L})(?:partner|partners|classmate|talk|tell|ask (?:your|a|each)|discuss|act out|role.?play|present|interview|in your own words|your own (?:sentence|sentences|text|dialogue|story)|write (?:a|an|about|\p{L}+ (?:sentences|lines))|describe|explain|why)(?!\p{L})/iu;
const USE_TYPES = new Set(['writing', 'mediation', 'rolecards', 'bingo']);

/** Tasks that ask for a lot at once. */
const isDemanding = (b: Block) =>
  b.type === 'writing' || b.type === 'mediation' || b.type === 'transform' || (b.type === 'open' && num(b.props.lines, 3) >= 5) || (b.type === 'draw' && num(b.props.height, 160) >= 200);
/** Blocks that help with the tasks after them. */
const HELPS = new Set(['wordbank', 'example', 'phrases', 'hint', 'grammar', 'forms']);
const hasOwnHelp = (b: Block) => !!str(b.props.tip).trim() || lines(b.props.starters).length > 0;

/** English: does the class get to use the language, in a task or with role cards? */
function usesEnglish(blocks: Block[]): Sign {
  const uses = blocks.some((b) => {
    const prompt = str(b.props.prompt);
    return USE_TYPES.has(b.type) || (b.type === 'open' && USE.test(prompt)) || (b.type !== 'match' && /(?<!\p{L})(?:partner|talk|act out)(?!\p{L})/iu.test(prompt));
  });
  return uses
    ? { key: 'denken', ok: true, title: 'Sprache benutzen', text: 'Mindestens eine Aufgabe lässt die Klasse frei sprechen oder schreiben.' }
    : { key: 'denken', ok: false, title: 'Sprache benutzen', text: 'Alle Aufgaben üben einzelne Wörter oder Formen. Erst mit eigenen Sätzen kommt die Sprache in Gebrauch.', add: 'erklaeren' };
}

/** Other subjects: does a task ask for more than naming and filling in? */
const thinking = (tasks: Block[]): Sign =>
  tasks.some((b) => THINK_TYPES.has(b.type) || (b.type === 'order' && str(b.props.code) === '1') || THINK.test(str(b.props.prompt)))
    ? { key: 'denken', ok: true, title: 'Denken', text: 'Mindestens eine Aufgabe verlangt Erklären, Vergleichen oder Begründen.' }
    : { key: 'denken', ok: false, title: 'Denken', text: 'Alle Aufgaben fragen nur ab. Wer etwas in eigenen Worten erklärt, versteht es besser.', add: 'erklaeren' };

const placedOf = (doc: Doc) => doc.pages.flatMap((pg, p) => (pg.type === 'lehrkraft' ? [] : pg.blocks.map((block, i) => ({ block, i, p, test: pg.type === 'test' }))));

/** `canRecall`: earlier lessons have questions to ask (else the first sign would ask for the impossible). */
export function lernCheck(doc: Doc, { canRecall }: { canRecall: boolean }): LernCheck {
  const age = doc.sheet?.age ?? 2;
  const all = placedOf(doc);
  const minutes = all.reduce((m, x) => m + taskMinutes(x.block, age), 0);
  const tasks = all.filter((x) => BLOCK_TYPES[x.block.type]?.task);
  if (!tasks.length) return { minutes, signs: [] };
  const signs: Sign[] = [];
  const long = minutes > TOO_LONG;
  signs.push({
    key: 'zeit',
    ok: !long,
    title: 'Zeit',
    text: long
      ? `${cap(minutesText(minutes))} nur zum Bearbeiten. Mit Einstieg und Besprechung passt das nicht in 45 Minuten.`
      : `${cap(minutesText(minutes))} zum Bearbeiten, dazu Einstieg und Besprechung.`,
  });
  if (tasks.every((x) => x.test)) return { minutes, signs };
  const has = (type: string) => all.some((x) => x.block.type === type);

  const phase = doc.pages.flatMap((pg) => pg.blocks).some((b) => b.type === 'plan' && rows(b.props.rows).some(([, name = '']) => /abruf|wiederhol|retrieval|recall|revision/i.test(name)));
  if (has('warmup') || phase) signs.push({ key: 'abruf', ok: true, title: 'Erinnern', text: has('warmup') ? 'Das Blatt fragt nach früheren Stunden.' : 'Der Verlauf hat eine Abrufphase.' });
  else if (canRecall) signs.push({ key: 'abruf', ok: false, title: 'Erinnern', text: 'Nichts fragt nach früheren Stunden. Zwei, drei Fragen aus dem Kopf halten den Stoff länger wach.', add: 'warmup' });

  const demanding = tasks.filter((x) => !x.test && isDemanding(x.block));
  if (demanding.length || has('example')) {
    const alone = demanding.find((x) => !hasOwnHelp(x.block) && !all.some((y) => y.p === x.p && y.i < x.i && HELPS.has(y.block.type)));
    if (alone) {
      const n = taskNumbers(doc.pages[alone.p], taskStart(doc.pages, alone.p))[alone.i];
      const steps = alone.block.type === 'transform' || alone.block.type === 'draw';
      signs.push({
        key: 'hilfe',
        ok: false,
        title: 'Hilfe',
        text: `Aufgabe ${n} verlangt viel und hat keine Hilfe. ${steps ? 'Ein Lösungsbeispiel davor zeigt den Weg.' : 'Ein Tipp, Satzanfänge oder ein Wortspeicher davor helfen beim Anfangen.'}`,
        blockId: alone.block.id,
        ...(steps ? { add: 'example' as const } : {}),
      });
    } else signs.push({ key: 'hilfe', ok: true, title: 'Hilfe', text: has('example') ? 'Ein Lösungsbeispiel macht den Weg vor.' : 'Schwere Aufgaben haben eine Hilfe.' });
  }

  signs.push(doc.lang === 'en' ? usesEnglish(all.map((x) => x.block)) : thinking(tasks.map((x) => x.block)));

  const fold = all.some((x) => x.block.type === 'foldtest' && str(x.block.props.mode) !== 'test');
  if (has('control') || fold) signs.push({ key: 'rueckmeldung', ok: true, title: 'Rückmeldung', text: has('control') ? 'Die Klasse kann sich selbst kontrollieren.' : 'Der Knicktest zeigt die Lösung hinter der Faltlinie.' });
  else {
    const open = sheetsWithAnswers(doc).length > 0;
    signs.push({
      key: 'rueckmeldung',
      ok: false,
      title: 'Rückmeldung',
      text: open ? 'Das Blatt sagt nicht, was stimmt. Der Baukasten kann die Lösungen zum Vergleichen unten aufs Blatt drucken.' : 'Keine Aufgabe hat eine hinterlegte Lösung. Trag Lösungen ein, dann kann sich die Klasse selbst kontrollieren.',
      ...(open ? { add: 'control' as const } : {}),
    });
  }
  return { minutes, signs };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// — One click —

/** Last page of every sheet for the class that has answers to check and no Selbstkontrolle yet. */
function sheetsWithAnswers(doc: Doc): number[] {
  const out: number[] = [];
  for (let p = 0; p < doc.pages.length; p++) {
    let end = p;
    while (doc.pages[end + 1]?.back) end++;
    const sheet = doc.pages.slice(p, end + 1);
    const last = sheet.at(-1)!.blocks.at(-1) ?? sheet[0].blocks[0];
    if (last && sheet.every((pg) => pg.type !== 'lehrkraft' && pg.type !== 'test') && !sheet.some((pg) => pg.blocks.some((b) => b.type === 'control')) && hasTasks(sheet) && controlEntries(doc, last.id).some((e) => e.answers.length))
      out.push(end);
    p = end;
  }
  return out;
}
const hasTasks = (pages: Doc['pages']) => pages.some((pg) => pg.blocks.some((b) => BLOCK_TYPES[b.type]?.task));

/** The sheet with what a sign suggests, and the new blocks. `recall`: the lines for „Weißt du noch?“; `before`: the task an example goes in front of. */
export function addForLearning(doc: Doc, add: LearningAdd, recall = '', before?: string): { doc: Doc; ids: string[] } {
  const pupil = doc.pages.flatMap((pg, p) => (pg.type === 'lehrkraft' || pg.type === 'test' ? [] : [p]));
  if (!pupil.length) return { doc, ids: [] };
  if (add === 'warmup') {
    const b = createBlock('warmup', warmupProps(doc.lang, recall));
    return { doc: insertBlock(doc, pupil[0], 0, b), ids: [b.id] };
  }
  if (add === 'control') {
    let next = doc;
    const ids: string[] = [];
    for (const p of sheetsWithAnswers(doc)) {
      const b = createBlock('control', doc.lang === 'en' ? { title: CONTROL_EN } : undefined);
      next = insertBlock(next, p, next.pages[p].blocks.length, b);
      ids.push(b.id);
    }
    return { doc: next, ids };
  }
  if (add === 'example') {
    const p = doc.pages.findIndex((pg) => pg.blocks.some((b) => b.id === before));
    const at = p < 0 ? pupil[0] : p;
    const b = createBlock('example', subjectStart('example', doc.sheet?.subject ?? '', doc.lang));
    return { doc: insertBlock(doc, at, Math.max(0, doc.pages[at].blocks.findIndex((x) => x.id === before)), b), ids: [b.id] };
  }
  const p = pupil.findLast((k) => hasTasks([doc.pages[k]])) ?? pupil[0];
  const blocks = doc.pages[p].blocks;
  const end = blocks.findIndex((b) => b.type === 'control' || b.type === 'selfcheck');
  const b = createBlock('open', { prompt: doc.lang === 'en' ? EXPLAIN_EN : EXPLAIN_DE, lines: 4 });
  return { doc: insertBlock(doc, p, end < 0 ? blocks.length : end, b), ids: [b.id] };
}

export const CONTROL_EN = 'Check yourself';
const WARMUP_EN = 'Do you remember? Answer without your book.';
/** A new „Weißt du noch?“ with the questions found (none: its example), in the language of the sheet. */
export const warmupProps = (lang: Lang, items: string): BlockProps => ({ ...(items ? { items } : {}), ...(lang === 'en' ? { prompt: WARMUP_EN } : {}) });
const EXPLAIN_DE = 'Erkläre jemandem, der heute gefehlt hat, das Wichtigste in drei Sätzen.';
const EXPLAIN_EN = 'Talk to your partner. Use five words from this lesson in your own sentences. Then write down your three best ones.';
