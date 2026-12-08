// Wortfelder of a module (CONTEXT.md): named groups of words, English = German with an example sentence if wanted.
// Typed in a table or pasted as a list („mother = Mutter | My mother is a teacher.“); vocabulary lists, tests and
// Lernquest words come from them (A3 of docs/plan-gemeinsam-2027.md).
import type { VocabDraft } from '../ai/vocab';
import { vocabOf, type VocabEntry } from '../model/language';
import { uid } from '../model/ops';
import { clip, flat, isObj, rows, str } from '../model/text';
import type { Doc } from '../model/types';
import type { FieldWord, Module, WordField } from './types';

export const fieldsOf = (m: Pick<Module, 'wordFields'>): WordField[] => m.wordFields ?? [];

/** Words of all fields, the empty rows left out. */
export const wordCount = (fields: WordField[]) => fields.reduce((n, f) => n + f.words.filter((w) => w.en.trim() || w.de.trim()).length, 0);

/** "to live" and "live", "Live" are the same entry. */
export const wordKey = (en: string) => en.trim().toLowerCase().replace(/^to\s+/, '').replace(/\s+/g, ' ');

export const newWordField = (name = '', words: FieldWord[] = []): WordField => ({ id: uid(), name, words });
export const emptyWord = (): FieldWord => ({ en: '', de: '', example: '' });

const BULLET = /^\s*(?:[-–•*·]|\d+[.)])\s+/;
/** Between the English and the German word, in this order: „=“, a dash with spaces, „;“, „:“. */
const SEPARATORS = [/\s*=\s*/, /\s+[–—-]\s+/, /\s*;\s*/, /\s*:\s+/];

/**
 * One line of a list: „mother = Mutter | My mother is a teacher.“, or the cells of a table row (tab between them:
 * English, German, example), or a textbook line with a dash, „;“ or „:“ between the words. null for an empty line.
 */
export function parseWord(line: string): FieldWord | null {
  if (line.includes('\t')) {
    const [en = '', de = '', ...rest] = line.split('\t').map((c) => c.trim());
    return en || de ? { en: en.replace(BULLET, ''), de, example: rest.join(' ').trim() } : null;
  }
  let s = line.replace(BULLET, '').trim();
  if (!s) return null;
  let example = '';
  const bar = s.indexOf('|');
  if (bar >= 0) {
    example = s.slice(bar + 1).trim();
    s = s.slice(0, bar).trim();
  }
  for (const sep of SEPARATORS) {
    const m = sep.exec(s);
    if (m) return { en: s.slice(0, m.index).trim(), de: s.slice(m.index + m[0].length).trim(), example };
  }
  return { en: s, de: '', example };
}

/** The words of a pasted list, each English word once. */
export function parseWords(text: string): FieldWord[] {
  const out: FieldWord[] = [];
  for (const line of text.split(/\r?\n/)) {
    const w = parseWord(line);
    if (w && (w.en || w.de) && !(w.en && out.some((x) => wordKey(x.en) === wordKey(w.en)))) out.push(w);
  }
  return out;
}

/** A word as a line of a list, the way parseWord reads it back. */
export const wordLine = (w: FieldWord) => `${w.en} = ${w.de}${w.example ? ` | ${w.example}` : ''}`;

/** The words with those of `more` that are not there yet (by the English word). */
export function addWords(words: FieldWord[], more: FieldWord[]): FieldWord[] {
  const out = [...words];
  for (const w of more) if (!w.en || !out.some((x) => wordKey(x.en) === wordKey(w.en))) out.push(w);
  return out;
}

/** Fields with the words of `more`: into the field of the same name, else as a new field at the end. */
export function mergeFields(fields: WordField[], more: WordField[]): WordField[] {
  const out = [...fields];
  for (const f of more) {
    const i = out.findIndex((x) => x.name.trim().toLowerCase() === f.name.trim().toLowerCase());
    if (i < 0) out.push({ ...f, id: uid() });
    else out[i] = { ...out[i], words: addWords(out[i].words, f.words) };
  }
  return out;
}

