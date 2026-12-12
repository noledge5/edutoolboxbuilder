import { describe, expect, it } from 'vitest';
import { parseRoute, routeHash } from './router';

describe('routes', () => {
  it('round-trips every view', () => {
    for (const r of [
      { view: 'overview' as const },
      { view: 'overview' as const, subject: 'Geographie', grade: 9 },
      { view: 'module' as const, id: 'b12' },
      { view: 'lesson' as const, id: 'b34' },
      { view: 'plan' as const, subject: 'Englisch', grade: 5 },
      { view: 'figuren' as const, subject: 'Englisch', grade: 5 },
      { view: 'figuren' as const, subject: 'Englisch', grade: 5, figur: 'f 1' },
    ]) {
      expect(parseRoute(routeHash(r))).toEqual({ ...r, ...(r.view === 'overview' ? { subject: r.subject, grade: r.grade } : {}) });
    }
  });

  it('opens the Figurenrunde only with subject and grade', () => {
    expect(parseRoute('#/figuren?fach=Englisch&klasse=5&figur=abc')).toEqual({ view: 'figuren', subject: 'Englisch', grade: 5, figur: 'abc' });
    expect(parseRoute('#/figuren?fach=Englisch')).toMatchObject({ view: 'overview' });
    // Only a whole grade: Figuren made under „Klasse 5.5“ would not be read back.
    expect(parseRoute('#/figuren?fach=Englisch&klasse=5.5')).toMatchObject({ view: 'overview' });
    expect(parseRoute('#/figuren?fach=Englisch%20bilingual&klasse=7')).toEqual({ view: 'figuren', subject: 'Englisch bilingual', grade: 7 });
  });

  it('falls back to the overview', () => {
    expect(parseRoute('')).toEqual({ view: 'overview', subject: undefined, grade: undefined });
    expect(parseRoute('#/unbekannt')).toMatchObject({ view: 'overview' });
  });
});
