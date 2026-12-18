// What the automatic sync sends and how it takes in what came from the other device. Every module, lesson and
// handout is one entry ("m:<id>", "l:<id>", "h:<id>"; private ones: "n:" Nachbereitung, "f:" Meine Fassung, "u:" Mitschrift), plus the settings ("s") and the deletions ("d"). `base` remembers
// per entry the `updatedAt` both sides last agreed on: newer here means "send", newer there means "take", both newer
// is a conflict. The newest wins; for a lesson the other side is kept as an earlier version.
import { readExtra, readHandout, readLesson, readModule, readSettings } from '../library/read';
import type { ExtraPaket, Figur, Lesson, Library, MeineFassung, Mitschrift, Module, Nachbereitung, Settings } from '../library/types';
import { readFigur } from '../library/figuren';
import { readReview } from '../library/nachbereitung';
import { readMine } from '../library/meinefassung';
import { readMitschrift } from '../library/mitschrift';
import type { Handout } from '../share/assignment';
import { isObj } from '../model/text';
import { unionMaterial } from '../library/material';

/** The newer module with what the other version put into its Materialpool since `since` (dated on, so it goes back). */
function withPoolOf(winner: Module, other: Module, since: number): Module {
  const material = unionMaterial(winner.material ?? [], other.material ?? [], since);
  return material === (winner.material ?? []) ? winner : { ...winner, material, updatedAt: Math.max(winner.updatedAt, other.updatedAt) + 1 };
}

export type Base = Record<string, number>;

export interface Entry {
  key: string;
  updatedAt: number;
  value: unknown;
}

const maxOf = (d: Record<string, number>) => Object.values(d).reduce((a, b) => Math.max(a, b), 0);

/** All entries of the library that could go to the server (untouched sample data has `updatedAt` 0 and stays). */
export function entriesOf(lib: Library): Entry[] {
  return [
    ...lib.modules.map((m) => ({ key: `m:${m.id}`, updatedAt: m.updatedAt, value: m })),
    ...lib.lessons.map((l) => ({ key: `l:${l.id}`, updatedAt: l.updatedAt, value: l })),
    ...(lib.handouts ?? []).map((h) => ({ key: `h:${h.id}`, updatedAt: h.updatedAt, value: h })),
    ...(lib.extras ?? []).map((e) => ({ key: `x:${e.id}`, updatedAt: e.updatedAt, value: e })),
    ...(lib.reviews ?? []).map((r) => ({ key: `n:${r.id}`, updatedAt: r.updatedAt, value: r })),
    ...(lib.mine ?? []).map((f) => ({ key: `f:${f.id}`, updatedAt: f.updatedAt, value: f })),
    ...(lib.figuren ?? []).map((f) => ({ key: `c:${f.id}`, updatedAt: f.updatedAt, value: f })),
    ...(lib.mitschriften ?? []).map((m) => ({ key: `u:${m.id}`, updatedAt: m.updatedAt, value: m })),
    { key: 's', updatedAt: lib.settings.updatedAt, value: lib.settings },
    { key: 'd', updatedAt: maxOf(lib.deleted), value: lib.deleted },
  ];
}

/**
 * What changed here since the last agreement with the server. An untouched module (the sample) goes along once when
 * one of its lessons was changed, so the lesson does not arrive without its module.
 */
export function toSend(lib: Library, base: Base): Entry[] {
  const touched = new Set(lib.lessons.filter((l) => l.updatedAt > 0).map((l) => l.moduleId));
  return entriesOf(lib).filter((e) =>
    e.key === 'd'
      ? unsentDeletion(lib.deleted, base)
      : (e.updatedAt > 0 && e.updatedAt > (base[e.key] ?? 0)) || (e.updatedAt === 0 && e.key.startsWith('m:') && base[e.key] === undefined && touched.has(e.key.slice(2))),
  );
}

/**
 * Whether a deletion is not yet known to the server. Kept per id (`d:<id>` in the base), not by the newest time: a
 * deletion that arrives later through the other sync (own devices or a gemeinsames Curriculum) with an older time, or
 * after a colleague's clock ran ahead, still goes on.
 */
const unsentDeletion = (deleted: Record<string, number>, base: Base) => Object.entries(deleted).some(([id, t]) => t > (base[`d:${id}`] ?? 0));

/** Notes in the base that the server has this entry now (a list of deletions: each of them). */
export function agreed(base: Base, e: Entry) {
  base[e.key] = e.updatedAt;
  if (e.key === 'd' && isObj(e.value)) for (const [id, t] of Object.entries(e.value)) base[`d:${id}`] = Math.max(base[`d:${id}`] ?? 0, Number(t) || 0);
}

