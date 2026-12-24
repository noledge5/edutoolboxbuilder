import { describe, expect, it } from 'vitest';
import { klingt, schleife, SCHRITTE, TAKTE } from './musik';

describe('Kampfmusik', () => {
  const e = schleife();
  it('füllt alle Takte und bleibt in der Schleife', () => {
    expect(Math.min(...e.map((x) => x.schritt))).toBe(0);
    for (const x of e) expect(x.schritt + x.laenge).toBeLessThanOrEqual(SCHRITTE * TAKTE);
    for (let t = 0; t < TAKTE; t++) {
      const takt = e.filter((x) => Math.floor(x.schritt / SCHRITTE) === t);
      for (const spur of ['bass', 'lead', 'kick', 'snare', 'hihat', 'akkord', 'lauf']) expect(takt.some((x) => x.spur === spur), `${t} ${spur}`).toBe(true);
    }
  });
  it('spielt Töne in hörbarer, nicht schriller Lage', () => {
    for (const x of e.filter((y) => ['bass', 'lead', 'akkord', 'lauf'].includes(y.spur))) {
      expect(x.freq).toBeGreaterThan(80);
      expect(x.freq).toBeLessThan(1600);
    }
  });
  it('wächst mit dem Kampf: erst ohne Trommeln, am Ende alles', () => {
    expect(klingt('kick', 0)).toBe(false);
    expect(klingt('bass', 0)).toBe(true);
    expect(klingt('kick', 1)).toBe(true);
    expect(klingt('lauf', 1)).toBe(false);
    expect(klingt('lauf', 2)).toBe(true);
  });
});
