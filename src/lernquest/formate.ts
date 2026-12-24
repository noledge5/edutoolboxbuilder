// The parts three exercise formats share between app, Baukasten and tests (23.12.2026): the number line, marking words
// in a sentence, and spelling with letter tiles. Pure and small: the children's app loads it at the start.
import { seeded, shuffle } from '../model/zufall';
import type { Uebung } from './types';

export type Strahl = Extract<Uebung, { art: 'zahlenstrahl' }>;
type Markieren = Extract<Uebung, { art: 'markieren' }>;
export type Buchstaben = Extract<Uebung, { art: 'buchstaben' }>;

// — Number line —

/** Steps on one line: enough to think about, few enough to hit on a phone. */
export const STRICHE = [4, 20] as const;

const rund = (n: number) => Math.round(n * 1e6) / 1e6;

/** A number as it stands in a German school book: decimal comma, a real minus. */
export const zahlText = (n: number) => String(rund(n)).replace('.', ',').replace('-', '−');

/** Steps from start to end, or null when the numbers do not make a line (the steps must fit exactly). */
export function schritte(von: number, bis: number, schritt: number): number | null {
  if (![von, bis, schritt].every(Number.isFinite) || schritt <= 0 || bis <= von) return null;
  const n = (bis - von) / schritt;
  return Math.abs(n - Math.round(n)) < 1e-6 && Math.round(n) >= STRICHE[0] && Math.round(n) <= STRICHE[1] ? Math.round(n) : null;
}

/** The mark a value sits on, or null between the marks. */
export function strichVon(u: Pick<Strahl, 'von' | 'bis' | 'schritt'>, wert: number): number | null {
  const n = schritte(u.von, u.bis, u.schritt);
  const i = (wert - u.von) / u.schritt;
  return n !== null && Math.abs(i - Math.round(i)) < 1e-6 && Math.round(i) >= 0 && Math.round(i) <= n ? Math.round(i) : null;
}

export const wertAn = (u: Pick<Strahl, 'von' | 'schritt'>, strich: number) => rund(u.von + strich * u.schritt);

/**
 * Which marks carry their number: always both ends, and as many in between as fit a phone – every k-th one, with a k
 * that does not name the solution itself (then there would be nothing to work out). A line through 0 shows the 0.
 */
export function beschriftet(u: Strahl): number[] {
  const n = schritte(u.von, u.bis, u.schritt) ?? 1;
  const ziel = strichVon(u, u.richtig);
  const jeder = Array.from({ length: Math.max(0, n - 2) }, (_, i) => i + 2).filter((k) => n % k === 0 && n / k <= 5 && ziel !== null && ziel % k !== 0);
  const null0 = u.von < 0 && u.bis > 0 ? strichVon(u, 0) : null;
  const k = jeder.find((x) => null0 !== null && null0 % x === 0) ?? jeder[0];
  return k ? Array.from({ length: n / k + 1 }, (_, i) => i * k) : [0, n];
}

// — Marking words —

/** A sentence and its words to find, written as "The [dog] is [running]." – null when nothing is marked. Several words in
 *  one pair of brackets are one thing to tap ("[in front of]"). */
export function markierenAus(id: string, frage: string, satz: string): Markieren | null {
  const woerter: string[] = [];
  const richtig: number[] = [];
  satz.split(/\[([^\]]+)\]/).forEach((stueck, i) => {
    if (i % 2) {
      richtig.push(woerter.length);
      woerter.push(stueck.trim());
      return;
    }
    // A full stop or comma right after the bracket belongs to the word before it.
    const satzzeichen = i > 0 ? (/^[.,!?;:…“"’')]+/.exec(stueck)?.[0] ?? '') : '';
    if (satzzeichen) woerter[woerter.length - 1] += satzzeichen;
    woerter.push(...stueck.slice(satzzeichen.length).split(/\s+/).filter(Boolean));
  });
  return richtig.length ? { art: 'markieren', id, frage, woerter, richtig } : null;
}

/** A word without the punctuation around it. */
export const ohneZeichen = (w: string) => w.replace(/^[„“"‚‘'(]+|[.,!?;:…“”"’')]+$/g, '') || w;

/** The sentence with its solutions in square brackets, as the teacher edits it. */
export const markiertText = (u: Markieren) =>
  u.woerter
    .map((w, i) => {
      if (!u.richtig.includes(i)) return w;
      const ende = /[.,!?;:…]+$/.exec(w)?.[0] ?? '';
      return `[${ende ? w.slice(0, -ende.length) : w}]${ende}`;
    })
    .join(' ');

// — Letter tiles —

/** Letters a word to spell may have. */
export const BUCHSTABEN = [2, 12] as const;
const NUR_BUCHSTABEN = /^\p{L}+$/u;
export const istWort = (w: string) => NUR_BUCHSTABEN.test(w) && [...w].length >= BUCHSTABEN[0] && [...w].length <= BUCHSTABEN[1];

/** Letters children mix up: a tile too many should make them think, not search. */
const VERWECHSELT: Record<string, string> = { a: 'e', e: 'a', i: 'e', o: 'u', u: 'o', b: 'p', p: 'b', d: 't', t: 'd', g: 'k', k: 'c', c: 'k', f: 'v', v: 'f', w: 'v', s: 'z', z: 's', m: 'n', n: 'm', l: 'r', r: 'l', y: 'i', h: 'g', ä: 'e', ö: 'o', ü: 'u', ß: 's' };

/** The tiles for a word: its letters and the ones too many, in an order of their own per try. */
export const buchstabenKacheln = (u: Buchstaben, seed: string) => shuffle([...u.wort, ...u.extra], seeded(seed));

/** Two letters too many that are not in the word nor in any other right answer. */
export function extraBuchstaben(wort: string, auch: string[] = []): string {
  const da = new Set([wort, ...auch].join('').toLowerCase());
  const out: string[] = [];
  for (const b of [...wort.toLowerCase()].reverse().flatMap((x) => VERWECHSELT[x] ?? []).concat('e', 'n', 's', 'a')) if (!da.has(b) && !out.includes(b) && out.length < 2) out.push(b);
  return out.join('');
}

/**
 * A word to write that the child has never met: the first time it lays the letters, later it types them (23.12.2026).
 * That way nobody faces an empty field for a word that is new, and the harder way of recalling it comes with the
 * repetition. Only for a single plain word from three letters on; everything else stays as it is.
 */
export function zumLegen(u: Uebung): Uebung {
  if (u.art !== 'schreiben') return u;
  const wort = u.loesungen[0]?.trim() ?? '';
  if (!istWort(wort) || [...wort].length < 3 || [...wort].length > 10) return u;
  const { loesungen, ...rest } = u;
  return { ...rest, art: 'buchstaben', wort, extra: extraBuchstaben(wort, loesungen.slice(1)) };
}
