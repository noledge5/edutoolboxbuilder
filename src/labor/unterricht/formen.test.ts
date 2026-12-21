import { describe, expect, it } from 'vitest';
import { formErkennen, formPunkte, pfeilSpitzen, type Form } from './formen';

/** A seeded random number in (-0.5, 0.5). */
function zufall(samen: number) {
  let z = samen;
  return () => {
    z = (z * 16807) % 2147483647;
    return (z - 1) / 2147483646 - 0.5;
  };
}

/** A hand-drawn line through the given points: a little wobble, a pressure, a point every 3 units. */
function hand(ecken: [number, number][], wackeln = 1.2, samen = 3): number[] {
  const r = zufall(samen);
  const out: number[] = [];
  for (let i = 0; i + 1 < ecken.length; i++) {
    const [ax, ay] = ecken[i];
    const [bx, by] = ecken[i + 1];
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 3));
    for (let k = i ? 1 : 0; k <= n; k++) out.push(ax + ((bx - ax) * k) / n + r() * wackeln, ay + ((by - ay) * k) / n + r() * wackeln, 0.5);
  }
  return out;
}

const kreis = (cx: number, cy: number, rx: number, ry: number, von = -Math.PI / 2, umlauf = 1.04, n = 60): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = von + (i / n) * Math.PI * 2 * umlauf;
    return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry] as [number, number];
  });

/**
 * A circle as a hand draws it: the radius swells and shrinks slowly (an egg, a dent), it starts anywhere, goes round
 * past its start or stops short, and the pen drifts inwards or outwards on the way.
 */
function handKreis(cx: number, cy: number, r: number, o: { umlauf?: number; von?: number; beule?: number; drift?: number; samen?: number; quer?: number; schraeg?: number; gegen?: boolean } = {}): [number, number][] {
  const { umlauf = 1.12, von = -2.2, beule = 0.08, drift = 0.06, samen = 7, quer = 1, schraeg = 0, gegen = false } = o;
  const z = zufall(samen);
  const p1 = z() * 6;
  const p2 = z() * 6;
  const n = 90;
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = i / n;
    const t = von + (gegen ? -1 : 1) * f * Math.PI * 2 * umlauf;
    const rr = r * (1 + beule * Math.sin(2 * t + p1) + (beule / 2) * Math.sin(3 * t + p2) + drift * (f - 0.5));
    const x = Math.cos(t) * rr * quer;
    const y = Math.sin(t) * rr;
    return [cx + x * Math.cos(schraeg) - y * Math.sin(schraeg), cy + x * Math.sin(schraeg) + y * Math.cos(schraeg)] as [number, number];
  });
}

/** A polygon as a hand draws it: corners rounded off, the end overshooting past the start. */
function handEcken(ecken: [number, number][], rund = 0.12, ueber = 0.15): [number, number][] {
  const out: [number, number][] = [];
  const n = ecken.length;
  for (let i = 0; i < n; i++) {
    const a = ecken[i];
    const b = ecken[(i + 1) % n];
    const c = ecken[(i + 2) % n];
    // along a–b up to the rounding, then a short arc towards b–c
    out.push([a[0] + (b[0] - a[0]) * rund, a[1] + (b[1] - a[1]) * rund]);
    out.push([b[0] - (b[0] - a[0]) * rund, b[1] - (b[1] - a[1]) * rund]);
    out.push([b[0] + ((a[0] - b[0]) * rund) / 3 + ((c[0] - b[0]) * rund) / 3, b[1] + ((a[1] - b[1]) * rund) / 3 + ((c[1] - b[1]) * rund) / 3]);
  }
  const a = ecken[0];
  const b = ecken[1];
  out.push([a[0] + (b[0] - a[0]) * (rund + ueber), a[1] + (b[1] - a[1]) * (rund + ueber)]);
  return out;
}

const art = (pts: number[]) => formErkennen(pts)?.art ?? null;

