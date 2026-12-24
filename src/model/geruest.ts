// Gerüste: how a sheet of a subject is usually built, for an empty page. Each is material, a first easy task, one that
// asks for thinking and what to remember; the texts are there to be written over (Tab goes from one to the next).
// Made for English, geography and computer science first, a general set for the others.
import { warmupProps } from './lerncheck';
import { subjectStart } from './fachstart';
import { fachOf } from './look';
import { createBlock } from './ops';
import { lines, str } from './text';
import type { Block, BlockProps, BlockType, Doc, Lang, SheetType } from './types';

interface Part {
  type: BlockType;
  span?: number;
  props?: BlockProps;
}

export interface Scaffold {
  id: string;
  title: string;
  /** What the class does with it, in a few words. */
  about: string;
  /** The kind of sheet it makes. */
  sheet: SheetType;
  /** Room for this many questions of earlier lessons (all there are without it). */
  questions?: number;
  parts: Part[];
}

const TEXT = 'Schreib hier den Text zum Thema. Wichtige Wörter kannst du **fett** setzen.';
const RULE = 'Schreib hier den Merksatz mit einer [[Lücke]].';
const CAPTION = 'Was ist zu sehen?';
const WORDS = 'Fachwort 1\nFachwort 2\nFachwort 3';

const merksatz: Part = { type: 'merksatz', props: { text: RULE } };
const terms: Part = { type: 'match', props: { prompt: 'Verbinde jedes Fachwort mit seiner Erklärung.', left: WORDS, right: 'Erklärung 2\nErklärung 3\nErklärung 1', solution: '2, 3, 1' } };

const PICTURE: Scaffold = {
  id: 'bild',
  title: 'Bild oder Karte auswerten',
  about: 'Beschreiben, erklären, Merksatz',
  sheet: 'uebung',
  parts: [
    { type: 'image', span: 12, props: { mat: 'M1', caption: CAPTION, height: 180 } },
    { type: 'open', props: { prompt: 'Beschreibe M1. Nenne mindestens drei Dinge, die dir auffallen.', lines: 3 } },
    { type: 'wordbank', props: { words: WORDS } },
    { type: 'open', props: { prompt: 'Erkläre, wie das zusammenhängt. Benutze die Wörter aus dem Wortspeicher.', lines: 3 } },
    merksatz,
  ],
};

const TEXT_AND_TERMS: Scaffold = {
  id: 'text',
  title: 'Text und Fachwörter',
  about: 'Lesen, zuordnen, selbst erklären',
  sheet: 'uebung',
  parts: [
    { type: 'text', props: { mat: 'M1', text: TEXT } },
    terms,
    { type: 'open', props: { prompt: 'Erkläre das Wichtigste aus M1 in eigenen Sätzen. Schau dabei nicht in den Text.', lines: 4 } },
    merksatz,
  ],
};

const EXPERIMENT: Scaffold = {
  id: 'versuch',
  title: 'Versuch',
  about: 'Vermuten, beobachten, erklären',
  sheet: 'versuch',
  questions: 2,
  parts: [
    { type: 'open', props: { prompt: 'Was wird passieren? Schreib deine Vermutung auf und begründe sie.', lines: 2 } },
    { type: 'image', span: 12, props: { mat: 'M1', caption: 'So ist der Versuch aufgebaut.', height: 140 } },
    { type: 'table', props: { prompt: 'Führe den Versuch durch. Trage deine Beobachtungen ein.', cols: 'Zeit\nWert A\nWert B', rows: '0 min\n3 min\n6 min' } },
    { type: 'open', props: { prompt: 'Erkläre deine Beobachtung. Stimmt deine Vermutung?', lines: 2 } },
    merksatz,
  ],
};

const GEOGRAPHY: Scaffold[] = [
  PICTURE,
  {
    id: 'diagramm',
    title: 'Diagramm auswerten',
    about: 'Ablesen, beschreiben, erklären',
    sheet: 'uebung',
    parts: [
      { type: 'chart', span: 12, props: { mat: 'M1', height: 200 } },
      { type: 'gap', props: { prompt: 'Lies aus M1 ab.', text: 'Am wärmsten ist es im [[Juli]] mit [[20,1]] °C. Der meiste Niederschlag fällt im [[Juni]] mit [[105]] mm.' } },
      { type: 'open', props: { prompt: 'Beschreibe, wie sich die Werte im Lauf des Jahres verändern.', lines: 3 } },
      { type: 'open', props: { prompt: 'Erkläre, was das für die Menschen und die Natur dort bedeutet.', lines: 3 } },
    ],
  },
  TEXT_AND_TERMS,
  EXPERIMENT,
];

