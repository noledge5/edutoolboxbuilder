import { describe, expect, it } from 'vitest';
import { kannDerRegion, kannListe, meilensteinErreicht, meilensteinNeu, naechsterSatz, neueRekorde, neuSitzend, rekordeNach, SATZ_ERGEBNIS, SATZ_PAUSE, selbstVergleich, waehleSatz, wochenzieleGesamt, zielWochen, zusageDieseWoche } from './selbst';
import { ABSTAND, tagNummer } from './rules';
import type { Paket, Uebung } from './types';

const rf = (id: string): Uebung => ({ art: 'richtigfalsch', id, frage: '', aussage: '', richtig: true });
const paket = (stunde: string, nummer: number, kann: string[], n = 6): Paket => ({
  format: 'lernquest-paket', v: 1, stunde, nummer, titel: stunde, modul: { id: 'm1', nummer: 1, titel: 'M', icon: '' }, fach: 'Geo', lang: 'de',
  uebungen: Array.from({ length: n }, (_, i) => rf(stunde + i)), kann,
});

describe('Fortschritt gegen dich selbst', () => {
  // Wednesday 2026-12-09; Monday 2026-12-07
  const tag = '2026-12-09';
  it('zählt Karten, die diese Woche in Kasten 4 kamen', () => {
    const mo = tagNummer('2026-12-07');
    const leitner = { a: [4, mo + ABSTAND[4]], b: [4, mo - 1 + ABSTAND[4]], c: [3, mo + 9] } as Record<string, [number, number]>;
    expect(neuSitzend(leitner, tag)).toBe(1);
  });
  it('vergleicht Wochen und zählt Wochenziele', () => {
    const tage = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-07', '2026-12-08'];
    const v = selbstVergleich(tage, {}, tag);
    expect(v).toMatchObject({ diese: 2, letzte: 4, besteWoche: 4, wochenziele: 1 });
    expect(zielWochen(tage)).toEqual(['2026-11-30']);
  });
  it('vergisst keine Wochenziele, auch wenn die Lerntage nur 70 Tage reichen', () => {
    expect(wochenzieleGesamt(['2026-01-05'], ['2026-11-30', '2026-12-01', '2026-12-02'])).toEqual(['2026-01-05', '2026-11-30']);
    const r = rekordeNach({ serie: 4, sitztWoche: 2, wochen: ['2026-01-05'] }, { serie: 6, neuSitzt: 1, tage: [] });
    expect(r).toEqual({ serie: 6, sitztWoche: 2, wochen: ['2026-01-05'] });
  });
  it('feiert neue Rekorde erst ab 3 und nicht beim ersten Mal', () => {
    expect(neueRekorde(null, { serie: 9, neuSitzt: 9 })).toEqual({});
    expect(neueRekorde({ serie: 2, sitztWoche: 5 }, { serie: 3, neuSitzt: 5 })).toEqual({ serie: 3 });
    expect(neueRekorde({ serie: 8, sitztWoche: 2 }, { serie: 2, neuSitzt: 4 })).toEqual({ sitzt: 4 });
  });
});

describe('Wochenziel zusagen und Meilensteine', () => {
  it('kennt nur die Zusage dieser Woche', () => {
    expect(zusageDieseWoche({ woche: '2026-12-07', tage: 4 }, '2026-12-09')).toBe(4);
    expect(zusageDieseWoche({ woche: '2026-11-30', tage: 4 }, '2026-12-09')).toBeNull();
    expect(zusageDieseWoche({ woche: '2026-12-07', tage: 9 }, '2026-12-09')).toBeNull();
  });
  it('setzt Hüte beim 1., 5., 10. und 25. Wochenziel', () => {
    expect(meilensteinErreicht(0)).toBeNull();
    expect(meilensteinErreicht(7)?.hut).toBe('entdeckerhut');
    expect(meilensteinNeu(10)?.n).toBe(10);
    expect(meilensteinNeu(11)).toBeNull();
  });
});

describe('Was der Fuchs sagt', () => {
  it('sagt keinen Satz zweimal in 14 Tagen, solange es noch andere gibt', () => {
    const pool = SATZ_ERGEBNIS.gut;
    const gesehen: Record<string, number> = {};
    const gesagt = new Set<string>();
    for (let t = 0; t < pool.length; t++) {
      const s = waehleSatz(pool, gesehen, 100 + t, 0.3);
      expect(gesagt.has(s)).toBe(false);
      gesagt.add(s);
      gesehen[s] = 100 + t;
    }
    // all seen: the oldest comes back
    expect(waehleSatz(pool, gesehen, 100 + pool.length, 0.9)).toBe(pool.find((s) => gesehen[s] === 100));
    expect(waehleSatz(pool, { [pool[0]]: 0 }, SATZ_PAUSE, 0)).toBe(pool[0]);
  });
  it('wiederholt nach einer Antwort nicht den letzten Satz', () => {
    for (const z of [0, 0.5, 0.99]) expect(naechsterSatz(['a', 'b'], 'a', z)).toBe('b');
  });
  it('lobt das Üben, nie das Schlausein', () => {
    const alle = Object.values(SATZ_ERGEBNIS).flat().join(' ');
    expect(alle).not.toMatch(/schlau|klug|begabt|Talent/i);
  });
});

describe('Ich kann …', () => {
  const p1 = paket('s1', 1, ['Himmelsrichtungen nennen', 'Den Kompass nutzen']);
  const p2 = paket('s2', 2, ['Den Kompass nutzen', 'Kontinente nennen']);
  it('sammelt die Lernziele der Region, jedes einmal', () => {
    expect(kannDerRegion([p2, p1], 'm1')).toEqual(['Himmelsrichtungen nennen', 'Den Kompass nutzen', 'Kontinente nennen']);
  });
  it('hakt ab, was jede Station dazu ganz geschafft hat', () => {
    const l = kannListe([p1, p2], 'm1', { s1: [100, 80, 60] });
    expect(l).toEqual([
      { text: 'Himmelsrichtungen nennen', ok: true },
      { text: 'Den Kompass nutzen', ok: false },
      { text: 'Kontinente nennen', ok: false },
    ]);
  });
});
