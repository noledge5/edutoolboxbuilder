import { describe, expect, it } from 'vitest';
import { aendern, anwenden, LEER, merken, rueckgaengig, TIEFE, umkehren, wegnehmen, wiederholen, type Aktion } from './verlauf';
import type { Strich, Tinte } from './tinte';

const s = (id: string): Strich => ({ id, art: 'stift', farbe: 'schwarz', breite: 2, punkte: [0, 0, 0.5], druck: false });

describe('Rückgängig und Wiederholen', () => {
  it('nimmt einen neuen Strich zurück und bringt ihn wieder', () => {
    const a: Aktion = { art: 'dazu', seite: 'p', striche: [s('1')] };
    let t: Tinte = anwenden({}, a);
    let v = merken(LEER, a);
    const r = rueckgaengig(v, t)!;
    expect(r.t.p).toEqual([]);
    expect(r.a).toBe(a);
    const w = wiederholen(r.v, r.t)!;
    expect(w.t.p.map((x) => x.id)).toEqual(['1']);
    t = w.t;
    v = w.v;
    expect(v.vor).toEqual([]);
    expect(t.p).toHaveLength(1);
  });

  it('stellt Radiertes an seinem alten Platz wieder her', () => {
    const t: Tinte = { p: [s('a'), s('b'), s('c'), s('d')] };
    const a = wegnehmen(t, 'p', new Set(['b', 'd']))!;
    const nach = anwenden(t, a);
    expect(nach.p.map((x) => x.id)).toEqual(['a', 'c']);
    expect(umkehren(nach, a).p.map((x) => x.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(wegnehmen(t, 'p', new Set(['x']))).toBeNull();
  });

  it('vergisst Wiederholbares nach einer neuen Aktion', () => {
    const a: Aktion = { art: 'dazu', seite: 'p', striche: [s('1')] };
    const b: Aktion = { art: 'dazu', seite: 'p', striche: [s('2')] };
    const t = anwenden({}, a);
    const r = rueckgaengig(merken(LEER, a), t)!;
    const v = merken(r.v, b);
    expect(v.vor).toEqual([]);
    expect(wiederholen(v, r.t)).toBeNull();
  });

  it('hat nichts zurückzunehmen, wenn nichts geschah', () => {
    expect(rueckgaengig(LEER, {})).toBeNull();
    expect(wiederholen(LEER, {})).toBeNull();
  });

  it('merkt sich höchstens TIEFE Schritte', () => {
    let v = LEER;
    for (let i = 0; i < TIEFE + 20; i++) v = merken(v, { art: 'dazu', seite: 'p', striche: [s(String(i))] });
    expect(v.zurueck).toHaveLength(TIEFE);
    expect((v.zurueck[0] as { striche: Strich[] }).striche[0].id).toBe('20');
  });

  it('nimmt Verschieben, Skalieren und Umfärben (Lasso) als einen Schritt zurück und bringt es wieder', () => {
    const t: Tinte = { p: [s('a'), s('b'), s('c')], q: [s('x')] };
    const neu = [{ ...t.p[0], punkte: [10, 10, 0.5] }, { ...t.p[2], farbe: 'rot', breite: 4 }];
    const a = aendern(t, 'p', neu)!;
    expect(a.art).toBe('aendern');
    const n = anwenden(t, a);
    expect(n.p.map((x) => [x.id, x.punkte[0], x.farbe])).toEqual([
      ['a', 10, 'schwarz'],
      ['b', 0, 'schwarz'],
      ['c', 0, 'rot'],
    ]);
    expect(n.q).toBe(t.q);
    const r = rueckgaengig(merken(LEER, a), n)!;
    expect(r.t.p).toEqual(t.p);
    expect(r.a).toBe(a);
    const w = wiederholen(r.v, r.t)!;
    expect(w.t.p[2].breite).toBe(4);
    // nothing changed, or strokes that are not there: no step
    expect(aendern(t, 'p', [t.p[0]])).toBeNull();
    expect(aendern(t, 'p', [s('fremd')])).toBeNull();
  });

  it('arbeitet über Seiten hinweg und berührt andere Seiten nicht', () => {
    const t: Tinte = { p: [s('a')], q: [s('b')] };
    const a: Aktion = { art: 'dazu', seite: 'q', striche: [s('c')] };
    const n = anwenden(t, a);
    expect(n.p).toBe(t.p);
    expect(umkehren(n, a).q.map((x) => x.id)).toEqual(['b']);
  });
});
