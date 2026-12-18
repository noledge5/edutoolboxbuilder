// The library in IndexedDB: one entry per module and per lesson, so saving a worksheet writes only that lesson.
import { del, delMany, get, getMany, keys, set, setMany } from 'idb-keyval';
import { addVersion, libraryFromOldDoc, purgeTrash, seedLibrary } from '../library/model';
import { readDeleted, readExtra, readHandout, readLesson, readModule, readSettings, readTrash, readVersions } from '../library/read';
import type { ExtraPaket, Figur, Lesson, LessonVersion, Library, MeineFassung, Mitschrift, Module, Nachbereitung, Settings, TrashEntry } from '../library/types';
import { figurFiles, readFigur } from '../library/figuren';
import { readReview } from '../library/nachbereitung';
import { mineFiles, readMine } from '../library/meinefassung';
import { mitschriftFiles, readMitschrift } from '../library/mitschrift';
import type { Handout } from '../share/assignment';
import { clipImages, readClips, type Clip } from '../model/clips';
import { slideImages } from '../model/slides';
import { extraBilder } from '../lernquest/extra';
import { materialFiles } from '../library/material';
import { deleteOldDoc, deleteUnusedImages, kv, loadDoc } from './db';

const SETTINGS = 'lib:einstellungen';
const DELETED = 'lib:geloescht';
const SYNC = 'lib:abgleich';
const TRASH = 'lib:papierkorb';
const VERSIONS = 'fassung:';
const CLIPS = 'lib:ablage';
const MOD = 'modul:';
const LES = 'stunde:';
const HANDOUT = 'austeilung:';
const EXTRA = 'extrapaket:';
const REVIEW = 'nachbereitung:';
/** Meine Fassung (not `fassung:`, that holds the earlier versions of a lesson). */
const MINE = 'meine:';
/** A Figur of a Figurenrunde. */
const FIGUR = 'figur:';
/** A Mitschrift (what was written while presenting, one per session). */
const MITSCHRIFT = 'mitschrift:';
const GITHUB = 'geraet:github';
const RESULTS = 'ergebnisse:';

// Readers live in src/library/read.ts; re-exported for older imports.
export { readDeleted, readSettings } from '../library/read';

export async function loadLibrary(): Promise<Library> {
  // Read only the library's own entries: images stay in the store until a page shows them.
  const wanted = (await keys<string>(kv())).filter((k) => typeof k === 'string' && (k === SETTINGS || k === DELETED || k.startsWith(MOD) || k.startsWith(LES) || k.startsWith(HANDOUT) || k.startsWith(EXTRA) || k.startsWith(REVIEW) || k.startsWith(MINE) || k.startsWith(FIGUR) || k.startsWith(MITSCHRIFT)));
  const values = await getMany<unknown>(wanted, kv());
  const all = wanted.map((k, i) => [k, values[i]] as const);
  const settings = all.find(([k]) => k === SETTINGS)?.[1];
  const modules = all
    .filter(([k]) => k.startsWith(MOD))
    .map(([, v]) => readModule(v))
    .filter((m): m is Module => m !== null);
  const lessons = all
    .filter(([k]) => k.startsWith(LES))
    .map(([, v]) => readLesson(v))
    .filter((l): l is Lesson => l !== null);
  const handouts = all
    .filter(([k]) => k.startsWith(HANDOUT))
    .map(([, v]) => readHandout(v))
    .filter((h): h is Handout => h !== null);
  const extras = all
    .filter(([k]) => k.startsWith(EXTRA))
    .map(([, v]) => readExtra(v))
    .filter((e): e is ExtraPaket => e !== null);
  const reviews = all
    .filter(([k]) => k.startsWith(REVIEW))
    .map(([, v]) => readReview(v))
    .filter((r): r is Nachbereitung => r !== null);
  const mine = all
    .filter(([k]) => k.startsWith(MINE))
    .map(([, v]) => readMine(v))
    .filter((f): f is MeineFassung => f !== null);
  const figuren = all
    .filter(([k]) => k.startsWith(FIGUR))
    .map(([, v]) => readFigur(v))
    .filter((f): f is Figur => f !== null);
  const mitschriften = all
    .filter(([k]) => k.startsWith(MITSCHRIFT))
    .map(([, v]) => readMitschrift(v))
    .filter((m): m is Mitschrift => m !== null);
  if (settings) return { settings: readSettings(settings), modules, lessons, handouts, extras, reviews, mine, figuren, mitschriften, deleted: readDeleted(all.find(([k]) => k === DELETED)?.[1]) };

  // First start with the library: take over the single worksheet of the first version, or start with the sample.
  const old = await loadDoc().catch(() => null);
  const lib = old ? libraryFromOldDoc(old) : seedLibrary();
  await replaceWhole(lib);
  if (old) await deleteOldDoc();
  return lib;
}