export interface MergeResult {
  library: Library;
  base: Base;
  /** Changed here, to store. */
  modules: Module[];
  lessons: Lesson[];
  handouts: Handout[];
  extras: ExtraPaket[];
  settings: boolean;
  deleted: boolean;
  removedModules: string[];
  removedLessons: string[];
  /** Extra-Pakete deleted on the other device. */
  removedExtras: string[];
  /** Nachbereitungen changed there (to store) and deleted there. */
  reviews: Nachbereitung[];
  removedReviews: string[];
  /** Meine Fassungen changed there (to store) and deleted there; lessons whose Meine Fassung changed on both devices. */
  mine: MeineFassung[];
  removedMine: string[];
  mineConflicts: string[];
  /** Figuren of Figurenrunden changed there (to store) and deleted there. */
  figuren: Figur[];
  removedFiguren: string[];
  /** Mitschriften changed there (to store) and deleted there. */
  mitschriften: Mitschrift[];
  removedMitschriften: string[];
  /** The side of a conflict that lost, to keep as an earlier version of its lesson. */
  keep: { lesson: Lesson; reason: string }[];
  /** Titles of lessons changed on both devices. */
  conflicts: string[];
  /** Entries taken from the other device. */
  taken: number;
  /** Set when it came from the room of a gemeinsames Curriculum („Englisch 5“), not from the teacher's other device. */
  room?: string;
}


/** Settings changed on both devices: the newer ones, with the subjects, class profiles and Canva templates of both. */
function mergeSettings(here: Settings, there: Settings, now: number): Settings {
  const subjects = [...there.subjects];
  for (const s of here.subjects) if (!subjects.includes(s)) subjects.push(s);
  const newer = there.updatedAt > here.updatedAt ? there : here;
  const older = newer === there ? here : there;
  const templates = older.canvaTemplates || newer.canvaTemplates ? { canvaTemplates: { ...older.canvaTemplates, ...newer.canvaTemplates } } : {};
  return { ...newer, subjects, classProfiles: { ...older.classProfiles, ...newer.classProfiles }, ...templates, updatedAt: now };
}

/**
 * Takes in the entries from the server (`remote`: key → value, the newest per key). Pure: the caller stores what the
 * result lists. `now` stamps settings merged from both sides, so they go back to the server.
 */