describe('Formen erkennen (Stift halten)', () => {
  it('macht einen fast geraden Strich zur Linie von Anfang bis Ende', () => {
    const f = formErkennen(hand([[100, 100], [180, 130], [300, 162]], 2));
    expect(f?.art).toBe('linie');
    const l = f as Extract<Form, { art: 'linie' }>;
    expect(l.x0).toBeCloseTo(100, -1);
    expect(l.y1).toBeCloseTo(162, -1);
  });

  it('macht eine fast waagerechte oder senkrechte Linie genau waagerecht oder senkrecht', () => {
    const w = formErkennen(hand([[100, 100], [300, 106]], 1)) as Extract<Form, { art: 'linie' }>;
    expect(w.y1).toBe(w.y0);
    const s = formErkennen(hand([[100, 100], [104, 260]], 1)) as Extract<Form, { art: 'linie' }>;
    expect(s.x1).toBe(s.x0);
    // a clear slope stays
    const q = formErkennen(hand([[100, 100], [300, 160]], 1)) as Extract<Form, { art: 'linie' }>;
    expect(q.y1 - q.y0).toBeGreaterThan(40);
  });

  it('macht einen runden Strich zum Kreis', () => {
    const f = formErkennen(hand(kreis(300, 300, 80, 76)));
    expect(f?.art).toBe('ellipse');
    const e = f as Extract<Form, { art: 'ellipse' }>;
    expect(e.rx).toBe(e.ry);
    expect(Math.abs(e.cx - 300)).toBeLessThan(6);
    expect(Math.abs(e.rx - 78)).toBeLessThan(8);
  });

  // 21.12.: "alles klappt außer die Autoformen nach handgezogenen Kreisen"
  it('erkennt Kreise, wie Hände sie zeichnen: eiförmig, über den Anfang hinaus, zu kurz, klein, groß, andersherum', () => {
    const faelle: [string, [number, number][]][] = [
      ['über den Anfang hinaus', handKreis(300, 300, 80, { umlauf: 1.25 })],
      ['weit darüber hinaus', handKreis(300, 300, 80, { umlauf: 1.4, samen: 11 })],
      ['zu kurz', handKreis(300, 300, 80, { umlauf: 0.88, samen: 5 })],
      ['eiförmig und eingedellt', handKreis(300, 300, 90, { beule: 0.13, samen: 19 })],
      ['mit Drift', handKreis(300, 300, 70, { drift: 0.16, samen: 23 })],
      ['klein, um ein Wort', handKreis(120, 80, 14, { samen: 29 })],
      ['groß, über die Seite', handKreis(400, 500, 260, { samen: 31 })],
      ['gegen den Uhrzeigersinn', handKreis(300, 300, 80, { gegen: true, samen: 37 })],
      ['unten angefangen', handKreis(300, 300, 80, { von: 1.6, samen: 41 })],
    ];
    for (const [name, pts] of faelle) {
      const f = formErkennen(hand(pts, 1.5, 13));
      expect(f?.art, name).toBe('ellipse');
      const e = f as Extract<Form, { art: 'ellipse' }>;
      expect(e.rx, name).toBe(e.ry);
      expect(e.winkel ?? 0, name).toBe(0);
    }
  });

  it('macht einen Kreis aus dem, was der Kreis umschließt, nicht aus dem Stück über den Anfang hinaus', () => {
    const f = formErkennen(hand(handKreis(300, 300, 80, { umlauf: 1.35, beule: 0.03, drift: 0 }), 1, 4)) as Extract<Form, { art: 'ellipse' }>;
    expect(Math.abs(f.cx - 300)).toBeLessThan(8);
    expect(Math.abs(f.cy - 300)).toBeLessThan(8);
    expect(Math.abs(f.rx - 80)).toBeLessThan(8);
  });

  it('lässt eine flache Ellipse flach und eine schräge schräg', () => {
    const f = formErkennen(hand(kreis(300, 300, 140, 60))) as Extract<Form, { art: 'ellipse' }>;
    expect(f.art).toBe('ellipse');
    expect(f.rx / f.ry).toBeGreaterThan(2);
    expect(f.winkel ?? 0).toBe(0);
    const s = formErkennen(hand(handKreis(300, 300, 60, { quer: 2.2, schraeg: 0.6, beule: 0.04, samen: 43 }), 1.2)) as Extract<Form, { art: 'ellipse' }>;
    expect(s.art).toBe('ellipse');
    expect(Math.max(s.rx, s.ry) / Math.min(s.rx, s.ry)).toBeGreaterThan(1.8);
    expect(Math.abs(Math.abs(s.winkel ?? 0) - 0.6)).toBeLessThan(0.12);
  });

  it('macht ein schiefes Viereck zum Rechteck', () => {
    const f = formErkennen(hand([[100, 100], [304, 104], [300, 222], [98, 218], [102, 108]]));
    expect(f?.art).toBe('rechteck');
    const r = f as Extract<Form, { art: 'rechteck' }>;
    expect(Math.abs(r.x - 100)).toBeLessThan(6);
    expect(Math.abs(r.b - 204)).toBeLessThan(10);
    expect(Math.abs(r.h - 118)).toBeLessThan(10);
  });

  it('erkennt Rechtecke mit runden Ecken und über den Anfang hinaus, auch gedrehte', () => {
    const r = formErkennen(hand(handEcken([[100, 100], [320, 96], [324, 230], [96, 236]]), 1.5, 17));
    expect(r?.art).toBe('rechteck');
    const quadrat = formErkennen(hand(handEcken([[200, 200], [260, 200], [262, 258], [198, 262]], 0.15, 0.2), 1, 19));
    expect(quadrat?.art).toBe('rechteck');
    // turned by 30°: a polygon with four right angles
    const w = Math.PI / 6;
    const dreh = ([x, y]: [number, number]): [number, number] => [300 + x * Math.cos(w) - y * Math.sin(w), 300 + x * Math.sin(w) + y * Math.cos(w)];
    const g = formErkennen(hand(handEcken([[-100, -50], [100, -50], [100, 50], [-100, 50]].map((p) => dreh(p as [number, number]))), 1.2, 21));
    expect(g?.art).toBe('vieleck');
    const e = (g as Extract<Form, { art: 'vieleck' }>).ecken;
    expect(e.length).toBe(8);
    const seite = (i: number) => Math.hypot(e[(2 * i + 2) % 8] - e[2 * i], e[(2 * i + 3) % 8] - e[2 * i + 1]);
    expect(Math.abs(seite(0) - seite(2))).toBeLessThan(2);
    expect(Math.abs(seite(1) - seite(3))).toBeLessThan(2);
  });

  it('macht Dreiecke und Fünfecke zu sauberen Vielecken', () => {
    const d = formErkennen(hand(handEcken([[200, 100], [300, 260], [100, 262]], 0.08, 0.1), 1.5, 23));
    expect(d?.art).toBe('vieleck');
    const e = (d as Extract<Form, { art: 'vieleck' }>).ecken;
    expect(e.length).toBe(6);
    // the nearly level base is made level
    const ys = [e[1], e[3], e[5]].sort((a, b) => a - b);
    expect(ys[2]).toBe(ys[1]);
    const f = formErkennen(hand(handEcken(Array.from({ length: 5 }, (_, i) => [300 + 100 * Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / 5), 300 + 100 * Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / 5)] as [number, number]), 0.06, 0.08), 1, 27));
    expect(f?.art).toBe('vieleck');
    expect((f as Extract<Form, { art: 'vieleck' }>).ecken.length).toBe(10);
  });

  it('lässt Parallelogramme und Trapeze schief, schmale Dreiecke spitz (Review 21.12.)', () => {
    expect(art(hand(handEcken([[100, 200], [300, 200], [370, 10], [170, 10]], 0.05, 0.1), 1.2, 3))).toBe('vieleck');
    expect(art(hand(handEcken([[100, 250], [300, 250], [250, 60], [150, 60]], 0.05, 0.1), 1.2, 3))).toBe('vieleck');
    const d = formErkennen(hand(handEcken([[100, 300], [140, 300], [120, 100]], 0.03, 0.05), 0.8, 3)) as Extract<Form, { art: 'vieleck' }>;
    expect(d.art).toBe('vieleck');
    // the point stays in the middle above the base, the base keeps its width
    expect(Math.abs(d.ecken[4] - 120)).toBeLessThan(3);
    expect(Math.abs(d.ecken[2] - d.ecken[0] - 40)).toBeLessThan(3);
  });

  it('erkennt auch einen Kreis, der nicht ganz geschlossen ist', () => {
    expect(art(hand(kreis(200, 200, 60, 60, 0, 0.9)))).toBe('ellipse');
  });

  it('lässt Schrift, Haken, Zickzack, Spiralen, Achten und Gekritzel, wie sie sind', () => {
    expect(art(hand([[100, 100], [120, 130], [170, 60]]))).toBeNull();
    expect(art(hand([[0, 0], [30, 40], [60, 0], [90, 40], [120, 0]]))).toBeNull();
    expect(formErkennen([5, 5, 0.5])).toBeNull();
    expect(art(hand([[10, 10], [13, 12]]))).toBeNull();
    const spirale: [number, number][] = Array.from({ length: 80 }, (_, i) => [200 + Math.cos(i / 6) * i, 200 + Math.sin(i / 6) * i]);
    expect(art(hand(spirale))).toBeNull();
    // a figure eight
    const acht: [number, number][] = Array.from({ length: 81 }, (_, i) => {
      const t = (i / 80) * Math.PI * 2;
      return [200 + 60 * Math.sin(t), 200 + 100 * Math.sin(t) * Math.cos(t)];
    });
    expect(art(hand(acht))).toBeNull();
    // a scribble going round three times
    expect(art(hand(handKreis(200, 200, 50, { umlauf: 3, drift: 0.4 })))).toBeNull();
    // an S
    const s: [number, number][] = Array.from({ length: 41 }, (_, i) => {
      const t = (i / 40) * Math.PI * 1.5 - Math.PI * 0.25;
      return i < 20 ? [200 + 40 * Math.cos(t * 1.3), 160 + 40 * Math.sin(t * 1.3)] : [200 - 40 * Math.cos(t * 1.3), 240 - 40 * Math.sin(t * 1.3)];
    });
    expect(art(hand(s))).toBeNull();
    // a drop, a small handwritten 0, a star drawn in one go
    const tropfen: [number, number][] = Array.from({ length: 61 }, (_, k) => {
      const t = (k / 60) * Math.PI * 2 * 1.05;
      return [300 + 60 * Math.sin(t) * Math.sin(t / 2), 300 - 100 * Math.cos(t / 2)];
    });
    expect(art(hand(tropfen))).toBeNull();
    expect(art(hand(handKreis(100, 100, 8, { quer: 0.65 }), 0.6))).toBeNull();
    const stern: [number, number][] = Array.from({ length: 6 }, (_, k) => [300 + 100 * Math.cos(-Math.PI / 2 + (k * 4 * Math.PI) / 5), 300 + 100 * Math.sin(-Math.PI / 2 + (k * 4 * Math.PI) / 5)]);
    expect(art(hand(stern))).toBeNull();
    // a U and an L: open
    expect(art(hand([[100, 100], [102, 200], [200, 202], [198, 100]]))).toBeNull();
    expect(art(hand([[100, 100], [100, 200], [180, 200]]))).toBeNull();
  });
});

