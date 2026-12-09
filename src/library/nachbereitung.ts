// The Nachbereitung of held lessons (CONTEXT.md): whether the class got through and what stays open. The next lesson
// shows the one of the lesson before it, and the KI context has them. Private (ADR 0002): never in a Stundenpaket, a
// plan file or anything pupils see.
import { isObj } from '../model/text';
import { lessonsOf } from './model';
import type { Geschafft, Lesson, Library, Nachbereitung } from './types';

export const GESCHAFFT: { v: Geschafft; label: string; short: string }[] = [
  { v: 'ja', label: 'Geschafft', short: 'Geschafft' },
  { v: 'teilweise', label: 'Teilweise geschafft', short: 'Teilweise' },
  { v: 'nein', label: 'Nicht geschafft', short: 'Nicht geschafft' },
];

export const REVIEW_NOTE_MAX = 2000;

/** After presenting this long, ending asks „Wie lief die Stunde?“ (a quick look while planning does not). */
export const REVIEW_AFTER_MS = 10 * 60_000;

export const reviewId = (lessonId: string) => `nb-${lessonId}`;

export const statusLabel = (s: Geschafft | '') => GESCHAFFT.find((g) => g.v === s)?.label ?? '';

/** A Nachbereitung as stored, synced or in a backup; null when it holds nothing. */
export function readReview(raw: unknown): Nachbereitung | null {
  if (!isObj(raw) || typeof raw.lessonId !== 'string' || !raw.lessonId) return null;
  const status = GESCHAFFT.some((g) => g.v === raw.status) ? (raw.status as Geschafft) : '';
  const note = typeof raw.note === 'string' ? raw.note.slice(0, REVIEW_NOTE_MAX) : '';
  if (!status && !note.trim()) return null;
  return { id: reviewId(raw.lessonId), lessonId: raw.lessonId, status, note, at: Number(raw.at) || 0, updatedAt: Number(raw.updatedAt) || 0 };
}

export const readReviews = (raw: unknown): Nachbereitung[] => (Array.isArray(raw) ? raw.map(readReview).filter((r): r is Nachbereitung => r !== null) : []);

export const reviewOf = (lib: Library, lessonId: string): Nachbereitung | null => (lib.reviews ?? []).find((r) => r.lessonId === lessonId) ?? null;

/** The lesson held before this one: the one before it in its module, else the last of the module before it (same
 *  subject and grade). */
export function lessonBefore(lib: Library, l: Lesson): Lesson | null {
  const own = lessonsOf(lib, l.moduleId);
  const i = own.findIndex((x) => x.id === l.id);
  if (i > 0) return own[i - 1];
  const m = lib.modules.find((x) => x.id === l.moduleId);
  if (i < 0 || !m) return null;
  const prev = lib.modules.filter((x) => x.subject === m.subject && x.grade === m.grade && x.number < m.number).sort((a, b) => b.number - a.number)[0];
  return prev ? (lessonsOf(lib, prev.id).at(-1) ?? null) : null;
}

/** „3.12.“ */
export const dayOf = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()}.${d.getMonth() + 1}.`;
};

/** „Teilweise geschafft (3.12.): Aufgabe 4 fehlt noch.“ */
export function reviewText(r: Nachbereitung): string {
  const note = r.note.trim().replace(/\s*\n+\s*/g, ' / ');
  const head = r.status ? statusLabel(r.status) : 'Notiz';
  return `${head}${r.at ? ` (${dayOf(r.at)})` : ''}${note ? `: ${note}` : ''}`;
}

/** What the editor shows above the page: the Nachbereitung of the lesson held before. */
export function reviewBefore(lib: Library, l: Lesson): { lesson: Lesson; review: Nachbereitung } | null {
  const before = lessonBefore(lib, l);
  const review = before && reviewOf(lib, before.id);
  return before && review ? { lesson: before, review } : null;
}

/** Puts a Nachbereitung into the library's list (one per lesson). */
export function withReview(list: Nachbereitung[], r: Nachbereitung): Nachbereitung[] {
  return list.some((x) => x.id === r.id) ? list.map((x) => (x.id === r.id ? r : x)) : [...list, r];
}
