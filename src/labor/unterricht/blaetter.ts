// Labor Unterricht, stage 9: the teacher's own worksheets. The lab reads the Baukasten's library on this device and
// never writes into it: what is written on a sheet stays in the lab's own database (speicher.ts). A sheet that was
// written on is kept as it was (festhalten), because ink lies at places on the page: a sheet changed later in the
// Baukasten would slide away under it.
import { getMany, keys } from 'idb-keyval';
import { docForLesson, gradeLabel, isWorkedOut } from '../../library/model';
import { readLesson, readModule } from '../../library/read';
import type { Lesson, Module } from '../../library/types';
import type { Doc } from '../../model/types';
import { PLAIN_VARIANT, variantDoc } from '../../model/variants';
import { kv } from '../../storage/kv';

/** A lesson with its module: all a worksheet needs to be printed. */
export interface Blatt {
  modul: Module;
  stunde: Lesson;
}

export interface BlattStunde {
  id: string;
  nummer: number;
  titel: string;
  /** How many sheets it has (teacher pages not counted). */
  blaetter: number;
}

export interface BlattModul {
  id: string;
  /** "Geographie · Klasse 9" */
  fach: string;
  titel: string;
  stunden: BlattStunde[];
}

const blattseiten = (l: Lesson) => l.doc.pages.filter((p) => p.type !== 'lehrkraft' && p.blocks.length > 0).length;

/** The lessons with a worksheet by module, the module worked on last first; lessons in their order. */
export function blattListe(module: Module[], stunden: Lesson[]): BlattModul[] {
  return module
    .map((m) => ({ m, liste: stunden.filter((l) => l.moduleId === m.id && !l.takenOut && isWorkedOut(l) && blattseiten(l) > 0).sort((a, b) => a.number - b.number) }))
    .filter(({ liste }) => liste.length > 0)
    .sort((a, b) => Math.max(...b.liste.map((l) => l.updatedAt)) - Math.max(...a.liste.map((l) => l.updatedAt)))
    .map(({ m, liste }) => ({
      id: m.id,
      fach: `${m.subject} · ${gradeLabel(m)}`,
      titel: m.title,
      stunden: liste.map((l) => ({ id: l.id, nummer: l.number, titel: l.title, blaetter: blattseiten(l) })),
    }));
}

/** Every word typed must be found in the lesson, its module or its subject. */
export function blattSuche(liste: BlattModul[], suche: string): BlattModul[] {
  const worte = suche.toLowerCase().split(/\s+/).filter(Boolean);
  if (!worte.length) return liste;
  return liste
    .map((m) => ({
      ...m,
      stunden: m.stunden.filter((s) => {
        const text = `${m.fach} ${m.titel} ${s.titel}`.toLowerCase();
        return worte.every((w) => text.includes(w));
      }),
    }))
    .filter((m) => m.stunden.length > 0);
}

/** The worksheet as printed, version "Alle Aufgaben". */
export const blattDoc = (b: Blatt): Doc => variantDoc(docForLesson(b.modul, b.stunde), PLAIN_VARIANT);

/** What is kept of a sheet that was written on: the lesson without its slides, Tafelbilder and questions. */
export const festhalten = (modul: Module, stunde: Lesson): Blatt => ({ modul, stunde: { ...stunde, slides: [], boards: [], pool: undefined, poolHilfe: undefined } });

/** A kept sheet read back leniently; null when it cannot be read. */
export function festLesen(raw: unknown): Blatt | null {
  if (!raw || typeof raw !== 'object') return null;
  const { modul, stunde } = raw as { modul?: unknown; stunde?: unknown };
  const m = readModule(modul);
  const l = readLesson(stunde);
  return m && l && l.doc.pages.length ? { modul: m, stunde: l } : null;
}

/** Whether the lesson prints differently now than the kept sheet. */
export const neuerImBaukasten = (fest: Blatt, jetzt: Blatt | null): boolean => !!jetzt && JSON.stringify(blattDoc(festhalten(fest.modul, fest.stunde))) !== JSON.stringify(blattDoc(festhalten(jetzt.modul, jetzt.stunde)));

/** Modules and lessons of the Baukasten on this device, only read (its own loader would seed an empty library). */
export async function ladeBibliothek(): Promise<{ module: Module[]; stunden: Lesson[] }> {
  const alle = (await keys<string>(kv())).filter((k) => typeof k === 'string' && (k.startsWith('modul:') || k.startsWith('stunde:')));
  const werte = await getMany<unknown>(alle, kv());
  return {
    module: werte.flatMap((v, i) => (alle[i].startsWith('modul:') ? (readModule(v) ?? []) : [])),
    stunden: werte.flatMap((v, i) => (alle[i].startsWith('stunde:') ? (readLesson(v) ?? []) : [])),
  };
}

/** One lesson with its module; null when it is not (or no longer) on this device. */
export async function ladeBlatt(id: string): Promise<Blatt | null> {
  const [roh] = await getMany<unknown>([`stunde:${id}`], kv());
  const stunde = readLesson(roh);
  if (!stunde) return null;
  const [m] = await getMany<unknown>([`modul:${stunde.moduleId}`], kv());
  const modul = readModule(m);
  return modul && !stunde.takenOut && blattseiten(stunde) > 0 ? { modul, stunde } : null;
}
