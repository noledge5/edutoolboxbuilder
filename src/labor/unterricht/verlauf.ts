// Labor Unterricht: Rückgängig and Wiederholen over all pages. Each action knows its page, so undoing a stroke on a
// page out of view can bring that page back into view first.
import type { Strich, Tinte } from './tinte';

export type Aktion =
  | { art: 'dazu'; seite: string; striche: Strich[] }
  | { art: 'weg'; seite: string; striche: { index: number; strich: Strich }[] };

export interface Verlauf {
  zurueck: Aktion[];
  vor: Aktion[];
}

export const LEER: Verlauf = { zurueck: [], vor: [] };
/** How many steps can be undone. */
export const TIEFE = 200;

/** The ink after an action. */
export function anwenden(t: Tinte, a: Aktion): Tinte {
  const liste = t[a.seite] ?? [];
  if (a.art === 'dazu') return { ...t, [a.seite]: [...liste, ...a.striche] };
  const weg = new Set(a.striche.map((s) => s.strich.id));
  return { ...t, [a.seite]: liste.filter((s) => !weg.has(s.id)) };
}

/** The ink before an action: strokes added go, strokes erased come back at their place. */
export function umkehren(t: Tinte, a: Aktion): Tinte {
  const liste = t[a.seite] ?? [];
  if (a.art === 'dazu') {
    const neu = new Set(a.striche.map((s) => s.id));
    return { ...t, [a.seite]: liste.filter((s) => !neu.has(s.id)) };
  }
  const out = [...liste];
  for (const { index, strich } of [...a.striche].sort((x, y) => x.index - y.index)) out.splice(Math.min(index, out.length), 0, strich);
  return { ...t, [a.seite]: out };
}

/** The strokes the eraser takes, with where they stood (for undo). */
export function wegnehmen(t: Tinte, seite: string, ids: Set<string>): Aktion | null {
  const striche = (t[seite] ?? []).flatMap((strich, index) => (ids.has(strich.id) ? [{ index, strich }] : []));
  return striche.length ? { art: 'weg', seite, striche } : null;
}

/** A new action: it can be undone, and what was undone before can no longer be redone. */
export const merken = (v: Verlauf, a: Aktion): Verlauf => ({ zurueck: [...v.zurueck, a].slice(-TIEFE), vor: [] });

export function rueckgaengig(v: Verlauf, t: Tinte): { v: Verlauf; t: Tinte; a: Aktion } | null {
  const a = v.zurueck.at(-1);
  if (!a) return null;
  return { v: { zurueck: v.zurueck.slice(0, -1), vor: [...v.vor, a] }, t: umkehren(t, a), a };
}

export function wiederholen(v: Verlauf, t: Tinte): { v: Verlauf; t: Tinte; a: Aktion } | null {
  const a = v.vor.at(-1);
  if (!a) return null;
  return { v: { zurueck: [...v.zurueck, a], vor: v.vor.slice(0, -1) }, t: anwenden(t, a), a };
}