export function mergeRemote(lib: Library, remote: Map<string, unknown>, base: Base, now = Date.now()): MergeResult {
  const nextBase = { ...base };
  const modules = new Map(lib.modules.map((m) => [m.id, m]));
  const lessons = new Map(lib.lessons.map((l) => [l.id, l]));
  const handouts = new Map((lib.handouts ?? []).map((h) => [h.id, h]));
  const changedM = new Map<string, Module>();
  const changedL = new Map<string, Lesson>();
  const changedH = new Map<string, Handout>();
  const extras = new Map((lib.extras ?? []).map((e) => [e.id, e]));
  const changedX = new Map<string, ExtraPaket>();
  const reviews = new Map((lib.reviews ?? []).map((r) => [r.id, r]));
  const changedN = new Map<string, Nachbereitung>();
  const mine = new Map((lib.mine ?? []).map((f) => [f.id, f]));
  const changedF = new Map<string, MeineFassung>();
  const figuren = new Map((lib.figuren ?? []).map((f) => [f.id, f]));
  const changedC = new Map<string, Figur>();
  const mitschriften = new Map((lib.mitschriften ?? []).map((m) => [m.id, m]));
  const changedU = new Map<string, Mitschrift>();
  const mineConflicts: string[] = [];
  const keep: MergeResult['keep'] = [];
  const conflicts: string[] = [];
  let settings = lib.settings;
  let settingsChanged = false;
  const deleted = { ...lib.deleted };
  let deletedChanged = false;
  let taken = 0;

  // Deletions first: an entry deleted on either side stays deleted unless it was changed after that.
  const theirDeleted = remote.get('d');
  if (isObj(theirDeleted)) {
    for (const [id, t] of Object.entries(theirDeleted)) {
      const time = Number(t);
      if (Number.isFinite(time) && time > (deleted[id] ?? 0)) {
        deleted[id] = time;
        deletedChanged = true;
      }
    }
    // The server knows these deletions; if this device knows more, the merged list goes back.
    const knowsMore = Object.entries(lib.deleted).some(([id, t]) => t > (Number(theirDeleted[id]) || 0));
    nextBase.d = knowsMore ? 0 : Math.max(nextBase.d ?? 0, maxOf(deleted));
    for (const [id, t] of Object.entries(theirDeleted)) if (Number(t) === deleted[id]) nextBase[`d:${id}`] = deleted[id];
  }

  const first = Object.keys(base).length === 0;
  let remoteHasContent = false;

  for (const [key, value] of remote) {
    if (key === 'd') continue;
    if (key === 's') {
      const there = readSettings(value);
      const b = base.s ?? 0;
      if (there.updatedAt > settings.updatedAt) {
        if (settings.updatedAt > b && settings.updatedAt > 0) settings = mergeSettings(settings, there, now);
        else settings = there;
        settingsChanged = true;
        taken++;
      }
      nextBase.s = Math.max(b, there.updatedAt);
      continue;
    }
    const kind = key[0];
    if (kind === 'n') {
      // A Nachbereitung: the newer one wins.
      const r = readReview(value);
      if (!r) continue;
      nextBase[key] = Math.max(base[key] ?? 0, r.updatedAt);
      if ((deleted[r.id] ?? -1) >= r.updatedAt) continue;
      if (r.updatedAt > (reviews.get(r.id)?.updatedAt ?? -1)) {
        changedN.set(r.id, r);
        reviews.set(r.id, r);
        taken++;
      }
      continue;
    }
    if (kind === 'f') {
      // Meine Fassung, between the teacher's own devices: the newer one wins (changed on both: reported). What was
      // marked „Gesehen“ stays seen on both (it is not a change of its own, so it never undoes one).
      const there = readMine(value);
      if (!there) continue;
      const b = base[key] ?? 0;
      nextBase[key] = Math.max(b, there.updatedAt);
      if ((deleted[there.id] ?? -1) >= there.updatedAt) continue;
      const here = mine.get(there.id);
      const seen = Math.max(there.seen, here?.seen ?? 0);
      if (!here || there.updatedAt > here.updatedAt) {
        if (here && here.updatedAt > b) mineConflicts.push(there.lessonId);
        const f = { ...there, seen };
        changedF.set(f.id, f);
        mine.set(f.id, f);
        taken++;
      } else {
        if (there.updatedAt < here.updatedAt && there.updatedAt > b) mineConflicts.push(there.lessonId);
        if (seen > here.seen) {
          const f = { ...here, seen };
          changedF.set(f.id, f);
          mine.set(f.id, f);
        }
      }
      continue;
    }
    if (kind === 'c') {
      const f = readFigur(value);
      if (!f) continue;
      nextBase[key] = Math.max(base[key] ?? 0, f.updatedAt);
      if ((deleted[f.id] ?? -1) >= f.updatedAt) continue;
      if (f.updatedAt > (figuren.get(f.id)?.updatedAt ?? -1)) {
        changedC.set(f.id, f);
        figuren.set(f.id, f);
        taken++;
      }
      continue;
    }
    if (kind === 'u') {
      // A Mitschrift, between the teacher's own devices: the newer one wins (one session is written on one device).
      const m = readMitschrift(value);
      if (!m) continue;
      nextBase[key] = Math.max(base[key] ?? 0, m.updatedAt);
      if ((deleted[m.id] ?? -1) >= m.updatedAt) continue;
      if (m.updatedAt > (mitschriften.get(m.id)?.updatedAt ?? -1)) {
        changedU.set(m.id, m);
        mitschriften.set(m.id, m);
        taken++;
      }
      continue;
    }
    if (kind === 'x') {
      const e = readExtra(value);
      if (!e) continue;
      nextBase[key] = Math.max(base[key] ?? 0, e.updatedAt);
      if ((deleted[e.id] ?? -1) >= e.updatedAt) continue;
      if (e.updatedAt > (extras.get(e.id)?.updatedAt ?? -1)) {
        changedX.set(e.id, e);
        extras.set(e.id, e);
        taken++;
      }
      continue;
    }
    const item = kind === 'm' ? readModule(value) : kind === 'l' ? readLesson(value) : kind === 'h' ? readHandout(value) : null;
    if (!item) continue;
    remoteHasContent ||= kind === 'm' || kind === 'l';
    const b = base[key] ?? 0;
    nextBase[key] = Math.max(b, item.updatedAt);
    if ((deleted[item.id] ?? -1) >= item.updatedAt) continue;
    const local = kind === 'm' ? modules.get(item.id) : kind === 'l' ? lessons.get(item.id) : handouts.get(item.id);
    const lu = local?.updatedAt ?? -1;
    if (item.updatedAt > lu) {
      if (kind === 'l' && local && lu > b) {
        keep.push({ lesson: local as Lesson, reason: 'Fassung von diesem Gerät (vor dem Abgleich)' });
        conflicts.push((item as Lesson).title);
      }
      if (kind === 'm') {
        // Changed here too: what this device put into the Materialpool meanwhile stays.
        const m = local && lu > b ? withPoolOf(item as Module, local as Module, b) : (item as Module);
        changedM.set(item.id, m), modules.set(item.id, m);
      } else if (kind === 'l') changedL.set(item.id, item as Lesson), lessons.set(item.id, item as Lesson);
      else changedH.set(item.id, item as Handout), handouts.set(item.id, item as Handout);
      taken++;
    } else if (kind === 'm' && local && item.updatedAt < lu && item.updatedAt > b) {
      // Changed there too, but later here: this one stays, with what the other device put into the Materialpool.
      const m = withPoolOf(local as Module, item as Module, b);
      if (m !== local) changedM.set(item.id, m), modules.set(item.id, m);
    } else if (kind === 'l' && item.updatedAt < lu && item.updatedAt > b) {
      // Changed there too, but later here: this one stays, the other device's version is kept.
      keep.push({ lesson: item as Lesson, reason: 'Fassung vom anderen Gerät (vor dem Abgleich)' });
      conflicts.push((local as Lesson).title);
    }
  }

  // The first sync with a library that has content: the untouched sample of this device goes, unless the other
  // device has it too.
  const removedModules: string[] = [];
  const removedLessons: string[] = [];
  const gone = (key: string, id: string, updatedAt: number) => (deleted[id] ?? -1) >= updatedAt || (first && remoteHasContent && updatedAt === 0 && !remote.has(key));
  for (const m of [...modules.values()])
    if (gone(`m:${m.id}`, m.id, m.updatedAt)) {
      modules.delete(m.id);
      changedM.delete(m.id);
      if (lib.modules.some((x) => x.id === m.id)) removedModules.push(m.id);
    }
  for (const l of [...lessons.values()])
    if (gone(`l:${l.id}`, l.id, l.updatedAt)) {
      lessons.delete(l.id);
      changedL.delete(l.id);
      if (lib.lessons.some((x) => x.id === l.id)) removedLessons.push(l.id);
    }
  for (const h of [...handouts.values()]) if ((deleted[h.id] ?? -1) >= h.updatedAt) handouts.delete(h.id);
  const removedExtras: string[] = [];
  for (const e of [...extras.values()])
    if ((deleted[e.id] ?? -1) >= e.updatedAt) {
      extras.delete(e.id);
      changedX.delete(e.id);
      if ((lib.extras ?? []).some((x) => x.id === e.id)) removedExtras.push(e.id);
    }

  const removedReviews: string[] = [];
  for (const r of [...reviews.values()])
    if ((deleted[r.id] ?? -1) >= r.updatedAt) {
      reviews.delete(r.id);
      changedN.delete(r.id);
      if ((lib.reviews ?? []).some((x) => x.id === r.id)) removedReviews.push(r.id);
    }

  const removedMine: string[] = [];
  for (const f of [...mine.values()])
    if ((deleted[f.id] ?? -1) >= f.updatedAt) {
      mine.delete(f.id);
      changedF.delete(f.id);
      if ((lib.mine ?? []).some((x) => x.id === f.id)) removedMine.push(f.id);
    }

  const removedFiguren: string[] = [];
  for (const f of [...figuren.values()])
    if ((deleted[f.id] ?? -1) >= f.updatedAt) {
      figuren.delete(f.id);
      changedC.delete(f.id);
      if ((lib.figuren ?? []).some((x) => x.id === f.id)) removedFiguren.push(f.id);
    }

  const removedMitschriften: string[] = [];
  for (const m of [...mitschriften.values()])
    if ((deleted[m.id] ?? -1) >= m.updatedAt) {
      mitschriften.delete(m.id);
      changedU.delete(m.id);
      if ((lib.mitschriften ?? []).some((x) => x.id === m.id)) removedMitschriften.push(m.id);
    }

  return {
    library: { ...lib, settings, modules: [...modules.values()], lessons: [...lessons.values()], handouts: [...handouts.values()], extras: [...extras.values()], reviews: [...reviews.values()], mine: [...mine.values()], figuren: [...figuren.values()], mitschriften: [...mitschriften.values()], deleted },
    base: nextBase,
    modules: [...changedM.values()],
    lessons: [...changedL.values()],
    handouts: [...changedH.values()],
    extras: [...changedX.values()],
    removedExtras,
    reviews: [...changedN.values()],
    removedReviews,
    mine: [...changedF.values()],
    removedMine,
    mineConflicts,
    figuren: [...changedC.values()],
    removedFiguren,
    mitschriften: [...changedU.values()],
    removedMitschriften,
    settings: settingsChanged,
    deleted: deletedChanged,
    removedModules,
    removedLessons,
    keep,
    conflicts,
    taken,
  };
}
