// Dorf 2.0 (23.12.2026): furniture and room, smithy, hero path, stories – the rules here and the same ones on the server.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AUSSEHEN, AUSSEHEN_ALT, AUSSEHEN_TEILE, aussehenAuto, aussehenGueltig, HAUS_STUFEN } from './dorf';
import { BOEDEN, ersterPlatz, frei, GRUESSE, GRUESSE_TAG, istAnbau, MOEBEL, moebel, MOEBEL_PREISE, moebelPreis, RAUM_DINGE_MAX, RAUM_GROESSE, readAussen, readInnen, START_RAUM, WAENDE, type Ding } from './moebel';
import { bonusMit, lohn, oeffnet, pfadOffen, TALENTE, TALENT_MAX, talentPunkte, talentSumme } from './pfad';
import { mitThema, PERSONEN, questAufgaben, questLage, QUESTS, type Weg } from './quests';
import { ABZEICHEN, abzeichenWerte, LADEN_AB, tagNummer } from './rules';
import { schmiedbar, schmiedeZiele, ware, wareId } from './schmiede';
import { FRISUREN, MUENDER, SLOTS, teil } from './teile';
import { LEERER_STAND, type Paket, type Stand } from './types';

const sql = readFileSync('supabase/migrations/20261214_lernquest_dorf_zwei.sql', 'utf8');
/** Annexes, roof pieces and trophies (24.12.2026). */
const sql2 = readFileSync('supabase/migrations/20261215_lernquest_trophaeen_anbauten.sql', 'utf8');
const TAG = '2026-12-23';
const n = tagNummer(TAG);

describe('Möbel', () => {
  it('are the same on the server', () => {
    const rows = [...(sql + sql2).matchAll(/^ {2}\('(m-\w+)', (\d), '(\w+)', (true|false), (true|false)\)/gm)].map((r) => [r[1], Number(r[2]), r[3], r[4] === 'true', r[5] === 'true']);
    expect(rows).toEqual(MOEBEL.map((x) => [x.id, x.seltenheit, x.platz, !!x.start, !!x.quest]));
    expect(sql).toContain(`preis := (array[${MOEBEL_PREISE.join(', ')}])`);
    expect(sql).toContain(`n int := (array[${RAUM_GROESSE.join(', ')}])`);
    expect(sql).toContain(`> ${RAUM_DINGE_MAX} then`);
    for (const l of [BOEDEN, WAENDE]) expect(sql).toContain(`ab int[] := array[${l.map((w) => w.ab).join(', ')}]`);
    expect(sql).toContain(`p_art not in (${GRUESSE.map((g) => `'${g.art}'`).join(', ')})`);
    expect(sql).toContain(`g.tag = heute) >= ${GRUESSE_TAG} then`);
  });

  it('have something to find in every rarity and unique names', () => {
    for (let s = 0; s < 5; s++) expect(MOEBEL.filter((x) => x.seltenheit === s && !x.start && !x.quest).length, String(s)).toBeGreaterThanOrEqual(5);
    expect(new Set(MOEBEL.map((x) => x.name)).size).toBe(MOEBEL.length);
    expect(MOEBEL.filter((x) => moebelPreis(x) !== null).every((x) => x.seltenheit < 4 && !x.quest && !x.start)).toBe(true);
  });

  it('stand in the room without running into each other', () => {
    const dinge: Ding[] = [['m-bett', 0, 0]];
    expect(frei(dinge, ['m-tisch', 0, 1], 4)).toBe(false); // the bed is two tiles long
    expect(frei(dinge, ['m-tisch', 1, 1], 4)).toBe(true);
    expect(frei(dinge, ['m-flickenteppich', 0, 0], 4)).toBe(true); // a rug lies under things
    expect(frei(dinge, ['m-spiegel', 0, -1], 4)).toBe(true);
    expect(frei(dinge, ['m-spiegel', 0, 0], 4)).toBe(false);
    expect(frei(dinge, ['m-spiegel', -1, -1], 4)).toBe(false);
    expect(frei(dinge, ['m-kamin', 3, 3], 4)).toBe(false); // sticks out
    expect(frei(dinge, ['m-vogelhaus', 2, 2], 4)).toBe(false); // belongs outside
    expect(frei(dinge, ['m-bett', 0, 1], 4)).toBe(true); // moving over its own old place
    expect(ersterPlatz(dinge, 'm-tisch', 4)).toEqual(['m-tisch', 1, 0]);
  });

  it('reads a room from the server without trusting it', () => {
    for (let s = 0; s < 5; s++) expect(readInnen(null, s)).toEqual(START_RAUM);
    const roh = { boden: 5, wand: 1, dinge: [['m-klavier', 0, 0], ['m-globus', 1, 1], ['m-globus', 2, 2], ['m-nix', 0, 0], ['m-bett', 1, 0], ['m-tisch', 9, 0], 'x', ['m-hocker', 1.5, 0]] };
    expect(readInnen(roh, 1, ['m-globus'])).toEqual({ boden: 0, wand: 1, dinge: [['m-globus', 1, 1]] });
    expect(readInnen(roh, 4).dinge.map((d) => d[0])).toEqual(['m-klavier', 'm-globus']);
    expect(readAussen(['m-goldbaum', 'm-globus'])).toEqual(['m-goldbaum', null, null, null]);
    expect(readAussen([null, 'm-vogelhaus', 'm-schuppen', 'm-ballon'])).toEqual([null, 'm-vogelhaus', 'm-schuppen', 'm-ballon']);
    expect(readAussen([null, null, 'm-ballon', 'm-schuppen'])).toEqual([null, null, null, null]); // each in its own place
    expect(readAussen(undefined)).toEqual([null, null, null, null]);
  });
});

