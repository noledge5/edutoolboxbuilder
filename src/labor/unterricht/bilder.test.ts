import { describe, expect, it } from 'vitest';
import { anzahlBilder, bildAendern, bildDateien, bildDazu, bildEbene, bildEinfangen, bilderLesen, bilderOhne, bildWeg, drehungEinrasten, drehungNormal, einrasten, MAX_BILDER, MIN_KANTE, platzFuerBild, schnittVerhaeltnis, schnittZiehen, sichtSchnitt, skaliert, umriss, versetzt, zugeschnitten, type Bild, type Bilder } from './bilder';
import { istBild, verkleinertMass, zielTyp } from './bildverkleinern';

const bild = (id: string, x = 100, y = 200): Bild => ({ id, x, y, b: 300, h: 200, drehung: 0, datei: 'd-' + id });

describe('Bilder', () => {
  it('legt Bilder an, ändert und nimmt sie weg, ohne das Alte anzufassen', () => {
    const a: Bilder = {};
    const b = bildDazu(a, 'blatt-0', bild('b1'));
    expect(a).toEqual({});
    expect(b['blatt-0']).toHaveLength(1);
    expect(bildDazu(b, 'blatt-0', bild('b1'))).toBe(b);
    const c = bildAendern(b, 'blatt-0', 'b1', { x: 50, drehung: 450 });
    expect(c['blatt-0'][0]).toMatchObject({ x: 50, y: 200, drehung: 90 });
    expect(b['blatt-0'][0].x).toBe(100);
    // unchanged or unknown: the same object
    expect(bildAendern(c, 'blatt-0', 'b1', { x: 50 })).toBe(c);
    expect(bildAendern(c, 'blatt-0', 'x', { x: 1 })).toBe(c);
    expect(bildAendern(c, 'blatt-1', 'b1', { x: 1 })).toBe(c);
    expect(bildWeg(c, 'blatt-0', 'b1')).toEqual({});
    expect(bildWeg(c, 'blatt-0', 'x')).toBe(c);
  });

  it('zählt, hört bei einer vollen Seite auf und kennt die Dateien', () => {
    let t: Bilder = {};
    for (let i = 0; i < MAX_BILDER + 3; i++) t = bildDazu(t, 's', bild('b' + i));
    expect(t.s).toHaveLength(MAX_BILDER);
    t = bildDazu(t, 'u', { ...bild('k'), datei: 'd-b1' });
    expect(anzahlBilder(t)).toBe(MAX_BILDER + 1);
    expect(bildDateien(t).size).toBe(MAX_BILDER);
  });

  it('liest Gespeichertes nachsichtig', () => {
    const t = bilderLesen({
      'blatt-0': [bild('a'), { ...bild('a'), x: 9 }, { ...bild('b'), drehung: -90 }, { ...bild('c'), b: 0 }, { ...bild('d'), datei: '' }, { ...bild('e'), drehung: 'schief' }, 'kaputt', { ...bild('f'), y: null }],
      'blatt-1': 'nein',
      'blatt-2': [],
    });
    expect(Object.keys(t)).toEqual(['blatt-0']);
    expect(t['blatt-0'].map((b) => b.id)).toEqual(['a', 'b', 'e']);
    expect(t['blatt-0'][0].x).toBe(100);
    expect(t['blatt-0'][1].drehung).toBe(270);
    expect(t['blatt-0'][2].drehung).toBe(0);
    expect(bilderLesen(null)).toEqual({});
  });

  it('lässt die Bilder einer entfernten Seite gehen', () => {
    const t = { 'foto-a': [bild('x')], 'pdf-b-1': [bild('y')], 'blatt-0': [bild('z')] };
    expect(bilderOhne(t, 'foto-a')).toEqual({ 'pdf-b-1': [bild('y')], 'blatt-0': [bild('z')] });
  });

  it('rastet beim Drehen bei 0, 90, 180 und 270 Grad ein', () => {
    expect(drehungEinrasten(5)).toBe(0);
    expect(drehungEinrasten(-4)).toBe(0);
    expect(drehungEinrasten(354.5)).toBe(0);
    expect(drehungEinrasten(84.5)).toBe(90);
    expect(drehungEinrasten(183)).toBe(180);
    expect(drehungEinrasten(275.9)).toBe(270);
    expect(drehungEinrasten(7)).toBe(7);
    expect(drehungEinrasten(45.26)).toBe(45.3);
    expect(drehungNormal(-30)).toBe(330);
    expect(drehungNormal(NaN)).toBe(0);
  });

  it('setzt ein neues Bild mittig in den sichtbaren Teil der Seite, höchstens 60 % breit', () => {
    const seite = { b: 794, h: 1123 };
    // a photo, landscape: 60 % of the page
    const p = platzFuerBild(4032, 3024, seite, { x: 0, y: 300, b: 794, h: 500 });
    expect(p.b).toBeCloseTo(794 * 0.6, 0);
    expect(p.h / p.b).toBeCloseTo(3024 / 4032, 2);
    expect(p.x + p.b / 2).toBeCloseTo(397, 0);
    expect(p.y + p.h / 2).toBeCloseTo(550, 0);
    // a tall picture in a low view: the view's height decides
    const q = platzFuerBild(1000, 3000, seite, { x: 0, y: 0, b: 794, h: 400 });
    expect(q.h).toBeLessThanOrEqual(400);
    expect(q.y).toBeGreaterThanOrEqual(0);
    // small pictures keep their size, tiny ones grow a little
    expect(platzFuerBild(200, 100, seite, null)).toMatchObject({ b: 200, h: 100 });
    expect(platzFuerBild(40, 20, seite, null).b).toBe(160);
    // no view: the middle of the page
    const r = platzFuerBild(2000, 2000, seite, null);
    expect(r.x + r.b / 2).toBeCloseTo(397, 0);
    expect(r.y + r.h / 2).toBeCloseTo(561.5, 0);
    // a photo page's prefix never takes another photo page whose id begins the same
    expect(Object.keys(bilderOhne({ 'foto-a': [bild('x')], 'foto-ab': [bild('y')], 'pdf-a-0': [bild('z')] }, 'foto-a-'))).toEqual(['foto-ab', 'pdf-a-0']);
    expect(Object.keys(bilderOhne({ 'pdf-a-0': [bild('x')], 'pdf-ab-0': [bild('y')] }, 'pdf-a-'))).toEqual(['pdf-ab-0']);
    // a thin strip: the 60 % win over the shortest edge, it never gets wider than the page
    const d = platzFuerBild(10000, 10, seite, null);
    expect(d.b).toBeCloseTo(794 * 0.6, 0);
    expect(d.h).toBeLessThan(MIN_KANTE);
    const e = platzFuerBild(10, 10000, seite, null);
    expect(e.h).toBeLessThanOrEqual(1123 * 0.85 + 0.1);
    expect(e.b).toBeLessThan(MIN_KANTE);
    // a picture still too small for MIN_KANTE grows to it
    expect(Math.min(platzFuerBild(30, 10, seite, null).h, 999)).toBeGreaterThanOrEqual(MIN_KANTE);
  });

  it('bleibt wenigstens zum Teil auf der Seite', () => {
    const b = { ...bild('a'), x: -5000, y: 9000 };
    const e = bildEinfangen(b, 794, 1123);
    expect(e.x + e.b).toBeCloseTo(40);
    expect(e.y).toBeCloseTo(1123 - 40);
    const drin = bild('a');
    expect(bildEinfangen(drin, 794, 1123)).toBe(drin);
    // turned upright, the box around it counts
    const u = umriss({ ...bild('a'), drehung: 90 });
    expect(u.b).toBeCloseTo(200);
    expect(u.h).toBeCloseTo(300);
    const k = versetzt(bild('a'), 'b', 794, 1123);
    expect(k).toMatchObject({ id: 'b', x: 124, y: 224, datei: 'd-a' });
  });

  it('skaliert an einer Ecke mit festem Gegenüber und gleichem Seitenverhältnis', () => {
    const b = bild('a');
    // the bottom right corner dragged outwards: the top left stays
    const s = skaliert(b, 1, 1, { x: 550, y: 500 }, 3000);
    expect(s.x).toBeCloseTo(100);
    expect(s.y).toBeCloseTo(200);
    expect(s.b / s.h).toBeCloseTo(1.5);
    expect(s.b).toBeGreaterThan(400);
    // the top left corner: the bottom right stays
    const t = skaliert(b, -1, -1, { x: 250, y: 300 }, 3000);
    expect(t.x + t.b).toBeCloseTo(400);
    expect(t.y + t.h).toBeCloseTo(400);
    // never too small, never too large
    expect(Math.min(skaliert(b, 1, 1, { x: 0, y: 0 }, 3000).h, 999)).toBeCloseTo(MIN_KANTE);
    expect(skaliert(b, 1, 1, { x: 99999, y: 99999 }, 900).b).toBeCloseTo(900);
    // turned by 90°: the opposite corner stays where it is on the page
    const g = { ...b, drehung: 90 };
    const og = { x: 250 + 100, y: 300 - 150 };
    const sg = skaliert(g, 1, 1, { x: 100, y: 600 }, 3000);
    const w = Math.PI / 2;
    const mx = sg.x + sg.b / 2;
    const my = sg.y + sg.h / 2;
    const ox = mx + (-sg.b / 2) * Math.cos(w) - (-sg.h / 2) * Math.sin(w);
    const oy = my + (-sg.b / 2) * Math.sin(w) + (-sg.h / 2) * Math.cos(w);
    expect(ox).toBeCloseTo(og.x);
    expect(oy).toBeCloseTo(og.y);
  });
});

