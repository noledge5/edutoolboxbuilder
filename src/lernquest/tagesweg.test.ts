// „Dein Weg heute“: which step the big button offers, and the daily tasks as stops (tagesweg.ts).
import { describe, expect, it } from 'vitest';
import { regionenVon } from './karte';
import { aufgabenNach, aufgabenVon, AUFGABEN_BONUS, tagPlus } from './rules';
import { AUFWAERMEN, dient, nachPause, naechsterSchritt, schritte, tagesWeg, type Lage, type Schritt } from './tagesweg';
import { LEERER_STAND, type Paket, type Stand, type Uebung } from './types';

const TAG = '2026-12-07';
/** The first day from TAG on whose three tasks hold all of `ids`. */
const tagMit = (...ids: string[]) => {
  for (let i = 0; i < 16; i++) if (ids.every((id) => aufgabenVon(tagPlus(TAG, i)).some((t) => t.id === id))) return tagPlus(TAG, i);
  throw new Error(`kein Tag mit ${ids.join()}`);
};
const uebungen = (n = 12): Uebung[] => Array.from({ length: n }, (_, i) => ({ art: 'richtigfalsch', id: `u${i}`, frage: '', aussage: `${i}`, richtig: true, niveau: (Math.min(3, 1 + Math.floor((3 * i) / n)) as 1 | 2 | 3) }));
const modul = { id: 'm1', nummer: 1, titel: 'Region', icon: '', stunden: [1, 2, 3].map((nummer) => ({ nummer, titel: `S${nummer}` })) };
const paket = (stunde: string, nummer: number, m = modul): Paket => ({ format: 'lernquest-paket', v: 1, stunde, nummer, titel: `Station ${nummer}`, modul: m, fach: 'Englisch', lang: 'en', uebungen: uebungen() });
const PAKETE = { a: paket('a', 1), b: paket('b', 2) };

function lage(stand: Partial<Stand> = {}, extra: Partial<Lage> = {}, pakete: Record<string, Paket> = PAKETE): Lage {
  const s = { ...LEERER_STAND, ...stand };
  return { stand: s, tag: TAG, regionen: regionenVon(Object.values(pakete), 'Englisch', s), pakete, dran: 0, schonHeute: 0, schwer: 0, besiegt: new Set(), ...extra };
}