describe('Formen erkennen, viele Hände', () => {
  it('trifft bei 300 zufälligen Handformen fast immer und macht aus Buchstaben nichts', () => {
    const z = zufall(99);
    const treffer = { kreis: 0, ellipse: 0, rechteck: 0, dreieck: 0 };
    const N = 300;
    for (let i = 0; i < N; i++) {
      const r = 15 + (z() + 0.5) * 200;
      const k = handKreis(300, 300, r, { umlauf: 0.88 + (z() + 0.5) * 0.47, von: z() * 6, beule: (z() + 0.5) * 0.12, drift: z() * 0.2, samen: i + 1, gegen: z() > 0 });
      if (art(hand(k, 0.5 + (z() + 0.5) * 2, i + 5)) === 'ellipse') treffer.kreis++;
      const e = handKreis(300, 300, r, { quer: 1.6 + (z() + 0.5) * 1.5, schraeg: z() * 3, umlauf: 0.9 + (z() + 0.5) * 0.35, beule: (z() + 0.5) * 0.08, drift: z() * 0.1, samen: i + 1 });
      if (art(hand(e, 1.5, i + 5)) === 'ellipse') treffer.ellipse++;
      const b = 40 + (z() + 0.5) * 250;
      const h = 40 + (z() + 0.5) * 200;
      const j = () => z() * 0.08 * Math.min(b, h);
      const ecken: [number, number][] = [[100 + j(), 100 + j()], [100 + b + j(), 100 + j()], [100 + b + j(), 100 + h + j()], [100 + j(), 100 + h + j()]];
      if (['rechteck', 'vieleck'].includes(art(hand(handEcken(ecken, 0.04 + (z() + 0.5) * 0.12, (z() + 0.5) * 0.25), 1.5, i + 9)) ?? '')) treffer.rechteck++;
      const s = 60 + (z() + 0.5) * 200;
      const dr = z() * 6;
      const d3 = [0, 1, 2].map((q) => [300 + s * Math.cos(dr + (q * 2 * Math.PI) / 3) * (1 + z() * 0.2), 300 + s * Math.sin(dr + (q * 2 * Math.PI) / 3) * (1 + z() * 0.2)] as [number, number]);
      if (art(hand(handEcken(d3, 0.03 + (z() + 0.5) * 0.08, (z() + 0.5) * 0.15), 1.5, i + 13)) === 'vieleck') treffer.dreieck++;
    }
    expect(treffer.kreis / N).toBeGreaterThan(0.97);
    expect(treffer.ellipse / N).toBeGreaterThan(0.97);
    expect(treffer.rechteck / N).toBeGreaterThan(0.98);
    expect(treffer.dreieck / N).toBeGreaterThan(0.98);

    const bogen = (cx: number, cy: number, r: number, a: number, b: number, n = 30): [number, number][] =>
      Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(a + ((b - a) * i) / n), cy + r * Math.sin(a + ((b - a) * i) / n)]);
    const buchstaben: Record<string, [number, number][]> = {
      D: [[100, 100], [100, 200], ...bogen(100, 150, 50, Math.PI / 2, -Math.PI / 2).slice(1)],
      a: [...bogen(150, 150, 30, -0.3, -0.3 - 2 * Math.PI * 0.95), [180, 120], [180, 182]],
      e: [[120, 150], [180, 150], ...bogen(150, 150, 30, 0, -2 * Math.PI * 0.85)],
      sechs: [...bogen(150, 100, 40, -1.2, -Math.PI).slice(0, 20), ...bogen(150, 170, 35, Math.PI, 3 * Math.PI)],
      Halbkreis: [...bogen(200, 200, 60, Math.PI, 2 * Math.PI), [140, 200]],
    };
    for (const [name, pts] of Object.entries(buchstaben)) expect(art(hand(pts)), name).toBeNull();
  });
});

