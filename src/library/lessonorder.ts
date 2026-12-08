// The order of the lessons in a module: moving a lesson to another place or into another module, putting a new one
// in between, taking one out into the module's Materialpool and back, and quiet hints when the order looks wrong for
// teaching (A2 of docs/plan-gemeinsam-2027.md).
import { questionsOf } from '../slides/fromDoc';
import { gradeLabel, lessonCode } from './model';
import { roleLabel } from './planning';
import type { Lesson, Module } from './types';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** The lessons of a module numbered 1, 2, 3 … in the given order, each with the code on its sheets ("K9 · M1 · S2").
 *  Lessons that already have their number, code and module are returned as they were. */
export function numbered(m: Module, lessons: Lesson[], now = Date.now()): Lesson[] {
  return lessons.map((l, i) => {
    const number = i + 1;
    const code = lessonCode(m, number);
    return l.number === number && l.doc.code === code && l.moduleId === m.id ? l : { ...l, moduleId: m.id, number, doc: { ...l.doc, code }, updatedAt: now };
  });
}

/** Puts a lesson of a module (`lessons` in order) at another place, 0 = first, and numbers them again. */
export function moveLesson(m: Module, lessons: Lesson[], id: string, to: number, now = Date.now()): Lesson[] {
  const from = lessons.findIndex((l) => l.id === id);
  const at = clamp(to, 0, lessons.length - 1);
  if (from < 0 || from === at) return lessons;
  const order = lessons.filter((l) => l.id !== id);
  order.splice(at, 0, lessons[from]);
  return numbered(m, order, now);
}

/**
 * Moves a lesson from module `from` into module `to` at place `at` (0 = first, past the end = last); both modules are
 * numbered again. In the new module the lesson keeps only the competences that module has, and a sheet headed with the
 * old module ("Klasse 9 · Das Klima kippt") gets the new one. Returns the lessons that changed, of both modules.
 */
export function moveLessonTo(from: Module, fromLessons: Lesson[], to: Module, toLessons: Lesson[], id: string, at: number, now = Date.now()): Lesson[] {
  if (from.id === to.id) return moveLesson(from, fromLessons, id, at, now).filter((x) => !fromLessons.includes(x));
  const l = fromLessons.find((x) => x.id === id);
  if (!l) return [];
  const moved = intoModule(from, to, l, now);
  const rest = numbered(
    from,
    fromLessons.filter((x) => x.id !== id),
    now,
  );
  const into = [...toLessons.filter((x) => x.id !== id)];
  into.splice(clamp(at, 0, into.length), 0, moved);
  return [...rest.filter((x) => !fromLessons.includes(x)), ...numbered(to, into, now).filter((x) => !toLessons.includes(x))];
}

/** A lesson of module `from` as a lesson of module `to`: only the competences `to` has, and a sheet headed with the
 *  old module ("Klasse 9 · Das Klima kippt") gets the new one. */
function intoModule(from: Module, to: Module, l: Lesson, now: number): Lesson {
  if (from.id === to.id) return { ...l, updatedAt: now };
  const oldKicker = `${gradeLabel(from)} · ${from.title}`;
  return {
    ...l,
    moduleId: to.id,
    competences: l.competences.filter((c) => to.competences.some((k) => k.id === c)),
    doc: { ...l.doc, pages: l.doc.pages.map((pg) => (pg.kicker === oldKicker ? { ...pg, kicker: `${gradeLabel(to)} · ${to.title}` } : pg)) },
    updatedAt: now,
  };
}

/** Takes a lesson out of its module's order into the module's Materialpool; the others are numbered again. Returns the
 *  taken-out lesson first (with its last number), then the lessons whose number changed. */
export function takeOut(m: Module, lessons: Lesson[], id: string, now = Date.now()): Lesson[] {
  const l = lessons.find((x) => x.id === id);
  if (!l) return [];
  const rest = numbered(
    m,
    lessons.filter((x) => x !== l),
    now,
  );
  return [{ ...l, takenOut: now, updatedAt: now }, ...rest.filter((x) => !lessons.includes(x))];
}