describe('Trophäen beim Besuch', () => {
  it('counts badges as the server does', () => {
    for (const a of ABZEICHEN) {
      const [, stufen] = sql2.match(new RegExp(`\\('${a.id}', [\\s\\S]*?, array\\[([\\d, ]+)\\]\\)`)) ?? [];
      expect(stufen, a.id).toBe(a.stufen.join(', '));
    }
  });
  it('the collector keeps the badge when two things become one in the smithy', () => {
    const vorher = { ...LEERER_STAND, inventar: ['a', 'b', 'c'], moebel: ['m-korb', 'm-fass'] } as Stand;
    const nachher = { ...vorher, moebel: ['m-globus'], geschmiedet: 1 } as Stand;
    expect(abzeichenWerte(vorher, []).sammler).toBe(5);
    expect(abzeichenWerte(nachher, []).sammler).toBe(5);
  });
});

describe('Haus gestalten', () => {
  it('has the same choices as the server', () => {
    for (const t of AUSSEHEN_TEILE) expect(sql).toContain(`('${t}', array[${AUSSEHEN[t].wahl.map((w) => w.ab).join(', ')}])`);
    expect(AUSSEHEN_TEILE.slice(0, 7)).toEqual(AUSSEHEN_ALT);
    expect(Math.max(...AUSSEHEN_TEILE.flatMap((t) => AUSSEHEN[t].wahl.map((w) => w.ab)))).toBe(HAUS_STUFEN.length - 1);
    for (let p = 0; p < 30; p++) for (let s = 0; s < 5; s++) expect(aussehenGueltig(aussehenAuto(p, s), s)).not.toBeNull();
  });
});

describe('Schmiede', () => {
  const stand = { ...LEERER_STAND, inventar: ['piratenhut', 'entdeckerhut', 'krone', 'nebellaterne', 'phoenixkrone'], moebel: ['m-globus', 'm-sessel', 'm-thron', 'm-nebelglas'], avatar: { kopf: 'piratenhut' } } as Stand;

  it('offers what is owned, but nothing worn, set up, legendary or from a story', () => {
    expect(schmiedbar(stand, ['m-sessel']).map(wareId).sort()).toEqual(['entdeckerhut', 'krone', 'm-globus']);
    expect(ware('m-globus')?.art).toBe('moebel');
    expect(ware('frisur-regenbogenhaar')?.art).toBe('teil');
    expect(ware('gibtsnicht')).toBeUndefined();
  });

  it('knows when nothing new is left', () => {
    expect(schmiedeZiele(stand, 3)).toBeGreaterThan(5);
    expect(schmiedeZiele(stand, 4)).toBe(0);
    // Annexes only count once the server can forge them.
    expect(schmiedeZiele({ ...stand, anbauten: true }, 3)).toBe(schmiedeZiele(stand, 3) + MOEBEL.filter((x) => istAnbau(x) && x.seltenheit === 4).length);
  });
});

describe('Heldenpfad', () => {
  it('gives the same as the server', () => {
    expect(sql).toContain('case when s % 3 = 0 then 0 else least(100, 20 + 5 * s) end');
    expect(sql).toContain(`least(${TALENTE.length * TALENT_MAX}, public.lq_heldenstufe(k.xp) / 4)`);
    expect(sql).toContain(`e.key not in (${TALENTE.map((t) => `'${t.id}'`).join(', ')})`);
    // The numbers the local database gave for level 13 from the start: 460 coins, 4 chests.
    expect(pfadOffen(1, 13)).toMatchObject({ muenzen: 460, truhen: 4 });
    expect(pfadOffen(13, 13)).toEqual({ stufen: [], muenzen: 0, truhen: 0 });
    expect(pfadOffen(0, 2).stufen).toEqual([2]);
  });

  it('counts talent points and adds them to what is worn', () => {
    expect([1, 3, 4, 13, 32, 99].map(talentPunkte)).toEqual([0, 0, 1, 3, 8, 8]);
    expect(Array.from({ length: 99 }, (_, i) => lohn(i + 1)).filter((l) => l.talent)).toHaveLength(8);
    expect(talentSumme({ fleiss: 2, mut: 1 })).toBe(3);
    expect(bonusMit({ kopf: 'krone' }, { fleiss: 2, mut: 1, kraft: 1 })).toEqual({ muenzen: 30, herz: 2, schaden: 2 });
    expect(bonusMit({}, undefined)).toEqual({ muenzen: 0, herz: 0, schaden: 0 });
    expect(oeffnet(12)).toEqual(expect.arrayContaining(['Laden: Episch', 'Turmhaus']));
  });
});

