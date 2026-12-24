import { describe, expect, it } from 'vitest';
import { ANIMATIONEN } from '../figuren';
import { TEILE, type Avatar } from '../teile';
import { wechsel, zugFuer } from './anzug';

describe('putting something on', () => {
  const a: Avatar = { kopf: 'kappe', frisur: 'locken', haut: 1 };
  it('finds the place that changed', () => {
    expect(wechsel(a, { ...a })).toBeNull();
    expect(wechsel(a, { ...a, kopf: '' })).toBe('kopf');
    expect(wechsel(a, { ...a, frisur: 'bob' })).toBe('frisur');
    expect(wechsel(a, { ...a, haut: 2 })).toBe('haut');
    expect(wechsel(a, { ...a, haarfarbe: 3 })).toBe('haarfarbe');
    expect(wechsel(a, { ...a, mund: 'lachen' })).toBe('mund');
    // The part every hero starts with, written out or not, is the same look.
    expect(wechsel({}, { kleidung: TEILE.find((t) => t.slot === 'kleidung' && t.start)!.id })).toBeNull();
  });

  it('takes the place that is meant when a tried part goes back at the same time', () => {
    const b: Avatar = { ...a, kopf: 'krone', werkzeug: 'lupe', frisur: 'bob' };
    expect(wechsel(a, b)).toBe('kopf');
    expect(wechsel(a, b, 'werkzeug')).toBe('werkzeug');
    expect(wechsel(a, b, 'frisur')).toBe('frisur');
    expect(wechsel(a, b, 'augen')).toBe('kopf');
  });

  it('has a move for every part, and shows the new look before the move is over', () => {
    for (const t of TEILE) {
      const z = zugFuer(t.slot, { [t.slot]: t.id });
      const b = ANIMATIONEN[z.bewegung];
      expect(b, `${t.id}: ${z.bewegung}`).toBeTruthy();
      expect(z.zeigen, t.id).toBeLessThan(z.ab + b!.dauer * 1000);
      expect(z.zeigen, t.id).toBeLessThan(420);
    }
    expect(zugFuer('kopf', { kopf: '' })).toMatchObject({ bewegung: 'nicken', zeigen: 0 });
  });

  it('changes clothes only while the hero is seen from the edge', () => {
    const z = zugFuer('kopf', { kopf: 'krone' });
    const w = ANIMATIONEN.wirbel;
    const anteil = z.zeigen / 1000 / w.dauer;
    expect(anteil).toBeGreaterThan(0.38);
    expect(anteil).toBeLessThan(0.43);
  });
});
