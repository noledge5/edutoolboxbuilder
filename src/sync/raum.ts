// The room of a gemeinsames Curriculum (ADR 0002, plan step B3): what of the library goes there and how what came from
// the colleagues is taken in. The room holds the curriculum (subject + grade) only: its modules (with Wortfelder and
// Materialpool), their lessons (with the Lernquest-Fragenpool), its Figuren and Lernquest Extra-Pakete, and their
// deletions. Everything else stays private: Nachbereitung, Meine Fassung, Mitschriften, Tafelbilder of a lesson,
// digital Aufträge, settings (class profiles, principles), the Lernquest teacher keys and every other subject.
import { readExtra, readLesson, readModule } from '../library/read';
import { readFigur } from '../library/figuren';
import type { Library } from '../library/types';
import { isObj } from '../model/text';
import { entriesOf, mergeRemote, toSend, type Base, type Entry, type MergeResult } from './merge';

export interface RoomScope {
  subject: string;
  grade: number;
}

/** The kinds of entries a room ever holds (`m:` module, `l:` lesson, `c:` Figur, `x:` Extra-Paket, `d` deletions). */
export const ROOM_KINDS = ['m', 'l', 'c', 'x', 'd'] as const;
const roomKey = (key: string) => key === 'd' || (key[1] === ':' && 'mlcx'.includes(key[0]));

const inScope = (x: { subject: string; grade: number }, s: RoomScope) => x.subject === s.subject && x.grade === s.grade;

/** Ids the room knows of (it was sent or taken), so their deletions concern it. */
const baseIds = (base: Base) => Object.keys(base).flatMap((k) => (roomKey(k) && k !== 'd' ? [k.slice(2)] : []));

/** Ids of entries here that belong to another curriculum (also one moved out of this one): never the room's. */
function elsewhereIds(lib: Library, s: RoomScope): Set<string> {
  const modules = new Set(lib.modules.filter((m) => inScope(m, s)).map((m) => m.id));
  return new Set([
    ...lib.modules.filter((m) => !modules.has(m.id)).map((m) => m.id),
    ...lib.lessons.filter((l) => !modules.has(l.moduleId)).map((l) => l.id),
    ...(lib.figuren ?? []).filter((f) => !inScope(f, s)).map((f) => f.id),
    ...(lib.extras ?? []).filter((e) => !inScope(e, s)).map((e) => e.id),
  ]);
}

/** The base without what left the curriculum here (moved to another subject or grade): its deletion later is private,
 *  and if it comes back, it is sent again. */
export function forgetLeft(lib: Library, base: Base, s: RoomScope): Base {
  const elsewhere = elsewhereIds(lib, s);
  const gone = Object.keys(base).filter((k) => roomKey(k) && k !== 'd' && elsewhere.has(k.slice(2)));
  if (!gone.length) return base;
  const out = { ...base };
  for (const k of gone) delete out[k];
  return out;
}

/**
 * The part of the library that belongs to the room: its modules, their lessons without Tafelbilder, its Figuren and
 * Extra-Pakete, and the deletions of what is or was in it. No private entries, no settings change.
 */
export function roomLibrary(lib: Library, s: RoomScope, base: Base = {}): Library {
  const modules = lib.modules.filter((m) => inScope(m, s));
  const ids = new Set(modules.map((m) => m.id));
  const lessons = lib.lessons.filter((l) => ids.has(l.moduleId)).map((l) => (l.boards.length ? { ...l, boards: [] } : l));
  const figuren = (lib.figuren ?? []).filter((f) => inScope(f, s));
  const extras = (lib.extras ?? []).filter((e) => inScope(e, s));
  const elsewhere = elsewhereIds(lib, s);
  const known = new Set([...ids, ...lessons.map((l) => l.id), ...figuren.map((f) => f.id), ...extras.map((e) => e.id), ...baseIds(base).filter((id) => !elsewhere.has(id))]);
  const deleted = Object.fromEntries(Object.entries(lib.deleted).filter(([id]) => known.has(id)));
  return { ...lib, modules, lessons, figuren, extras, handouts: [], reviews: [], mine: [], mitschriften: [], deleted };
}

/** What changed here since the last agreement with the room. */
export function roomSend(lib: Library, base: Base, s: RoomScope): Entry[] {
  return toSend(roomLibrary(lib, s, base), base).filter((e) => roomKey(e.key));
}

/** All entries of the room's part of the library (for tests and checks). */
export const roomEntries = (lib: Library, s: RoomScope) => entriesOf(roomLibrary(lib, s)).filter((e) => roomKey(e.key));

/**
 * Only what may come from the room: its kinds, of this subject and grade, never something that has the id of an entry
 * of another curriculum here, and deletions only of what is or was in the room.
 */
