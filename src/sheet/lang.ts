// Language of the printed sheet: fixed labels in German or English, and typographic quotation marks.
import { createContext, useContext, useMemo } from 'react';
import type { Doc, Lang, Page } from '../model/types';

/** What the pages of a sheet share: language, help switch, subject design … */
export type SheetHead = Omit<Doc, 'pages'>;
export const SheetHeadContext = createContext<SheetHead | null>(null);
/**
 * All its pages, for the few blocks that sum them up (points, tips, solutions). Apart from the head: they change with
 * every letter typed, and only those blocks are to be drawn again for it.
 */
export const SheetPagesContext = createContext<Page[] | null>(null);

export const useSheetHead = () => useContext(SheetHeadContext);
export const useSheetLang = (): Lang => useContext(SheetHeadContext)?.lang ?? 'de';
/** The whole sheet a block stands on. */
export function useWholeSheet(): Doc | null {
  const head = useContext(SheetHeadContext);
  const pages = useContext(SheetPagesContext);
  return useMemo(() => head && pages && { ...head, pages }, [head, pages]);
}

/** Fixed texts printed on the sheet. Teacher-only parts (teacher blocks, competence tags) stay German. */
export const SHEET_TEXT = {
  de: {
    name: 'Name:',
    names: 'Namen:',
    klasse: 'Klasse:',
    date: 'Datum:',
    page: (n: number) => `Seite ${n}`,
    solution: 'Lösung',
    group: (g: string) => `Gruppe ${g}`,
    back: 'Rückseite',
    merksatz: 'Merksatz',
    wordbank: 'Wortspeicher',
    imageSource: 'Quelle',
    points: 'P.',
    content: 'Inhalt',
    language: 'Sprache',
    vocabCols: ['Englisch', 'Lautschrift', 'Deutsch', 'Beispielsatz'],
    fold: 'hier knicken',
    rule: 'Regel',
    signal: 'Signalwörter',
    examples: 'Beispiele',
    stages: { pre: 'Vor dem Hören', while: 'Beim Hören', post: 'Nach dem Hören' } as Record<string, string>,
    transcript: 'Transkript',
    tf: ['richtig', 'falsch', 'steht nicht im Text'],
    checklist: 'Meine Checkliste',
    source: 'Deutscher Text',
    line: 'Z.',
    nameLine: 'Name',
    tip: (n: number, page: number | null) => `Tipp zu Aufgabe ${n}${page ? ` · Seite ${page}` : ''}`,
    across: 'Waagerecht',
    down: 'Senkrecht',
    both: 'beide',
    mistake: 'Fehler',
    correction: 'Verbesserung',
    example: 'So geht es',
    yourTurn: 'Jetzt du',
    controlMix: 'Streiche jede Lösung durch, die du gefunden hast.',
    controlLeft: (n: number) => (n === 1 ? 'Ein Wort bleibt übrig.' : `${n} Wörter bleiben übrig.`),
    controlTurn: 'Erst fertig arbeiten, dann das Blatt drehen und vergleichen.',
  },
  en: {
    name: 'Name:',
    names: 'Names:',
    klasse: 'Class:',
    date: 'Date:',
    page: (n: number) => `Page ${n}`,
    solution: 'Key',
    group: (g: string) => `Group ${g}`,
    back: 'Back',
    merksatz: 'Remember',
    wordbank: 'Word bank',
    imageSource: 'Source',
    points: 'pts',
    content: 'Content',
    language: 'Language',
    vocabCols: ['English', 'Pronunciation', 'German', 'Example'],
    fold: 'fold here',
    rule: 'Rule',
    signal: 'Signal words',
    examples: 'Examples',
    stages: { pre: 'Before you listen', while: 'While you listen', post: 'After you listen' } as Record<string, string>,
    transcript: 'Transcript',
    tf: ['true', 'false', 'not in the text'],
    checklist: 'My checklist',
    source: 'German text',
    line: 'l.',
    nameLine: 'Name',
    tip: (n: number, page: number | null) => `Tip for task ${n}${page ? ` · page ${page}` : ''}`,
    across: 'Across',
    down: 'Down',
    both: 'both',
    mistake: 'Mistake',
    correction: 'Correction',
    example: 'How to do it',
    yourTurn: 'Your turn',
    controlMix: 'Cross out every answer you have used.',
    controlLeft: (n: number) => (n === 1 ? 'One word is left over.' : `${n} words are left over.`),
    controlTurn: 'Finish first. Then turn the sheet around and compare.',
  },
} satisfies Record<Lang, Record<string, unknown>>;

export type SheetText = (typeof SHEET_TEXT)['de'];

export const useSheetText = (): SheetText => SHEET_TEXT[useSheetLang()];

const QUOTES: Record<Lang, [string, string, string]> = {
  de: ['„', '“', '‚'],
  en: ['“', '”', '‘'],
};

/**
 * Straight quotes as typographic ones: "…" becomes „…“ (German) or “…” (English), an opening ' becomes ‚ or ‘,
 * and every other ' the apostrophe ’ (it’s, geht’s). A quote counts as opening at the start or after a space or bracket.
 */
export function typo(s: string, lang: Lang): string {
  if (!s.includes('"') && !s.includes("'")) return s;
  const [open, close, single] = QUOTES[lang];
  return s.replace(/["']/g, (q, i: number) => {
    const opening = i === 0 || /[\s([{\-–—/]/.test(s[i - 1]);
    if (q === '"') return opening ? open : close;
    return opening ? single : '’';
  });
}
