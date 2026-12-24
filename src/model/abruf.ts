// Retrieval of earlier lessons („Weißt du noch?“ on the sheet, „Aus dem Gedächtnis“ on the slides): the questions a
// lesson leaves for later, and a spaced choice of them. Recalling without help is among the best supported ways to
// learn (Yang et al. 2021: g = 0.50 in classrooms), more so spread over lessons.
import { BLOCK_TYPES } from './blockTypes';
import { materialRefs } from './coherence';
import { vocabOf } from './language';
import { choices, rows, str } from './text';
import type { Doc, Lang, PropValue } from './types';

/** A worked-out lesson before this one: "Stunde 2" or "Modul 1 · Stunde 4". */
export interface EarlierLesson {
  where: string;
  /** Of the same module (else of an earlier module of the subject and grade). */
  sameModule: boolean;
  doc: Doc;
}

export interface RecallQuestion {
  q: string;
  a: string;
  where: string;
}

/** Questions of one recall. */
export const RECALL_ITEMS = 3;

/** A text without the sheet's markup, gaps as "…". */
export const slideText = (s: string) =>
  s
    .replace(/\[\[(.*?)\]\]/g, '…')
    .replace(/_{3,}/g, '…')
    .replace(/\{\{(.*?)\}\}/g, '$1')
    .replace(/\s+\n/g, '\n')
    .trim();

/** One line of an entry: no line breaks, and "|" only as the divider before the solution. */
export const entry = (s: string) =>
  s
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\|/g, '/')
    .trim();

/** Things on the sheet a task may point at; only with an article before them ("Lies den Text"), not as a topic. */
const ON_SHEET =
  /(?<!\p{L})(?:der|die|das|dem|den|des|dieser|diese|dieses|diesem|diesen|im|am|vom|zum|zur|the|this|these)\s+(?:\p{L}+\s+)?(?:abbildung|abbildungen|diagramm|klimadiagramm|schaubild|grafik|tabelle|karte|bild|bilder|foto|text|textes|infotext|lesetext|quelle|satz|sätze|aussage|aussagen|begriffe|wörter|lücken|kurve|kurven|steckbrief|zeitstrahl|programm|quelltext|code|versuch|versuchs|experiment|film|video|lied|hörtext|gespräch|picture|pictures|map|chart|table|graph|program|video|song|dialogue|text|sentence|sentences|statement|statements|words|gaps)(?!\p{L})/iu;
/** Words that only make sense with the options, gaps or lines of the sheet. */
const DO_ON_SHEET =
  /(?<!\p{L})(?:kreuze|kreuzt|hake|unterstreiche|unterstreicht|markiere|markiert|verbinde|verbindet|ordne|ordnet|sortiere|ergänze|ergänzt|oben|unten|tick|underline|circle|match|highlight|above|below|welche[rs]? (?:aussage|satz|antwort|behauptung)|which (?:sentence|statement|answer))(?!\p{L})/iu;

/** Points back at what came before it on its sheet: "Warum war das so?", "Woran lag das?". */
export const POINTS_BACK =
  /(?<!\p{L})(?:(?:war|ist|kommt|liegt|lag|passiert|geschieht) (?:das|es|dies)(?: so)?(?: (?:nun|wohl|eigentlich))?\s*[?.!]|das so(?!\p{L})|is that so)/iu;

/** Whether a task can only be done with its own sheet (material, options, a text): then a later lesson cannot ask it. */
export const needsSheet = (q: string) => materialRefs(q).length > 0 || ON_SHEET.test(q) || DO_ON_SHEET.test(q) || POINTS_BACK.test(q);

