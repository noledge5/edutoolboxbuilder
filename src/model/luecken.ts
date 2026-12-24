// Gaps by tapping: a text as words and what stands between them, so a tap makes a word a gap and back again, without
// writing [[…]]. `___` stays an open gap without a solution.
import { segments } from './text';
import type { Lang } from './types';

export interface GapToken {
  /** The token as it stands in the field. */
  raw: string;
  /** What the teacher reads: the word, the solution of a gap, or what stands between two words. */
  text: string;
  /** A word that can become a gap, or a gap. */
  word: boolean;
  gap: boolean;
  /** A gap without a solution. */
  open?: boolean;
  /** The space between two gaps: a tap makes them one. */
  joins?: boolean;
}

/** A word: letters, digits and signs written with them (₂, −18, 3,5, doesn’t, CO₂-Gehalt). */
const WORD = /[−+-]?[\p{L}\p{N}\p{No}]+(?:[-'’.,:][\p{L}\p{N}\p{No}]+)*/gu;

export function gapTokens(text: string): GapToken[] {
  const out: GapToken[] = [];
  const between = (raw: string) => raw && out.push({ raw, text: raw, word: false, gap: false });
  for (const s of segments(text)) {
    if (s.blank) {
      out.push({ raw: s.text, text: s.solution ?? s.text, word: true, gap: true, ...(s.solution ? {} : { open: true }) });
      continue;
    }
    let end = 0;
    for (const m of s.text.matchAll(WORD)) {
      let from = m.index;
      let raw = m[0];
      // A hyphen after a letter joins nothing here ("Vor- und"); at the start of a word it is a minus only before a digit.
      if (/^[−+-]\P{N}/u.test(raw)) {
        raw = raw.slice(1);
        from++;
      }
      between(s.text.slice(end, from));
      out.push({ raw, text: raw, word: true, gap: false });
      end = from + raw.length;
    }
    between(s.text.slice(end));
  }
  const solved = (t?: GapToken) => !!t?.gap && !t.open;
  return out.map((t, k) => (!t.word && /^[ \u00a0]+$/.test(t.raw) && solved(out[k - 1]) && solved(out[k + 1]) ? { ...t, joins: true } : t));
}

/** The text after a tap on token `index`. */
export function toggleGap(text: string, index: number): string {
  const all = gapTokens(text);
  const t = all[index];
  if (!t || t.open) return text;
  if (t.joins) return [...all.slice(0, index - 1).map((x) => x.raw), `[[${all[index - 1].text}${t.raw}${all[index + 1].text}]]`, ...all.slice(index + 2).map((x) => x.raw)].join('');
  if (!t.word) return text;
  return all.map((x, k) => (k === index ? (x.gap ? x.text : `[[${x.text}]]`) : x.raw)).join('');
}

/** The solutions of the gaps for a word bank: each once, by the alphabet, so their order gives nothing away. */
export const gapWords = (text: string, lang: Lang): string[] =>
  [...new Set(segments(text).flatMap((s) => (s.solution ? [s.solution] : [])))].sort((a, b) => a.localeCompare(b, lang));