describe('Punkte einer Form', () => {
  it('legt eine Linie mit gleichem Druck von Ende zu Ende', () => {
    const p = formPunkte({ art: 'linie', x0: 0, y0: 0, x1: 60, y1: 0 }, 0.4);
    expect(p.slice(0, 3)).toEqual([0, 0, 0.4]);
    expect(p.slice(-3)).toEqual([60, 0, 0.4]);
    expect(p.length / 3).toBeGreaterThan(5);
    for (let k = 2; k < p.length; k += 3) expect(p[k]).toBe(0.4);
  });

  it('schließt Kreis und Rechteck und trifft die Ecken genau', () => {
    const k = formPunkte({ art: 'ellipse', cx: 100, cy: 100, rx: 50, ry: 50 }, 0.5);
    for (let i = 0; i < k.length; i += 3) expect(Math.hypot(k[i] - 100, k[i + 1] - 100)).toBeCloseTo(50, 1);
    const r = formPunkte({ art: 'rechteck', x: 10, y: 20, b: 100, h: 50 }, 0.5);
    const punkte = Array.from({ length: r.length / 3 }, (_, i) => `${r[i * 3]},${r[i * 3 + 1]}`);
    for (const e of ['10,20', '110,20', '110,70', '10,70']) expect(punkte).toContain(e);
    expect(punkte.at(-1)).not.toBe('10,20');
    expect(r[r.length - 2]).toBe(20);
  });

  it('dreht eine schräge Ellipse und schließt ein Vieleck', () => {
    const k = formPunkte({ art: 'ellipse', cx: 0, cy: 0, rx: 100, ry: 20, winkel: Math.PI / 2 }, 0.5);
    const xs = k.filter((_, i) => i % 3 === 0);
    const ys = k.filter((_, i) => i % 3 === 1);
    expect(Math.max(...xs.map(Math.abs))).toBeCloseTo(20, 0);
    expect(Math.max(...ys.map(Math.abs))).toBeCloseTo(100, 0);
    const v = formPunkte({ art: 'vieleck', ecken: [0, 0, 100, 0, 50, 80] }, 0.5);
    const punkte = Array.from({ length: v.length / 3 }, (_, i) => `${v[i * 3]},${v[i * 3 + 1]}`);
    for (const e of ['0,0', '100,0', '50,80']) expect(punkte).toContain(e);
    expect(punkte.at(-1)).not.toBe('0,0');
  });
});

