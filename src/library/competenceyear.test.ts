import { describe, expect, it } from 'vitest';
import { competenceYear } from './competenceyear';
import { newCompetence, newLesson, newModule, seedLibrary } from './model';
import { FOREIGN_LANGUAGE_DOMAINS } from './curriculum';
import type { Competence, Library } from './types';

const comp = (id: string, domain: string, area: string): Competence => ({ ...newCompetence(domain), id, area });

describe('Kompetenzen im Jahr', () => {
  it('puts the areas of the Bildungsplan against the modules, with gaps and repeats', () => {
    const base = seedLibrary();
    const m1 = { ...newModule(base, 'Englisch', 5), id: 'm1', number: 1, lang: 'en' as const, competences: [comp('a', 'Leseverstehen', 'Short texts'), comp('b', 'Schreiben', 'Postcard')] };
    const m2 = { ...newModule(base, 'Englisch', 5), id: 'm2', number: 2, lang: 'en' as const, competences: [comp('c', ' leseverstehen ', 'Emails'), comp('d', 'Landeskunde', 'London'), comp('e', '', 'Ohne')] };
    const l = { ...newLesson(base, m1), id: 'l1', number: 3 };
    l.doc.pages[0].blocks.push({ id: 't1', type: 'open', span: 12, props: { prompt: 'Write.', competence: 'b' } } as never);
    const lib: Library = { ...base, modules: [m2, m1], lessons: [l] };
    const y = competenceYear(lib, 'Englisch', 5);
    expect(y.modules.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(y.template).toBe(true);
    expect(y.total).toBe(5);
    // The template's areas first, then those typed freely, then competences without an area.
    expect(y.rows.map((r) => r.domain)).toEqual([...FOREIGN_LANGUAGE_DOMAINS, 'Landeskunde', '']);
    const lesen = y.rows.find((r) => r.domain === 'Leseverstehen')!;
    expect(lesen.cells.map((c) => c.map((x) => x.c.id))).toEqual([['a'], ['c']]);
    expect(lesen.count).toBe(2);
    expect(y.repeated).toEqual([{ domain: 'Leseverstehen', count: 2 }]);
    expect(y.gaps).toHaveLength(FOREIGN_LANGUAGE_DOMAINS.length - 2);
    expect(y.gaps).not.toContain('Schreiben');
    // Which lessons work on a competence: from the tasks, or typed in the grid.
    const schreiben = y.rows.find((r) => r.domain === 'Schreiben')!;
    expect(schreiben.cells[0][0].lessons).toBe('3');
    expect(lesen.cells[0][0].lessons).toBe('');
  });

  it('has no template and no gaps in other subjects', () => {
    const base = seedLibrary();
    const m = { ...newModule(base, 'Biologie', 7), id: 'b1', competences: [comp('x', 'Erkenntnisgewinnung', 'Mikroskopieren')] };
    const y = competenceYear({ ...base, modules: [m], lessons: [] }, 'Biologie', 7);
    expect(y.template).toBe(false);
    expect(y.rows.map((r) => r.domain)).toEqual(['Erkenntnisgewinnung']);
    expect(y.gaps).toEqual([]);
    expect(competenceYear({ ...base, modules: [], lessons: [] }, 'Biologie', 7).rows).toEqual([]);
  });
});
