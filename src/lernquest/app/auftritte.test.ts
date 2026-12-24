import { describe, expect, it } from 'vitest';
import { istAnbau, MOEBEL } from '../moebel';
import { frisurTeil, FRISUREN, TEILE } from '../teile';
import { aufBoden, auftrittVon, eigenBilder, stoffart, stoffartVon, wegBilder, type Stoffart } from './auftritte';

const ALLE: Stoffart[] = ['stoff', 'metall', 'holz', 'magie', 'tier', 'bild', 'haar', 'augen', 'moebel', 'teppich', 'wand', 'bau', 'muenzen'];

describe('how things come out of the chest', () => {
  it('knows what every part is made of', () => {
    const nach: Record<string, string[]> = {};
    for (const t of TEILE) (nach[stoffart(t)] ??= []).push(t.id);
    expect(Object.keys(nach).sort()).toEqual(['augen', 'bild', 'holz', 'magie', 'metall', 'stoff', 'tier']);
    // Tools are never cloth, clothes and hats never wood.
    expect(TEILE.filter((t) => t.slot === 'werkzeug' && stoffart(t) === 'stoff').map((t) => t.id)).toEqual([]);
    expect(TEILE.filter((t) => t.slot !== 'werkzeug' && stoffart(t) === 'holz').map((t) => t.id)).toEqual([]);
    for (const f of FRISUREN) expect(stoffart(frisurTeil(f)), f.id).toBe('haar');
    for (const m of MOEBEL) expect(['moebel', 'teppich', 'wand'], m.id).toContain(stoffartVon({ moebel: m.id }).replace('bau', istAnbau(m) ? 'moebel' : '?'));
    expect(stoffartVon({})).toBe('muenzen');
    // Made after this app was loaded: comes as a present, not as coins.
    expect(stoffartVon({ moebel: 'm-gibtesnicht' })).toBe('moebel');
    expect(stoffartVon({ teil: 'e0123456789' })).toBe('stoff');
  });

  it.each(ALLE)('%s: starts in the chest, ends at rest in its place, in order', (s) => {
    const a = auftrittVon(s);
    for (const punkte of [a.weg, a.eigen]) {
      expect(punkte[0].t).toBe(0);
      expect(punkte[punkte.length - 1].t).toBe(1);
      for (let i = 1; i < punkte.length; i++) expect(punkte[i].t).toBeGreaterThan(punkte[i - 1].t);
    }
    expect(a.weg[a.weg.length - 1]).toMatchObject({ x: 0, y: 0, s: 1 });
    const ende = a.eigen[a.eigen.length - 1];
    expect([ende.dreh ?? 0, ende.sx ?? 1, ende.sy ?? 1]).toEqual([0, 1, 1]);
    // Coins come by themselves (teilchen.ts); only their heap grows in its place.
    if (s !== 'muenzen') expect(a.weg[0].s).toBeLessThan(0.7);
    else expect(a.weg[0].o).toBe(0);
    for (const t of a.treffer) expect(t.t).toBeGreaterThan(0);
    // The name comes while it still moves, but not before one can see what it is.
    expect(a.name).toBeGreaterThan(0.4);
    expect(a.name).toBeLessThan(0.8);
    // What ends on the floor passes in front of the chest, the rest never does.
    expect(!!a.weg[a.weg.length - 1].vorn).toBe(aufBoden(s));
    // Long enough to be seen, short enough for the tenth chest.
    expect(a.dauer).toBeGreaterThanOrEqual(1000);
    expect(a.dauer).toBeLessThanOrEqual(2200);
  });

  it('annexes grow out of the floor', () => {
    expect(MOEBEL.filter((m) => stoffartVon({ moebel: m.id }) === 'bau').map((m) => m.id)).toEqual(MOEBEL.filter(istAnbau).map((m) => m.id));
  });

  it.each(ALLE)('%s: stretching keeps the volume roughly, so nothing looks blown up', (s) => {
    for (const p of auftrittVon(s).eigen) {
      const flaeche = (p.sx ?? 1) * (p.sy ?? 1);
      if (s !== 'teppich' && s !== 'muenzen') expect(flaeche, `${s} ${p.t}`).toBeGreaterThan(0.55);
      expect(flaeche, `${s} ${p.t}`).toBeLessThan(1.15);
    }
  });

  it('moves only by transform, opacity and order', () => {
    for (const s of ALLE) {
      const a = auftrittVon(s);
      for (const k of [...wegBilder(a, 2), ...eigenBilder(a)]) expect(Object.keys(k).every((x) => ['offset', 'transform', 'opacity', 'zIndex', 'easing'].includes(x)), s).toBe(true);
    }
    expect(wegBilder(auftrittVon('stoff'), 2)[0].transform).toBe('translate(0px, 320px) scale(0.2)');
  });
});