describe('Geschichten', () => {
  const u = (id: string) => ({ art: 'schreiben' as const, id, frage: 'F', loesungen: ['a'] });
  const paket = (stunde: string, titel: string) => ({ stunde, titel, fach: 'Geographie', uebungen: ['1', '2', '3', '4', '5'].map(u) }) as unknown as Paket;
  const pakete = [paket('a', 'Gradnetz'), paket('b', 'Klima')];

  it('are the same chapters on the server, with real rewards', () => {
    const rows = [...sql.matchAll(/^ {2}\('([\w-]+)', (\d+), (\d+), (null|'[\w-]+'), (null|'[\w-]+')\)/gm)].map((r) => [r[1], Number(r[2]), Number(r[3]), r[4].replaceAll("'", ''), r[5].replaceAll("'", '')]);
    expect(rows).toEqual(QUESTS.map((q, i) => [q.id, i + 1, q.ab, q.teil ?? 'null', q.moebel ?? 'null']));
    for (const q of QUESTS) {
      if (q.teil) expect(teil(q.teil), q.id).toMatchObject({ nurTruhe: true, nurLaden: true });
      if (q.moebel) expect(moebel(q.moebel)?.quest, q.id).toBe(true);
    }
    expect(MOEBEL.filter((x) => x.quest).every((x) => QUESTS.some((q) => q.moebel === x.id))).toBe(true);
    expect(QUESTS.map((q) => q.ab)).toEqual([...QUESTS.map((q) => q.ab)].sort((a, b) => a - b));
    expect(LADEN_AB[0]).toBe(1);
  });

  it('name what the exercises are about, and every person wears things that exist', () => {
    for (const q of QUESTS) expect(q.szenen.some((s) => s.vorher.some((z) => z.text.includes('{thema}'))), q.id).toBe(true);
    for (const [id, p] of Object.entries(PERSONEN)) {
      for (const { slot } of SLOTS) if (p.avatar?.[slot]) expect(teil(p.avatar[slot])?.slot, `${id} ${slot}`).toBe(slot);
      if (p.avatar) expect(FRISUREN.some((f) => f.id === p.avatar!.frisur) && MUENDER.some((m) => m.id === p.avatar!.mund), id).toBe(true);
    }
    expect(mitThema('Über „{thema}“ in {fach}', [{ u: u('1'), stunde: 'b' }], (s) => pakete.find((p) => p.stunde === s))).toBe('Über „Klima“ in Geographie');
  });

  it('come one a day, in order, from their level on', () => {
    const l = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`a/${i}`, [2, n]])) as Stand['leitner'];
    const s = { leitner: l, quests: [], questTag: null };
    expect(questLage(s, 1, TAG)).toMatchObject({ art: 'bereit', quest: { id: QUESTS[0].id } });
    expect(questLage({ ...s, quests: [QUESTS[0].id], questTag: TAG }, 9, TAG)).toEqual({ art: 'morgen' });
    expect(questLage({ ...s, quests: [QUESTS[0].id], questTag: '2026-12-22' }, 1, TAG)).toMatchObject({ art: 'stufe', quest: { ab: 2 } });
    expect(questLage({ ...s, leitner: {} }, 1, TAG)).toEqual({ art: 'karten', fehlt: 6 });
    expect(questLage({ ...s, quests: QUESTS.map((q) => q.id) }, 99, TAG)).toEqual({ art: 'fertig' });
  });

  it('ask what the child has met: due ones on the calm way, hard ones on the brave way', () => {
    const l: Stand['leitner'] = { 'a/1': [4, n - 1], 'a/2': [1, n + 1], 'b/1': [3, n], 'b/2': [5, n + 20], 'b/3': [2, n + 2] };
    const frage = (w: Weg, schon: string[] = []) => questAufgaben(pakete, l, null, TAG, w, new Set(schon), 'x').map((x) => `${x.stunde}/${x.u.id}`);
    expect(frage('ruhig').slice(0, 2).sort()).toEqual(['a/1', 'b/1']);
    expect(frage('mutig').slice(0, 2).sort()).toEqual(['a/2', 'b/3']);
    expect(frage('ruhig', ['a/1', 'b/1', 'a/2'])).toEqual(['b/3', 'b/2']);
    expect(questAufgaben(pakete, {}, null, TAG, 'ruhig', new Set(), 'x')).toEqual([]);
  });
});