describe('Bilder verkleinern', () => {
  it('höchstens 2048 Pixel an der langen Seite, nie größer', () => {
    expect(verkleinertMass(4032, 3024)).toEqual({ b: 2048, h: 1536 });
    expect(verkleinertMass(3024, 4032)).toEqual({ b: 1536, h: 2048 });
    expect(verkleinertMass(800, 600)).toEqual({ b: 800, h: 600 });
  });

  it('PNG für PNG und GIF, sonst JPEG', () => {
    expect(zielTyp('image/png')).toBe('image/png');
    expect(zielTyp('image/gif')).toBe('image/png');
    expect(zielTyp('image/jpeg')).toBe('image/jpeg');
    expect(zielTyp('image/heic')).toBe('image/jpeg');
    expect(zielTyp('')).toBe('image/jpeg');
  });

  it('erkennt Bilder am Typ oder am Namen', () => {
    expect(istBild({ type: 'image/png', name: 'a.png' })).toBe(true);
    expect(istBild({ type: 'application/pdf', name: 'a.pdf' })).toBe(false);
    expect(istBild({ type: '', name: 'IMG_0001.HEIC' })).toBe(true);
    expect(istBild({ type: '', name: 'notiz.txt' })).toBe(false);
  });
});

describe('Bildtools (Etappe 8)', () => {
  const nah = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.11);

  it('liest Zuschnitt, Spiegeln, Deckkraft und Rahmen nachsichtig und lässt Unsinn weg', () => {
    const t = bilderLesen({
      s: [
        { ...bild('a'), zuschnitt: { x: 0.1, y: 0.2, b: 0.5, h: 0.5 }, spiegelH: true, spiegelV: 'ja', deckkraft: 0.5, rahmen: 'kreis' },
        { ...bild('b'), zuschnitt: { x: 0, y: 0, b: 1, h: 1 }, deckkraft: 0.01, rahmen: 'gold' },
        { ...bild('c'), zuschnitt: { x: -1, y: 0.5, b: 9, h: 'x' }, deckkraft: 1 },
      ],
    });
    expect(t.s[0]).toMatchObject({ zuschnitt: { x: 0.1, y: 0.2, b: 0.5, h: 0.5 }, spiegelH: true, deckkraft: 0.5, rahmen: 'kreis' });
    expect(t.s[0].spiegelV).toBeUndefined();
    // the whole picture is no cut; opacity at least 0.1; an unknown frame goes
    expect(t.s[1].zuschnitt).toBeUndefined();
    expect(t.s[1].deckkraft).toBe(0.1);
    expect(t.s[1].rahmen).toBeUndefined();
    expect(t.s[2]).toEqual(bild('c'));
  });

  it('ändert neue Felder, nimmt sie mit undefined wieder weg und erkennt Gleiches', () => {
    let t: Bilder = { s: [bild('a')] };
    const t1 = bildAendern(t, 's', 'a', { spiegelH: true, deckkraft: 0.4, rahmen: 'linie' });
    expect(t1.s[0]).toMatchObject({ spiegelH: true, deckkraft: 0.4, rahmen: 'linie' });
    expect(bildAendern(t1, 's', 'a', { deckkraft: 0.4 })).toBe(t1);
    const t2 = bildAendern(t1, 's', 'a', { spiegelH: false, deckkraft: 1, rahmen: undefined });
    expect(t2.s[0]).toEqual(bild('a'));
    t = bildAendern(t, 's', 'a', { zuschnitt: { x: 0, y: 0, b: 1, h: 1 } });
    expect(t.s[0]).toEqual(bild('a'));
    expect(bildAendern(t2, 's', 'a', { datei: 'neu' }).s[0].datei).toBe('neu');
  });

  it('legt Bilder nach vorn und nach hinten', () => {
    const t: Bilder = { s: [bild('a'), bild('b'), bild('c')] };
    expect(bildEbene(t, 's', 'a', 'vorn').s.map((b) => b.id)).toEqual(['b', 'c', 'a']);
    expect(bildEbene(t, 's', 'c', 'hinten').s.map((b) => b.id)).toEqual(['c', 'a', 'b']);
    expect(bildEbene(t, 's', 'c', 'vorn')).toBe(t);
    expect(bildEbene(t, 's', 'x', 'vorn')).toBe(t);
  });

  it('schneidet zu: die Box geht dorthin, wo der Teil liegt, und zurück zum ganzen Bild', () => {
    const b = bild('a', 100, 200); // 300 × 200
    const z = zugeschnitten(b, { x: 0.5, y: 0, b: 0.5, h: 0.5 });
    expect(z).toMatchObject({ x: 250, y: 200, b: 150, h: 100, zuschnitt: { x: 0.5, y: 0, b: 0.5, h: 0.5 } });
    // the whole picture again from the cut one
    const g = zugeschnitten(z, { x: 0, y: 0, b: 1, h: 1 });
    expect(g).toEqual(b);
  });

  it('schneidet gedrehte und gespiegelte Bilder richtig zu', () => {
    const b: Bild = { ...bild('a', 100, 200), drehung: 90 };
    // the right half as the eye sees it: turned by 90°, the picture's right lies below its middle
    const z = zugeschnitten(b, { x: 0.5, y: 0, b: 0.5, h: 1 });
    nah(z.x + z.b / 2, 250);
    nah(z.y + z.h / 2, 300 + 75);
    expect(z.b).toBe(150);
    // mirrored: what the eye sees on the right is the picture's left
    const s: Bild = { ...bild('s'), spiegelH: true };
    expect(zugeschnitten(s, { x: 0.5, y: 0, b: 0.5, h: 1 }).zuschnitt).toEqual({ x: 0, y: 0, b: 0.5, h: 1 });
    expect(sichtSchnitt(s, { x: 0, y: 0, b: 0.5, h: 1 })).toEqual({ x: 0.5, y: 0, b: 0.5, h: 1 });
  });

  it('hält ein Seitenverhältnis und zieht an Ecken, Kanten und in der Mitte', () => {
    // whole picture 400 × 200 page units, square wanted: 200 × 200 in the middle
    const q = schnittVerhaeltnis({ x: 0, y: 0, b: 1, h: 1 }, 1, 400, 200);
    expect(q).toEqual({ x: 0.25, y: 0, b: 0.5, h: 1 });
    const min = { b: 0.1, h: 0.1 };
    const d = { x: 0.2, y: 0.2, b: 0.5, h: 0.5 };
    const e = schnittZiehen(d, [1, 0], 0.1, 0.3, min, null, 400, 200);
    [e.x, e.y, e.h].forEach((v, i) => nah(v, [0.2, 0.2, 0.5][i]));
    nah(e.b, 0.6);
    nah(schnittZiehen(d, 'mitte', 0.5, -0.5, min, null, 400, 200).x, 0.5);
    expect(schnittZiehen(d, 'mitte', 0.5, -0.5, min, null, 400, 200).y).toBe(0);
    // never smaller than the least, never outside
    const k = schnittZiehen(d, [-1, -1], 0.9, 0.9, min, null, 400, 200);
    nah(k.b, 0.1);
    nah(k.h, 0.1);
    const g = schnittZiehen(d, [1, 1], 5, 5, min, null, 400, 200);
    nah(g.b, 0.8);
    nah(g.h, 0.8);
    // a corner with an aspect of 2 (page units): width : height stays 2
    const r = schnittZiehen({ x: 0, y: 0, b: 0.5, h: 0.5 }, [1, 1], 0.2, 0, min, 2, 400, 200);
    nah((r.b * 400) / (r.h * 200), 2);
    expect(r.x).toBe(0);
    expect(r.y).toBe(0);
  });

  it('rastet beim Verschieben an Seitenmitte, Rand und anderen Bildern ein', () => {
    const f = einrasten({ x: 297, y: 50, b: 200, h: 100 }, [], 794, 1123, 6);
    expect(f.dx).toBeCloseTo(0);
    const m = einrasten({ x: 294, y: 50, b: 200, h: 100 }, [], 794, 1123, 6);
    expect(m.dx).toBe(3); // the middle 394 to the page's middle 397
    expect(m.x).toEqual([397]);
    expect(m.dy).toBe(0);
    const a = einrasten({ x: 10, y: 403, b: 100, h: 50 }, [{ x: 300, y: 400, b: 100, h: 100 }], 794, 1123, 6);
    expect(a.dy).toBe(-3);
    expect(a.y).toContain(400);
    expect(einrasten({ x: 100, y: 100, b: 100, h: 100 }, [], 794, 1123, 6)).toEqual({ dx: 0, dy: 0, x: [], y: [] });
  });
});
