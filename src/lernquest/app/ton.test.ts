// The sounds stay short, soft and in the audible range and fit together; a wrong answer is lower and not louder than a
// right one, and the taps, heard most, are the quietest of all.
import { describe, expect, it } from 'vitest';
import type { Stimme } from './klang';
import { gemurmel, lift, partitur, type TonArt } from './ton';

const ARTEN: Record<TonArt, 1> = {
  waehlen: 1, legen: 1, zuruecklegen: 1, richtig: 1, falsch: 1, serie: 1, fertig: 1, blatt: 1, schritte: 1, landen: 1,
  stern: 1, muenze: 1, truhe: 1, aufstieg: 1, funkeln: 1, klopfen: 1, deckel: 1, licht: 1,
  tipp: 1, auf: 1, zu: 1, dumpf: 1, metall: 1, stoff: 1, hammer: 1, moebel: 1, bauen: 1, tuer: 1, laub: 1, tier: 1, wasser: 1, sticker: 1,
  hieb: 1, zauber: 1, treffer: 1, wucht: 1,
};
const alle = Object.keys(ARTEN) as TonArt[];
/** Voices with a note one hears as a note. */
const klingt = (s: Stimme) => ['holz', 'glas', 'metall', 'flaeche'].includes(s.k);
const hoch = (a: TonArt) => Math.max(...partitur(a).filter(klingt).map((s) => s.f));
const laut = (a: TonArt) => Math.max(...partitur(a).map((s) => s.v));

describe('sounds', () => {
  it.each(alle)('%s is short, soft and audible on a phone', (art) => {
    const n = partitur(art);
    expect(n.length).toBeGreaterThan(0);
    for (const s of n) {
      expect(s.v).toBeLessThanOrEqual(0.15);
      expect(s.t).toBeGreaterThanOrEqual(0);
      expect(s.t + s.d).toBeLessThanOrEqual(1.5);
      expect(s.f).toBeLessThan(5500);
      expect(s.f).toBeGreaterThan(klingt(s) ? 200 : 90);
    }
  });
  it('every note is from the scale of C, so whatever overlaps fits together', () => {
    for (const art of alle)
      for (const s of partitur(art).filter(klingt)) {
        const note = Math.round(69 + 12 * Math.log2(s.f / 440)) % 12;
        expect([0, 2, 4, 5, 7, 9, 11], `${art} ${s.f}`).toContain(note);
      }
  });
  it('a streak climbs higher than a right answer', () => {
    expect(hoch('serie')).toBeGreaterThan(hoch('richtig'));
    expect(lift(3)).toBeGreaterThan(lift(1));
    expect(lift(99)).toBe(lift(5));
  });
  it('wrong is lower and not louder than right', () => {
    expect(hoch('falsch')).toBeLessThan(hoch('richtig'));
    expect(laut('falsch')).toBeLessThanOrEqual(laut('richtig'));
  });
  it('what is heard most is quietest', () => {
    for (const a of ['tipp', 'blatt', 'schritte', 'laub', 'auf', 'zu'] as const) expect(laut(a), a).toBeLessThanOrEqual(0.05);
  });
  it('a murmured line is short, goes up at a question and is the same each time', () => {
    const g = gemurmel('Kennst du den Weg durch den dunklen Wald nach Norden?', 60);
    expect(g).toHaveLength(6);
    expect(g.at(-1)!.t + g.at(-1)!.d).toBeLessThan(0.8);
    expect(g.at(-1)!.bis!).toBeGreaterThan(g.at(-1)!.f);
    expect(gemurmel('Ja.', 60)[0].bis!).toBeLessThan(gemurmel('Ja.', 60)[0].f);
  });
});
