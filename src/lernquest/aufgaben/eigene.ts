// Exercises pasted into the Aufgaben-Werkstatt (04.12.2026): Claude's pool answer ({"uebungen": [...]}, a list or one
// exercise, in the drafting format of poolSystem) or exercises in the app's own format (with "id"). Kept on this device.
import { poolAusAntwort, readUebung } from '../fragenpool';
import type { Uebung } from '../types';
import type { Beispiel } from './beispiele';

export const EIGENE_SCHLUESSEL = 'lernquest:werkstatt-eigene';

/** Reads pasted text; every exercise gets an id `eigen-<n>` that is not taken yet. */
export function einlesen(text: string, lang: 'de' | 'en', vergeben: Iterable<string> = []): { neu: Beispiel[]; fehler: string[] } {
  let roh: unknown;
  try {
    roh = JSON.parse(text);
  } catch (e) {
    return { neu: [], fehler: [`Kein gültiges JSON: ${e instanceof Error ? e.message : String(e)}`] };
  }
  const liste = Array.isArray(roh) ? roh : roh && typeof roh === 'object' && Array.isArray((roh as { uebungen?: unknown }).uebungen) ? (roh as { uebungen: unknown[] }).uebungen : [roh];
  const ids = new Set(vergeben);
  let n = 0;
  const neueId = () => {
    while (ids.has(`eigen-${++n}`));
    ids.add(`eigen-${n}`);
    return `eigen-${n}`;
  };
  const neu: Beispiel[] = [];
  const fehler: string[] = [];
  liste.forEach((x, i) => {
    const id = neueId();
    // the app's format first (an exercise from a package or a test), else Claude's drafting format
    const fertig = x && typeof x === 'object' ? readUebung({ ...(x as object), id }) : null;
    let u: Uebung | null = fertig;
    if (!u) {
      try {
        u = poolAusAntwort({ uebungen: [x] }, [], lang === 'en').neu[0] ?? null;
        if (u) u = { ...u, id };
      } catch {
        u = null;
      }
    }
    if (!u) {
      const art = x && typeof x === 'object' && 'art' in x ? String((x as { art: unknown }).art) : '?';
      fehler.push(`Übung ${i + 1} (art „${art}“) ist nicht lesbar: Felder fehlen oder passen nicht zum Format.`);
      return;
    }
    neu.push({ id, titel: `Eigene ${i + 1}`, lang, u });
  });
  return { neu, fehler };
}

/** The pasted exercises kept on this device. */
export function ladeEigene(): Beispiel[] {
  try {
    const x = JSON.parse(localStorage.getItem(EIGENE_SCHLUESSEL) ?? '[]') as Beispiel[];
    return Array.isArray(x) ? x.filter((b) => b && typeof b.id === 'string' && readUebung(b.u)) : [];
  } catch {
    return [];
  }
}

export function speichereEigene(liste: Beispiel[]) {
  try {
    localStorage.setItem(EIGENE_SCHLUESSEL, JSON.stringify(liste));
  } catch {
    // private mode: the pasted exercises live until the page is closed
  }
}
