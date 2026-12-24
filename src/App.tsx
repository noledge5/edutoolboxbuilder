import { useCallback, useEffect, useRef, useState } from 'react';
import {
  changedSince,
  docForLesson,
  duplicateLesson,
  earlierLessons,
  favoriteBlocks,
  lessonFromDoc,
  lessonsOf,
  modulesOf,
  newLesson,
  newModule,
  restoreFromTrash,
  slideContext,
  subjectsOf,
  syncLibrary,
  toTrash,
  vocabTestLesson,
  gradeVocab,
  inOrder,
  practiceLesson,
  vocabLesson,
  changedByMe,
} from './library/model';
import { noteRecent } from './library/recent';
import type { Here, SearchEntry } from './library/search';
import { SearchContext } from './library/SearchButton';
import { handoutPages, handoutTitle, type AssignmentPage, type Handout } from './share/assignment';
import { whenText } from './library/when';
import { enterFullscreen } from './slides/fullscreen';
import type { Slide } from './model/slides';
import { subjectColor, subjectTint } from './library/subjectColor';
import { Shell } from './shell/Shell';
import { Sidebar, SIDEBAR_DIALOGS } from './shell/Sidebar';
import { Overview } from './library/Overview';
import { go, useRoute } from './library/router';
import { addPackage, type ImportResult, type ParsedPackage } from './library/package';
import type { ExtraPaket, Figur, Lesson, LessonVersion, Library, MeineFassung, Mitschrift, Module, Nachbereitung, Settings, TrashEntry } from './library/types';
import { figurName } from './library/figuren';
import { asMine, makeMine, mineOf, newsText, orphanMines, sharedNews, withMine } from './library/meinefassung';
import { mitschriftenOf, orphanMitschriften, thisDevice, withMitschrift } from './library/mitschrift';
import type { MineBarProps } from './library/MineBar';
import { dayOf, REVIEW_AFTER_MS, reviewBefore, reviewId, reviewOf, reviewText, withReview } from './library/nachbereitung';
import type { Block, Doc } from './model/types';
import { createPackageFile, createPlanFile, downloadBlob, packageFileName, readAnyFile, safeFileName, type OpenedFile } from './storage/backup';
import { BW_2026_27 } from './library/yearplan';
import { insertLesson, putBack, takeOut } from './library/lessonorder';
import { lessonContext } from './ai/context';
import { recallQuestions, warmupItems } from './model/abruf';
import { subjectBlocks } from './model/geruest';
import { AiGradeContext } from './ai/gradeContext';
import { classNotes, ClassNotesContext } from './ai/classNotes';
import { forgetShared, lockKey, ROOM_KEY_ENTRY, sharedKeyOf } from './ai/shared';
import { vocabCsv, vocabTestRows } from './model/language';
import { fieldsOf, mergeFields, moduleVocab } from './library/wordfields';
import { blocksFor, materialOf } from './library/material';
import { getImage } from './storage/db';
import type { Material } from './library/types';
import { requestPersistentStorage } from './storage/db';
import { AutoSync, type SyncStatus } from './sync/engine';
import { GEMEINSAM_SICHTBAR, setShared, sharedOf, useGemeinsam } from './sync/gemeinsam';
import { personName } from './library/read';
import type { MergeResult } from './sync/merge';
import * as store from './storage/library';
import { errorText } from './ui/errorText';
import { spaet, vorladen } from './ui/spaet';

/** While a view is on its way; the text shows only when it takes a moment. */
const Warten = (
  <div className="view-wait" aria-busy="true">
    Lädt …
  </div>
);

