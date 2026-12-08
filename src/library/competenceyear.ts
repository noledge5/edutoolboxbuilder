// Kompetenz-Jahresüberblick (A4 of docs/plan-gemeinsam-2027.md): the areas of the Bildungsplan × the modules of a
// grade, from the modules' competence grids. Areas no module works on are gaps; areas in several modules come back.
import { domainsFor } from './curriculum';
import { competenceLessons, competenceLinks, lessonsOf, modulesOf } from './model';
import type { Competence, Library, Module } from './types';

/** A competence in the overview, with the lessons that work on it ('' = none yet). */
export interface YearCompetence {
  c: Competence;
  lessons: string;
}

export interface YearRow {
  /** The area as shown; '' for competences without an area. */
  domain: string;
  /** One of the template's areas of the Bildungsplan (else typed freely in a grid). */
  fromPlan: boolean;
  /** Per module (same order as `modules`), its competences in this area. */
  cells: YearCompetence[][];
  /** Modules that work on the area. */
  count: number;
}

export interface CompetenceYear {
  modules: Module[];
  rows: YearRow[];
  /** Areas of the template no module works on. */
  gaps: string[];
  /** Areas in two or more modules, with how many. */
  repeated: { domain: string; count: number }[];
  /** Competences in all grids. */
  total: number;
  /** Whether the subject has a template of areas (foreign languages). */
  template: boolean;
}

const key = (d: string) => d.trim().toLowerCase().replace(/\s+/g, ' ');

export function competenceYear(lib: Library, subject: string, grade: number): CompetenceYear {
  const modules = modulesOf(lib, subject, grade);
  const lang = modules.some((m) => m.lang === 'en') ? 'en' : (modules[0]?.lang ?? 'de');
  const plan = domainsFor(subject, lang);
  const rows = new Map<string, YearRow>();
  const row = (domain: string, fromPlan: boolean) => {
    const k = key(domain);
    let r = rows.get(k);
    if (!r) rows.set(k, (r = { domain: domain.trim(), fromPlan, cells: modules.map(() => []), count: 0 }));
    return r;
  };
  // The template's areas first, in its order, so gaps show where they belong.
  for (const d of plan) row(d, true);
  let total = 0;
  modules.forEach((m, i) => {
    const links = competenceLinks(lessonsOf(lib, m.id));
    for (const c of m.competences) {
      total++;
      row(c.domain, false).cells[i].push({ c, lessons: competenceLessons(c, links.get(c.id)) });
    }
  });
  const all = [...rows.values()];
  for (const r of all) r.count = r.cells.filter((x) => x.length).length;
  // Areas typed freely after the template's, and competences without an area last.
  const ordered = [...all.filter((r) => r.fromPlan), ...all.filter((r) => !r.fromPlan && r.domain), ...all.filter((r) => !r.domain)];
  return {
    modules,
    rows: ordered,
    gaps: ordered.filter((r) => r.fromPlan && !r.count).map((r) => r.domain),
    repeated: ordered.filter((r) => r.domain && r.count >= 2).map((r) => ({ domain: r.domain, count: r.count })),
    total,
    template: plan.length > 0,
  };
}
