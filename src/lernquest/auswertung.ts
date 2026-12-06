// Progress per child and competence (Stufe 4), for the teacher's page. The server only knows the review cards of each
// child (Leitner box 1–5 per exercise); which competence an exercise trains is known only here, from the task's
// `competence` field in the module. So the link never goes to the server. Pure, so it is tested without a browser.
import type { Lesson, Library, Module } from '../library/types';
import { istExtraModul, mitExtras } from './extra';
import { inStunden } from './fragenpool';
import { buildPaket, exercisesOf } from './paket';
import { karteKey, merksatz } from './rules';
import type { Paket, Stand, Uebung } from './types';

/** From this box on an exercise counts as mastered: right at least twice in a row. */
export const BOX_SITZT = 3;

export interface KindKompetenz {
  /** Exercises of the competence in the unlocked lessons, practised ones, mastered ones, last answered wrong. */
  aufgaben: number;
  geuebt: number;
  sitzt: number;
  wackelt: number;
  /** Share mastered of all exercises; null while nothing is practised. */
  anteil: number | null;
  /** Practised, and at least half of it was last answered wrong. */
  hilfe: boolean;
}

export interface KompetenzZeile {
  id: string;
  name: string;
  aufgaben: number;
  /** Mean share of the children who practised; null when nobody did. */
  anteil: number | null;
  kinder: Record<string, KindKompetenz>;
}

export interface Auswertung {
  zeilen: KompetenzZeile[];
  /** Exercises in the unlocked lessons whose task links no competence. */
  ohneKompetenz: number;
}

/**
 * Review keys (`karteKey`) per competence id, from the exercises the children get. Since 19.11.2026 a lesson's package
 * holds only its released pool questions (`buildPaket`); they have random ids and no competence of their own, so each
 * counts for the competences the grid names for its lesson (`lessons`: "2, 3" or "1–4"; 28.11.2026 – before, the
 * view looked only at the worksheet tasks and stayed empty). A lesson without released pool questions keeps the old
 * link through the worksheet's tasks.
 */
export function kartenJeKompetenz(lessons: Lesson[], m?: Pick<Module, 'competences'>): { je: Map<string, string[]>; ohne: number } {
  const je = new Map<string, string[]>();
  let ohne = 0;
  // A competence without lessons in the grid is worked on where a worksheet task links it (as competenceLessons).
  const verknuepft = new Map<string, Set<number>>();
  for (const l of lessons)
    for (const p of l.doc.pages)
      for (const b of p.blocks) {
        const c = String(b.props.competence ?? '');
        if (c) verknuepft.set(c, (verknuepft.get(c) ?? new Set()).add(l.number));
      }
  const inLektion = (c: { id: string; lessons?: string }, n: number) =>
    String(c.lessons ?? '').trim() ? inStunden(String(c.lessons), n) : !!verknuepft.get(c.id)?.has(n);
  for (const l of lessons) {
    const frei = (l.pool ?? []).filter((e) => e.frei);
    if (frei.length) {
      const comps = (m?.competences ?? []).filter((c) => inLektion(c, l.number)).map((c) => c.id);
      const bekannt = new Set((m?.competences ?? []).map((c) => c.id));
      for (const e of frei) {
        // Claude named the competence (28.11.2026): only that one; else every competence of the lesson.
        const ziel = e.kompetenz && bekannt.has(e.kompetenz) ? [e.kompetenz] : comps;
        if (!ziel.length) ohne++;
        for (const c of ziel) je.set(c, [...(je.get(c) ?? []), karteKey(l.id, e.u.id)]);
      }
      continue;
    }
    const comp = new Map<string, string>();
    for (const p of l.doc.pages) for (const b of p.blocks) comp.set(b.id, String(b.props.competence ?? ''));
    for (const u of exercisesOf(l.doc.pages)) {
      // Exercise ids are the block id or `<block id>:<n>`.
      const c = comp.get(u.id) ?? comp.get(u.id.slice(0, u.id.lastIndexOf(':'))) ?? '';
      if (!c) {
        ohne++;
        continue;
      }
      je.set(c, [...(je.get(c) ?? []), karteKey(l.id, u.id)]);
    }
  }
  return { je, ohne };
}

export function kindKompetenz(keys: string[], leitner: Stand['leitner']): KindKompetenz {
  let geuebt = 0;
  let sitzt = 0;
  let wackelt = 0;
  for (const k of keys) {
    const box = leitner[k]?.[0];
    if (!box) continue;
    geuebt++;
    if (box >= BOX_SITZT) sitzt++;
    if (box === 1) wackelt++;
  }
  return { aufgaben: keys.length, geuebt, sitzt, wackelt, anteil: geuebt ? sitzt / keys.length : null, hilfe: geuebt > 0 && wackelt * 2 >= geuebt };
}

/** The competences of the module in its order, each with the children's progress; competences without exercises are left out. */
export function auswerten(m: Module, lessons: Lesson[], kinder: { id: string; leitner: Stand['leitner'] }[]): Auswertung {
  const { je, ohne } = kartenJeKompetenz(
    lessons.filter((l) => l.moduleId === m.id),
    m,
  );
  const zeilen: KompetenzZeile[] = [];
  for (const c of m.competences) {
    const keys = je.get(c.id);
    if (!keys?.length) continue;
    zeilen.push(zeile(c.id, c.area.trim() || 'Kompetenz ohne Namen', keys, kinder));
  }
  // Links to competences no longer in the module count as without competence.
  const bekannt = new Set(m.competences.map((c) => c.id));
  let fremd = 0;
  for (const [id, keys] of je) if (!bekannt.has(id)) fremd += keys.length;
  return { zeilen, ohneKompetenz: ohne + fremd };
}