const COMPUTER_SCIENCE: Scaffold[] = [
  {
    id: 'verstehen',
    title: 'Programm verstehen',
    about: 'Vermuten, verfolgen, verändern',
    sheet: 'uebung',
    parts: [
      { type: 'code', props: { mat: 'M1' } },
      { type: 'open', props: { prompt: 'Lies M1, ohne es zu starten. Was gibt das Programm aus? Schreib deine Vermutung auf.', lines: 1, solution: '15' } },
      { type: 'table', props: { prompt: 'Verfolge das Programm Schritt für Schritt.', cols: 'Durchlauf\ni\nsumme', rows: '1\n2\n3\n4\n5', solution: '1 | 1\n2 | 3\n3 | 6\n4 | 10\n5 | 15' } },
      { type: 'open', props: { prompt: 'Ändere das Programm so, dass es die Zahlen von 1 bis 100 addiert. Schreib die Zeile auf, die anders wird.', lines: 2, solution: 'for i in range(1, 101):' } },
    ],
  },
  {
    id: 'ordnen',
    title: 'Programm ordnen und schreiben',
    about: 'Zeilen ordnen, erklären, selbst schreiben',
    sheet: 'uebung',
    parts: [
      { type: 'order' },
      { type: 'open', props: { prompt: 'Erkläre, was die dritte Zeile bei jedem Durchlauf macht.', lines: 2 } },
      { type: 'open', props: { prompt: 'Schreib ein eigenes Programm mit einer Schleife. Notiere darunter, was es ausgibt.', lines: 6 } },
    ],
  },
  {
    id: 'fehler',
    title: 'Fehler finden',
    about: 'Lesen, Fehler erklären, verbessern',
    sheet: 'uebung',
    parts: [
      { type: 'code', props: { mat: 'M1', code: '# soll die Zahlen von 1 bis 5 addieren\nsumme = 0\nfor i in range(1, 5):\n    summe = summe + i\nprint(summe)' } },
      { type: 'open', props: { prompt: 'Was gibt M1 aus? Was sollte es ausgeben?', lines: 2, solution: 'Es gibt 10 aus. Es sollte 15 ausgeben.' } },
      { type: 'open', props: { prompt: 'Erkläre den Fehler und schreib die richtige Zeile auf.', lines: 3, solution: 'range(1, 5) hört vor der 5 auf. Richtig: for i in range(1, 6):' } },
    ],
  },
  TEXT_AND_TERMS,
];