/** Makes the stored library exactly `lib` (first start, after a sync): writes everything, removes what is gone. */
export async function replaceWhole(lib: Library): Promise<void> {
  const keep = new Set([
    ...lib.modules.map((m) => MOD + m.id),
    ...lib.lessons.map((l) => LES + l.id),
    ...lib.handouts.map((h) => HANDOUT + h.id),
    ...(lib.extras ?? []).map((e) => EXTRA + e.id),
    ...(lib.reviews ?? []).map((r) => REVIEW + r.id),
    ...(lib.mine ?? []).map((f) => MINE + f.id),
    ...(lib.figuren ?? []).map((f) => FIGUR + f.id),
    ...(lib.mitschriften ?? []).map((m) => MITSCHRIFT + m.id),
  ]);
  const stale = (await keys<string>(kv())).filter((k) => typeof k === 'string' && (k.startsWith(MOD) || k.startsWith(LES) || k.startsWith(HANDOUT) || k.startsWith(EXTRA) || k.startsWith(REVIEW) || k.startsWith(MINE) || k.startsWith(FIGUR) || k.startsWith(MITSCHRIFT)) && !keep.has(k));
  await setMany(
    [
      [SETTINGS, lib.settings] as [string, unknown],
      [DELETED, lib.deleted],
      ...lib.modules.map((m) => [MOD + m.id, m] as [string, unknown]),
      ...lib.lessons.map((l) => [LES + l.id, l] as [string, unknown]),
      ...lib.handouts.map((h) => [HANDOUT + h.id, h] as [string, unknown]),
      ...(lib.extras ?? []).map((e) => [EXTRA + e.id, e] as [string, unknown]),
      ...(lib.reviews ?? []).map((r) => [REVIEW + r.id, r] as [string, unknown]),
      ...(lib.mine ?? []).map((f) => [MINE + f.id, f] as [string, unknown]),
      ...(lib.figuren ?? []).map((f) => [FIGUR + f.id, f] as [string, unknown]),
      ...(lib.mitschriften ?? []).map((m) => [MITSCHRIFT + m.id, m] as [string, unknown]),
    ],
    kv(),
  );
  if (stale.length) await delMany(stale, kv());
}

export const saveSettings = (s: Settings) => set(SETTINGS, s, kv());
export const saveModule = (m: Module) => set(MOD + m.id, m, kv());
export const saveLesson = (l: Lesson) => set(LES + l.id, l, kv());
export const saveDeleted = (d: Record<string, number>) => set(DELETED, d, kv());
export const saveHandout = (h: Handout) => set(HANDOUT + h.id, h, kv());
export const saveExtra = (e: ExtraPaket) => set(EXTRA + e.id, e, kv());
export const deleteExtra = (id: string) => del(EXTRA + id, kv());
export const saveReview = (r: Nachbereitung) => set(REVIEW + r.id, r, kv());
export const deleteReview = (id: string) => del(REVIEW + id, kv());
export const saveMine = (f: MeineFassung) => set(MINE + f.id, f, kv());
export const deleteMine = (id: string) => del(MINE + id, kv());
export const saveFigur = (f: Figur) => set(FIGUR + f.id, f, kv());
export const deleteFigur = (id: string) => del(FIGUR + id, kv());
export const saveMitschrift = (m: Mitschrift) => set(MITSCHRIFT + m.id, m, kv());
export const deleteMitschrift = (id: string) => del(MITSCHRIFT + id, kv());