/** Questions a lesson leaves for later: its recall questions, its Merksatz, tasks with a short answer that work without the sheet. */
export function questionsOf(doc: Doc): [string, string][] {
  const all = doc.pages.flatMap((p) => p.blocks);
  const out: [string, string][] = [];
  for (const b of all) if (b.type === 'recall') for (const [q = '', a = ''] of rows(b.props.items)) if (q.trim() && !materialRefs(q).length) out.push([slideText(q), slideText(a)]);
  for (const b of all) {
    if (b.type !== 'merksatz') continue;
    const text = str(b.props.text);
    const gaps = [...text.matchAll(/\[\[(.+?)\]\]/g)].map((m) => m[1]);
    if (gaps.length) out.push([`${doc.lang === 'en' ? 'Complete' : 'Ergänze'}: ${slideText(text)}`, gaps.join(' · ')]);
  }
  for (const b of all) {
    if (!BLOCK_TYPES[b.type]?.task) continue;
    const prompt = slideText(str(b.props.prompt));
    if (!prompt || needsSheet(prompt)) continue;
    if (b.type === 'mc') {
      const right = choices(b.props.options).filter((o) => o.correct);
      if (right.length === 1) out.push([prompt, entry(right[0].text)]);
    } else if (b.type === 'open') {
      const sol = str(b.props.solution).trim();
      if (sol && sol.length <= 80) out.push([prompt, entry(sol)]);
    }
  }
  return out;
}

/** The words of a lesson's vocabulary lists as questions. */
const wordQuestions = (doc: Doc): [string, string][] => vocabOf([doc]).map((w) => [`${doc.lang === 'en' ? 'In English' : 'Auf Englisch'}: ${entry(w.de)}`, entry(w.en)]);

const norm = (q: string) => q.replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Up to three questions from earlier lessons, spaced: one from the last lesson, one from an earlier lesson of the
 * module, one from an earlier module; more from the last lessons if some are missing. Lessons with a vocabulary list
 * give a question and a word in turn, so words come back over the weeks too. What a „Weißt du noch?“ of an
 * earlier lesson asked already comes after what no one asked yet. Another `seed` gives other questions;
 * `withWords` false: no vocabulary.
 */
export function recallQuestions(earlier: EarlierLesson[], seed = 0, count = RECALL_ITEMS, withWords = true): RecallQuestion[] {
  const asked = new Map<string, number>();
  for (const e of earlier) for (const b of e.doc.pages.flatMap((p) => p.blocks)) if (b.type === 'warmup') for (const r of warmupRows(b.props.items)) asked.set(norm(r.q), (asked.get(norm(r.q)) ?? 0) + 1);
  const pools = earlier
    .map((e) => ({ e, kinds: [questionsOf(e.doc), withWords ? wordQuestions(e.doc) : []] }))
    .filter((p) => p.kinds.some((k) => k.length));
  const used = new Set<string>();
  const out: RecallQuestion[] = [];
  const pickFrom = (p: (typeof pools)[number] | undefined) => {
    if (!p || out.length >= count) return false;
    const [own, words] = p.kinds.map((k) => k.filter(([q]) => !used.has(norm(q))));
    const [first, second] = out.length % 2 ? [words, own] : [own, words];
    const left = first.length ? first : second;
    if (!left.length) return false;
    const least = Math.min(...left.map(([q]) => asked.get(norm(q)) ?? 0));
    const free = left.filter(([q]) => (asked.get(norm(q)) ?? 0) === least);
    const [q, a] = free[seed % free.length];
    used.add(norm(q));
    out.push({ q, a, where: p.e.where });
    return true;
  };
  const [last, ...rest] = pools;
  pickFrom(last);
  pickFrom(rest.find((p) => p.e.sameModule));
  pickFrom(pools.find((p) => !p.e.sameModule));
  for (const p of pools) while (out.length < count && pickFrom(p));
  return out;
}

const cell = (s: string) => entry(s).replace(/\s+/g, ' ');
/** "Modul 1 · Stunde 4" in the language of the sheet. */
const whereIn = (where: string, lang: Lang) => (lang === 'en' ? where.replace(/Modul/g, 'Module').replace(/Stunde/g, 'Lesson') : where);

/** The lines of a „Weißt du noch?“: question | answer | where it comes from. */
export const warmupItems = (qs: RecallQuestion[], lang: Lang) => qs.map((r) => `${cell(r.q)} | ${cell(r.a)} | ${whereIn(r.where, lang)}`).join('\n');

/** The questions of a „Weißt du noch?“ as its block stores them. */
export const warmupRows = (items: PropValue | undefined): RecallQuestion[] => rows(items).flatMap(([q = '', a = '', where = '']) => (q ? [{ q, a, where }] : []));
