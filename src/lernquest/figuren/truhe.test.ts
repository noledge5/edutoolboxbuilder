import { describe, expect, it } from 'vitest';
import { deckel, KLOPF_ZEIT, KLOPFER, truhenLage, TRUHE_RAUM, type TruhenLage } from './truhe';

const zeiten = (bis: number) => Array.from({ length: Math.round(bis * 60) + 1 }, (_, i) => i / 60);

describe('chest', () => {
  it('shows the front board while shut and the lining when open', () => {
    const zu = deckel(0);
    const offen = deckel(1);
    expect(zu.aussen).toBeCloseTo(1);
    expect(zu.innen).toBe(0);
    expect(zu.kante).toBeGreaterThan(TRUHE_RAUM.scharnier);
    expect(offen.aussen).toBe(0);
    expect(offen.innen).toBeGreaterThan(0.8);
    expect(offen.kante).toBeLessThan(zu.kante);
  });

  it('knocks three times, faster and stronger, and stays shut meanwhile', () => {
    expect(KLOPFER[2] - KLOPFER[1]).toBeLessThan(KLOPFER[1] - KLOPFER[0]);
    const hoehe = KLOPFER.map((k, i) => Math.min(...zeiten(KLOPF_ZEIT).filter((t) => t >= k && t < (KLOPFER[i + 1] ?? k + 0.3)).map((t) => truhenLage('klopfen', t).y)));
    expect(hoehe[0]).toBeLessThan(-1);
    expect(hoehe[1]).toBeLessThan(hoehe[0]);
    expect(hoehe[2]).toBeLessThan(hoehe[1]);
    for (const t of zeiten(KLOPF_ZEIT)) expect(truhenLage('klopfen', t).auf).toBeLessThan(0.45);
  });

  it('never jumps from one frame to the next, keeps its volume and does not sink into the floor', () => {
    for (const [phase, bis] of [['warten', 9.2], ['klopfen', KLOPF_ZEIT], ['auf', 2]] as const) {
      let vor: TruhenLage | undefined;
      for (const t of zeiten(bis)) {
        const l = truhenLage(phase, t);
        expect(l.y).toBeLessThanOrEqual(0.01);
        expect(l.sx * l.sy, `${phase} ${t}`).toBeGreaterThan(0.88);
        expect(l.sx * l.sy, `${phase} ${t}`).toBeLessThan(1.12);
        if (vor) {
          expect(Math.abs(l.sy - vor.sy), `${phase} ${t}`).toBeLessThan(0.12);
          expect(Math.abs(l.dreh - vor.dreh), `${phase} ${t}`).toBeLessThan(3);
        }
        vor = l;
      }
    }
  });

  it('comes to rest wide open', () => {
    const l = truhenLage('auf', 6);
    expect(l.auf).toBeCloseTo(1, 2);
    expect(l.sx).toBeCloseTo(1, 2);
    expect(l.sy).toBeCloseTo(1, 2);
    expect(l.y).toBeCloseTo(0, 1);
  });
});
