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
  });

  it('falls back to the overview', () => {
    expect(parseRoute('')).toEqual({ view: 'overview', subject: undefined, grade: undefined });
    expect(parseRoute('#/unbekannt')).toMatchObject({ view: 'overview' });
  });
});