/** A row of progress over the given review keys (a competence, or the topic of an Extra-Paket). */
function zeile(id: string, name: string, keys: string[], kinder: { id: string; leitner: Stand['leitner'] }[]): KompetenzZeile {
  const proKind: Record<string, KindKompetenz> = {};
  for (const k of kinder) proKind[k.id] = kindKompetenz(keys, k.leitner ?? {});
  const werte = Object.values(proKind).flatMap((x) => (x.anteil === null ? [] : [x.anteil]));
  return { id, name, aufgaben: keys.length, anteil: werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : null, kinder: proKind };
}

/** An Extra-Region has no competences: one row per Extra-Paket (its topic), over the exercises of its package. */
export function auswertenThemen(pakete: Paket[], kinder: { id: string; leitner: Stand['leitner'] }[]): Auswertung {
  const zeilen = pakete
    .filter((p) => p.uebungen.length)
    .map((p) => zeile(p.stunde, p.titel.trim() || 'Thema ohne Namen', p.uebungen.map((u) => karteKey(p.stunde, u.id)), kinder));
  return { zeilen, ohneKompetenz: 0 };
}

/** An exercise the class finds hard (28.11.2026): how many children practised it and how many answered it wrong last time
 *  (Leitner box 1), and who. */
export interface SchwereAufgabe {
  key: string;
  stunde: string;
  u: Uebung;
  geuebt: number;
  falsch: number;
  namen: string[];
}

/** The hardest exercises of a region for the class, for a short review in the lesson: practised by at least `ab`
 *  children, at least two and 40 % of them wrong last time; the highest share first, at most `n`. */
export function schwersteAufgaben(pakete: Pick<Paket, 'stunde' | 'uebungen'>[], kinder: { id: string; name: string; leitner: Stand['leitner'] }[], n = 5, ab = 3): SchwereAufgabe[] {
  const out: SchwereAufgabe[] = [];
  for (const p of pakete)
    for (const u of p.uebungen) {
      const key = karteKey(p.stunde, u.id);
      const geuebt = kinder.filter((k) => k.leitner?.[key]);
      const falsch = geuebt.filter((k) => k.leitner[key][0] === 1);
      if (geuebt.length >= ab && falsch.length >= 2 && falsch.length * 5 >= geuebt.length * 2)
        out.push({ key, stunde: p.stunde, u, geuebt: geuebt.length, falsch: falsch.length, namen: falsch.map((k) => k.name) });
    }
  return out.sort(schwerer).slice(0, n);
}

/** The order of the hard exercises: the highest share wrong last time first, then the most children wrong. */
export const schwerer = (a: SchwereAufgabe, b: SchwereAufgabe) => b.falsch / b.geuebt - a.falsch / a.geuebt || b.falsch - a.falsch;

/** The exercise in one line for the teacher: the statement and its answer where a line can show them, else the question. */
export function aufgabeKurz(u: Uebung): string {
  const m = merksatz(u);
  const ohne = (s: string) => s.replace(/\*\*|\{\{|\}\}/g, '').replace(/\s+/g, ' ').trim();
  return m ? `${ohne(m.frage)} → ${ohne(m.antwort)}` : ohne(u.frage);
}

// — The whole class (Paket 1 der Duolingo-Studie, 06.12.2026): one way to count, so the evaluation on the page, the
//   weekly overview and the export always agree. —

/** A child as the evaluation needs it. */
export interface AuswertungKind {
  id: string;
  name: string;
  leitner?: Stand['leitner'];
}

/** One region of a class as the teacher's evaluation shows it. */
export interface RegionAuswertung extends Auswertung {
  m: Module;
  /** The exercises the class finds hard (`schwersteAufgaben`). */
  schwer: SchwereAufgabe[];
}

/** The regions of a class: modules with unlocked lessons, by subject, grade and number. `lib` holds the unlocked
 *  Extra-Pakete as modules (`mitExtras`). */
export function regionenDerKlasse(lib: Pick<Library, 'modules' | 'lessons'>, stunden: readonly string[]): Module[] {
  return lib.modules
    .filter((m) => lib.lessons.some((l) => l.moduleId === m.id && stunden.includes(l.id)))
    .sort((a, b) => a.subject.localeCompare(b.subject, 'de') || a.grade - b.grade || a.number - b.number);
}

/** One region: progress per competence (per topic in an Extra-Region) and the exercises the class finds hard. */
export function regionAuswerten(lib: Pick<Library, 'lessons'>, m: Module, stunden: readonly string[], kinder: AuswertungKind[]): RegionAuswertung {
  const lessons = lib.lessons.filter((l) => l.moduleId === m.id && stunden.includes(l.id)).sort((a, b) => a.number - b.number);
  const k = kinder.map((x) => ({ id: x.id, leitner: x.leitner ?? {} }));
  const pakete = lessons.map((l) => buildPaket(m, l, lessons));
  return {
    ...(istExtraModul(m.id) ? auswertenThemen(pakete, k) : auswerten(m, lessons, k)),
    m,
    schwer: schwersteAufgaben(pakete, kinder.map((x) => ({ id: x.id, name: x.name, leitner: x.leitner ?? {} }))),
  };
}

/** Every region of a class, its unlocked Extra-Pakete included (for the evaluation, the weekly overview and the export). */
export function klassenAuswertung(bib: Library, stunden: readonly string[], kinder: AuswertungKind[]): RegionAuswertung[] {
  const lib = mitExtras(bib, stunden);
  return regionenDerKlasse(lib, stunden).map((m) => regionAuswerten(lib, m, stunden, kinder));
}