/** Puts a lesson from the Materialpool of module `from` into module `to` (often the same) at place `at`, 0 = first;
 *  by default where it was. Returns the lesson first, then the lessons whose number changed. */
export function putBack(from: Module, to: Module, toLessons: Lesson[], l: Lesson, at = l.number - 1, now = Date.now()): Lesson[] {
  const { takenOut: _, ...rest } = l;
  return insertLesson(
    to,
    toLessons.filter((x) => x.id !== l.id),
    intoModule(from, to, rest, now),
    at,
    now,
  );
}

/** Puts a new lesson in at place `at` (0 = first) and numbers the module again. Returns the new lesson first, then
 *  the lessons whose number changed. */
export function insertLesson(m: Module, lessons: Lesson[], fresh: Lesson, at: number, now = Date.now()): Lesson[] {
  const order = [...lessons];
  order.splice(clamp(at, 0, order.length), 0, fresh);
  const out = numbered(m, order, now);
  const added = out.find((x) => x.id === fresh.id)!;
  return [added, ...out.filter((x) => x !== added && !lessons.includes(x))];
}

export interface OrderHint {
  lessonId: string;
  text: string;
}

const lessonName = (l: Lesson) => `S${l.number} „${l.title}“`;
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
/** Slides of the recall at the start of a lesson (the Baukasten's „Aus dem Gedächtnis“, or a phase so named). */
const isRecallSlide = (s: { phase?: string; title: string }) => /abruf|warm-up|gedächtnis|remember|wiederhol|review/i.test(`${s.phase ?? ''} ${s.title}`);

/**
 * Quiet hints on the order of a module's lessons (in order): an Einstieg after the module has begun, a
 * Leistungsnachweis before the last Übung or Wiederholung, a Rückgabe before the Leistungsnachweis, and a recall on the
 * slides that asks about a lesson that now comes later. They never stop anything.
 */
export function orderHints(lessons: Lesson[]): OrderHint[] {
  const out: OrderHint[] = [];
  const asked = new Map<string, Lesson>();
  for (const l of lessons) for (const [q] of questionsOf(l.doc)) if (q.trim() && !asked.has(norm(q))) asked.set(norm(q), l);
  lessons.forEach((l, i) => {
    const before = lessons.slice(0, i);
    const after = lessons.slice(i + 1);
    if (l.role === 'einstieg') {
      const begun = before.find((x) => x.role && x.role !== 'einstieg' && x.role !== 'projekt');
      if (begun) out.push({ lessonId: l.id, text: `Der Einstieg ${lessonName(l)} kommt erst nach ${roleLabel(begun.role)} S${begun.number}.` });
    }
    if (l.role === 'leistung') {
      const practice = [...after].reverse().find((x) => x.role === 'uebung' || x.role === 'wiederholung');
      if (practice) out.push({ lessonId: l.id, text: `Der Leistungsnachweis ${lessonName(l)} liegt vor der letzten ${roleLabel(practice.role)} (S${practice.number}).` });
    }
    if (l.role === 'rueckgabe' && !before.some((x) => x.role === 'leistung')) {
      const exam = after.find((x) => x.role === 'leistung');
      if (exam) out.push({ lessonId: l.id, text: `Die Rückgabe ${lessonName(l)} liegt vor dem Leistungsnachweis S${exam.number}.` });
    }
    const later = new Set<Lesson>();
    for (const s of l.slides.filter(isRecallSlide))
      for (const line of s.items.split('\n')) {
        const from = asked.get(norm(line.split(' | ')[0] ?? ''));
        if (from && from !== l && after.includes(from)) later.add(from);
      }
    for (const k of later) out.push({ lessonId: l.id, text: `Die Folien von ${lessonName(l)} fragen im Abruf Stoff aus S${k.number} ab, die jetzt später kommt.` });
  });
  return out;
}
