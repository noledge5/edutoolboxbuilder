// Number line, marking words, letter tiles (23.12.2026): the shared rules, and that a new word is laid before it is typed.
import { describe, expect, it } from 'vitest';
import { poolAusAntwort, readUebung } from './fragenpool';
import { beschriftet, extraBuchstaben, markierenAus, markiertText, schritte, strichVon, zahlText, zumLegen, type Strahl } from './formate';
import { pruefeFrage } from './poolPruefung';
import { istRichtig, loesungText } from './rules';
import type { Uebung } from './types';

const strahl = (von: number, bis: number, schritt: number, richtig: number): Strahl => ({ art: 'zahlenstrahl', id: 's', frage: 'Wo?', von, bis, schritt, richtig });

describe('number line', () => {
  it('takes only lines whose steps fit, also with decimals', () => {
    expect(schritte(0, 1, 0.1)).toBe(10);
    expect(schritte(0, 10, 3)).toBeNull();
    expect(schritte(0, 100, 1)).toBeNull();
    expect(schritte(5, 5, 1)).toBeNull();
    expect(schritte(0, NaN, 1)).toBeNull();
    expect(strichVon({ von: 0, bis: 1, schritt: 0.1 }, 0.3)).toBe(3);
    expect(strichVon({ von: 0, bis: 1, schritt: 0.1 }, 0.35)).toBeNull();
    expect(readUebung(strahl(0, 100, 10, 35))).toBeNull();
    expect(readUebung({ ...strahl(0, 100, 10, 30), von: '0' })).toBeNull();
  });
  it('labels the ends, shows the 0 and does not name the solution when it can be helped', () => {
    for (const u of [strahl(0, 100, 5, 35), strahl(0, 1, 0.05, 0.25), strahl(-10, 10, 1, -4), strahl(0, 1000, 50, 350)]) {
      const z = beschriftet(u);
      expect(z[0]).toBe(0);
      expect(z.at(-1)).toBe(schritte(u.von, u.bis, u.schritt));
      expect(z).not.toContain(strichVon(u, u.richtig));
      expect(z.length).toBeLessThanOrEqual(6);
    }
    expect(beschriftet(strahl(-10, 10, 1, -4))).toContain(10);
  });
  it('writes numbers the German way and compares decimals safely', () => {
    expect(zahlText(-0.25)).toBe('−0,25');
    expect(istRichtig(strahl(0, 1, 0.1, 0.3), { art: 'zahlenstrahl', wert: 0.1 * 3 })).toBe(true);
  });
});

describe('marking words', () => {
  it('reads and writes the sentence with brackets', () => {
    const u = markierenAus('m', 'Tippe an.', 'The [dog], the cat and [in front of] the house [run].')!;
    expect(u.woerter).toEqual(['The', 'dog,', 'the', 'cat', 'and', 'in front of', 'the', 'house', 'run.']);
    expect(u.richtig).toEqual([1, 5, 8]);
    expect(markiertText(u)).toBe('The [dog], the cat and [in front of] the house [run].');
    expect(loesungText(u)).toBe('dog, in front of, run');
    expect(markierenAus('m', 'x', 'Nothing here.')).toBeNull();
  });
  it('warns when a word that counts also stands where it does not', () => {
    const u = markierenAus('m', 'Tippe das Verb an.', 'They [play] the play.')!;
    expect(pruefeFrage(u, { lang: 'en', andere: [] }).map((b) => b.art)).toContain('ablenker');
  });
});

describe('letters first, typing later', () => {
  const schreib = (...loesungen: string[]): Uebung => ({ art: 'schreiben', id: 'x', frage: 'Schreib.', aussage: 'die Schwester', loesungen, tipp: 'T' });
  it('turns a single word into tiles and keeps id, tip and statement', () => {
    const u = zumLegen(schreib('sister', 'the sister'));
    expect(u).toMatchObject({ art: 'buchstaben', id: 'x', wort: 'sister', aussage: 'die Schwester', tipp: 'T' });
    expect(readUebung(u)).toEqual(u);
    if (u.art === 'buchstaben') for (const b of u.extra) expect('sisterthe').not.toContain(b);
  });
  it('leaves numbers, sentences, short forms and other formats alone', () => {
    for (const w of ['84', '0,25', 'I am', "we're", 'is', 'Hauptversammlung']) expect(zumLegen(schreib(w)).art).toBe('schreiben');
    const rf: Uebung = { art: 'richtigfalsch', id: 'r', frage: 'f', aussage: 'a', richtig: true };
    expect(zumLegen(rf)).toBe(rf);
  });
  it('never offers a letter of the word as one too many', () => {
    for (const w of ['mouse', 'Bahnhof', 'abcdefghij', 'Straße']) for (const b of extraBuchstaben(w)) expect(w.toLowerCase()).not.toContain(b);
  });
});

it('takes the three formats from Claude and drops what does not hold up', () => {
  const r = poolAusAntwort(
    {
      uebungen: [
        { art: 'zahlenstrahl', frage: 'Wo liegt die Zahl?', aussage: '350', von: 0, bis: 1000, schritt: 50, richtig: 350 },
        { art: 'zahlenstrahl', von: 0, bis: 10, schritt: 4, richtig: 4 },
        { art: 'markieren', frage: 'Verben?', satz: 'The dog [runs].' },
        { art: 'markieren', satz: 'No mark here.' },
        { art: 'buchstaben', aussage: 'die Maus', wort: 'mouse', extra: 'a' },
        { art: 'buchstaben', wort: 'two words' },
      ],
    },
    [],
    true,
  );
  expect(r.neu.map((u) => u.art)).toEqual(['zahlenstrahl', 'markieren', 'buchstaben']);
  expect(r.verworfen).toBe(3);
});