function readWord(raw: unknown): FieldWord | null {
  if (typeof raw === 'string') return parseWord(raw);
  if (!isObj(raw)) return null;
  const w = { en: str(raw.en as string).trim(), de: str(raw.de as string).trim(), example: str(raw.example as string).trim() };
  return w.en || w.de || w.example ? w : null;
}

/**
 * Wortfelder as stored, synced or written in a Stundenpaket; words as objects or as lines „en = de | example“.
 * `fresh`: new ids (a package). Fields without name and words are left out.
 */
export function readWordFields(raw: unknown, fresh = false): WordField[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObj).flatMap((f) => {
    const name = str(f.name as string).trim();
    const words = (Array.isArray(f.words) ? f.words : []).map(readWord).filter((w): w is FieldWord => !!w);
    if (!name && !words.length) return [];
    return [{ id: !fresh && typeof f.id === 'string' && f.id ? f.id : uid(), name, words }];
  });
}

/** For a Stundenpaket: each word one line, as Claude reads and writes it. */
export const packageFields = (fields: WordField[]) =>
  fields.map((f) => ({ name: f.name, words: f.words.filter((w) => w.en || w.de).map(wordLine) })).filter((f) => f.name || f.words.length);

/** Wortfelder from the vocabulary lists of the module's sheets: one per list, named by its heading. */
export function fieldsFromVocab(docs: Doc[]): WordField[] {
  let out: WordField[] = [];
  for (const d of docs)
    for (const pg of d.pages)
      for (const b of pg.blocks) {
        if (b.type !== 'vocab') continue;
        const words = rows(b.props.rows)
          .map(([en = '', , de = '', example = '']) => ({ en, de, example: example.replace(/\{\{|\}\}/g, '') }))
          .filter((w) => w.en && w.de);
        if (words.length) out = mergeFields(out, [newWordField(str(b.props.title).trim() || 'Vocabulary', words)]);
      }
  return out;
}

/** The Wortfelder for Claude: a line per field („family: mother = Mutter, …“), about `max` characters in all. */
export function fieldsContext(fields: WordField[], max = 3000): string[] {
  const out: string[] = [];
  let left = max;
  for (const f of fields) {
    const words = f.words.filter((w) => w.en).map((w) => (w.de ? `${w.en} = ${w.de}` : w.en));
    if (!words.length || left <= 0) continue;
    const line = clip(`- ${f.name || 'Ohne Namen'}: ${flat(words.join(', '))}`, Math.min(800, left));
    out.push(line);
    left -= line.length;
  }
  return out;
}

/** Words a test or a list can use: English and German both there. */
const complete = (f: WordField) => f.words.map((w) => ({ en: w.en.trim(), de: w.de.trim(), example: w.example.trim() })).filter((w) => w.en && w.de);

/** The words of the fields as vocabulary entries (no phonetics); words without English or German are left out. */
export const fieldEntries = (fields: WordField[]): VocabEntry[] => fields.flatMap((f) => complete(f).map((w) => ({ ...w, ipa: '' })));

/** Entries without repeats (by the English word), the first one kept. */
export function uniqueEntries(entries: VocabEntry[]): VocabEntry[] {
  const seen = new Set<string>();
  return entries.filter((e) => {
    const k = wordKey(e.en);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** All vocabulary of a module: the words of its fields, then those of the vocabulary lists on its sheets. */
export const moduleVocab = (m: Pick<Module, 'wordFields'>, docs: Doc[]): VocabEntry[] => uniqueEntries([...fieldEntries(fieldsOf(m)), ...vocabOf(docs)]);

/** The fields as a draft for `vocabPages`: one list per field, without picture fields (pictures go in later, in the list's panel). */
export const fieldsDraft = (topic: string, fields: WordField[]): VocabDraft => ({
  topic,
  fields: fields.map((f) => ({ name: f.name.trim() || 'Words', words: complete(f).map((w) => ({ ...w, ipa: '', picture: '' })) })).filter((f) => f.words.length),
});

/** Word fields from the words the vocabulary AI found (and the teacher kept). */
export const draftFields = (d: VocabDraft): WordField[] =>
  d.fields.filter((f) => f.words.length).map((f) => newWordField(f.name, f.words.map((w) => ({ en: w.en, de: w.de, example: w.example }))));
