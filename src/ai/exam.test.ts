import { describe, expect, it } from 'vitest';
import { seedLibrary } from '../library/model';
import { examDefaults, examText, isExam, lessonPrompt } from './lesson';

describe('Klassenarbeit mit KI', () => {
  const lib = seedLibrary();
  const m = lib.modules.find((x) => x.competences.length >= 2)!;
  const l = { ...lib.lessons.find((x) => x.moduleId === m.id)!, role: 'leistung' as const, competences: [] as string[] };
  const [k1, k2] = m.competences;

  it('is a lesson with the role Leistungsnachweis', () => {
    expect(isExam(l)).toBe(true);
    expect(isExam({ ...l, role: 'uebung' })).toBe(false);
  });
  it('covers the planned competences, else the whole grid', () => {
    expect(examDefaults(m, l).competences).toEqual(m.competences.map((c) => c.id));
    expect(examDefaults(m, { ...l, competences: [k2.id, 'fremd'] }).competences).toEqual([k2.id]);
    expect(examDefaults(m, l)).toMatchObject({ minutes: 45, levels: false, gradeScale: true });
  });
  it('tells Claude the time, the competences, the levels and the grade scale', () => {
    const t = examText(m, { minutes: 90, competences: [k1.id], levels: true, gradeScale: false });
    expect(t).toContain('90 Minuten');
    expect(t).toContain(`\`${k1.id}\` ${k1.area}`);
    expect(t).not.toContain(k2.area);
    expect(t).toContain('level');
    expect(t).toContain('Kein Notenschlüssel');
    // none chosen: the whole grid
    expect(examText(m, { minutes: 45, competences: [], levels: false, gradeScale: true })).toContain(k2.area);
  });
  it('asks for a test with points and an Erwartungshorizont, only when the whole lesson is made', () => {
    const o = examDefaults(m, l);
    for (const chat of [false, true]) {
      const p = lessonPrompt(m, l, 'KONTEXT', 'full', chat, o);
      expect(p).toContain('Klassenarbeit');
      expect(p).toContain('Blatt-Typ `test`');
      expect(p).toContain('Erwartungshorizont');
      expect(p).toContain('## Vorgaben für die Klassenarbeit');
      expect(p.indexOf('## Vorgaben')).toBeLessThan(p.indexOf('KONTEXT'));
    }
    expect(lessonPrompt(m, l, 'KONTEXT', 'sheet', false, o)).not.toContain('## Vorgaben für die Klassenarbeit');
    expect(lessonPrompt(m, l, 'KONTEXT', 'full')).not.toContain('## Vorgaben für die Klassenarbeit');
  });
});