describe('der nächste Schritt', () => {
  it('starts a new child with the first round of the first station', () => {
    expect(schritte(lage())[0]).toMatchObject({ art: 'runde', stunde: 'a', runde: 0, neu: true });
  });

  it('warms up with a few known exercises first, then the new round, then the rest', () => {
    const mitDran = { dran: 12, schonHeute: 0 };
    const stand = { bestwerte: { a: [100, 100, 100] }, tage: [tagPlus(TAG, -1)] };
    expect(schritte(lage(stand, mitDran)).slice(0, 3)).toMatchObject([
      { art: 'wiederholen', karten: AUFWAERMEN, warum: 'aufwaermen' },
      { art: 'runde', stunde: 'b', runde: 0, neu: true },
      { art: 'wiederholen', karten: 8, warum: 'rest' },
    ]);
    // warmed up already: the new round leads
    expect(schritte(lage(stand, { dran: 7, schonHeute: 5 }))[0]).toMatchObject({ art: 'runde', stunde: 'b' });
  });

  it('welcomes a child back after a week, with a short round', () => {
    const s = naechsterSchritt(lage({ tage: [tagPlus(TAG, -9)] }, { dran: 8 }));
    expect(s).toEqual({ art: 'wiederholen', karten: AUFWAERMEN, warum: 'pause' });
    expect(nachPause([tagPlus(TAG, -6)], TAG)).toBe(false);
    expect(nachPause([], TAG)).toBe(false);
    expect(nachPause([tagPlus(TAG, -30), TAG], TAG)).toBe(false);
  });

  it('goes on with the next round of a started station', () => {
    // the map's current station first, then the open rounds of the one before
    expect(schritte(lage({ bestwerte: { a: [80] } }))).toMatchObject([{ stunde: 'b', runde: 0 }, { stunde: 'a', runde: 1, runden: 3, neu: true }, { art: 'warten' }]);
  });

  it('offers story, guard and missing stars once the lessons are done', () => {
    const p = { a: paket('a', 1, { ...modul, stunden: modul.stunden.slice(0, 2) }), b: paket('b', 2, { ...modul, stunden: modul.stunden.slice(0, 2) }) };
    const stand = { bestwerte: { a: [80, 80, 80], b: [100, 100, 100] } };
    // without levels the third star asks for every round without a mistake
    p.a.uebungen = p.a.uebungen.map((u) => ({ ...u, niveau: 1 }));
    const arten = schritte(lage(stand, { geschichte: 'Das leere Buch', schwer: 5 }, p)).map((s) => s.art);
    expect(arten.slice(0, 5)).toEqual(['geschichte', 'waechter', 'runde', 'training', 'warten']);
    expect(schritte(lage(stand, { besiegt: new Set(['m1']) }, p)).some((s) => s.art === 'waechter')).toBe(false);
  });

  it('never offers a round again just like that when it has every star', () => {
    const stand = { bestwerte: { a: [100, 100, 100] } };
    expect(schritte(lage(stand, {}, { a: PAKETE.a }))[0]).toEqual({ art: 'warten' });
    // … unless the daily task „Spiele eine Wiederholung“ asks for one and nothing is due
    const tag = tagMit('wiederholen');
    expect(naechsterSchritt(lage({ ...stand, aufgaben: { tag, zaehler: {}, erledigt: aufgabenVon(tag).map((t) => t.id).filter((x) => x !== 'wiederholen') } }, { tag }, { a: PAKETE.a }))).toMatchObject({ art: 'runde', stunde: 'a', neu: false });
  });

  it('prefers what an open daily task still needs', () => {
    const tag = tagMit('neu');
    const andere = aufgabenVon(tag).map((t) => t.id).filter((x) => x !== 'neu');
    const l = lage({ aufgaben: { tag, zaehler: {}, erledigt: andere } }, { tag, dran: 6 });
    expect(naechsterSchritt(l)).toMatchObject({ art: 'runde', neu: true });
    // all done: back to what is most useful
    expect(naechsterSchritt(lage({ aufgaben: { tag, zaehler: {}, erledigt: [...andere, 'neu'] } }, { tag, dran: 6 }))).toMatchObject({ art: 'wiederholen' });
  });

  it('counts a step for a task exactly as the round it starts is counted', () => {
    const faelle: [Schritt, { wiederholung: boolean; sterne: number }][] = [
      [{ art: 'wiederholen', karten: 5, warum: 'rest' }, { wiederholung: true, sterne: 0 }],
      [{ art: 'runde', stunde: 'a', titel: '', nummer: 1, runde: 0, runden: 3, neu: true, stern: true }, { wiederholung: false, sterne: 1 }],
      [{ art: 'runde', stunde: 'a', titel: '', nummer: 1, runde: 0, runden: 3, neu: false, stern: false }, { wiederholung: true, sterne: 0 }],
      [{ art: 'waechter', region: 'm', titel: '' }, { wiederholung: true, sterne: 0 }],
      [{ art: 'geschichte', titel: '' }, { wiederholung: true, sterne: 0 }],
    ];
    for (let i = 0; i < 8; i++) {
      const tag = tagPlus(TAG, i);
      for (const [s, r] of faelle) {
        const z = aufgabenNach(undefined, tag, { richtig: 8, gesamt: 8, ...r }).aufgaben.zaehler;
        for (const t of aufgabenVon(tag)) expect([s.art, t.id, dient(s, t)]).toEqual([s.art, t.id, (z[t.zaehler] ?? 0) > 0]);
      }
    }
  });
});

describe('der Weg des Tages', () => {
  it('has the three tasks as stops, easy ones first, done ones before them', () => {
    const tag = tagMit('schaffen');
    const w = tagesWeg(undefined, tag);
    expect(w.halte.map((h) => h.id).sort()).toEqual(aufgabenVon(tag).map((t) => t.id).sort());
    expect(w).toMatchObject({ fertig: 0, bonus: AUFGABEN_BONUS });
    const letzte = w.halte[2].id;
    const danach = tagesWeg({ tag, zaehler: {}, erledigt: [letzte] }, tag);
    expect(danach.halte[0]).toMatchObject({ id: letzte, ok: true });
    expect(danach.fertig).toBe(1);
  });

  it('forgets yesterday', () => {
    expect(tagesWeg({ tag: tagPlus(TAG, -1), zaehler: { runden: 3 }, erledigt: ['drei'] }, TAG).fertig).toBe(0);
  });
});