function fromRoom(lib: Library, remote: Map<string, unknown>, base: Base, s: RoomScope): Map<string, unknown> {
  const out = new Map<string, unknown>();
  const own = roomLibrary(lib, s);
  const elsewhere = elsewhereIds(lib, s);
  const modules = new Set(own.modules.map((m) => m.id));
  for (const [key, value] of remote) {
    if (key[0] !== 'm' || key[1] !== ':') continue;
    const m = readModule(value);
    if (m && inScope(m, s) && !elsewhere.has(m.id)) {
      modules.add(m.id);
      out.set(key, value);
    }
  }
  const known = new Set([...modules, ...own.lessons.map((l) => l.id), ...(own.figuren ?? []).map((f) => f.id), ...(own.extras ?? []).map((e) => e.id), ...baseIds(base).filter((id) => !elsewhere.has(id))]);
  for (const [key, value] of remote) {
    if (!roomKey(key) || key[0] === 'm' || key === 'd') continue;
    const item = key[0] === 'l' ? readLesson(value) : key[0] === 'c' ? readFigur(value) : readExtra(value);
    if (!item || elsewhere.has(item.id)) continue;
    if ('moduleId' in item ? !modules.has(item.moduleId) : !inScope(item, s)) continue;
    known.add(item.id);
    out.set(key, value);
  }
  const d = remote.get('d');
  if (isObj(d)) out.set('d', Object.fromEntries(Object.entries(d).filter(([id]) => known.has(id))));
  return out;
}

/** Puts the merged room part back into the whole library, in the order it had. */
function fold<T extends { id: string }>(all: T[], before: T[], after: T[]): T[] {
  const was = new Set(before.map((x) => x.id));
  const now = new Map(after.map((x) => [x.id, x]));
  const out = all.flatMap((x) => (!was.has(x.id) ? [x] : now.has(x.id) ? [now.get(x.id)!] : []));
  for (const x of after) if (!was.has(x.id)) out.push(x);
  return out;
}

/**
 * Takes in what came from the room (`remote`: key → value). Pure, like `mergeRemote`, whose rules it follows on the
 * room's part of the library; the rest of the library stays as it is. A lesson keeps the Tafelbilder it has here.
 */
export function mergeRoom(lib: Library, remote: Map<string, unknown>, base: Base, s: RoomScope, now = Date.now()): MergeResult {
  const part = roomLibrary(lib, s, base);
  // The lessons with their Tafelbilder: merged as they are here (a conflict keeps them in the earlier version).
  const lessons = lib.lessons.filter((l) => part.lessons.some((x) => x.id === l.id));
  const r0 = mergeRemote({ ...part, lessons }, fromRoom(lib, remote, base, s), base, now);
  // The untouched sample goes on joining, but not a module whose lessons were worked on here (they would hang without it).
  const worked = new Set(lessons.filter((l) => l.updatedAt > 0).map((l) => l.moduleId));
  const saved = part.modules.filter((m) => r0.removedModules.includes(m.id) && worked.has(m.id) && !(lib.deleted[m.id] >= m.updatedAt) && !(r0.library.deleted[m.id] >= m.updatedAt));
  const r = saved.length ? { ...r0, removedModules: r0.removedModules.filter((id) => !saved.some((m) => m.id === id)), library: { ...r0.library, modules: [...r0.library.modules, ...saved] } } : r0;
  const boardsOf = new Map(lessons.map((l) => [l.id, l.boards]));
  const withBoards = <L extends { id: string; boards: unknown[] }>(l: L): L => {
    const b = boardsOf.get(l.id) ?? [];
    return l.boards === b || (!b.length && !l.boards.length) ? l : { ...l, boards: b };
  };
  const changed = r.lessons.map(withBoards);
  const merged = r.library.lessons.map(withBoards);
  const library: Library = {
    ...lib,
    modules: fold(lib.modules, part.modules, r.library.modules),
    lessons: fold(lib.lessons, lessons, merged),
    figuren: fold(lib.figuren ?? [], part.figuren ?? [], r.library.figuren ?? []),
    extras: fold(lib.extras ?? [], part.extras ?? [], r.library.extras ?? []),
    deleted: { ...lib.deleted, ...r.library.deleted },
  };
  return {
    ...r,
    library,
    lessons: changed,
    settings: false,
    keep: r.keep.map((k) => ({ ...k, reason: k.reason.includes('diesem Gerät') ? 'Deine Fassung (vor dem gemeinsamen Abgleich)' : 'Fassung aus dem gemeinsamen Curriculum' })),
    room: `${s.subject} ${s.grade}`,
  };
}
