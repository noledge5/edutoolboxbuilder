// How a round teaches: mixing in old exercises, naming the mix-up, help at the third try (lehren.ts).
import { describe, expect, it } from 'vitest';
import { eingestreut, EINSTREUEN, falscheAntwort, mitStuetze, verwechslung, zumEinstreuen } from './lehren';
import { ABSTAND, istRichtig, richtigeAntwort, tagNummer } from './rules';
import type { Uebung } from './types';

const TAG = '2026-12-07';
const n = tagNummer(TAG);

describe('Altes in neue Runden', () => {
  const karten = ['a/1', 'a/2', 'a/3', 'a/4', 'a/5'];
  it('keeps the first round of a station to its own subject', () => {
    expect(zumEinstreuen({ 'a/1': [1, n - 3] }, karten, TAG, 0)).toEqual([]);
  });
  it('takes what is due first, then what half its gap is over for, never a card just learned', () => {
    const leitner: Record<string, [number, number]> = {
      'a/1': [4, n + 2], // 12 of 14 days over
      'a/2': [4, n + 12], // 2 of 14 days: too early
      'a/3': [2, n - 1], // due
      'a/4': [3, n + 3], // 4 of 7 days over
      'fremd/1': [2, n - 5], // not one of this subject
    };
    expect(zumEinstreuen(leitner, karten, TAG, 1)).toEqual(['a/3', 'a/1']);
    expect(zumEinstreuen({ 'a/2': [4, n + 12] }, karten, TAG, 2)).toEqual([]);
    expect(zumEinstreuen({}, karten, TAG, 2)).toEqual([]);
    const alle = Object.fromEntries(karten.map((k) => [k, [1, n - 1] as [number, number]]));
    expect(zumEinstreuen(alle, karten, TAG, 1)).toHaveLength(EINSTREUEN);
  });
  it('counts the gap from the day the card was answered', () => {
    for (const box of [1, 2, 3, 4, 5]) {
      const halb = Math.ceil(ABSTAND[box] / 2);
      expect(zumEinstreuen({ 'a/1': [box, n - halb + ABSTAND[box]] }, karten, TAG, 1)).toEqual(['a/1']);
    }
  });
  it('puts one into the middle and one at the end', () => {
    expect(eingestreut([1, 2, 3, 4], [8, 9])).toEqual([1, 2, 8, 3, 4, 9]);
    expect(eingestreut([1, 2, 3, 4], [8])).toEqual([1, 2, 8, 3, 4]);
    expect(eingestreut([1], [8, 9])).toEqual([1, 8, 9]);
    expect(eingestreut([1, 2], [])).toEqual([1, 2]);
  });
});

const waehlen: Uebung = { art: 'waehlen', id: 'w', frage: 'Was heißt „Katze“?', optionen: ['cat', 'dog', 'bird', 'the big one'], richtig: [0] };
const bild: Uebung = { art: 'bild', id: 'b', frage: 'Welches Bild passt?', wort: 'cat', bilder: ['🐶', '🐱', '🐦'], richtig: 1 };
const paare: Uebung = { art: 'paare', id: 'p', frage: 'Finde die Paare.', paare: [['dog', 'Hund'], ['big', 'groß'], ['large', 'groß']] };
const bildHund: Uebung = { art: 'bild', id: 'h', frage: 'Welches Bild passt?', wort: 'dog', bilder: ['🐶', '🐟'], richtig: 0 };
const schreib: Uebung = { art: 'schreiben', id: 's', frage: 'Schreib es auf Englisch.', aussage: 'der Vogel', loesungen: ['bird', 'the bird'] };
const alle = [waehlen, bild, paare, bildHund, schreib];

describe('die Verwechslung benennen', () => {
  it('knows from the other exercises what the wrong answer means', () => {
    expect(verwechslung(waehlen, { art: 'waehlen', gewaehlt: [1] }, alle)).toBe('„dog“ gehört zu „Hund“.');
    expect(verwechslung(waehlen, { art: 'waehlen', gewaehlt: [2] }, alle)).toBe('„bird“ gehört zu „der Vogel“.');
    expect(verwechslung(bild, { art: 'bild', gewaehlt: 0 }, alle)).toBe('Das Bild zeigt „dog“.');
  });
  it('says nothing it does not know', () => {
    expect(verwechslung(waehlen, { art: 'waehlen', gewaehlt: [3] }, alle)).toBeNull();
    expect(verwechslung(bild, { art: 'bild', gewaehlt: 2 }, alle)).toBeNull();
    // a word with two partners explains nothing
    expect(verwechslung({ ...waehlen, optionen: ['klein', 'groß'], richtig: [0] }, { art: 'waehlen', gewaehlt: [1] }, alle)).toBeNull();
    // right answers are no mix-up
    expect(falscheAntwort(waehlen, { art: 'waehlen', gewaehlt: [0] })).toBeNull();
    expect(falscheAntwort(schreib, { art: 'schreiben', text: ' The Bird. ' })).toBeNull();
  });
  it('prefers the sentence written for this answer', () => {
    const u: Uebung = { ...waehlen, denkfehler: [{ antwort: 'Dog', satz: 'dog bellt.' }] };
    expect(verwechslung(u, { art: 'waehlen', gewaehlt: [1] }, alle)).toBe('dog bellt.');
    const l: Uebung = { art: 'luecke', id: 'l', frage: '', teile: ['She ', 'is', ' here.'], kacheln: ['is', 'am'], denkfehler: [{ antwort: 'am', satz: 'am passt nur zu I.' }] };
    expect(verwechslung(l, { art: 'luecke', gelegt: ['am'] }, [])).toBe('am passt nur zu I.');
  });
});

describe('Stütze beim dritten Mal', () => {
  it('leaves the right answer and the one it was mixed up with', () => {
    const u = mitStuetze(waehlen, { art: 'waehlen', gewaehlt: [2] });
    expect(u).toMatchObject({ optionen: ['cat', 'bird'], richtig: [0] });
    expect(mitStuetze(bild, { art: 'bild', gewaehlt: 0 })).toMatchObject({ bilder: ['🐶', '🐱'], richtig: 1 });
  });
  it('takes away tiles too many, but never the whole question', () => {
    const l: Uebung = { art: 'luecke', id: 'l', frage: '', teile: ['', 'I', ' ', 'am', '.'], kacheln: ['am', 'I', 'is', 'he'] };
    expect(mitStuetze(l, null)).toMatchObject({ kacheln: ['I', 'am'] });
    const eine: Uebung = { art: 'luecke', id: 'l', frage: '', teile: ['', 'I', ' am.'], kacheln: ['he', 'I', 'it'] };
    expect(mitStuetze(eine, { art: 'luecke', gelegt: ['it'] })).toMatchObject({ kacheln: ['I', 'it'] });
    expect(mitStuetze(schreib, null)).toMatchObject({ art: 'buchstaben', wort: 'bird' });
    expect(mitStuetze({ art: 'buchstaben', id: 'x', frage: '', wort: 'cat', extra: 'ek' }, null)).toMatchObject({ extra: '' });
  });
  it('can still be solved, and leaves alone what it cannot help', () => {
    for (const u of [...alle, { ...waehlen, richtig: [0, 1] } as Uebung]) {
      const s = mitStuetze(u, null);
      expect(istRichtig(s, richtigeAntwort(s))).toBe(true);
    }
    expect(mitStuetze(paare, null)).toBe(paare);
  });
});