/**
 * An arrow as a hand draws it in one go: the shaft, then the head like a V (out to one side, back to the tip, out to
 * the other; or across from the end of the first side to the other's), with sides of their own length and angle, a
 * tip that overshoots a little, and at the start or at the end.
 */
function handPfeil(o: { x?: number; y?: number; l?: number; w?: number; kopf?: number; w1?: number; w2?: number; k2?: number; quer?: boolean; vorn?: boolean; ueber?: number; bogen?: number } = {}): [number, number][] {
  const { x = 120, y = 300, l = 300, w = 0.3, kopf = 0.25, w1 = 30, w2 = 30, k2 = 1, quer = false, vorn = false, ueber = 0.02, bogen = 0 } = o;
  const u = [Math.cos(w), Math.sin(w)];
  const n = [-u[1], u[0]];
  const a: [number, number] = [x, y];
  const t: [number, number] = [x + u[0] * l, y + u[1] * l];
  // the shaft bows a little in its middle
  const schaft: [number, number][] = Array.from({ length: 9 }, (_, i) => {
    const s = i / 8;
    const b = Math.sin(s * Math.PI) * bogen * l;
    return [x + u[0] * l * s + n[0] * b, y + u[1] * l * s + n[1] * b];
  });
  const seite = (grad: number, s: number, laenge: number): [number, number] => {
    const r = Math.atan2(-u[1], -u[0]) + (s * grad * Math.PI) / 180;
    return [t[0] + Math.cos(r) * laenge, t[1] + Math.sin(r) * laenge];
  };
  const b1 = seite(w1, 1, kopf * l);
  const b2 = seite(w2, -1, kopf * l * k2);
  const spitze: [number, number] = [t[0] + u[0] * ueber * l, t[1] + u[1] * ueber * l];
  const pfad: [number, number][] = quer ? [...schaft, spitze, b1, b2] : [...schaft, spitze, b1, t, b2];
  if (!vorn) return pfad;
  // the head first: from the end of one side to the tip, out to the other and back, then the shaft to its end
  return [b1, spitze, b2, t, ...schaft.slice().reverse(), a];
}