const ENGLISH: Scaffold[] = [
  {
    id: 'lesen',
    title: 'Lesen',
    about: 'Vermuten, lesen, prüfen, über sich schreiben',
    sheet: 'uebung',
    parts: [
      { type: 'open', props: { prompt: 'Before you read: Look at the title. What could the text be about?', lines: 1 } },
      { type: 'reading' },
      { type: 'truefalse' },
      { type: 'open', props: { prompt: 'And you? Compare yourself with the person in the text. Write three sentences.', lines: 3 } },
    ],
  },
  {
    id: 'woerter',
    title: 'Neue Wörter',
    about: 'Liste, in Sätzen, selbst benutzen',
    sheet: 'vocab',
    parts: [
      { type: 'vocab' },
      { type: 'gap', props: { prompt: 'Complete the sentences with the new words. Do not look at the list.', text: 'Tom is my best [[friend]].\nMy [[house]] is next to the school.\nI [[live]] in Stuttgart.' } },
      { type: 'open', props: { prompt: 'Write three sentences about yourself. Use a new word in each.', lines: 3 } },
    ],
  },
  {
    id: 'grammatik',
    title: 'Grammatik',
    about: 'Regel, üben, umformen, selbst schreiben',
    sheet: 'grammar',
    parts: [
      { type: 'grammar' },
      { type: 'gap', props: { prompt: 'Complete the sentences. Use the right form.', text: 'She [[plays]] football. (play)\nThey [[like]] tea. (like)\nHe [[watches]] TV every day. (watch)' } },
      { type: 'transform' },
      { type: 'open', props: { prompt: 'Write three true sentences about a friend.', lines: 3 } },
    ],
  },
  {
    id: 'hoeren',
    title: 'Hören',
    about: 'Vermuten, hören, Einzelheiten, Meinung',
    sheet: 'listening',
    parts: [
      { type: 'open', props: { prompt: 'Before you listen: What do you think the people talk about?', lines: 1 } },
      { type: 'listening' },
      { type: 'mc', props: { prompt: 'Listen for the first time. What is the dialogue about?', options: '*Answer A\nAnswer B\nAnswer C' } },
      { type: 'table', props: { prompt: 'Listen again. Take notes.', cols: 'Name\nLikes\nDoes not like', rows: 'Person 1\nPerson 2' } },
      { type: 'open', props: { prompt: 'Who is more like you? Say why.', lines: 2 } },
    ],
  },
  {
    id: 'sprechen',
    title: 'Sprechen',
    about: 'Redemittel, Rollenkarten, eigenes Gespräch',
    sheet: 'speaking',
    parts: [
      { type: 'phrases' },
      { type: 'rolecards' },
      { type: 'open', props: { prompt: 'Make up a dialogue of your own. Write down your first four lines, then act it out.', lines: 4 } },
    ],
  },
];

const BY_SUBJECT: Record<string, Scaffold[]> = { geo: GEOGRAPHY, inf: COMPUTER_SCIENCE, eng: ENGLISH };

/** The scaffolds of a subject; a sheet written in English gets the English ones. */
export const scaffoldsFor = (subject: string, lang: Lang): Scaffold[] => (lang === 'en' ? ENGLISH : (BY_SUBJECT[fachOf(subject) ?? ''] ?? [PICTURE, TEXT_AND_TERMS, EXPERIMENT]));

/** The blocks of a scaffold, `recall` (lines of a „Weißt du noch?“) in front when an earlier lesson has questions. */
export function buildScaffold(s: Scaffold, subject: string, lang: Lang, recall = ''): Block[] {
  const blocks = s.parts.map((x) => createBlock(x.type, { ...subjectStart(x.type, subject, lang), ...x.props }, x.span));
  const questions = lines(recall).slice(0, s.questions).join('\n');
  return questions ? [createBlock('warmup', warmupProps(lang, questions)), ...blocks] : blocks;
}

// — What is still to be written —

/** Sample lines that only mark a place. */
const MARKS = new Set([TEXT, RULE, CAPTION, 'Hier steht ein kurzer Informationstext für die Klasse.', 'Kurzer Hinweis oder Tipp.', 'Abb. 1: Bildunterschrift', '…']);
const NUMBERED = /^\*?\s*(?:Antwort|Answer|Begriff|Erklärung|Fachwort|Person|Wert) (?:[A-C]|\d)$/;
/** Fields that hold what the class reads. */
const CONTENT = ['text', 'options', 'left', 'right', 'words', 'cols', 'rows', 'items', 'caption'];

/** Blocks on which sample text still stands, with their page. */
export const unfilled = (doc: Doc): { p: number; id: string }[] =>
  doc.pages.flatMap((pg, p) => pg.blocks.filter((b) => CONTENT.some((k) => MARKS.has(str(b.props[k]).trim()) || lines(b.props[k]).some((l) => l === '…' || NUMBERED.test(l)))).map((b) => ({ p, id: b.id })));

// — Blocks of a subject —

const USUAL: Record<string, BlockType[]> = {
  eng: ['vocab', 'gap', 'reading', 'grammar', 'match', 'open'],
  geo: ['image', 'chart', 'text', 'open', 'gap', 'merksatz'],
  inf: ['code', 'order', 'table', 'open', 'mc', 'merksatz'],
};

/** The usual blocks of a subject, for „Oft in …“ until enough lessons show the teacher's own. */
export const subjectBlocks = (subject: string): BlockType[] => USUAL[fachOf(subject) ?? ''] ?? ['text', 'image', 'open', 'gap', 'mc', 'merksatz'];