// — Digital handouts: the GitHub token of this device, and the results read so far (both on this device only) —

export interface GithubSettings {
  token: string;
  repo: string;
}

export const loadGithub = async (): Promise<GithubSettings | null> => {
  const g = await get<GithubSettings>(GITHUB, kv());
  return g && typeof g.token === 'string' && g.token ? g : null;
};
export const saveGithub = (g: GithubSettings | null) => (g ? set(GITHUB, g, kv()) : del(GITHUB, kv()));

/** Decrypted results of a handout, kept after the server has deleted them. */
export interface StoredResult {
  id: number;
  abgabe: string;
  data: unknown;
}
export const loadResults = async (handoutId: string): Promise<StoredResult[]> => (await get<StoredResult[]>(RESULTS + handoutId, kv())) ?? [];
export const saveResults = (handoutId: string, rows: StoredResult[]) => set(RESULTS + handoutId, rows, kv());

export async function deleteEntries(moduleIds: string[], lessonIds: string[]): Promise<void> {
  await delMany([...moduleIds.map((id) => MOD + id), ...lessonIds.map((id) => LES + id)], kv());
}


/** Everything changed up to this time is in the last backup file (on this device). */
export async function loadInSyncUntil(): Promise<number> {
  const s = await get<{ inSyncUntil?: number }>(SYNC, kv());
  return Number(s?.inSyncUntil) || 0;
}

export const saveInSyncUntil = (t: number) => set(SYNC, { inSyncUntil: t }, kv());

// — Trash and earlier versions: on this device only, not in backups —

/** The trash, without what has been in it too long. */
export async function loadTrash(): Promise<TrashEntry[]> {
  return purgeTrash(readTrash(await get(TRASH, kv())), Date.now());
}

export const saveTrash = (trash: TrashEntry[]) => set(TRASH, trash, kv());

export const loadVersions = async (lessonId: string): Promise<LessonVersion[]> => readVersions(await get(VERSIONS + lessonId, kv()));

export const deleteVersions = (lessonIds: string[]) =>
  delMany(
    lessonIds.map((id) => VERSIONS + id),
    kv(),
  );

/** One write after the other per lesson, so quick changes do not lose a version. */
const versionQueue = new Map<string, Promise<void>>();

/** Keeps the lesson as it is now as an earlier version. */
export function keepVersion(lesson: Lesson, reason = ''): Promise<void> {
  const run = (versionQueue.get(lesson.id) ?? Promise.resolve()).then(async () => {
    const versions = await loadVersions(lesson.id);
    await set(VERSIONS + lesson.id, addVersion(versions, lesson, Date.now(), reason), kv());
  });
  const safe = run.catch(() => {});
  versionQueue.set(lesson.id, safe);
  return run;
}

// — The Ablage: blocks put aside for pasting, on this device only —

export const loadClips = async (): Promise<Clip[]> => readClips(await get(CLIPS, kv()));
export const saveClips = (clips: Clip[]) => set(CLIPS, clips, kv());

/** Removes images that nothing uses any more: not the library (with the Extra-Pakete and the Figuren), the trash, an earlier version or the Ablage. */
export async function cleanUpImages(lib: Library): Promise<void> {
  const trash = await loadTrash();
  const clips = await loadClips();
  const versionKeys = (await keys<string>(kv())).filter((k) => typeof k === 'string' && k.startsWith(VERSIONS));
  const versions = (await getMany<unknown>(versionKeys, kv())).flatMap(readVersions).map((v) => v.lesson);
  const all = [...lib.lessons, ...trash.flatMap((e) => e.lessons), ...versions];
  await deleteUnusedImages(
    all.map((l) => l.doc),
    [...all.flatMap((l) => slideImages(l.slides)), ...mineFiles(lib.mine ?? []), ...mitschriftFiles(lib.mitschriften ?? []), ...clipImages(clips), ...extraBilder(lib.extras), ...figurFiles(lib.figuren), ...materialFiles([...lib.modules, ...trash.map((e) => e.module)])],
  );
}