// The start shows the overview; every other view and dialog is fetched when it opens, or before, once the app is idle.
const Editor = spaet(async () => (await import('./editor/Editor')).Editor, Warten);
const ModuleView = spaet(async () => (await import('./library/ModuleView')).ModuleView, Warten);
const SlidesView = spaet(async () => (await import('./slides/SlidesView')).SlidesView, Warten);
const YearPlanView = spaet(async () => (await import('./library/YearPlanView')).YearPlanView, Warten);
const EvaluationView = spaet(async () => (await import('./share/EvaluationView')).EvaluationView, Warten);
const LernquestView = spaet(async () => (await import('./lernquest/teacher/LernquestView')).LernquestView, Warten);
const FigurenView = spaet(async () => (await import('./library/FigurenView')).FigurenView, Warten);
const SearchDialog = spaet(async () => (await import('./library/SearchDialog')).SearchDialog);
const ShareDialog = spaet(async () => (await import('./share/ShareDialog')).ShareDialog);
const NachbereitungDialog = spaet(async () => (await import('./library/NachbereitungDialog')).NachbereitungDialog);
const VersionsDialog = spaet(async () => (await import('./library/VersionsDialog')).VersionsDialog);
const TrashDialog = spaet(async () => (await import('./library/TrashDialog')).TrashDialog);
const SyncDialog = spaet(async () => (await import('./library/SyncDialog')).SyncDialog);
const GemeinsamDialog = spaet(async () => (await import('./sync/GemeinsamDialog')).GemeinsamDialog);
const CanvaDialog = spaet(async () => (await import('./canva/CanvaDialog')).CanvaDialog);
/** In the order they are likely to be opened. */
const SPAETER = [ModuleView, Editor, SearchDialog, SlidesView, YearPlanView, ShareDialog, NachbereitungDialog, LernquestView, EvaluationView, VersionsDialog, TrashDialog, SyncDialog, GemeinsamDialog, CanvaDialog, FigurenView];
// Opened by a link or a reload in a lesson: its part is fetched together with the library, not after it.
if (/^#\/stunde\//.test(location.hash)) void Editor.laden().catch(() => {});
else if (/^#\/modul\//.test(location.hash)) void ModuleView.laden().catch(() => {});
else if (/^#\/folien\//.test(location.hash)) void SlidesView.laden().catch(() => {});

/** Where a hit of the search is to be shown: a block on the worksheet or a slide, with the words to mark. */
export interface Jump {
  lessonId: string;
  blockId?: string;
  slideId?: string;
  query: string;
  /** Changes with every jump, so a second jump to the same place works too. */
  n: number;
}

const count = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

/** What an import did, in one line: "„Hello“ ist jetzt Modul 1 mit 3 Stunden." or "2 Module neu, 1 ergänzt · 12 Stunden neu (10 geplant)." */
function importNotice(results: ImportResult[]): string {
  const added = results.reduce((k, r) => k + r.added, 0);
  const changed = results.reduce((k, r) => k + r.changed, 0);
  const planned = results.reduce((k, r) => k + r.planned, 0);
  const lessons = [added ? count(added, 'Stunde neu', 'Stunden neu') : '', changed ? count(changed, 'Stunde ergänzt', 'Stunden ergänzt') : ''].filter(Boolean).join(', ');
  const plannedText = planned ? ` (${planned} davon geplant)` : '';
  if (results.length === 1) {
    const [r] = results;
    if (r.action === 'neu') return `Importiert: „${r.module.title}“ ist jetzt Modul ${r.module.number} mit ${count(r.added, 'Stunde', 'Stunden')}${plannedText}.`;
    return `Modul ${r.module.number} „${r.module.title}“ ergänzt${lessons ? `: ${lessons}` : ''}${plannedText}.`;
  }
  const fresh = results.filter((r) => r.action === 'neu').length;
  const merged = results.length - fresh;
  const mods = [fresh ? count(fresh, 'Modul neu', 'Module neu') : '', merged ? `${merged} ergänzt` : ''].filter(Boolean).join(', ');
  return `Importiert: ${mods}${lessons ? ` · ${lessons}` : ''}${plannedText}.`;
}

/** Replaces an unknown address (deleted module or lesson) with the overview. */
function ToOverview() {
  useEffect(() => go({ view: 'overview' }, true), []);
  return null;
}

export function App() {
  const [lib, setLib] = useState<Library | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [otherTab, setOtherTab] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // The last change that can be taken back from a notice ("Rückgängig").
  const [undo, setUndo] = useState<{ text: string; run(): void } | null>(null);
  const [inSyncUntil, setInSyncUntil] = useState(0);
  const [syncOpen, setSyncOpen] = useState(false);
  const [trash, setTrash] = useState<TrashEntry[]>([]);
  const trashRef = useRef(trash);
  trashRef.current = trash;
  const [trashOpen, setTrashOpen] = useState(false);
  /** The lesson whose earlier versions are shown. */
  const [versionsOf, setVersionsOf] = useState<string | null>(null);
  /** Counts restores, so the editor starts again with the restored lesson. */
  const [editorRev, setEditorRev] = useState(0);
  /** When each lesson was last kept as a version in this session. */
  const versionTimes = useRef(new Map<string, number>());
  const [searchOpen, setSearchOpen] = useState(false);
  const [jump, setJump] = useState<Jump | null>(null);
  /** A lesson whose slides start presenting when they open ("Präsentieren" in the module or worksheet). */
  const [presentNext, setPresentNext] = useState<string | null>(null);
  /** A lesson whose slides open with „Mit KI bauen: Folien“ (from the worksheet or the module). */
  const [slidesAiNext, setSlidesAiNext] = useState<string | null>(null);
  const openSlidesAi = (lessonId: string) => {
    setSlidesAiNext(lessonId);
    go({ view: 'slides', id: lessonId });
  };
  /** The lesson whose "Präsi in Canva" dialog is open. */
  const [canvaFor, setCanvaFor] = useState<string | null>(null);
  const present = (lessonId: string) => {
    // Full screen needs the tap itself (the iPad allows it only then), so before the slides open.
    enterFullscreen();
    setPresentNext(lessonId);
    go({ view: 'slides', id: lessonId });
  };
  /** What is being handed out digitally (from the editor). */
  const [sharing, setSharing] = useState<{ lessonId: string; pages: AssignmentPage[]; title: string } | null>(null);
  const started = lib !== null;
  useEffect(() => (started ? vorladen([...SPAETER, ...SIDEBAR_DIALOGS]) : undefined), [started]);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const route = useRoute();
  const routeRef = useRef(route);
  routeRef.current = route;
  const libRef = useRef(lib);
  libRef.current = lib;

  // The automatic sync with the other device (through the server, encrypted with the pairing code).
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ kind: 'aus' });
  const [joinCode, setJoinCode] = useState<string | undefined>();
  const autoSync = useRef<AutoSync | null>(null);
  const applyRemote = useRef<(r: MergeResult) => Promise<void>>(async () => {});

  useEffect(() => {
    let alive = true;
    Promise.all([store.loadLibrary(), store.loadInSyncUntil()])
      .then(async ([loaded, syncedUntil]) => {
        let t = syncedUntil;
        // npm run demo: the demo storage gets the sample library once (only in that mode; its own port, its own storage).
        let l = loaded;
        if (import.meta.env.VITE_DEMO && !l.modules.some((m) => m.id.startsWith('demo-'))) {
          l = (await import('./demo/demoLibrary')).demoLibrary();
          await store.replaceWhole(l);
          // The sample counts as backed up, so no reminder covers the screen.
          t = Date.now();
          await store.saveInSyncUntil(t);
        }
        if (!alive) return;
        setLib(l);
        libRef.current = l;
        setInSyncUntil(t);
        requestPersistentStorage();
        const sync = new AutoSync({ getLib: () => libRef.current, apply: (r) => applyRemote.current(r), onStatus: setSyncStatus });
        autoSync.current = sync;
        sync
          .load()
          .then((on) => (on ? sync.run() : undefined))
          .catch(() => {});
        store
          .loadTrash()
          .then((t) => {
            if (!alive) return;
            setTrash(t);
            store.saveTrash(t).catch(() => {});
            // Meine Fassung and Mitschriften of a lesson gone for good go too (remembered, so a sync does not bring them
            // back).
            const cur = libRef.current ?? l;
            const inTrash = t.flatMap((e) => e.lessons.map((x) => x.id));
            const orphans = orphanMines(cur, inTrash);
            const orphanNotes = orphanMitschriften(cur, inTrash);
            if (orphans.length || orphanNotes.length) {
              const now = Date.now();
              const next = {
                ...cur,
                deleted: { ...cur.deleted, ...Object.fromEntries([...orphans, ...orphanNotes].map((id) => [id, now])) },
                mine: (cur.mine ?? []).filter((f) => !orphans.includes(f.id)),
                mitschriften: (cur.mitschriften ?? []).filter((m) => !orphanNotes.includes(m.id)),
              };
              libRef.current = next;
              setLib(next);
              for (const id of orphans) store.deleteMine(id).catch(() => {});
              for (const id of orphanNotes) store.deleteMitschrift(id).catch(() => {});
              store.saveDeleted(next.deleted).catch(() => {});
            }
            // Images of the trash and of earlier versions stay; only what nothing uses goes.
            store.cleanUpImages(libRef.current ?? l).catch(() => {});
          })
          .catch(() => {});
      })
      .catch((e) => alive && setLoadError(errorText(e)));
    return () => {
      alive = false;
    };
  }, []);

  // Another tab with the Baukasten overwrites the same saved data: say so.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('arbeitsblatt-baukasten');
    ch.onmessage = (e) => {
      if (e.data === 'hallo') ch.postMessage('auch-offen');
      if (e.data === 'hallo' || e.data === 'auch-offen') setOtherTab(true);
    };
    ch.postMessage('hallo');
    return () => ch.close();
  }, []);

  // ⌘K (Ctrl+K) opens the search everywhere, except while presenting.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k' && !document.querySelector('.sl-present')) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    // Capture: parts that keep keys to themselves (the block toolbar) must not swallow it.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // The lessons opened last, for the empty search.
  const openLesson = route.view === 'lesson' || route.view === 'slides' ? route.id : '';
  useEffect(() => {
    // Back to Meine Fassung once the lesson is left.
    setSharedShown((s) => (s.size && [...s].some((id) => id !== openLesson) ? new Set([...s].filter((id) => id === openLesson)) : s));
    if (openLesson) noteRecent(openLesson);
    // A jump from the search is done once its lesson is left.
    setJump((j) => (j && j.lessonId === openLesson ? j : null));
  }, [openLesson]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 12000);
    return () => clearTimeout(t);
  }, [undo]);

  const failed = (e: unknown) => setNotice('Speichern im Browser fehlgeschlagen: ' + errorText(e));
  // A PDF chosen in the module for a new lesson: the lesson's editor takes it and opens "PDF einpflegen".
  const [pendingPdf, setPendingPdf] = useState<{ lessonId: string; file: File } | null>(null);
  const takePdf = useCallback(() => setPendingPdf(null), []);
  // A new Klassenarbeit opens with „Mit KI bauen“.
  const [pendingAi, setPendingAi] = useState<string | null>(null);
  const takeAi = useCallback(() => setPendingAi(null), []);
  /** A change made here carries the teacher's name (ADR 0002: „geändert von“), once she has set one. */
  const byMe = <T extends { changedBy?: string; updatedAt: number }>(x: T, before?: T): T => changedByMe(x, before, libRef.current?.settings.name);
  // Gemeinsame Curricula on this device, and the curriculum whose „Gemeinsam planen“ is open (with a code from a link).
  const gemeinsam = useGemeinsam();
  // One sync per gemeinsames Curriculum (plan step B3): its own room, only that curriculum (`sync/raum.ts`).
  const roomSyncs = useRef(new Map<string, AutoSync>());
  /** The last step (load, start, stop) of each curriculum's sync, so the next one waits for it. */
  const roomReady = useRef(new Map<string, Promise<unknown>>());
  const [roomStatus, setRoomStatus] = useState<Record<string, SyncStatus>>({});
  const libLoaded = !!lib;
  useEffect(() => {
    if (!libLoaded) return;
    const syncs = roomSyncs.current;
    // One chain per curriculum: leaving ends its sync (and deletes its state) before a new one for it loads or starts.
    const chain = (key: string, step: () => Promise<unknown>) => {
      const next = (roomReady.current.get(key) ?? Promise.resolve()).then(step).catch(() => {});
      roomReady.current.set(key, next);
    };
    const wanted = new Map(gemeinsam.map((g) => [`${g.subject}|${g.grade}`, g]));
    for (const [key, sync] of syncs)
      if (!wanted.has(key)) {
        syncs.delete(key);
        setRoomStatus(({ [key]: _, ...rest }) => rest);
        chain(key, () => sync.stop());
      }
    for (const [key, g] of wanted) {
      let sync = syncs.get(key);
      if (!sync) {
        const s: AutoSync = new AutoSync(
          { getLib: () => libRef.current, apply: (r) => applyRemote.current(r), onStatus: (st) => roomSyncs.current.get(key) === s && setRoomStatus((all) => ({ ...all, [key]: st })) },
          { subject: g.subject, grade: g.grade },
        );
        syncs.set(key, s);
        chain(key, () => s.load().then(() => (s.code === g.code ? s.run() : s.start(g.code))));
      } else if (sync.code !== g.code) {
        const s = sync;
        chain(key, () => (s.code === g.code ? Promise.resolve() : s.start(g.code)));
      }
    }
  }, [gemeinsam, libLoaded]);
  const [planShare, setPlanShare] = useState<{ subject: string; grade: number; join?: string } | null>(null);
  const joinLink = route.view === 'plan' ? route.join : undefined;
  useEffect(() => {
    if (route.view !== 'plan' || !joinLink) return;
    setPlanShare({ subject: route.subject, grade: route.grade, join: joinLink });
    go({ view: 'plan', subject: route.subject, grade: route.grade }, true);
  }, [joinLink]);
  // Blocks from the Materialpool („In eine Stunde …“): the lesson's editor puts them in as one undo step.
  const [pendingInsert, setPendingInsert] = useState<{ lessonId: string; key: number; blocks: Block[] } | null>(null);
  const takeInsert = useCallback(() => setPendingInsert(null), []);

  const putModule = useCallback((changed: Module) => {
    const m = byMe(changed, libRef.current?.modules.find((x) => x.id === changed.id));
    setLib((l) => l && { ...l, modules: l.modules.some((x) => x.id === m.id) ? l.modules.map((x) => (x.id === m.id ? m : x)) : [...l.modules, m] });
    store.saveModule(m).catch(failed);
  }, []);

  /** New files for a module's Materialpool (an audio file chosen in „Hörverstehen“ or on a slide). */
  const addMaterial = useCallback(
    (moduleId: string, items: Material[]) => {
      const mod = libRef.current?.modules.find((x) => x.id === moduleId);
      if (mod) putModule({ ...mod, material: [...materialOf(mod), ...items], updatedAt: Date.now() });
    },
    [putModule],
  );

  const putLesson = useCallback((changed: Lesson) => {
    const le = byMe(changed, libRef.current?.lessons.find((x) => x.id === changed.id));
    const put = (l: Library): Library => ({ ...l, lessons: l.lessons.some((x) => x.id === le.id) ? l.lessons.map((x) => (x.id === le.id ? le : x)) : [...l.lessons, le] });
    // An earlier version: how the lesson looked before the first change of a session, then at most every half hour.
    const before = libRef.current?.lessons.find((x) => x.id === le.id);
    const now = Date.now();
    if (before && before !== le && now - (versionTimes.current.get(le.id) ?? 0) > 30 * 60 * 1000) {
      versionTimes.current.set(le.id, now);
      store.keepVersion(before).catch(() => {});
    }
    // At once, so a second change right after this one (slides, then their design) builds on it.
    if (libRef.current) libRef.current = put(libRef.current);
    setLib((l) => l && put(l));
    return store.saveLesson(le);
  }, []);

  const putHandout = useCallback((h: Handout) => {
    const put = (l: Library): Library => ({ ...l, handouts: l.handouts.some((x) => x.id === h.id) ? l.handouts.map((x) => (x.id === h.id ? h : x)) : [...l.handouts, h] });
    if (libRef.current) libRef.current = put(libRef.current);
    setLib((l) => l && put(l));
    store.saveHandout(h).catch(failed);
  }, []);

  /** Lernquest Extra-Pakete: stored at once; deleting one remembers it, so a sync does not bring it back. */
  const putExtra = useCallback((e: ExtraPaket) => {
    const put = (l: Library): Library => {
      const extras = l.extras ?? [];
      return { ...l, extras: extras.some((x) => x.id === e.id) ? extras.map((x) => (x.id === e.id ? e : x)) : [...extras, e] };
    };
    if (libRef.current) libRef.current = put(libRef.current);
    setLib((l) => l && put(l));
    store.saveExtra(e).catch(failed);
  }, []);
  /** Nachbereitung of a lesson (private, its own sync entry); deleting one remembers it, so a sync does not bring it back. */
  const putReview = useCallback((r: Nachbereitung) => {
    const put = (l: Library): Library => ({ ...l, reviews: withReview(l.reviews ?? [], r) });
    if (libRef.current) libRef.current = put(libRef.current);
    setLib((l) => l && put(l));
    store.saveReview(r).catch(failed);
  }, []);
  const removeReview = useCallback((id: string) => {
    const l = libRef.current;
    if (!l) return;
    const deleted = { ...l.deleted, [id]: Date.now() };
    const next = { ...l, deleted, reviews: (l.reviews ?? []).filter((x) => x.id !== id) };
    libRef.current = next;
    setLib(next);
    store.deleteReview(id).catch(failed);
    store.saveDeleted(deleted).catch(failed);
  }, []);
  // The lesson whose Nachbereitung is open (`after`: right after presenting it).
  const [reviewing, setReviewing] = useState<{ lessonId: string; after?: boolean } | null>(null);
  /** Meine Fassung of a lesson (private, its own sync entry); deleting it remembers it, so a sync does not bring it back. */
  const putMine = useCallback((f: MeineFassung) => {
    const put = (l: Library): Library => ({ ...l, mine: withMine(l.mine ?? [], f) });
    if (libRef.current) libRef.current = put(libRef.current);
    setLib((l) => l && put(l));
    return store.saveMine(f);
  }, []);
  const removeMine = useCallback((id: string) => {
    const l = libRef.current;
    if (!l) return;
    const deleted = { ...l.deleted, [id]: Date.now() };
    const next = { ...l, deleted, mine: (l.mine ?? []).filter((x) => x.id !== id) };
    libRef.current = next;
    setLib(next);
    store.deleteMine(id).catch(failed);
    store.saveDeleted(deleted).catch(failed);
  }, []);
  /** A Mitschrift (private, its own sync entry; saved while presenting goes on); deleting one remembers it. */
  const putMitschrift = useCallback((m: Mitschrift) => {
    const put = (l: Library): Library => ({ ...l, mitschriften: withMitschrift(l.mitschriften ?? [], m) });
    if (libRef.current) libRef.current = put(libRef.current);
    setLib((l) => l && put(l));
    store.saveMitschrift(m).catch(failed);
  }, []);
  const removeMitschrift = useCallback((id: string) => {
    const l = libRef.current;
    if (!l) return;
    const deleted = { ...l.deleted, [id]: Date.now() };
    const next = { ...l, deleted, mitschriften: (l.mitschriften ?? []).filter((x) => x.id !== id) };
    libRef.current = next;
    setLib(next);
    store.deleteMitschrift(id).catch(failed);
    store.saveDeleted(deleted).catch(failed);
  }, []);
  /** Saves sheet, slides, their design or the older Tafelbilder: into Meine Fassung when that is what the view showed (`mine`,
   *  fixed when the view opened, so a late save never lands in the other one), else into the shared lesson. */
  const putContent = useCallback(
    (lessonId: string, mine: boolean, patch: Partial<Pick<Lesson, 'doc' | 'slides' | 'slideDesign' | 'boards'>>): Promise<void> => {
      const l = libRef.current;
      if (!l) return Promise.resolve();
      if (mine) {
        const f = mineOf(l, lessonId);
        // Deleted meanwhile: nothing to save into, and the shared lesson is not touched.
        return f ? putMine({ ...f, ...patch, updatedAt: Date.now() }) : Promise.resolve();
      }
      const lesson = l.lessons.find((x) => x.id === lessonId);
      return lesson ? putLesson({ ...lesson, ...patch, updatedAt: Date.now() }) : Promise.resolve();
    },
    [putLesson, putMine],
  );
  /** Lessons whose shared version is shown although the teacher has her own (switched while the lesson is open; outside
   *  it, in the module and the search, Meine Fassung counts). */
  const [sharedShown, setSharedShown] = useState<ReadonlySet<string>>(() => new Set());
  /** The lesson whose Meine Fassung is being made: the open view saves its last change first (on leaving), then the
   *  copy is taken. */
  const [making, setMaking] = useState<string | null>(null);
  useEffect(() => {
    if (!making) return;
    const l = libRef.current;
    const now = l?.lessons.find((x) => x.id === making);
    if (l && now && !mineOf(l, making)) putMine(makeMine(now)).catch(failed);
    setSharedShown((s) => (s.has(making) ? new Set([...s].filter((id) => id !== making)) : s));
    setMaking(null);
  }, [making, putMine]);
  /** Meine Fassung of a lesson, when that is what is shown. */
  const mineShown = (l: Library, lessonId: string) => (sharedShown.has(lessonId) ? null : mineOf(l, lessonId));
  /** Figuren of a Figurenrunde (part of the curriculum, its own sync entry): saved at once, with the teacher's name. */
  const putFigur = useCallback((changed: Figur) => {
    const f = byMe(changed, libRef.current?.figuren?.find((x) => x.id === changed.id));
    const put = (l: Library): Library => {
      const list = l.figuren ?? [];
      return { ...l, figuren: list.some((x) => x.id === f.id) ? list.map((x) => (x.id === f.id ? f : x)) : [...list, f] };
    };
    if (libRef.current) libRef.current = put(libRef.current);
    setLib((l) => l && put(l));
    store.saveFigur(f).catch(failed);
    return f;
  }, []);
  /** A picture or sample set on the Figur as she is now; null when she was deleted meanwhile. */
  const patchFigur = useCallback(
    (id: string, patch: Partial<Figur>): Figur | null => {
      const f = libRef.current?.figuren?.find((x) => x.id === id);
      return f ? putFigur({ ...f, ...patch, updatedAt: Date.now() }) : null;
    },
    [putFigur],
  );
  /** Deletes a Figur and remembers it, so a sync does not bring her back; the notice can take it back. */
  const removeFigur = useCallback(
    (f: Figur) => {
      const l = libRef.current;
      if (!l) return;
      const deleted = { ...l.deleted, [f.id]: Date.now() };
      const next = { ...l, deleted, figuren: (l.figuren ?? []).filter((x) => x.id !== f.id) };
      libRef.current = next;
      setLib(next);
      store.deleteFigur(f.id).catch(failed);
      store.saveDeleted(deleted).catch(failed);
      setUndo({
        text: `„${figurName(f)}“ gelöscht.`,
        run: () => {
          // Newer than the deletion, so the sync keeps her.
          putFigur({ ...f, updatedAt: Date.now() + 1 });
          setUndo(null);
        },
      });
    },
    [putFigur],
  );
  const removeExtra = useCallback((id: string) => {
    const l = libRef.current;
    if (!l) return;
    const deleted = { ...l.deleted, [id]: Date.now() };
    const next = { ...l, deleted, extras: (l.extras ?? []).filter((x) => x.id !== id) };
    libRef.current = next;
    setLib(next);
    store.deleteExtra(id).catch(failed);
    store.saveDeleted(deleted).catch(failed);
  }, []);

  const putSettings = useCallback((s: Settings) => {
    const next = { ...s, updatedAt: Date.now() };
    setLib((l) => l && { ...l, settings: next });
    store.saveSettings(next).catch(failed);
  }, []);

  const putTrash = (t: TrashEntry[]) => {
    trashRef.current = t;
    setTrash(t);
    store.saveTrash(t).catch(failed);
  };

  /**
   * Moves modules and lessons to the trash, and remembers them as deleted so a sync with the other device does not
   * bring them back. The notice can take it back. `trashed`: the lessons as they go into the trash, if not as stored;
   * `afterUndo`: what „Rückgängig“ does after bringing them back.
   */
  const remove = (moduleIds: string[], lessonIds: string[], text: string, opts: { trashed?: Lesson[]; afterUndo?: () => void } = {}) => {
    const l = libRef.current!;
    const now = Date.now();
    const asTrashed = opts.trashed ? { ...l, lessons: l.lessons.map((x) => opts.trashed!.find((t) => t.id === x.id) ?? x) } : l;
    const entries = toTrash(asTrashed, moduleIds, lessonIds, now);
    putTrash([...entries, ...trashRef.current]);
    const deleted = { ...l.deleted };
    for (const id of [...moduleIds, ...lessonIds]) deleted[id] = now;
    const next = { ...l, deleted, modules: l.modules.filter((m) => !moduleIds.includes(m.id)), lessons: l.lessons.filter((x) => !lessonIds.includes(x.id)) };
    libRef.current = next;
    setLib(next);
    store.deleteEntries(moduleIds, lessonIds).catch(failed);
    store.saveDeleted(deleted).catch(failed);
    setUndo({
      text: `${text} liegt im Papierkorb.`,
      run: () => {
        for (const e of entries) restore(e.id, true);
        opts.afterUndo?.();
        setUndo(null);
      },
    });
  };

  // What the automatic sync brings from the other device: stored here, deleted lessons into the trash, the losing
  // side of a conflict kept as an earlier version, and the open worksheet loaded again if it changed.
  applyRemote.current = async (r: MergeResult) => {
    const before = libRef.current!;
    if (r.removedModules.length || r.removedLessons.length) {
      const entries = toTrash(before, r.removedModules, r.removedLessons, Date.now());
      if (entries.length) putTrash([...entries, ...trashRef.current]);
    }
    for (const k of r.keep) store.keepVersion(k.lesson, k.reason).catch(() => {});
    const mineBefore = (lessonId: string) => !!mineOf(before, lessonId);
    libRef.current = r.library;
    setLib(r.library);
    const writes: Promise<unknown>[] = [
      ...r.modules.map((m) => store.saveModule(m)),
      ...r.lessons.map((l) => store.saveLesson(l)),
      ...r.handouts.map((h) => store.saveHandout(h)),
      ...r.extras.map((e) => store.saveExtra(e)),
      ...r.removedExtras.map((id) => store.deleteExtra(id)),
      ...r.reviews.map((x) => store.saveReview(x)),
      ...r.removedReviews.map((id) => store.deleteReview(id)),
      ...r.mine.map((f) => store.saveMine(f)),
      ...r.removedMine.map((id) => store.deleteMine(id)),
      ...r.figuren.map((f) => store.saveFigur(f)),
      ...r.removedFiguren.map((id) => store.deleteFigur(id)),
      ...r.mitschriften.map((m) => store.saveMitschrift(m)),
      ...r.removedMitschriften.map((id) => store.deleteMitschrift(id)),
    ];
    if (r.settings) writes.push(store.saveSettings(r.library.settings));
    if (r.deleted) writes.push(store.saveDeleted(r.library.deleted));
    if (r.removedModules.length || r.removedLessons.length) writes.push(store.deleteEntries(r.removedModules, r.removedLessons));
    await Promise.all(writes).catch(failed);
    const here = routeRef.current;
    const open = here.view === 'lesson' || here.view === 'slides' ? here.id : '';
    // Not while presenting: the slides on the projector stay until the end.
    const mineChanged = r.mine.some((f) => f.lessonId === open) || (r.removedMine.length > 0 && mineBefore(open) && !mineOf(r.library, open));
    if (open && (r.lessons.some((l) => l.id === open) || r.removedLessons.includes(open) || mineChanged) && !document.querySelector('.sl-present')) setEditorRev((n) => n + 1);
    if (r.mineConflicts.length) {
      const titles = r.mineConflicts.map((id) => r.library.lessons.find((l) => l.id === id)?.title ?? 'einer Stunde');
      setNotice(`Meine Fassung von „${titles.join('“, „')}“ wurde auf beiden Geräten geändert. Die neuere gilt.`);
    }
    if (r.conflicts.length)
      setNotice(
        `${r.conflicts.length === 1 ? `„${r.conflicts[0]}“ wurde` : `${r.conflicts.length} Stunden wurden`} ${r.room ? `hier und im gemeinsamen Curriculum ${r.room}` : 'auf beiden Geräten'} geändert. Die neuere Fassung gilt, die andere steht unter „Frühere Fassungen“.`,
      );
  };

  // Sync a few seconds after every change, every three minutes, and when the device is back online or in front.
  useEffect(() => {
    if (!lib) return;
    autoSync.current?.poke();
    for (const s of roomSyncs.current.values()) s.poke();
  }, [lib]);
  useEffect(() => {
    const now = () => {
      void autoSync.current?.run();
      for (const s of roomSyncs.current.values()) void s.run();
    };
    const visible = () => document.visibilityState === 'visible' && now();
    const t = window.setInterval(now, 3 * 60 * 1000);
    window.addEventListener('online', now);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('online', now);
      document.removeEventListener('visibilitychange', visible);
    };
  }, []);

  // A pairing link (QR code scanned with the camera app) opens the sync dialog with its code.
  const pairCode = route.view === 'overview' ? route.pair : undefined;
  useEffect(() => {
    if (!pairCode) return;
    setJoinCode(pairCode);
    setSyncOpen(true);
    go({ view: 'overview' }, true);
  }, [pairCode]);

  /** Brings a trash entry back. */
  const restore = (entryId: string, quiet = false) => {
    const r = restoreFromTrash(libRef.current!, trashRef.current, entryId, Date.now());
    if ('error' in r) {
      setNotice(r.error);
      return;
    }
    for (const m of r.modules) putModule(m);
    for (const l of r.lessons) putLesson(l).catch(failed);
    putTrash(r.trash);
    if (!quiet) setNotice(r.modules.length ? `Modul „${r.modules[0].title}“ ist wieder da.` : `Stunde „${r.lessons[0]?.title}“ ist wieder da.`);
  };

  /** Removes trash entries for good, with the earlier versions of their lessons. */
  const purge = (entryIds: string[]) => {
    const gone = trashRef.current.filter((e) => entryIds.includes(e.id));
    putTrash(trashRef.current.filter((e) => !entryIds.includes(e.id)));
    store.deleteVersions(gone.flatMap((e) => e.lessons.map((l) => l.id))).catch(() => {});
  };

  /** A lesson back as it was in an earlier version; the state now becomes a version itself. */
  const restoreVersion = (v: LessonVersion) => {
    const now = libRef.current!.lessons.find((x) => x.id === v.lesson.id);
    if (!now) return;
    store.keepVersion(now, 'Vor dem Wiederherstellen').catch(() => {});
    versionTimes.current.set(now.id, Date.now());
    putLesson({ ...v.lesson, moduleId: now.moduleId, number: now.number, updatedAt: Date.now() }).catch(failed);
    setEditorRev((r) => r + 1);
    setVersionsOf(null);
    setNotice(`Die Fassung von ${whenText(v.at)} ist wiederhergestellt. Die bisherige steht unter „Frühere Fassungen“.`);
  };

  /** An earlier version as a new lesson next to the current one. */
  const copyVersion = (v: LessonVersion) => {
    const lib = libRef.current!;
    const now = lib.lessons.find((x) => x.id === v.lesson.id);
    const m = lib.modules.find((x) => x.id === (now ?? v.lesson).moduleId);
    if (!m) return;
    const copy = { ...duplicateLesson(lib, m, v.lesson), title: `${v.lesson.title} (Fassung ${whenText(v.at)})` };
    putLesson(copy).catch(failed);
    setVersionsOf(null);
    go({ view: 'lesson', id: copy.id });
  };

  /** Keeps the lessons that `next` changes as earlier versions (before a sync or an import). */
  const keepChanged = (before: Library, next: Lesson[], reason: string) => {
    for (const l of next) {
      const old = before.lessons.find((x) => x.id === l.id);
      if (old && old.updatedAt !== l.updatedAt) store.keepVersion(old, reason).catch(() => {});
    }
  };

  // Saving from the editor: the lesson's document; a new topic icon chosen there applies to the whole module.
  const saveLessonDoc = useCallback(
    (lessonId: string, mine = false) => async (doc: Doc) => {
      const l = libRef.current;
      const lesson = l?.lessons.find((x) => x.id === lessonId);
      const m = lesson && l?.modules.find((x) => x.id === lesson.moduleId);
      if (!lesson || !m) return;
      // Icon, language and the help switch belong to the module: set in one worksheet, they apply to all.
      if (doc.icon !== m.icon || doc.lang !== m.lang || doc.help !== m.help) putModule({ ...m, icon: doc.icon, lang: doc.lang, help: doc.help, updatedAt: Date.now() });
      await putContent(lessonId, mine, { doc });
    },
    [putContent, putModule],
  );

  /** Replaces a lesson's slides; the notice can bring the old ones back. */
  const replaceSlides = (lessonId: string, make: (l: Lesson, m: Module) => Slide[] | null, text: (n: number) => string) => {
    const lib = libRef.current!;
    const l = lib.lessons.find((x) => x.id === lessonId);
    const m = l && lib.modules.find((x) => x.id === l.moduleId);
    if (!l || !m) return;
    // With Meine Fassung shown, its slides.
    const f = mineShown(lib, lessonId);
    const shown = f ? asMine(l, f) : l;
    const slides = make(shown, m);
    if (!slides) return;
    const before = shown.slides;
    if (!f && l.slides.length) store.keepVersion(l, 'Vor neuen Folien').catch(() => {});
    putContent(lessonId, !!f, { slides }).catch(failed);
    setUndo({
      text: text(slides.length),
      run: () => {
        putContent(lessonId, !!f, { slides: before }).catch(failed);
        setUndo(null);
      },
    });
  };

  const deleteSlides = (lessonId: string) =>
    replaceSlides(
      lessonId,
      (l) => {
        const n = l.slides.length;
        if (!n || !window.confirm(`${n === 1 ? 'Die Folie' : `Alle ${n} Folien`} von Stunde ${l.number} „${l.title}“ löschen?`)) return null;
        return [];
      },
      () => 'Alle Folien der Stunde gelöscht.',
    );

  const markSaved = (t: number) => {
    setInSyncUntil(t);
    store.saveInSyncUntil(t).catch(failed);
  };

  // Sync with the backup file from the other device: newer versions win, deletions are carried over.
  const syncWith = async (opened: Extract<OpenedFile, { kind: 'library' }>) => {
    const r = syncLibrary(libRef.current!, opened.library);
    keepChanged(libRef.current!, r.library.lessons, 'Vor dem Abgleich');
    await store.replaceWhole(r.library);
    setLib(r.library);
    // Nothing here is newer than the file: this device is exactly as saved in it.
    if (r.keptHere === 0 && opened.savedAt > inSyncUntil) markSaved(opened.savedAt);
    setSyncOpen(false);
    const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
    setNotice(
      r.fromFile + r.removed === 0
        ? 'Abgeglichen: Auf diesem Gerät war schon alles aktuell.'
        : `Abgeglichen: ${n(r.fromFile, 'Eintrag', 'Einträge')} übernommen${r.removed ? `, ${n(r.removed, 'gelöscht', 'gelöscht')}` : ''}${r.keptHere ? `, ${n(r.keptHere, 'Eintrag', 'Einträge')} hier neuer (jetzt sichern!)` : ''}.`,
    );
  };

  // A Stundenpaket (e.g. made by Claude) becomes new modules or completes existing ones; a year plan may also bring the school year.
  // `stay`: imported from the year plan, which stays open.
  const importPackage = async (pkg: ParsedPackage, stay = false) => {
    const lib = libRef.current!;
    const r = addPackage(lib, pkg);
    keepChanged(lib, r.lessons, 'Vor dem Import');
    for (const m of r.modules) putModule(m);
    for (const l of r.lessons) await putLesson(l);
    const year = pkg.schoolYear;
    if (year && JSON.stringify(year) !== JSON.stringify(lib.settings.schoolYear)) {
      const replace = !lib.settings.schoolYear || window.confirm(`Das Paket enthält das Schuljahr ${year.name || ''} mit ${year.holidays.length} Ferienzeiten. Soll es das eingetragene Schuljahr ${lib.settings.schoolYear.name} ersetzen?`);
      if (replace) putSettings({ ...lib.settings, schoolYear: year });
    }
    setSyncOpen(false);
    setNotice(importNotice(r.results));
    const [first] = r.results.map((x) => x.module);
    if (!stay && first) {
      if (r.results.length === 1) go({ view: 'module', id: first.id });
      else go({ view: 'overview', subject: first.subject, grade: first.grade });
    }
    if (r.notes.length) {
      const shown = r.notes.slice(0, 12);
      const more = r.notes.length - shown.length;
      window.alert(`Das Stundenpaket wurde importiert. Dabei musste einiges angepasst werden:\n\n• ${shown.join('\n• ')}${more ? `\n… und ${more} weitere` : ''}`);
    }
  };

  /** Opens any file of the Baukasten: library backup (sync), Stundenpaket (new module) or worksheet (new lesson in `into`). */
  const openFile = async (file: File, into?: Module) => {
    try {
      const opened = await readAnyFile(await file.text());
      if (opened.kind === 'library') return await syncWith(opened);
      if (opened.kind === 'package') return await importPackage(opened.pkg);
      if (!into) {
        window.alert('Das ist ein einzelnes Arbeitsblatt. Öffne das Modul, zu dem es gehört, und wähle dort „Modul“ → „Arbeitsblatt-Datei als Stunde importieren …“.');
        return;
      }
      const l = lessonFromDoc(libRef.current!, into, opened.doc);
      await putLesson(l);
      setNotice(`„${file.name}“ als Stunde ${l.number} importiert.`);
    } catch (e) {
      window.alert('Die Datei konnte nicht geöffnet werden: ' + errorText(e));
    }
  };

  /** Opens what the search found; a block or slide is selected, its words marked. */
  const openHit = (e: SearchEntry, query: string) => {
    setSearchOpen(false);
    const n = Date.now();
    if (e.kind === 'module') go({ view: 'module', id: e.module.id });
    else if (e.kind === 'lesson' && e.lesson) go({ view: 'lesson', id: e.lesson.id });
    else if (e.kind === 'block' && e.lesson) {
      setJump({ lessonId: e.lesson.id, blockId: e.blockId, query, n });
      go({ view: 'lesson', id: e.lesson.id });
    } else if (e.kind === 'slide' && e.lesson) {
      setJump({ lessonId: e.lesson.id, slideId: e.slideId, query, n });
      go({ view: 'slides', id: e.lesson.id });
    }
  };

  if (loadError) return <div className="lib-error">Die gespeicherten Daten konnten nicht geladen werden: {loadError}</div>;
  if (!lib) return <div className="app-loading" />;

  const canvaDialog = canvaFor && (() => {
        const le = lib.lessons.find((x) => x.id === canvaFor);
        const mo = le && lib.modules.find((x) => x.id === le.moduleId);
        if (!le || !mo) return null;
        const own = mineShown(lib, le.id);
        return (
          <CanvaDialog
            settings={lib.settings}
            module={mo}
            lesson={own ? asMine(le, own) : le}
            onSave={(c) => {
              const cur = libRef.current ?? lib;
              if (c.subjectTemplate !== undefined) {
                const rest = Object.fromEntries(Object.entries(cur.settings.canvaTemplates ?? {}).filter(([k]) => k !== mo.subject));
                putSettings({ ...cur.settings, canvaTemplates: c.subjectTemplate ? { ...rest, [mo.subject]: c.subjectTemplate } : rest });
              }
              const curM = cur.modules.find((x) => x.id === mo.id);
              if (c.moduleTemplate !== undefined && curM) {
                const { canvaTemplate: _t, ...base } = curM;
                putModule({ ...base, ...(c.moduleTemplate ? { canvaTemplate: c.moduleTemplate } : {}), updatedAt: Date.now() });
              }
              const curL = cur.lessons.find((x) => x.id === le.id);
              if (c.link !== undefined && curL) {
                const { canvaUrl: _u, ...base } = curL;
                putLesson({ ...base, ...(c.link ? { canvaUrl: c.link } : {}), updatedAt: Date.now() }).catch(failed);
              }
            }}
            onClose={() => setCanvaFor(null)}
          />
        );
  })();

  const toasts = (
    <div className="toasts" data-noprint="1">
      {otherTab && (
        <div className="toast is-warn" role="alert">
          <span>Der Baukasten ist noch in einem anderen Tab oder Fenster offen. Bearbeite nur in einem davon, sonst überschreiben sich die Änderungen.</span>
          <button type="button" className="toast-btn" onClick={() => setOtherTab(false)}>
            Verstanden
          </button>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          <span>{notice}</span>
        </div>
      )}
      {undo && (
        <div className="toast" role="status">
          <span>{undo.text}</span>
          <button type="button" className="toast-btn" onClick={undo.run}>
            Rückgängig
          </button>
        </div>
      )}
    </div>
  );

  // The search finds what the teacher holds: Meine Fassung where she has one.
  const searchLib = searchOpen && lib.mine?.length ? { ...lib, lessons: lib.lessons.map((l) => (mineOf(lib, l.id) ? asMine(l, mineOf(lib, l.id)!) : l)) } : lib;
  let view;
  // The app takes the colour of the subject in view (the printed pages keep theirs).
  let subject = '';
  // Subject and grade in view: their hits come first in the search.
  let here: Here = {};
  /** The bar above a lesson of a gemeinsames Curriculum (or one the teacher has her own version of). */
  const mineBar = (lesson: Lesson, m: Module): MineBarProps | undefined => {
    const f = mineOf(lib, lesson.id);
    if (!f && !sharedOf(gemeinsam, m.subject, m.grade)) return undefined;
    const news = f && sharedNews(lesson, f, lib.settings.name);
    const show = (mine: boolean) =>
      setSharedShown((s) => {
        const n = new Set(s);
        if (mine) n.delete(lesson.id);
        else n.add(lesson.id);
        return n;
      });
    return {
      mine: !!f && !sharedShown.has(lesson.id),
      has: !!f,
      news: news ? newsText(news) : '',
      onShow: show,
      onCreate: () => setMaking(lesson.id),
      onDelete: () => {
        if (!f || !window.confirm(`Meine Fassung von Stunde ${lesson.number} „${lesson.title}“ löschen? Die gemeinsame Stunde bleibt, wie sie ist.`)) return;
        removeMine(f.id);
        show(true);
      },
      // Not a change of its own (same updatedAt): it must not win over a change made on the other device.
      onSeen: () => {
        const now = libRef.current && mineOf(libRef.current, lesson.id);
        const shared = libRef.current?.lessons.find((x) => x.id === lesson.id);
        if (now && shared) putMine({ ...now, seen: shared.updatedAt }).catch(failed);
      },
    };
  };

  if (route.view === 'lesson') {
    const raw = lib.lessons.find((l) => l.id === route.id);
    const m = raw && lib.modules.find((x) => x.id === raw.moduleId);
    if (!raw || !m) return <ToOverview />;
    // Meine Fassung when the teacher has one (and has not switched to the shared lesson): its sheet and slides.
    const own = mineShown(lib, raw.id);
    const lesson = own ? asMine(raw, own) : raw;
    view = (
      <Editor
        key={`${lesson.id}:${own ? 'meine' : making === raw.id ? 'neu' : 'gemeinsam'}:${editorRev}`}
        initialDoc={docForLesson(m, lesson)}
        onSave={saveLessonDoc(lesson.id, !!own)}
        mine={mineBar(raw, m)}
        onBack={() => go({ view: 'module', id: m.id })}
        place={`${m.subject} · Klasse ${m.grade} · Modul ${m.number} · Stunde ${lesson.number}: ${lesson.title}`}
        codeLocked
        competences={m.competences}
        material={m.material}
        onAddMaterial={(items) => addMaterial(m.id, items)}
        insert={pendingInsert?.lessonId === lesson.id ? pendingInsert : undefined}
        onInsertTaken={takeInsert}
        note={lesson.plan}
        review={(() => {
          const r = reviewBefore(lib, lesson);
          return r ? { label: `Stunde ${r.lesson.number}${r.lesson.moduleId !== lesson.moduleId ? ` (Modul ${lib.modules.find((x) => x.id === r.lesson.moduleId)?.number ?? '?'})` : ''}`, text: reviewText(r.review), status: r.review.status } : undefined;
        })()}
        onReview={() => setReviewing({ lessonId: lesson.id })}
        favorites={{ label: `Oft in ${m.subject}`, types: [...new Set([...favoriteBlocks(lib, m.subject), ...subjectBlocks(m.subject)])].slice(0, 6) }}
        recall={(n) => warmupItems(recallQuestions(earlierLessons(libRef.current!, m, lesson.number), lesson.number + n), m.lang)}
        pdf={pendingPdf?.lessonId === lesson.id ? pendingPdf.file : undefined}
        onPdfTaken={takePdf}
        startAi={pendingAi === lesson.id}
        onAiStarted={takeAi}
        onSlides={() => go({ view: 'slides', id: lesson.id })}
        onPresent={() => present(lesson.id)}
        slideCount={lesson.slides.length}
        onCanva={() => setCanvaFor(lesson.id)}
        onSlidesAi={() => openSlidesAi(lesson.id)}
        onDeleteSlides={() => deleteSlides(lesson.id)}
        onVersions={own ? undefined : () => setVersionsOf(lesson.id)}
        focus={jump?.lessonId === lesson.id && jump.blockId ? { id: jump.blockId, query: jump.query, n: jump.n } : undefined}
        onShare={(doc, ids) => {
          const pages = handoutPages(doc, ids);
          if (pages.length) setSharing({ lessonId: lesson.id, pages, title: handoutTitle(pages, lesson.title) });
        }}
        handouts={lib.handouts.filter((h) => h.lessonId === lesson.id).sort((a, b) => b.createdAt - a.createdAt)}
        onOpenHandout={(id) => go({ view: 'results', id })}
        ai={{
          module: m,
          lesson,
          context: (wishes) => lessonContext(libRef.current!, m, lesson, wishes),
          known: () => gradeVocab(libRef.current!, m),
          notes: () => classNotes(libRef.current!.settings, m.subject, m.grade),
          rename: (title) => {
            const now = libRef.current?.lessons.find((x) => x.id === lesson.id);
            if (now && (!now.title.trim() || now.title === 'Neue Stunde')) putLesson({ ...now, title, updatedAt: Date.now() }).catch(failed);
          },
          addWordFields: (fields) => {
            const mod = libRef.current?.modules.find((x) => x.id === m.id);
            if (mod) putModule({ ...mod, wordFields: mergeFields(fieldsOf(mod), fields), updatedAt: Date.now() });
          },
          onApplied: (added) => {
            const now = libRef.current?.lessons.find((x) => x.id === lesson.id);
            if (now && !own) store.keepVersion(now, 'Vor Claude').catch(() => {});
            const mod = libRef.current?.modules.find((x) => x.id === m.id);
            if (mod && added.length) putModule({ ...mod, competences: [...mod.competences, ...added], updatedAt: Date.now() });
          },
        }}
      />
    );
    subject = m.subject;
    here = { subject, grade: m.grade };
  } else if (route.view === 'results') {
    const handout = lib.handouts.find((h) => h.id === route.id);
    if (!handout) return <ToOverview />;
    const lesson = lib.lessons.find((l) => l.id === handout.lessonId);
    const m = lesson && lib.modules.find((x) => x.id === lesson.moduleId);
    view = (
      <EvaluationView
        handout={handout}
        competences={m?.competences ?? []}
        place={m && lesson ? `${m.subject} · Klasse ${m.grade} · Modul ${m.number} · Stunde ${lesson.number}` : 'Ausgeteilter Auftrag'}
        onBack={() => (lesson ? go({ view: 'lesson', id: lesson.id }) : go({ view: 'overview' }))}
      />
    );
    if (m) {
      subject = m.subject;
      here = { subject, grade: m.grade };
    }
  } else if (route.view === 'lernquest') {
    // Lessons in a Materialpool are not taught: Lernquest leaves them out.
    view = <LernquestView lib={inOrder(lib)} onBack={() => go({ view: 'overview' })} onDeviceChange={() => autoSync.current?.poke(1000)} onLessonChange={(l) => putLesson({ ...l, updatedAt: Date.now() }).catch(failed)} onExtraChange={(e) => putExtra({ ...e, updatedAt: Date.now() })} onExtraDelete={removeExtra} />;
  } else if (route.view === 'slides') {
    const raw = lib.lessons.find((l) => l.id === route.id);
    const m = raw && lib.modules.find((x) => x.id === raw.moduleId);
    if (!raw || !m) return <ToOverview />;
    const own = mineShown(lib, raw.id);
    const lesson = own ? asMine(raw, own) : raw;
    const mine = !!own;
    view = (
      <SlidesView
        key={`${lesson.id}:${mine ? 'meine' : making === raw.id ? 'neu' : 'gemeinsam'}:${editorRev}`}
        mine={mineBar(raw, m)}
        slides={lesson.slides}
        ctx={slideContext(m, lesson, lib.settings)}
        doc={docForLesson(m, lesson)}
        lessonTitle={lesson.title}
        suggest={{ earlier: earlierLessons(lib, m, lesson.number), lessonNumber: lesson.number }}
        place={`${m.subject} · Klasse ${m.grade} · Modul ${m.number} · Stunde ${lesson.number}: ${lesson.title}`}
        onChange={(slides) => putContent(lesson.id, mine, { slides }).catch(failed)}
        onVersions={mine ? undefined : () => setVersionsOf(lesson.id)}
        lessonId={lesson.id}
        mineShown={mine}
        mitschriften={mitschriftenOf(lib, lesson.id)}
        onMitschrift={putMitschrift}
        onRemoveMitschrift={removeMitschrift}
        oldBoards={lesson.boards}
        onOldBoards={(boards) => putContent(lesson.id, mine, { boards }).catch(failed)}
        onDesign={(slideDesign) => putContent(lesson.id, mine, { slideDesign }).catch(failed)}
        onBack={() => go({ view: 'module', id: m.id })}
        onOpenSheet={() => go({ view: 'lesson', id: lesson.id })}
        focus={jump?.lessonId === lesson.id && jump.slideId ? { id: jump.slideId, query: jump.query, n: jump.n } : undefined}
        present={presentNext === lesson.id}
        onPresentStarted={() => setPresentNext(null)}
        ai={() => {
          const cur = libRef.current!;
          return {
            subject: m.subject,
            grade: m.grade,
            topic: m.title,
            lessonTitle: lesson.title,
            lang: m.lang,
            help: m.help,
            plan: lessonContext(cur, m, lesson),
            notes: classNotes(cur.settings, m.subject, m.grade),
            recall: recallQuestions(earlierLessons(cur, m, lesson.number), lesson.number),
            pool: (cur.modules.find((x) => x.id === m.id)?.material ?? []).filter((x) => x.kind === 'bild' && x.file).map((x) => ({ id: x.file, name: x.name })),
          };
        }}
        buildAi={slidesAiNext === lesson.id}
        onBuildAiStarted={() => setSlidesAiNext(null)}
        onPresented={(ms) => {
          // Presented for a while: the lesson was probably held; ask how it went (not after a quick look).
          if (ms >= REVIEW_AFTER_MS) setReviewing({ lessonId: lesson.id, after: true });
        }}
        material={m.material}
        onAddMaterial={(items) => addMaterial(m.id, items)}
      />
    );
    subject = m.subject;
    here = { subject, grade: m.grade };
  } else if (route.view === 'plan') {
    const { grade } = route;
    subject = route.subject;
    here = { subject, grade };
    view = (
      <YearPlanView
        lib={lib}
        subject={subject}
        grade={grade}
        onBack={() => go({ view: 'overview', subject, grade })}
        onChangeModule={putModule}
        onOpenModule={(m) => go({ view: 'module', id: m.id })}
        onSetSchoolYear={() => putSettings({ ...lib.settings, schoolYear: BW_2026_27 })}
        shared={!!sharedOf(gemeinsam, subject, grade)}
        onShare={GEMEINSAM_SICHTBAR ? () => setPlanShare({ subject, grade }) : undefined}
        onSaveSettings={putSettings}
        onOpenFiguren={() => go({ view: 'figuren', subject, grade })}
        onImport={(pkg) => importPackage(pkg, true)}
        onExport={async () => {
          try {
            const entries = modulesOf(lib, subject, grade).map((m) => ({ module: m, lessons: lessonsOf(lib, m.id) }));
            const file = await createPlanFile(entries, lib.settings.schoolYear);
            downloadBlob(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }), `${safeFileName(`Jahresplan ${subject} Klasse ${grade}`)}.json`);
          } catch (e) {
            window.alert('Der Jahresplan konnte nicht gesichert werden: ' + errorText(e));
          }
        }}
      />
    );
  } else if (route.view === 'figuren') {
    const { grade, figur } = route;
    subject = route.subject;
    here = { subject, grade };
    view = (
      <FigurenView
        key={`${subject}/${grade}`}
        lib={lib}
        subject={subject}
        grade={grade}
        figurId={figur}
        onBack={() => go({ view: 'overview', subject, grade })}
        onOpen={(id) => go({ view: 'figuren', subject, grade, ...(id ? { figur: id } : {}) })}
        onPatch={patchFigur}
        onGet={(id) => libRef.current?.figuren?.find((x) => x.id === id)}
        onAdd={(list) => {
          for (const f of list) putFigur(f);
          if (list.length > 1) setNotice(`${list.length} Figuren übernommen. Porträts und Ansichten macht „Fehlende Bilder erzeugen“.`);
        }}
        onRemove={removeFigur}
        onUndoable={(text, run) =>
          setUndo({
            text,
            run: () => {
              run();
              setUndo(null);
            },
          })
        }
      />
    );
  } else if (route.view === 'module') {
    const m = lib.modules.find((x) => x.id === route.id);
    if (!m) return <ToOverview />;
    subject = m.subject;
    here = { subject, grade: m.grade };
    const lessons = lessonsOf(lib, m.id);
    view = (
      <ModuleView
        key={m.id}
        module={m}
        lessons={lessons}
        subjects={subjectsOf(lib)}
        settings={lib.settings}
        onBack={() => go({ view: 'overview', subject: m.subject, grade: m.grade })}
        onChange={putModule}
        onDelete={() => {
          remove(
            [m.id],
            lib.lessons.filter((l) => l.moduleId === m.id).map((l) => l.id),
            `Modul „${m.title}“`,
          );
          go({ view: 'overview', subject: m.subject, grade: m.grade });
        }}
        onAddLesson={(at) => {
          // The new lesson waits on the module page with its title field ready: name it first, then "Ausarbeiten".
          // Put in between, the lessons after it move one number on.
          const placed = at === undefined ? [newLesson(lib, m)] : insertLesson(m, lessons, newLesson(lib, m), at);
          const l = placed[0];
          for (const x of placed) putLesson(x).catch(failed);
          let tries = 0;
          const focus = () => {
            const input = document.querySelector<HTMLInputElement>(`[data-lesson-title="${l.id}"]`);
            if (!input) return void (++tries < 30 && requestAnimationFrame(focus));
            // Scroll only the module page itself: scrollIntoView also moved the whole window when the row sat at the end.
            const box = input.closest<HTMLElement>('.board');
            if (box) {
              const r = input.getBoundingClientRect();
              const b = box.getBoundingClientRect();
              box.scrollTo({ top: box.scrollTop + r.top - b.top - b.height / 2 + r.height / 2, behavior: 'smooth' });
            }
            input.focus({ preventScroll: true });
            input.select();
          };
          requestAnimationFrame(focus);
        }}
        onAddExam={() => {
          // A Klassenarbeit at the end of the module, on the competences its lessons worked on (else the whole grid).
          const worked = m.competences.filter((c) => lessons.some((x) => x.competences.includes(c.id))).map((c) => c.id);
          const l: Lesson = { ...newLesson(lib, m, 'Klassenarbeit'), role: 'leistung', competences: worked.length ? worked : m.competences.map((c) => c.id) };
          putLesson(l).catch(failed);
          setPendingAi(l.id);
          go({ view: 'lesson', id: l.id });
        }}
        onOpenLesson={(l) => go({ view: 'lesson', id: l.id })}
        onInsertMaterial={(x, l) => {
          // The editor puts the blocks at the end of the last pupil page as one step of its Rückgängig.
          const blocks = blocksFor(x, m.competences.map((c) => c.id));
          if (!blocks) return;
          setPendingInsert({ lessonId: l.id, key: Date.now(), blocks });
          go({ view: 'lesson', id: l.id });
        }}
        onMaterialLesson={async (x) => {
          if (x.kind === 'pdf') {
            // Read with Claude in the new lesson's editor, like „Neue Stunde aus PDF“.
            const blob = await getImage(x.file).catch(() => undefined);
            if (!blob) return window.alert('Das PDF ist nicht auf diesem Gerät.');
            const l = newLesson(libRef.current!, m, x.name);
            putLesson(l).catch(failed);
            setPendingPdf({ lessonId: l.id, file: new File([blob], `${x.name}.pdf`, { type: 'application/pdf' }) });
            return go({ view: 'lesson', id: l.id });
          }
          const blocks = blocksFor(x, m.competences.map((c) => c.id));
          if (!blocks) return;
          const l = newLesson(libRef.current!, m, x.name);
          putLesson({ ...l, doc: { ...l.doc, pages: [{ ...l.doc.pages[0], blocks }] } }).catch(failed);
          setNotice(`„${x.name}“ ist jetzt Stunde ${l.number}.`);
          go({ view: 'lesson', id: l.id });
        }}
        onOpenSlides={(l) => go({ view: 'slides', id: l.id })}
        onSlidesAi={(l) => openSlidesAi(l.id)}
        onPresent={(l) => present(l.id)}
        knownVocab={gradeVocab(lib, m)}
        onVocabLesson={(pages) => {
          const l = vocabLesson(libRef.current!, m, pages);
          putLesson(l).catch(failed);
          go({ view: 'lesson', id: l.id });
        }}
        onPracticeLesson={(pages) => {
          const l = practiceLesson(libRef.current!, m, pages);
          putLesson(l).catch(failed);
          go({ view: 'lesson', id: l.id });
        }}
        onDeleteSlides={(l) => deleteSlides(l.id)}
        onChangeLesson={(l) => putLesson(l).catch(failed)}
        onDuplicateLesson={(l) => putLesson(duplicateLesson(lib, m, l)).catch(failed)}
        reviews={lib.reviews ?? []}
        mine={lib.mine ?? []}
        shared={!!sharedOf(gemeinsam, m.subject, m.grade)}
        myName={lib.settings.name}
        onReview={(l) => setReviewing({ lessonId: l.id })}
        onDeleteLesson={(l) => {
          if (l.takenOut) return remove([], [l.id], `„${l.title}“`);
          // A lesson in the order: the ones after it move up. It goes into the trash as a lesson of the Materialpool
          // („war S3“), so bringing it back from the trash never takes another lesson's number; „Rückgängig“ puts it
          // back where it was.
          const [out, ...moved] = takeOut(m, lessons, l.id);
          if (!out) return;
          remove([], [l.id], `Stunde ${l.number} „${l.title}“`, {
            trashed: [out],
            afterUndo: () => {
              const cur = libRef.current!;
              const mod = cur.modules.find((x) => x.id === out.moduleId);
              const back = cur.lessons.find((x) => x.id === out.id);
              if (mod && back?.takenOut) for (const x of putBack(mod, mod, lessonsOf(cur, mod.id), back)) putLesson(x).catch(failed);
            },
          });
          for (const x of moved) putLesson(x).catch(failed);
        }}
        onImportPdf={(file) => {
          const l = newLesson(lib, m);
          putLesson(l).catch(failed);
          setPendingPdf({ lessonId: l.id, file });
          go({ view: 'lesson', id: l.id });
        }}
        lib={lib}
        onApplyPlan={async (plan) => {
          const plans = await import('./ai/moduleplan').catch(() => setNotice('Der Plan ließ sich nicht übernehmen: Ein Teil der App fehlt. Prüf das Internet und lade die Seite neu.'));
          if (!plans) return;
          const done = plans.applyModulePlan(libRef.current!, m, plan);
          // First the trash (it sets the whole library), then the module and its lessons on top.
          if (done.remove.length) remove([], done.remove.map((l) => l.id), done.remove.length === 1 ? 'Eine Stunde der alten Planung' : `Die alte Planung (${done.remove.length} Stunden)`);
          putModule(done.module);
          for (const l of done.lessons) putLesson(l).catch(failed);
        }}
        onImportFile={(file) => openFile(file, m)}
        onExportVocab={() => {
          const csv = vocabCsv(moduleVocab(m, lessons.map((l) => l.doc)));
          downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), `${safeFileName(`Vokabeln K${m.grade} M${m.number} ${m.title}`)}.csv`);
        }}
        onVocabTest={(o, entries) => {
          const rows = vocabTestRows(entries, o.count, o.direction, Math.random);
          const l = vocabTestLesson(lib, m, rows, o.fold, o.gradeScale, o.direction === 'mixed' ? null : o.direction === 'de-en');
          putLesson(l).catch(failed);
          go({ view: 'lesson', id: l.id });
        }}
        onExportPackage={async () => {
          try {
            const pkg = await createPackageFile(m, lessons);
            downloadBlob(new Blob([JSON.stringify(pkg, null, 1)], { type: 'application/json' }), packageFileName(m));
          } catch (e) {
            window.alert('Das Stundenpaket konnte nicht erstellt werden: ' + errorText(e));
          }
        }}
      />
    );
  } else {
    const subjects = subjectsOf(lib);
    subject = route.subject && subjects.includes(route.subject) ? route.subject : (subjects[0] ?? '');
    here = { subject, grade: route.grade };
    view = (
      <Overview
        lib={lib}
        subject={route.subject}
        grade={route.grade}
        savedAt={inSyncUntil}
        pending={changedSince(lib, inSyncUntil)}
        autoSync={syncStatus}
        onSync={() => setSyncOpen(true)}
        onOpenModule={(m) => go({ view: 'module', id: m.id })}
        onOpenLesson={(l) => go({ view: 'lesson', id: l.id })}
        onAddModule={(subject, grade) => {
          const m = newModule(lib, subject, grade);
          putModule(m);
          go({ view: 'module', id: m.id });
        }}
        onOpenFile={(file) => openFile(file)}
        onOpenPlan={(subject, grade) => go({ view: 'plan', subject, grade })}
        onOpenFiguren={(subject, grade) => go({ view: 'figuren', subject, grade })}
      />
    );
  }

  return (
    <SearchContext.Provider value={openSearch}>
      <div className="subject-scope" style={subject ? subjectTint(subjectColor(lib.settings, subject)) : undefined}>
        <AiGradeContext.Provider value={here.grade}>
          <ClassNotesContext.Provider value={{ settings: lib.settings, save: putSettings }}>
            {route.view === 'overview' || route.view === 'module' || route.view === 'plan' || route.view === 'figuren' || route.view === 'lernquest' ? (
              <Shell
                nav={(close) => (
                  <Sidebar
                    lib={lib}
                    route={route}
                    trashCount={trash.length}
                    pending={changedSince(lib, inSyncUntil)}
                    autoSync={syncStatus}
                    onSync={() => setSyncOpen(true)}
                    onOpenTrash={() => setTrashOpen(true)}
                    onAddSubject={(name) => !subjectsOf(lib).includes(name) && putSettings({ ...lib.settings, subjects: [...lib.settings.subjects, name] })}
                    onRemoveSubject={(name) => putSettings({ ...lib.settings, subjects: lib.settings.subjects.filter((s) => s !== name) })}
                    onSettings={putSettings}
                    onOpenFile={(file) => openFile(file)}
                    onNavigate={close}
                  />
                )}
              >
                {view}
              </Shell>
            ) : (
              view
            )}
          </ClassNotesContext.Provider>
        </AiGradeContext.Provider>
      </div>
      {searchOpen && <SearchDialog lib={searchLib} here={here} onOpen={openHit} onClose={closeSearch} />}
      {sharing &&
        (() => {
          const lesson = lib.lessons.find((l) => l.id === sharing.lessonId);
          const m = lesson && lib.modules.find((x) => x.id === lesson.moduleId);
          if (!lesson || !m) return null;
          return (
            <ShareDialog
              pages={sharing.pages}
              defaultTitle={sharing.title}
              lessonId={lesson.id}
              meta={{ icon: m.icon, lang: m.lang, help: m.help, code: docForLesson(m, lesson).code }}
              onDone={putHandout}
              onOpenResults={(id) => {
                setSharing(null);
                go({ view: 'results', id });
              }}
              onClose={() => setSharing(null)}
            />
          );
        })()}
      {trashOpen && (
        <TrashDialog
          trash={trash}
          modules={lib.modules}
          onRestore={(id) => restore(id)}
          onPurge={(id) => purge([id])}
          onEmpty={() => window.confirm('Alles im Papierkorb endgültig löschen?') && purge(trash.map((e) => e.id))}
          onClose={() => setTrashOpen(false)}
        />
      )}
      {planShare && (
        <GemeinsamDialog
          subject={planShare.subject}
          grade={planShare.grade}
          name={lib.settings.name ?? ''}
          shared={sharedOf(gemeinsam, planShare.subject, planShare.grade)}
          status={roomStatus[`${planShare.subject}|${planShare.grade}`]}
          onRunNow={() => void roomSyncs.current.get(`${planShare.subject}|${planShare.grade}`)?.run()}
          joinCode={planShare.join}
          ownCode={autoSync.current?.code ?? ''}
          onName={(name) => putSettings({ ...libRef.current!.settings, name: personName(name) })}
          onShare={(code, name) => {
            const { subject, grade } = planShare;
            void setShared(subject, grade, code);
            // Name and subject in one step (a colleague may not have the subject yet).
            const s = libRef.current!.settings;
            if (personName(name) !== s.name || !s.subjects.includes(subject))
              putSettings({ ...s, name: personName(name) || s.name, subjects: s.subjects.includes(subject) ? s.subjects : [...s.subjects, subject] });
            setPlanShare({ subject, grade });
            setNotice(`${subject} ${grade} ist jetzt ein gemeinsames Curriculum auf diesem Gerät.`);
          }}
          onLeave={() => {
            const { subject, grade } = planShare;
            setPlanShare(null);
            // A KI-Schlüssel this device shared goes locked to the colleagues first; then it goes from this device.
            void (async () => {
              const k = sharedKeyOf(subject, grade);
              if (k?.shared.key && k.shared.from === thisDevice()) {
                await lockKey(subject, grade);
                const sync = roomSyncs.current.get(`${subject}|${grade}`);
                const locked = sharedKeyOf(subject, grade)!.shared.updatedAt;
                // A run going on may have sent before the lock: one more after it.
                await sync?.run();
                await sync?.run();
                if (!sync?.hasSent(ROOM_KEY_ENTRY, locked)) {
                  setNotice(`Dein KI-Schlüssel ist gesperrt, aber die Sperre ist noch nicht bei den Kolleg:innen angekommen (offline?). ${subject} ${grade} bleibt gemeinsam, bis sie angekommen ist: versuch es online noch einmal.`);
                  return;
                }
              }
              await forgetShared(subject, grade);
              await setShared(subject, grade, '');
            })().catch(() => {});
          }}
          onClose={() => setPlanShare(null)}
        />
      )}
      {reviewing &&
        (() => {
          const l = lib.lessons.find((x) => x.id === reviewing.lessonId);
          if (!l) return null;
          const review = reviewOf(lib, l.id);
          return (
            <NachbereitungDialog
              label={`Stunde ${l.number}: ${l.title}`}
              review={review}
              afterPresenting={reviewing.after}
              onSave={(status, note) => {
                const now = Date.now();
                // Written again on another day: that is when the lesson was held now.
                const at = review && dayOf(review.at) === dayOf(now) ? review.at : now;
                putReview({ id: reviewId(l.id), lessonId: l.id, status, note, at, updatedAt: now });
                setReviewing(null);
                setNotice(`Nachbereitung von Stunde ${l.number} festgehalten. Die nächste Stunde zeigt sie oben.`);
              }}
              onDelete={() => {
                if (review) removeReview(review.id);
                setReviewing(null);
              }}
              onClose={() => setReviewing(null)}
            />
          );
        })()}
      {versionsOf && lib.lessons.some((l) => l.id === versionsOf) && (
        <VersionsDialog lesson={lib.lessons.find((l) => l.id === versionsOf)!} onRestore={restoreVersion} onCopy={copyVersion} onClose={() => setVersionsOf(null)} />
      )}
      {syncOpen && (
        <SyncDialog
          lib={lib}
          inSyncUntil={inSyncUntil}
          onSaved={(t) => {
            markSaved(t);
            setNotice('Sicherung gespeichert. Auf dem anderen Gerät über „Abgleich Mac/iPad“ öffnen.');
          }}
          onOpenFile={(file) => openFile(file)}
          onClose={() => {
            setSyncOpen(false);
            setJoinCode(undefined);
          }}
          auto={{
            status: syncStatus,
            code: autoSync.current?.code ?? '',
            joinCode,
            onStart: (code) => {
              setJoinCode(undefined);
              autoSync.current?.start(code).catch(() => {});
            },
            onStop: () => void autoSync.current?.stop(),
            onRunNow: () => void autoSync.current?.run(),
          }}
        />
      )}
      {toasts}
      {canvaDialog}
    </SearchContext.Provider>
  );
}
