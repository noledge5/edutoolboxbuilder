// Which curricula (subject + grade) this device plans together with colleagues (ADR 0002): each with the code of its
// room. Kept on this device only, like the pairing code: never in a backup, a Stundenpaket or the library sync.
import { useSyncExternalStore } from 'react';
import { get, set } from 'idb-keyval';
import { kv } from '../storage/db';

export interface Gemeinsam {
  subject: string;
  grade: number;
  /** The code of the room („K7QF-…“, kind `gemeinsam`). */
  code: string;
  /** When this device joined or made it. */
  since: number;
}

const KEY = 'geraet:gemeinsam';

/** Until the Probelauf with the colleagues (end of January 2027), the entry points show only outside the live app, or
 *  where the teacher turned them on (`localStorage.gemeinsam = '1'`). The sync per room is there (B3, `raum.ts`). */
export const GEMEINSAM_SICHTBAR = import.meta.env.MODE !== 'production' || (typeof localStorage !== 'undefined' && localStorage.getItem('gemeinsam') === '1');

export function readGemeinsam(raw: unknown): Gemeinsam[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x): Gemeinsam[] => {
    if (!x || typeof x !== 'object') return [];
    const r = x as Record<string, unknown>;
    const grade = Number(r.grade);
    if (typeof r.subject !== 'string' || !r.subject || !Number.isInteger(grade) || typeof r.code !== 'string' || !r.code) return [];
    return [{ subject: r.subject, grade, code: r.code, since: Number(r.since) || 0 }];
  });
}

let list: Gemeinsam[] = [];
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

export function loadGemeinsam(): Promise<void> {
  loaded ??= get(KEY, kv())
    .then((raw) => {
      list = readGemeinsam(raw);
      notify();
    })
    .catch(() => {});
  return loaded;
}

export const gemeinsamList = () => list;
export const onGemeinsamChange = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));

/** The gemeinsames Curriculum of a subject and grade on this device, if any. */
export const sharedOf = (all: Gemeinsam[], subject: string, grade: number) => all.find((g) => g.subject === subject && g.grade === grade);

/** Joins or makes a gemeinsames Curriculum (one per subject and grade), or leaves it with `code` ''. */
export async function setShared(subject: string, grade: number, code: string, now = Date.now()) {
  const rest = list.filter((g) => !(g.subject === subject && g.grade === grade));
  list = code ? [...rest, { subject, grade, code, since: now }] : rest;
  notify();
  await set(KEY, list, kv());
}

export function useGemeinsam(): Gemeinsam[] {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      void loadGemeinsam();
      return () => void listeners.delete(f);
    },
    () => list,
  );
}
