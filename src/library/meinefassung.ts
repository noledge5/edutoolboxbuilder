// Meine Fassung (CONTEXT.md): the teacher's own version of a lesson of a gemeinsames Curriculum. Her sheet, slides and
// Tafelbilder; the shared lesson keeps the rest. Private (ADR 0002): its own entry in the library and in the sync of
// her own devices, never in the shared room, a Stundenpaket or a plan file.
import { isObj } from '../model/text';
import { normalizeDoc } from '../model/normalize';
import { isSlideDesign, normalizeSlides, slideImages } from '../model/slides';
import { normalizeBoards } from '../model/ink';
import { referencedImages } from '../model/ops';
import { dayOf } from './nachbereitung';
import type { Lesson, Library, MeineFassung } from './types';

export const mineId = (lessonId: string) => `mf-${lessonId}`;

/** A Meine Fassung as stored, synced or in a backup. */
export function readMine(raw: unknown): MeineFassung | null {
  if (!isObj(raw) || typeof raw.lessonId !== 'string' || !raw.lessonId) return null;
  try {
    return {
      id: mineId(raw.lessonId),
      lessonId: raw.lessonId,
      doc: normalizeDoc(raw.doc),
      slides: normalizeSlides(raw.slides),
      slideDesign: isSlideDesign(raw.slideDesign) ? raw.slideDesign : 'organisch',
      boards: normalizeBoards(raw.boards),
      seen: Number(raw.seen) || 0,
      updatedAt: Number(raw.updatedAt) || 0,
    };
  } catch {
    return null;
  }
}

export const readMines = (raw: unknown): MeineFassung[] => (Array.isArray(raw) ? raw.map(readMine).filter((f): f is MeineFassung => f !== null) : []);

export const mineOf = (lib: Library, lessonId: string): MeineFassung | null => (lib.mine ?? []).find((f) => f.lessonId === lessonId) ?? null;

/** A new Meine Fassung: a copy of the shared lesson's sheet and slides (the Tafelbilder start empty). */
export function makeMine(l: Lesson, now = Date.now()): MeineFassung {
  return { id: mineId(l.id), lessonId: l.id, doc: structuredClone(l.doc), slides: structuredClone(l.slides), slideDesign: l.slideDesign, boards: [], seen: l.updatedAt, updatedAt: now };
}

/** Puts a Meine Fassung into the library's list (one per lesson). */
export function withMine(list: MeineFassung[], f: MeineFassung): MeineFassung[] {
  return list.some((x) => x.id === f.id) ? list.map((x) => (x.id === f.id ? f : x)) : [...list, f];
}

/** The lesson as the teacher holds it: her sheet, slides and Tafelbilder, everything else of the shared lesson. */
export const asMine = (l: Lesson, f: MeineFassung): Lesson => ({ ...l, doc: f.doc, slides: f.slides, slideDesign: f.slideDesign, boards: f.boards });

/** A colleague changed the shared lesson after the teacher made (or last looked at) her version. */
export function sharedNews(l: Lesson, f: MeineFassung, myName = ''): { by: string; at: number } | null {
  return l.updatedAt > f.seen && l.changedBy && l.changedBy !== myName ? { by: l.changedBy, at: l.updatedAt } : null;
}

/** „Anna hat die gemeinsame Stunde am 3.12. geändert, nachdem du deine Fassung angelegt hast.“ */
export const newsText = (n: { by: string; at: number }) => `${n.by} hat die gemeinsame Stunde am ${dayOf(n.at)} geändert, nachdem du deine Fassung angelegt hast.`;

/** Meine Fassungen whose lesson is gone for good: neither in the library nor in the trash (`kept`: ids of lessons
 *  there). */
export const orphanMines = (lib: Library, kept: string[]): string[] => {
  const there = new Set([...lib.lessons.map((l) => l.id), ...kept]);
  return (lib.mine ?? []).filter((f) => !there.has(f.lessonId)).map((f) => f.id);
};

/** The stored files Meine Fassungen use (pictures and audio of sheets and slides). */
export function mineFiles(list: MeineFassung[]): string[] {
  const ids = new Set<string>();
  for (const f of list) {
    for (const id of referencedImages(f.doc)) ids.add(id);
    for (const id of slideImages(f.slides)) ids.add(id);
  }
  return [...ids];
}