describe('Pfeile (Etappe 7)', () => {
  it('macht einen Pfeil in einem Zug zu einem sauberen geraden Pfeil mit Spitzen um 30°', () => {
    const f = formErkennen(hand(handPfeil({ w: 0 }), 1.2, 5));
    expect(f?.art).toBe('pfeil');
    const p = f as Extract<Form, { art: 'pfeil' }>;
    expect(Math.abs(p.x0 - 120)).toBeLessThan(4);
    expect(Math.abs(p.x1 - 420)).toBeLessThan(10);
    // nearly level: made level
    expect(p.y1).toBe(p.y0);
    expect(Math.abs(p.kopf - 75)).toBeLessThan(10);
    const [s1, s2] = pfeilSpitzen(p);
    const winkel = (s: [number, number]) => (Math.atan2(Math.abs(s[1] - p.y1), Math.abs(s[0] - p.x1)) * 180) / Math.PI;
    expect(winkel(s1)).toBeCloseTo(30, 5);
    expect(winkel(s2)).toBeCloseTo(30, 5);
    // the points: one stroke from the end to the tip, round the head
    const pts = formPunkte(p, 0.5);
    expect(pts[0]).toBeCloseTo(p.x0, 1);
    expect(pts[1]).toBeCloseTo(p.y0, 1);
    expect(pts.slice(-3, -1).map(Math.round)).toEqual(s2.map(Math.round));
  });

  it('nimmt die Spitze auch quer gezogen und den Kopf am Anfang', () => {
    expect(art(hand(handPfeil({ quer: true, w: 1.1 }), 1.2, 7))).toBe('pfeil');
    const v = formErkennen(hand(handPfeil({ vorn: true, w: 2.5 }), 1.2, 9)) as Extract<Form, { art: 'pfeil' }>;
    expect(v.art).toBe('pfeil');
    // it points where the head was drawn: at the start of the stroke
    const tip = [120 + Math.cos(2.5) * 300, 300 + Math.sin(2.5) * 300];
    expect(Math.hypot(v.x1 - tip[0], v.y1 - tip[1])).toBeLessThan(12);
  });

  it('trifft bei 300 zufälligen Handpfeilen mindestens 95 von 100', () => {
    const z = zufall(77);
    let treffer = 0;
    const N = 300;
    for (let i = 0; i < N; i++) {
      const pts = handPfeil({
        x: 200 + z() * 100,
        y: 300 + z() * 100,
        l: 70 + (z() + 0.5) * 380,
        w: z() * 2 * Math.PI,
        kopf: 0.12 + (z() + 0.5) * 0.22,
        w1: 30 + z() * 24,
        w2: 30 + z() * 24,
        k2: 0.75 + (z() + 0.5) * 0.5,
        quer: z() > 0.3,
        vorn: z() > 0.35,
        ueber: (z() + 0.5) * 0.04,
        bogen: z() * 0.03,
      });
      if (art(hand(pts, 0.6 + (z() + 0.5) * 1.8, i + 3)) === 'pfeil') treffer++;
    }
    expect(treffer / N).toBeGreaterThanOrEqual(0.95);
  });

  it('macht aus Linien, Haken, L, V und den anderen Formen keinen Pfeil', () => {
    expect(art(hand([[100, 100], [300, 160]], 1.5))).toBe('linie');
    // a line with a small flick to one side at its end stays as it is (or a line), never an arrow
    expect(art(hand([[100, 100], [300, 100], [292, 92]], 1))).not.toBe('pfeil');
    const z = zufall(5);
    for (let i = 0; i < 100; i++) {
      const s = 30 + (z() + 0.5) * 150;
      const x = 200;
      const y = 200;
      const haken: [number, number][] = [[x, y], [x + s * 0.35, y + s * 0.4], [x + s, y - s * (0.6 + z() * 0.4)]];
      const v: [number, number][] = [[x, y], [x + s * 0.5, y + s], [x + s, y]];
      const ll: [number, number][] = [[x, y], [x, y + s], [x + s * (0.4 + (z() + 0.5) * 0.6), y + s]];
      const umgedreht: [number, number][] = [[x + s, y], [x, y], [x, y + s]];
      for (const [name, pts] of [['Haken', haken], ['V', v], ['L', ll], ['Γ', umgedreht]] as const) expect(art(hand(pts, 1.2, i + 1)), name).not.toBe('pfeil');
    }
    // the shapes keep what they were
    expect(art(hand(handKreis(300, 300, 80, { umlauf: 1.25 }), 1.5, 13))).toBe('ellipse');
    expect(art(hand(handEcken([[100, 100], [320, 96], [324, 230], [96, 236]]), 1.5, 17))).toBe('rechteck');
    expect(art(hand(handEcken([[200, 100], [300, 260], [100, 262]], 0.08, 0.1), 1.5, 23))).toBe('vieleck');
  });
});
