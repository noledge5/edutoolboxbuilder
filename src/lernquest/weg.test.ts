import { describe, expect, it } from 'vitest';
import { type Deko, umland, WEG_BREITE, wegPlan, welle } from './weg';

const gross = (d: Deko) => d.art === 'baum' || d.art === 'tanne';
/** Pairs that disturb the picture: two trees one above the other, or something small inside a tree's crown. */
const gestoert = (deko: Deko[]) => {
  const paare: string[] = [];
  for (const a of deko)
    for (const b of deko) {
      if (a === b || a.y > b.y) continue;
      const dx = Math.abs(a.x - b.x);
      const dy = b.y - a.y;
      if (gross(a) && gross(b) && dx < 16 && dy < 70) paare.push(`${a.art} über ${b.art}`);
      if (!gross(a) && gross(b) && dx < 20 && dy < 60 * b.s) paare.push(`${a.art} hinter ${b.art}`);
    }
  return paare;
};

describe('wegPlan', () => {
  it('puts the waypoints top to bottom inside the picture, swinging left and right', () => {
    const w = wegPlan(5, false, 'r1');
    expect(w.punkte).toHaveLength(5);
    for (let i = 1; i < 5; i++) expect(w.punkte[i].y).toBeGreaterThan(w.punkte[i - 1].y);
    for (const p of w.punkte) {
      expect(p.x).toBeGreaterThanOrEqual(60);
      expect(p.x).toBeLessThanOrEqual(WEG_BREITE - 60);
    }
    expect(new Set(w.punkte.map((p) => p.x)).size).toBeGreaterThan(1);
    expect(w.hoehe).toBeGreaterThan(w.punkte[4].y);
    expect(w.burg.y).toBeLessThan(w.punkte[0].y);
  });

  it('starts the path at the castle and passes through every waypoint', () => {
    const w = wegPlan(4, true, 'r2');
    expect(w.pfad.startsWith(`M${w.burg.x} ${w.burg.y}`)).toBe(true);
    for (const p of w.punkte) expect(w.pfad).toContain(` ${p.x} ${p.y}`);
  });

  it('centres the Meilenstein in front of the boss castle and makes room for it', () => {
    const ohne = wegPlan(3, false, 'r');
    const mit = wegPlan(3, true, 'r');
    expect(ohne.boss).toBeUndefined();
    expect(mit.boss).toBeDefined();
    expect(mit.punkte[2].x).toBe(WEG_BREITE / 2);
    expect(mit.punkte[2].y - mit.punkte[1].y).toBeGreaterThan(ohne.punkte[2].y - ohne.punkte[1].y);
  });

  it('plants trees clear of the waypoints, inside the picture, back to front, the same every time', () => {
    const w = wegPlan(6, true, 'modul-7');
    expect(w.deko.length).toBeGreaterThan(8);
    for (const d of w.deko) {
      for (const p of w.punkte) {
        expect(Math.hypot(d.x - p.x, d.y - p.y)).toBeGreaterThanOrEqual(58);
        // nothing stands on the label under a waypoint
        expect(Math.abs(d.x - p.x) < 78 && d.y > p.y && d.y < p.y + 80).toBe(false);
      }
      expect(d.x).toBeGreaterThan(0);
      expect(d.x).toBeLessThan(WEG_BREITE);
      expect(d.y).toBeLessThan(w.hoehe);
    }
    expect(w.deko.map((d) => d.y)).toEqual([...w.deko.map((d) => d.y)].sort((a, b) => a - b));
    expect(wegPlan(6, true, 'modul-7')).toEqual(w);
    expect(wegPlan(6, true, 'modul-8').deko).not.toEqual(w.deko);
  });

  it('leads the path round the boss castle to its gate instead of into its back', () => {
    for (const n of [2, 3, 4, 5, 6]) {
      const w = wegPlan(n, true, 'boss');
      const tor = w.boss!;
      const letzter = w.punkte[n - 1];
      // the gate stays in sight above the button, a short piece of road joins the two
      expect(letzter.y - tor.y).toBeGreaterThanOrEqual(44);
      expect(w.pfad).toContain(`M${tor.x} ${tor.y} L${letzter.x} ${letzter.y}`);
      // no point of the road lies on the castle (165 wide, 140 high)
      const aufBurg = w.probe.filter((q) => Math.abs(q.x - tor.x) < 88 && q.y > tor.y - 135 && q.y < tor.y - 4);
      expect(aufBurg, `${n} Punkte`).toEqual([]);
      for (const q of w.probe) expect(q.x > 12 && q.x < WEG_BREITE - 12).toBe(true);
    }
  });

  it('plants a loose wood: no trees stacked in columns, nothing small hidden behind a tree', () => {
    for (const saat of ['m1', 'm2', 'm3', 'extra-wortschatz-5']) {
      const w = wegPlan(6, true, saat);
      const u = umland(saat, { links: -400, rechts: 760, oben: -120, unten: w.hoehe, wegEnde: w.hoehe, fest: w.deko });
      expect(gestoert([...w.deko, ...u.deko]), saat).toEqual([]);
      expect(w.deko.length).toBeGreaterThan(12);
      // no crown over the road
      for (const d of w.deko.filter(gross)) expect(w.probe.some((q) => Math.abs(q.x - d.x) < 22 * d.s && q.y < d.y && q.y > d.y - 76 * d.s), saat).toBe(false);
    }
  });

  it('copes with an empty region', () => {
    const w = wegPlan(0, false, 'leer');
    expect(w.punkte).toEqual([]);
    expect(w.pfad).toBe(`M${w.burg.x} ${w.burg.y}`);
    expect(w.hoehe).toBeGreaterThan(w.burg.y);
  });
});

describe('umland', () => {
  const grenzen = { links: -300, rechts: 660, oben: -120, unten: 900, wegEnde: 700 };
  it('plants the country beside the path and leaves the path alone', () => {
    const u = umland('m1', grenzen);
    expect(u.deko.length).toBeGreaterThan(20);
    for (const d of u.deko) {
      expect(d.x > 0 && d.x < WEG_BREITE && d.y < 700).toBe(false);
      expect(d.y).toBeLessThan(900);
    }
    expect(u.flecken.length).toBeGreaterThan(3);
  });
  it('shows more of the same country in a wider window', () => {
    const schmal = umland('m1', { ...grenzen, links: -100, rechts: 460 }).deko;
    const breit = umland('m1', grenzen).deko;
    for (const d of schmal) expect(breit).toContainEqual(d);
  });
  it('draws a wave over the whole width', () => {
    expect(welle(-300, 660, 0)).toMatch(/^M-?\d+ 0( q)/);
  });
});
