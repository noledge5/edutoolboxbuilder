import { describe, expect, it } from 'vitest';
import {
  ABSTAND,
  aktuelleSeite,
  anordnen,
  aufgabeHeranholen,
  begrenze,
  breiteZoom,
  gummi,
  inhaltVon,
  mitGummi,
  schwungSchritt,
  seiteAn,
  sichtbar,
  weicheGrenze,
  zoomeUm,
  zuBildschirm,
  zuWelt,
  zweiFinger,
  zwischen,
  type Kamera,
  type Rand,
} from './geometrie';

const ansicht = { x: 0, y: 0, b: 1180, h: 820 };
const rand: Rand = { oben: 70, unten: 24, seite: 12 };
const nah = (a: number, b: number, d = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(d);

describe('Seite und Bildschirm', () => {
  it('rechnet hin und zurück', () => {
    const k: Kamera = { z: 1.7, x: -40, y: 125 };
    const p = { x: 312.5, y: 980 };
    const w = zuWelt(k, zuBildschirm(k, p));
    nah(w.x, p.x);
    nah(w.y, p.y);
  });

  it('hält beim Zoomen den Punkt unter dem Anker fest', () => {
    const k: Kamera = { z: 1.4, x: 12, y: -300 };
    const anker = { x: 500, y: 400 };
    const vorher = zuWelt(k, anker);
    const z = zoomeUm(k, anker, 3.2);
    expect(z.z).toBe(3.2);
    const nachher = zuWelt(z, anker);
    nah(nachher.x, vorher.x);
    nah(nachher.y, vorher.y);
  });

  it('zwei Finger: Abstand doppelt, Zoom doppelt, der Punkt bleibt zwischen den Fingern', () => {
    const k: Kamera = { z: 1.5, x: 10, y: 20 };
    const m0 = { x: 400, y: 300 };
    const m1 = { x: 450, y: 280 };
    const w0 = zuWelt(k, m0);
    const n = zweiFinger(k, m0, 100, m1, 200, 0.5, 10);
    nah(n.z, 3);
    const w1 = zuWelt(n, m1);
    nah(w1.x, w0.x);
    nah(w1.y, w0.y);
  });

  it('gibt an der Grenze weich nach statt hart zu stoppen', () => {
    expect(weicheGrenze(2, 1, 4)).toBe(2);
    expect(weicheGrenze(8, 1, 4)).toBeGreaterThan(4);
    expect(weicheGrenze(8, 1, 4)).toBeLessThan(5);
    expect(weicheGrenze(0.5, 1, 4)).toBeLessThan(1);
    expect(weicheGrenze(0.5, 1, 4)).toBeGreaterThan(0.8);
  });
});

describe('Breite einpassen und Grenzen', () => {
  it('passt die Seitenbreite mit Rand in die Ansicht', () => {
    const z = breiteZoom(ansicht, rand, 794);
    nah(z * 794 + 2 * rand.seite, ansicht.b);
  });

  it('zentriert schmalen Inhalt waagrecht und hält ihn oben', () => {
    const inhalt = { x: 0, y: 0, b: 794, h: 1123 };
    const k = begrenze({ z: 0.5, x: -999, y: 999 }, inhalt, ansicht, rand);
    nah(k.x, (ansicht.b - 794 * 0.5) / 2);
    expect(k.y).toBe(rand.oben);
  });

  it('zentriert auf Wunsch auch senkrecht (Bühne)', () => {
    const inhalt = { x: 0, y: 0, b: 794, h: 560 };
    const k = begrenze({ z: 1, x: 0, y: 0 }, inhalt, ansicht, rand, true);
    nah(k.y, rand.oben + (ansicht.h - rand.oben - rand.unten - 560) / 2);
  });

  it('lässt großen Inhalt nicht aus der Ansicht laufen', () => {
    const inhalt = { x: 0, y: 0, b: 794, h: 5000 };
    const z = 2;
    const oben = begrenze({ z, x: 500, y: 500 }, inhalt, ansicht, rand);
    expect(oben.x).toBe(rand.seite);
    expect(oben.y).toBe(rand.oben);
    const unten = begrenze({ z, x: -9999, y: -99999 }, inhalt, ansicht, rand);
    nah(unten.x + 794 * z, ansicht.b - rand.seite);
    nah(unten.y + 5000 * z, ansicht.h - rand.unten);
  });

  it('dehnt sich am Ende wie ein Gummi: nachgiebig, aber nie so weit wie der Finger', () => {
    expect(gummi(0, 800)).toBe(0);
    expect(gummi(100, 800)).toBeGreaterThan(0);
    expect(gummi(100, 800)).toBeLessThan(100);
    expect(gummi(-100, 800)).toBeLessThan(0);
    const inhalt = { x: 0, y: 0, b: 794, h: 5000 };
    const k = mitGummi({ z: 1, x: 191, y: 300 }, inhalt, ansicht, rand);
    expect(k.y).toBeGreaterThan(rand.oben);
    expect(k.y).toBeLessThan(300);
  });

  it('bremst einen Wisch ab, bis er steht', () => {
    let k: Kamera = { z: 1, x: 0, y: 0 };
    let v = { x: 0, y: -2 };
    for (let i = 0; i < 400; i++) ({ k, v } = schwungSchritt(k, v, 8));
    expect(Math.abs(v.y)).toBeLessThan(0.01);
    // total travel of a flick at 2 px/ms: v / -ln(0.998) ≈ 999 px
    nah(k.y, -2 / -Math.log(0.998), 15);
  });
});

describe('Aufgabe heranholen', () => {
  it('füllt die Breite mit Rand und zentriert eine kurze Aufgabe', () => {
    const aufgabe = { x: 76, y: 400, b: 673, h: 120 };
    const k = aufgabeHeranholen(aufgabe, ansicht, rand, 16, 8);
    const r = { x: aufgabe.x * k.z + k.x, y: aufgabe.y * k.z + k.y, b: aufgabe.b * k.z, h: aufgabe.h * k.z };
    nah(r.x, 16);
    nah(r.x + r.b, ansicht.b - 16);
    const mitte = rand.oben + (ansicht.h - rand.oben - rand.unten) / 2;
    nah(r.y + r.h / 2, mitte);
  });

  it('setzt eine lange Aufgabe oben an', () => {
    const aufgabe = { x: 76, y: 400, b: 673, h: 900 };
    const k = aufgabeHeranholen(aufgabe, ansicht, rand, 16, 8);
    nah(aufgabe.y * k.z + k.y, rand.oben + 16);
  });

  it('zoomt nicht über die Grenze', () => {
    const k = aufgabeHeranholen({ x: 0, y: 0, b: 50, h: 20 }, ansicht, rand, 16, 5);
    expect(k.z).toBe(5);
  });
});

describe('Seiten anordnen', () => {
  const seiten = [
    { id: 'a', b: 794, h: 1123 },
    { id: 'b', b: 794, h: 1123 },
    { id: 't', b: 794, h: 560 },
  ];

  it('legt die Reihe untereinander mit Abstand', () => {
    const l = anordnen(seiten, 'reihe', 'a');
    expect(l.map((x) => x.r.y)).toEqual([0, 1123 + ABSTAND, 2 * (1123 + ABSTAND)]);
    expect(inhaltVon(l)).toEqual({ x: 0, y: 0, b: 794, h: 2 * (1123 + ABSTAND) + 560 });
  });

  it('zeigt auf der Bühne nur die aktuelle Seite', () => {
    const l = anordnen(seiten, 'buehne', 't');
    expect(l).toEqual([{ id: 't', r: { x: 0, y: 0, b: 794, h: 560 } }]);
    expect(anordnen(seiten, 'buehne', 'fehlt')[0].id).toBe('a');
  });

  it('findet die Seite unter einem Punkt, nicht im Zwischenraum', () => {
    const l = anordnen(seiten, 'reihe', 'a');
    expect(seiteAn(l, { x: 10, y: 1200 })?.id).toBe('b');
    expect(seiteAn(l, { x: 10, y: 1123 + ABSTAND / 2 })).toBeNull();
  });

  it('zeichnet die sichtbaren Seiten und je einen Nachbarn', () => {
    const viele = Array.from({ length: 8 }, (_, i) => ({ id: String(i), b: 794, h: 1123 }));
    const l = anordnen(viele, 'reihe', '0');
    const z = 1.4;
    // view on page 4
    const k = { z, x: 0, y: -l[4].r.y * z + 10 };
    expect(sichtbar(l, k, ansicht)).toEqual([3, 4, 5]);
    expect(aktuelleSeite(l, k, ansicht)).toBe(4);
  });
});

describe('Kamerafahrt', () => {
  it('beginnt und endet genau an den Kameras', () => {
    const a = { z: 1, x: 0, y: 0 };
    const b = { z: 4, x: -900, y: -1200 };
    expect(zwischen(a, b, 0, ansicht)).toEqual(a);
    expect(zwischen(a, b, 1, ansicht)).toEqual(b);
    const m = zwischen(a, b, 0.5, ansicht);
    nah(m.z, 2);
  });
});
