import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useSensor, useSensors, type Announcements, type DragStartEvent } from '@dnd-kit/core';
import { Archive, ClipboardCopy, Copy, NotebookPen, Scissors, Send, Trash2, X } from 'lucide-react';
import { STATUS_ICONS } from '../library/NachbereitungDialog';
import { MineBar, type MineBarProps } from '../library/MineBar';
import type { Geschafft } from '../library/types';
import { Icon } from '../icons';
import { BLOCK_TYPES } from '../model/blockTypes';
import { addClip, clipLabel, type Clip } from '../model/clips';
import { historyReducer, initHistory } from '../model/history';
import * as ops from '../model/ops';
import type { Block, BlockProps, BlockType, Doc, DragItem, DropTarget, Selection } from '../model/types';
import { SheetModeContext, type SheetMode } from '../sheet/sheetMode';
import { CompetenceNamesContext } from '../sheet/competences';
import { PAGE_W } from '../sheet/SheetPage';
import { backupFileName, createBackup, downloadBlob, readBackup } from '../storage/backup';
import { loadClips, saveClips } from '../storage/library';
import { storeImageFile } from '../storage/images';
import { storeMaterialFile } from '../storage/files';
import { audioChoices, blocksFor, lastPupilPage, taskMaterial } from '../library/material';
import type { Material } from '../library/types';
import { putImageAs } from '../storage/db';
import { dataUrlToBlob } from '../storage/backup';
import { AiSettingsDialog } from '../ai/AiSettingsDialog';
import { LessonAiDialog, type LessonAi } from '../ai/LessonAiDialog';
import { VocabAiDialog } from '../ai/VocabAiDialog';
import { CheckAiDialog } from '../ai/CheckAiDialog';
import { fixWishesOf } from '../ai/check';
import type { Finding } from '../ai/check';
import { PdfImportDialog } from '../ai/PdfImportDialog';
import { makesOf } from '../model/daraus';
import { vocabOf } from '../model/language';
import type { EditorActions, EditorState, Place } from './api';
import { Canvas } from './Canvas';
import { nextCut } from './fit';
import { dropTargetAt, sameDrop } from './drop';
import { ghostBesideCursor } from './ghostModifier';
import { errorText } from '../ui/errorText';
import { useSteady } from '../ui/useSteady';
import { coherence } from '../model/coherence';
import { subjectStart } from '../model/fachstart';
import { buildScaffold, unfilled } from '../model/geruest';
import { addForLearning, warmupProps, type Sign } from '../model/lerncheck';
import { LernCheckBar } from './LernCheck';
import { InsertMenu, type Anchor } from './InsertMenu';
import { JsonDialog } from './JsonDialog';
import { MarkBar } from './MarkBar';
import { KeysDialog } from './KeysDialog';
import { DEFAULT_PRINT, PrintDialog, type PrintMode } from './PrintDialog';
import { grading } from './grading';
import { GradingSheets } from './GradingSheets';
import { hasLevels, hasShuffle, levelCode, variantDoc } from '../model/variants';
import { markFound, pulse, type SearchFocus } from '../library/highlight';
import type { Handout } from '../share/assignment';
import { PageStrip } from './PageStrip';
import { PropertiesPanel, type PanelApi } from './PropertiesPanel';
import { DragGhost, Toolbox, type ToolboxActions } from './Toolbox';
import { TopBar, ZoomDock, type TopBarActions } from './TopBar';
import { firstTarget, readTarget, WRITABLE } from './target';
import { useMediaQuery } from './useMediaQuery';
import { usePaste } from './usePaste';
import { useWriting } from './useWriting';
import './editor.css';

const ZOOM_MIN = 0.4;
const ZOOM_MAX = 1.5;
const ZOOM_KEY = 'arbeitsblatt-baukasten:zoom';
const AUTOSCROLL_EDGE = 60;

const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, +z.toFixed(2)));

/** The zoom the teacher used last, on this device (a convenience, so plain localStorage). */
function storedZoom(): number | null {
  try {
    const z = parseFloat(localStorage.getItem(ZOOM_KEY) ?? '');
    return Number.isFinite(z) ? clampZoom(z) : null;
  } catch {
    return null;
  }
}

/** Drops a selection that no longer points at anything (after undo, delete, import). */
function validSelection(doc: Doc, sel: Selection): Selection {
  if (!sel) return null;
  if (sel.kind === 'page') return doc.pages[sel.p] ? sel : null;
  if (sel.kind === 'block') return ops.findBlock(doc, sel.id) ? sel : null;
  const ids = sel.ids.filter((id) => ops.findBlock(doc, id));
  return ids.length === sel.ids.length ? sel : ops.selectionOf(ids);
}

const isTyping = (el: Element | null) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el as HTMLElement).isContentEditable);

/** A place for a new block, as the place where something is let go. */
const dropAt = (doc: Doc, { p, i }: Place): DropTarget => (i < doc.pages[p].blocks.length ? { p, i, pos: 'before' } : { p, i, pos: 'end' });

/** Delete/Backspace and the arrow keys only act on the page, not while a button in the panel or toolbox has focus. */
const focusOnCanvas = (el: Element | null) => !el || el === document.body || !!el.closest('.canvas');

/** Numbers of the pages whose content is cut off at the bottom. */
const fullPages = () =>
  Array.from(document.querySelectorAll<HTMLElement>('.canvas [data-page-body]'))
    .filter((b) => b.scrollHeight > b.clientHeight + 2)
    .map((b) => Number(b.dataset.pageBody));

// Screen-reader messages of dnd-kit, in German.
const dragLabel = (data: unknown, doc: Doc, clips: Clip[], pool: Material[]) => {
  const item = data as DragItem | undefined;
  if (item?.kind === 'clip') {
    const clip = clips.find((c) => c.id === item.id);
    return clip ? clipLabel(clip) : 'Element';
  }
  if (item?.kind === 'pool') return `„${pool.find((x) => x.id === item.id)?.name ?? 'Material'}“`;
  const type = item?.kind === 'new' ? item.type : item?.kind === 'move' ? ops.getBlock(doc, item.id)?.type : undefined;
  return type ? BLOCK_TYPES[type].label : 'Element';
};

/** Where the rest of page `p` went, for the notices: "auf der Rückseite", "auf einem neuen Blatt", "auf Seite 3". */
const flowWhere = (d: Doc, p: number, to: ops.FlowTo) =>
  to === 'new' ? 'auf einem neuen Blatt' : to === 'back' || d.pages[p + 1]?.back ? 'auf der Rückseite' : `auf ${ops.pageLabel(d, p + 1)}`;

/** Words of the notice for blocks put into the Ablage: "Lückentext liegt" or "3 Bausteine liegen". */
const lieIn = (label: string, n: number) => `${label} ${n === 1 ? 'liegt' : 'liegen'} in der Ablage`;

export interface EditorProps {
  initialDoc: Doc;
  /** Persists the document; called shortly after every change. */
  onSave(doc: Doc): Promise<void>;
  /** Back to the overview (library). */
  onBack?(): void;
  /** Where the worksheet sits, e.g. "Geographie · Klasse 9 · Modul 1", shown in the top bar. */
  place?: string;
  /** The code (Kürzel) comes from grade, module and lesson and cannot be edited here. */
  codeLocked?: boolean;
  /** The module's competences, for linking tasks. */
  competences?: { id: string; area: string }[];
  /** The module's Materialpool (its tasks and files for the toolbox, its audio files for „Hörverstehen“); new tasks
   *  and audio files go there with `onAddMaterial`. */
  material?: Material[];
  onAddMaterial?(items: Material[]): void;
  /** Blocks from the Materialpool to put at the end of the last pupil page right after opening (one undo step). */
  insert?: { key: number; blocks: Block[] };
  onInsertTaken?(): void;
  /** Planning note of the lesson from the year plan, shown above the page. */
  note?: string;
  /** The blocks most used in this subject, first in the toolbox. */
  favorites?: { label: string; types: BlockType[] };
  /** The lines of a „Weißt du noch?“ from the lessons before this one, others for another `n`; '' when there are none. */
  recall?(n: number): string;
  /** Opens the lesson's slides. */
  onSlides?(): void;
  /** Opens the slides and starts presenting. */
  onPresent?(): void;
  slideCount?: number;
  /** Makes the lesson's slides anew from this worksheet as it is now. */
  /** "Präsi in Canva …" (KI menu, and "Präsi in Canva" in "Mit KI bauen"). */
  onCanva?(): void;
  /** „Mit KI bauen: Folien“: opens the slides with it. */
  onSlidesAi?(): void;
  onDeleteSlides?(): void;
  /** Earlier versions of the lesson. */
  onVersions?(): void;
  /** The Nachbereitung of the lesson held before this one, shown above the page (private, never printed). */
  review?: { label: string; text: string; status: Geschafft | '' };
  /** Opens the Nachbereitung of this lesson. */
  onReview?(): void;
  /** A lesson of a gemeinsames Curriculum: the shared lesson or Meine Fassung, shown above the page. */
  mine?: MineBarProps;
  /** A block found by the search: selected, scrolled into view, its words marked. */
  focus?: SearchFocus;
  /** Hands out blocks (`ids`) or the whole worksheet (null) digitally, by link and QR code. */
  onShare?(doc: Doc, ids: string[] | null): void;
  /** What was handed out from this lesson, newest first, with its evaluation. */
  handouts?: Handout[];
  onOpenHandout?(id: string): void;
  /** Working out the lesson with Claude (in the library). */
  ai?: LessonAi;
  /** A PDF to bring in right away (chosen in the module for a new lesson). */
  pdf?: File;
  onPdfTaken?(): void;
  /** Opens „Mit KI bauen“ right away (a new Klassenarbeit from the module); `onAiStarted` says it was opened. */
  startAi?: boolean;
  onAiStarted?(): void;
}

const NO_COMPETENCES: { id: string; area: string }[] = [];
const NO_MATERIAL: Material[] = [];
const NO_HANDOUTS: Handout[] = [];

// Outside the component: new options would make every block and toolbox entry sign up for dragging again.
const BY_MOUSE = { activationConstraint: { distance: 5 } };
const BY_TOUCH = { activationConstraint: { delay: 200, tolerance: 8 } };

export function Editor({
  initialDoc,
  onSave,
  onBack,
  place,
  codeLocked,
  competences = NO_COMPETENCES,
  material = NO_MATERIAL,
  onAddMaterial,
  insert,
  onInsertTaken,
  note = '',
  favorites,
  recall,
  onSlides,
  onPresent,
  slideCount = 0,
  onCanva,
  onSlidesAi,
  onDeleteSlides,
  onVersions,
  review,
  onReview,
  mine,
  focus,
  onShare,
  handouts = NO_HANDOUTS,
  onOpenHandout,
  ai,
  pdf,
  onPdfTaken,
  startAi = false,
  onAiStarted,
}: EditorProps) {
  const [noteOpen, setNoteOpen] = useState(true);
  const [reviewOpen, setReviewOpen] = useState(true);
  const showNote = !!note && noteOpen;
  const showReview = !!review && reviewOpen;
  const showNotes = showNote || showReview || !!mine;
  const [hist, dispatch] = useReducer(historyReducer, initialDoc, initHistory);
  const doc = hist.present;
  const [rawSel, setSel] = useState<Selection>({ kind: 'page', p: 0 });
  const sel = validSelection(doc, rawSel);
  const compact = useMediaQuery('screen and (max-width: 1099px)');
  const [zoom, setZoomState] = useState(() => storedZoom() ?? 0.8);
  // The zoom at the start, for the check whether the page fits the canvas.
  const zoomRef = useRef(zoom);
  const [preview, setPreview] = useState(false);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState<'lesson' | 'settings' | 'vocab' | 'check' | null>(startAi && ai ? 'lesson' : null);
  useEffect(() => {
    if (startAi) onAiStarted?.();
    // once, when the editor opens
  }, []);
  const [findings, setFindings] = useState<Finding[] | null>(null);
  /** "Beheben" from "Stunde prüfen": the revision in "Mit KI bauen" with these wishes. */
  const [fixWishes, setFixWishes] = useState<string | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!pdf) return;
    setPdfFile(pdf);
    onPdfTaken?.();
  }, [pdf, onPdfTaken]);
  const [drop, setDrop] = useState<DropTarget | null>(null);
  const [dragItem, setDragItem] = useState<DragItem | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /**
   * For a moment after the lesson opened or new pages came in (KI, PDF, JSON), pages that are too full split by
   * themselves: the rest goes on the back of the sheet or a new sheet (fit.ts). One undo step takes it back.
   */
  const [autoFit, setAutoFit] = useState(true);
  const [fitTick, setFitTick] = useState(0);
  const fitted = useRef<{ splits: { page: string; where: string }[]; stuck: Set<number> }>({ splits: [], stuck: new Set() });
  const [toolboxOpen, setToolboxOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [printMode, setPrintMode] = useState<PrintMode>(DEFAULT_PRINT);
  const [printOpen, setPrintOpen] = useState(false);
  /** Choosing several blocks by tapping them (iPad), started from a block's toolbar. */
  const [picking, setPicking] = useState(false);
  /** The Ablage: blocks put aside for pasting, kept on this device. */
  const [clips, setClips] = useState<Clip[]>([]);
  /** Where a shift-click range starts: the block clicked last. */
  const anchor = useRef<string | null>(null);
  const editing = !preview;
  // While editing, stored answers show faintly; the preview and print show the chosen version.
  const competenceNames = useMemo(() => new Map(competences.map((c) => [c.id, c.area])), [competences]);
  const sheetMode = useMemo<SheetMode>(
    () => (editing ? { solutions: 'ghost', bw: false } : { solutions: printMode.solutions ? 'shown' : 'hidden', bw: printMode.bw, group: printMode.group }),
    [editing, printMode],
  );
  // The preview and print show the chosen version: some levels only, or test group B.
  /** A block while its width or height is being pulled: shown at once, one step to undo when it is let go. */
  const [shaped, setShaped] = useState<{ id: string; patch: { span?: number; props?: BlockProps } } | null>(null);
  /** The same as last pulled: on letting go, the last pull may not have been drawn yet. */
  const pulled = useRef(shaped);
  const shownDoc = useMemo(() => {
    if (!editing) return variantDoc(doc, printMode);
    return shaped ? ops.updateBlock(doc, shaped.id, shaped.patch) : doc;
  }, [editing, doc, printMode, shaped]);
  /** The pages as small pictures under the desk. */
  const [stripOpen, setStripOpen] = useState(false);
  /** The place the insert menu is open for, and where it stands on the screen. */
  const [inserting, setInserting] = useState<{ at: Place; anchor: Anchor | null } | null>(null);
  const canvasRef = useRef<HTMLElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Latest values for listeners registered once.
  const latest = useRef({ doc, sel, drop, dragItem, jsonOpen: jsonOpen || keysOpen, editing, clips });
  latest.current = { doc, sel, drop, dragItem, jsonOpen: jsonOpen || keysOpen, editing, clips };

  useEffect(() => {
    let alive = true;
    loadClips().then(
      (c) => alive && setClips(c),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);

  /** After an edit the pages are measured once more: what no longer fits slides on to the next page. */
  const flowAfter = useRef(false);
  const flows = useRef(0);

  /**
   * `amend`: part of the step before (blocks moved on by themselves). `rebase`: the same edit applied to the step's
   * pages before anything moved on, so a quick change back (image smaller again) brings the blocks back.
   */
  const commit = useCallback((next: Doc, opts?: { mergeKey?: string; select?: Selection; amend?: boolean; rebase?: (base: Doc) => Doc }) => {
    dispatch({ type: 'commit', doc: next, mergeKey: opts?.mergeKey, amend: opts?.amend, rebase: opts?.rebase });
    flowAfter.current = true;
    if (!opts?.amend) flows.current = 0;
    if (opts && 'select' in opts) setSel(opts.select ?? null);
  }, []);

  /** Writing right on the page: the open text, the cursor, Tab and Enter. */
  const writing = useWriting({ latest, canvas: canvasRef, commit, select: setSel });
  const inline = writing.target;
  const writtenId = inline ? readTarget(inline)?.id : null;
  const writtenBlock = writtenId ? ops.getBlock(doc, writtenId) : null;
  const stopWriting = useRef(writing.stop);
  stopWriting.current = writing.stop;

  const undo = useCallback((redo = false) => {
    stopWriting.current();
    // Undo goes back to pages as they were; nothing moves on by itself after it.
    flowAfter.current = false;
    dispatch({ type: redo ? 'redo' : 'undo' });
  }, []);

  const select = useCallback((s: Selection) => {
    setSel(s);
    stopWriting.current();
    setPanelOpen(s !== null);
    if (s?.kind === 'block') anchor.current = s.id;
  }, []);

  // — Several blocks at once, and the Ablage —

  /** Where blocks put into the Ablage come from: "Modul 1 · Stunde 2: Treibhauseffekt". */
  const clipFrom = place ? place.split(' · ').slice(2).join(' · ') : (doc.pages[0]?.title ?? '');

  const putClips = (next: Clip[]) => {
    latest.current.clips = next;
    setClips(next);
    saveClips(next).catch(() => setNotice('Die Ablage konnte nicht gespeichert werden.'));
  };

  /** Puts blocks into the Ablage (their text also into the clipboard, for other apps); `cut` removes them. */
  const toAblage = (ids: string[], cut = false) => {
    const { doc, clips } = latest.current;
    const blocks = ops.blocksOf(doc, ids);
    if (!blocks.length) return;
    const next = addClip(clips, blocks, clipFrom, Date.now());
    putClips(next);
    clipboard.copy(blocks);
    if (cut) {
      const loc = ops.findBlock(doc, blocks[0].id);
      commit(ops.deleteBlocks(doc, ids), { select: loc ? { kind: 'page', p: loc.p } : null });
    }
    setNotice(`${lieIn(clipLabel(next[0]), blocks.length)}${cut ? ' (ausgeschnitten)' : ''}. Einfügen: ⌘V oder in der Toolbox antippen.`);
  };

  /** Pastes an entry of the Ablage (the newest without `clipId`) after the selection, or where it was dropped. */
  const paste = (clipId?: string, target?: DropTarget) => {
    const { doc, sel, clips } = latest.current;
    const clip = clipId ? clips.find((c) => c.id === clipId) : clips[0];
    if (!clip) return;
    const blocks = ops.copyBlocks(
      clip.blocks,
      competences.map((c) => c.id),
    );
    const at = ops.insertionPoint(doc, sel);
    commit(target ? ops.dropBlocks(doc, blocks, target) : ops.insertBlocks(doc, at.p, at.i, blocks), { select: ops.selectionOf(blocks.map((b) => b.id)) });
    anchor.current = blocks[0].id;
    setPicking(false);
    stopWriting.current();
  };

  /** ⌘V: what was copied in another app, or the newest entry of the Ablage. */
  const clipboard = usePaste({ latest, commit, pasteClip: (target) => paste(undefined, target), say: setNotice, setDrop, setImage: (id, file) => act.setImage(id, file) });

  /** Moves blocks from the sheet into the module's Materialpool (a copy stays there when the move is undone). */
  const toPool = (ids: string[]) => {
    const { doc } = latest.current;
    const blocks = ops.blocksOf(doc, ids);
    if (!blocks.length || !onAddMaterial) return;
    // The pool belongs to the module: where it came from is the lesson („Stunde 2: Telling the time“).
    const x = taskMaterial(blocks, place ? place.split(' · ').slice(3).join(' · ') : clipFrom);
    onAddMaterial([x]);
    const loc = ops.findBlock(doc, blocks[0].id);
    commit(ops.deleteBlocks(doc, ids), { select: loc ? { kind: 'page', p: loc.p } : null });
    setPicking(false);
    setNotice(`„${x.name}“ liegt jetzt im Materialpool des Moduls. Rückgängig holt ${blocks.length === 1 ? 'den Baustein' : 'die Bausteine'} aufs Blatt zurück.`);
  };

  /** Puts an entry of the Materialpool after the selection, or where it was dropped. */
  const insertPool = (id: string, target?: DropTarget) => {
    const { doc, sel } = latest.current;
    const x = material.find((m) => m.id === id);
    const blocks = x && blocksFor(x, competences.map((c) => c.id));
    if (!blocks?.length) return;
    const at = ops.insertionPoint(doc, sel);
    commit(target ? ops.dropBlocks(doc, blocks, target) : ops.insertBlocks(doc, at.p, at.i, blocks), { select: ops.selectionOf(blocks.map((b) => b.id)) });
    anchor.current = blocks[0].id;
    setPicking(false);
    stopWriting.current();
  };

  /** The selected blocks removed. */
  const deleteSelected = () => {
    const { doc, sel } = latest.current;
    const ids = ops.selectedIds(doc, sel);
    if (!ids.length) return;
    const loc = ops.findBlock(doc, ids[0]);
    commit(ops.deleteBlocks(doc, ids), { select: loc ? { kind: 'page', p: loc.p } : null });
  };

  /** Copies of the selected blocks right after the last of them, selected. */
  const duplicateSelected = () => {
    const { doc, sel } = latest.current;
    const blocks = ops.copyBlocks(ops.blocksOf(doc, ops.selectedIds(doc, sel)));
    if (!blocks.length) return;
    const at = ops.insertionPoint(doc, sel);
    commit(ops.insertBlocks(doc, at.p, at.i, blocks), { select: ops.selectionOf(blocks.map((b) => b.id)) });
  };

  /** ⌘-click or a tap while choosing: the block joins the selection or leaves it. ⇧-click: all blocks up to it. */
  const pickBlock = (id: string, range: boolean) => {
    const { doc, sel } = latest.current;
    const ids = ops.selectedIds(doc, sel);
    const from = anchor.current ?? ids.at(-1);
    let next: string[];
    if (range && from) next = ops.blockRange(doc, from, id);
    else {
      next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
      anchor.current = id;
    }
    stopWriting.current();
    setSel(ops.selectionOf(ops.blocksOf(doc, next).map((b) => b.id)));
  };

  const endPicking = () => {
    setPicking(false);
    setSel(null);
  };

  /** Sets the level (G/M/E, '' none) of the selected tasks. */
  const setLevel = (ids: string[], level: string) => {
    let d = latest.current.doc;
    for (const b of ops.blocksOf(d, ids)) if (BLOCK_TYPES[b.type].fields.some((f) => f.key === 'level')) d = ops.updateBlock(d, b.id, { props: { level } });
    if (d !== latest.current.doc) commit(d);
  };

  // For the keyboard listener, registered once.
  const actions = useRef({ toAblage, deleteSelected, duplicateSelected, startEdit: writing.start, setLevel, insert: () => openInsert(ops.insertionPoint(latest.current.doc, latest.current.sel)) });
  actions.current = { toAblage, deleteSelected, duplicateSelected, startEdit: writing.start, setLevel, insert: () => openInsert(ops.insertionPoint(latest.current.doc, latest.current.sel)) };

  const setZoom = useCallback((z: number) => {
    const next = clampZoom(z);
    setZoomState(next);
    try {
      localStorage.setItem(ZOOM_KEY, String(next));
    } catch {
      // Not available (private mode): the zoom just is not remembered.
    }
  }, []);

  /** Zoom so a page fills the canvas width. */
  const fitZoom = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const cs = getComputedStyle(c);
    const free = c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    setZoom(Math.floor((free / PAGE_W) * 100) / 100);
  }, [setZoom]);

  // On a tablet without a remembered zoom, and wherever the remembered zoom makes the page wider than the canvas
  // (an iPad in landscape after the Mac), start with the page fitted to the screen.
  const fitOnStart = useRef(compact && storedZoom() === null);
  useEffect(() => {
    const c = canvasRef.current;
    const cs = c && getComputedStyle(c);
    const free = c && cs ? c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : Infinity;
    if (fitOnStart.current || zoomRef.current * PAGE_W > free) fitZoom();
  }, [fitZoom]);

  const audios = useMemo(() => audioChoices(material), [material]);
  /** What a new block starts with when the library knows better than its example: „Weißt du noch?“ takes real questions. */
  const freshProps = (type: BlockType) => (type === 'warmup' ? warmupProps(doc.lang, recall?.(0) ?? '') : subjectStart(type, doc.sheet?.subject ?? '', doc.lang));

  /** Opens the first text of one of these new blocks; on a touch screen the keyboard would cover it, so not there. */
  const writeFirst = (blocks: Block[], always = false) => {
    if (!always && !window.matchMedia('(pointer: fine)').matches) return;
    const root = canvasRef.current;
    // The questions of „Weißt du noch?“ are ready: writing starts with the block after it.
    for (const b of blocks) {
      const target = root && (b.type !== 'warmup' || blocks.length === 1) && firstTarget(b, root);
      if (target) return writing.start(target, { kind: 'block', id: b.id }, 'all');
    }
  };

  /** Brings a page to the top of the desk. */
  const showPage = (p: number) => canvasRef.current?.querySelectorAll('.page-frame')[p]?.scrollIntoView({ block: 'start', behavior: 'smooth' });

  const openInsert = (at: Place, anchor?: DOMRect) => {
    stopWriting.current();
    if (anchor) return setInserting({ at, anchor });
    // Opened with the key "/": the place shows on the page first, the menu stands beside it.
    flushSync(() => setInserting({ at, anchor: null }));
    const before = latest.current.doc.pages[at.p].blocks[at.i - 1];
    const el = canvasRef.current?.querySelector('.po .is-open, .po .is-free') ?? (before && canvasRef.current?.querySelector(`[data-block-id="${CSS.escape(before.id)}"]`));
    el?.scrollIntoView({ block: 'nearest' });
    setInserting({ at, anchor: el?.getBoundingClientRect() ?? { left: window.innerWidth / 2 - 160, top: 120, bottom: 120 } });
  };

  /** Tasks made here → the block they were made from. */
  const madeFrom = useRef(new Map<string | undefined, string>());
  /** The words of the lesson's vocabulary lists: the first choice for gaps. */
  const known = useMemo(() => vocabOf([doc]).map((w) => w.en.replace(/^to /, '')), [doc]);

  const state: EditorState = {
    doc: shownDoc,
    sel,
    editing,
    compact,
    drop,
    codeLocked: !!codeLocked,
    competences,
    audios,
    picking,
    writing: inline !== null,
    inserting: inserting?.at ?? null,
    shaping: shaped !== null,
  };
  const act = useSteady<EditorActions>({
    select,
    pickBlock,
    startPicking: (id) => {
      setPicking(true);
      stopWriting.current();
      setPanelOpen(false);
      setSel({ kind: 'block', id });
      anchor.current = id;
    },
    toAblage: (ids) => toAblage(ids),
    toPool: onAddMaterial && ((ids) => toPool(ids)),
    share: onShare && ((ids) => onShare(latest.current.doc, ids)),
    startEdit: writing.start,
    tick: writing.tick,
    recall,
    addBlock: (type, { at = ops.insertionPoint(doc, sel), write } = {}) => {
      const block = ops.createBlock(type, freshProps(type));
      flushSync(() => commit(ops.insertBlock(doc, at.p, at.i, block), { select: { kind: 'block', id: block.id } }));
      if (write) writeFirst([block], true);
    },
    openInsert,
    insertCopied: (at) => void clipboard.fromClipboard(dropAt(doc, at)),
    startWith: (s, p) => {
      const blocks = buildScaffold(s, doc.sheet?.subject ?? '', doc.lang, recall?.(0));
      flushSync(() => commit(ops.insertBlocks(ops.updatePage(doc, p, { type: s.sheet }), p, 0, blocks), { select: { kind: 'block', id: blocks[0].id } }));
      setNotice('Das Gerüst steht. Tab springt zum nächsten Text, Rückgängig nimmt alles wieder heraus.');
      writeFirst(blocks);
    },
    shape: (change, keep) => {
      const last = pulled.current;
      pulled.current = change && { ...change, patch: { ...(last?.id === change.id ? last.patch : {}), ...change.patch } };
      setShaped(pulled.current);
      const b = !change && keep && last ? ops.getBlock(doc, last.id) : null;
      // Pulled and back again is no change, so nothing to undo either.
      if (!b || !last) return;
      const { span, props = {} } = last.patch;
      if ((span !== undefined && span !== b.span) || Object.entries(props).some(([k, v]) => b.props[k] !== v)) commit(ops.updateBlock(doc, last.id, last.patch));
    },
    insertAfter: (id, blocks) => {
      const loc = ops.findBlock(doc, id);
      if (loc) commit(ops.insertBlocks(doc, loc.p, loc.i + 1, blocks), { select: ops.selectionOf(blocks.map((b) => b.id)) });
    },
    replaceBlock: (id, blocks) => commit(ops.replaceBlock(doc, id, blocks), { select: ops.selectionOf(blocks.map((b) => b.id)) }),
    duplicateBlock: (id) => {
      const r = ops.duplicateBlock(doc, id);
      commit(r.doc, { select: { kind: 'block', id: r.id } });
    },
    deleteBlock: (id) => {
      const loc = ops.findBlock(doc, id);
      commit(ops.deleteBlock(doc, id), { select: loc ? { kind: 'page', p: loc.p } : null });
    },
    moveBlock: (id, dir) => commit(ops.moveBlockBy(doc, id, dir)),
    setSpan: (id, span) => commit(ops.updateBlock(doc, id, { span })),
    setProp: (id, key, value) => {
      const patch = { props: { [key]: value } };
      commit(ops.updateBlock(doc, id, patch), { mergeKey: `${id}.${key}`, rebase: (d) => ops.updateBlock(d, id, patch) });
    },
    setImage: (id, file, props = {}) => {
      storeImageFile(file)
        .then((imageId) => commit(ops.updateBlock(latest.current.doc, id, { props: { ...props, image: imageId } })))
        .catch((e) => window.alert('Das Bild konnte nicht gespeichert werden: ' + errorText(e)));
    },
    setProps: (id, props) => commit(ops.updateBlock(doc, id, { props })),
    setAudio: (id, file) => {
      storeMaterialFile(file)
        .then((x) => {
          if (x.kind !== 'audio') throw new Error(`„${file.name}“ ist keine Audiodatei.`);
          onAddMaterial?.([x]);
          // The file's name becomes the track, unless a track of the textbook is given.
          const track = String(ops.getBlock(latest.current.doc, id)?.props.track ?? '').trim();
          const keep = track && track !== BLOCK_TYPES.listening.defaults.track;
          commit(ops.updateBlock(latest.current.doc, id, { props: { audio: x.file, ...(keep ? {} : { track: x.name }) } }));
        })
        .catch((e) => window.alert('Die Audiodatei konnte nicht gespeichert werden: ' + errorText(e)));
    },
    setPic: (id, index, file) => {
      storeImageFile(file)
        .then((imageId) => {
          const d = latest.current.doc;
          const b = ops.getBlock(d, id);
          if (!b) return;
          const pics = String(b.props.pics ?? '').split('\n');
          while (pics.length <= index) pics.push('');
          pics[index] = imageId;
          commit(ops.updateBlock(d, id, { props: { pics: pics.join('\n') } }));
        })
        .catch((e) => window.alert('Das Bild konnte nicht gespeichert werden: ' + errorText(e)));
    },
    setWordBank: (id, words) => {
      const loc = ops.findBlock(doc, id);
      if (!loc) return;
      const props = { words: words.join('\n') };
      const before = doc.pages[loc.p].blocks[loc.i - 1];
      const there = before?.type === 'wordbank';
      commit(there ? ops.updateBlock(doc, before.id, { props }) : ops.insertBlock(doc, loc.p, loc.i, ops.createBlock('wordbank', props)));
      setNotice(there ? 'Der Wortspeicher über dem Lückentext hat jetzt diese Wörter.' : 'Der Wortspeicher steht jetzt über dem Lückentext.');
    },
    makes: (b) => makesOf(b, doc.lang, known),
    make: (id, m) => {
      const from = ops.getBlock(doc, id);
      if (!from) return;
      // Copies: the same choice pressed twice is two tasks.
      const blocks = ops.copyBlocks(m.blocks);
      const made = blocks[blocks.length - 1].id;
      const loc = ops.findBlock(doc, id)!;
      // Several tasks from one block stand in the order they were made.
      let at = loc.i + 1;
      while (madeFrom.current.get(doc.pages[loc.p].blocks[at]?.id) === id) at++;
      blocks.forEach((b) => madeFrom.current.set(b.id, id));
      flushSync(() => commit(m.instead ? ops.replaceBlock(doc, id, blocks) : ops.insertBlocks(doc, loc.p, at, blocks), { select: { kind: 'block', id: made } }));
      canvasRef.current?.querySelector(`[data-block-id="${CSS.escape(made)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const name = BLOCK_TYPES[from.type].label;
      setNotice(m.instead ? `„${m.label}“ steht jetzt an der Stelle von „${name}“. Rückgängig nimmt es zurück.` : `„${m.label}“ steht jetzt unter „${name}“. Lies kurz drüber und ändere, was nicht passt.`);
    },
    setPage: (p, patch) => commit(ops.updatePage(doc, p, patch), { mergeKey: `page${p}.${Object.keys(patch).join()}` }),
    setMeta: (patch) => commit(ops.updateDocMeta(doc, patch), { mergeKey: `meta.${Object.keys(patch).join()}` }),
    addPage: () => {
      // The new page takes over the header settings of the selected page (or the last one).
      const like = sel ? (sel.kind === 'page' ? sel.p : ops.insertionPoint(doc, sel).p) : doc.pages.length - 1;
      flushSync(() => commit(ops.addPage(doc, like), { select: { kind: 'page', p: doc.pages.length } }));
      showPage(doc.pages.length);
    },
    moveSheet: (p, to) => {
      const r = ops.moveSheet(doc, p, to);
      if (r.doc === doc) return;
      flushSync(() => commit(r.doc, { select: { kind: 'page', p: r.p } }));
      showPage(r.p);
    },
    duplicatePage: (p) => {
      const r = ops.duplicatePage(doc, p);
      flushSync(() => commit(r.doc, { select: { kind: 'page', p: r.p } }));
      showPage(r.p);
    },
    deletePage: (p) => commit(ops.deletePage(doc, p), { select: { kind: 'page', p: Math.max(0, p - 1) } }),
    splitPage: (p, i) => {
      const back = ops.splitsToBack(doc, p);
      commit(ops.splitPage(doc, p, i), { select: { kind: 'page', p: p + 1 } });
      setNotice(`Der Rest von ${ops.pageLabel(doc, p)} steht jetzt ${back ? 'auf der Rückseite' : 'auf einem neuen Blatt'}.`);
    },
  });
  /** For the panel: the same until something it shows changes. */
  const panelApi = useMemo<PanelApi>(() => ({ ...act, doc: shownDoc, sel, codeLocked: !!codeLocked, competences, audios }), [act, shownDoc, sel, codeLocked, competences, audios]);

  // — Files: save the worksheet with its images as one file, and open such a file again. —
  const saveFile = async () => {
    try {
      const file = await createBackup(latest.current.doc);
      downloadBlob(new Blob([JSON.stringify(file)], { type: 'application/json' }), backupFileName(file.doc));
    } catch (e) {
      window.alert('Die Datei konnte nicht erstellt werden: ' + errorText(e));
    }
  };

  const openFile = useCallback(
    async (file: File) => {
      try {
        const opened = await readBackup(await file.text());
        // Keep the place in the library: icon and code stay those of this worksheet.
        const { icon, code } = latest.current.doc;
        const next = codeLocked ? { ...opened, icon, code } : opened;
        commit(next, { select: { kind: 'page', p: 0 } });
        setNotice(`„${file.name}“ geöffnet. Mit Rückgängig kommst du zum vorherigen Inhalt zurück.`);
      } catch (e) {
        window.alert('Die Datei konnte nicht geöffnet werden: ' + errorText(e));
      }
    },
    [commit, codeLocked],
  );

  // Dropping a file: images are handled by image blocks; a worksheet file dropped anywhere else is opened.
  // Anything else must not make the browser navigate away from the editor.
  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files') || e.defaultPrevented) return;
      e.preventDefault();
      const f = Array.from(e.dataTransfer.files).find((x) => x.name.toLowerCase().endsWith('.json') || x.type === 'application/json');
      if (f) openFile(f);
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [openFile]);

  /** The notice after taking over a lesson, with the number of findings of the check without AI. */
  const startFit = () => {
    fitted.current = { splits: [], stuck: new Set() };
    setAutoFit(true);
    setFitTick((t) => t + 1);
  };

  // Each pass splits the first page that is too full; the next render measures again, until all fit. Measured only
  // once the fonts are in: a fallback font is wider or narrower and would cut in the wrong place.
  useLayoutEffect(() => {
    if (!autoFit || !editing || !canvasRef.current) return;
    const { cut, stuck } = nextCut(canvasRef.current);
    if (document.fonts && document.fonts.status !== 'loaded') return;
    for (const p of stuck) fitted.current.stuck.add(p);
    if (cut && fitted.current.splits.length < 20) {
      const r = ops.flowRest(doc, cut.p, cut.i);
      fitted.current.splits.push({ page: ops.pageLabel(doc, cut.p), where: flowWhere(r.doc, cut.p, r.to) });
      commit(r.doc, { mergeKey: 'autofit' });
      // A block just added may have moved on: bring it into view where it is now.
      const s = latest.current.sel;
      if (s?.kind === 'block') requestAnimationFrame(() => document.querySelector(`[data-block-id="${s.id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    }
  }, [autoFit, editing, doc, fitTick, commit]);

  // The window closes once the fonts are in and the pages stood still; then one notice says what happened.
  useEffect(() => {
    if (!autoFit) return;
    let alive = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    const settle = (rounds: number) =>
      (document.fonts?.ready ?? Promise.resolve()).then(() => {
        if (!alive) return;
        setFitTick((x) => x + 1);
        t = setTimeout(() => {
          if (rounds > 0 && document.fonts && document.fonts.status !== 'loaded') return void settle(rounds - 1);
          close();
        }, 900);
      });
    const close = () => {
        setAutoFit(false);
        const { splits, stuck } = fitted.current;
        const parts: string[] = [];
        if (splits.length === 1) parts.push(`${splits[0].page} war zu voll: Der Rest steht jetzt ${splits[0].where}. Rückgängig nimmt das zurück.`);
        else if (splits.length) parts.push(`${splits.length} Seiten waren zu voll: Der Rest steht jetzt auf den Seiten danach. Rückgängig nimmt das zurück.`);
        if (stuck.size) parts.push(`Auf Seite ${[...stuck].map((p) => p + 1).join(', ')} ist der erste Baustein allein schon zu hoch; verkleinere ihn im Panel.`);
        if (parts.length) setNotice((n) => [n, ...parts].filter(Boolean).join(' '));
    };
    settle(3);
    return () => {
      alive = false;
      if (t) clearTimeout(t);
    };
  }, [autoFit]);

  // While editing, a page that runs full (an image made larger, a longer text, a block added) passes what no longer
  // fits on to the next page, in the same undo step as the change. The block being typed in waits until its editing
  // ends: moving it now would take the cursor away.
  useLayoutEffect(() => {
    if (!flowAfter.current || autoFit || !editing || !canvasRef.current) return;
    if (document.fonts && document.fonts.status !== 'loaded') {
      // A letter shape used for the first time is still on its way: measure again once it is in.
      let alive = true;
      document.fonts.ready.then(() => alive && setFitTick((t) => t + 1));
      return () => {
        alive = false;
      };
    }
    const { cut } = nextCut(canvasRef.current);
    if (!cut || flows.current >= 30) {
      flowAfter.current = false;
      return;
    }
    const moved = doc.pages[cut.p].blocks.slice(cut.i).map((b) => b.id);
    if (inline && moved.some((id) => inline.startsWith(id + ':'))) return;
    flows.current++;
    const r = ops.flowRest(doc, cut.p, cut.i);
    commit(r.doc, { amend: true });
    setNotice(`${ops.pageLabel(doc, cut.p)} ist voll: Der Rest steht jetzt ${flowWhere(r.doc, cut.p, r.to)}.`);
    const s = latest.current.sel;
    if (s?.kind === 'block' && moved.includes(s.id)) requestAnimationFrame(() => document.querySelector(`[data-block-id="${s.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }, [doc, inline, autoFit, editing, fitTick, commit]);

  // Material from the module's Materialpool („In eine Stunde …“): put in once the pages were fitted on opening, as
  // one step of Rückgängig; a page that runs full then passes the rest on like after any change.
  const inserted = useRef(0);
  useEffect(() => {
    if (!insert || autoFit || inserted.current === insert.key) return;
    inserted.current = insert.key;
    onInsertTaken?.();
    const d = latest.current.doc;
    const p = lastPupilPage(d);
    commit(ops.insertBlocks(d, p, d.pages[p].blocks.length, insert.blocks), { select: ops.selectionOf(insert.blocks.map((b) => b.id)) });
    setNotice(`Aus dem Materialpool eingefügt, am Ende von ${ops.pageLabel(d, p)}. Rückgängig nimmt es wieder heraus.`);
    requestAnimationFrame(() => document.querySelector(`[data-block-id="${CSS.escape(insert.blocks[0].id)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  }, [insert, autoFit, onInsertTaken, commit]);

  const canRecall = useMemo(() => !!recall?.(0), []); // eslint-disable-line react-hooks/exhaustive-deps -- the lessons before do not change while this one is open

  const showBlock = (id: string) => {
    select({ kind: 'block', id });
    requestAnimationFrame(() => document.querySelector(`[data-block-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  };

  /** „Einfügen“ in the Lern-Check: one undo step, and the new block comes into view. */
  const addLearning = (s: Sign) => {
    if (!s.add) return;
    const r = addForLearning(doc, s.add, s.add === 'warmup' ? recall?.(0) : '', s.blockId);
    if (!r.ids.length) return;
    commit(r.doc);
    showBlock(r.ids[0]);
  };

  const appliedNotice = (d: Doc, text: string) => {
    startFit();
    const n = ai ? coherence(d).length : 0;
    setNotice(n ? `${text} Die Prüfung ohne KI hat ${n === 1 ? 'einen Hinweis' : `${n} Hinweise`} zum Aufbau, siehe „Stunde prüfen“.`.trim() : text || null);
  };

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  // A jump from the search: select the block, bring it to the middle and mark the words found.
  useEffect(() => {
    if (!focus || !ops.findBlock(latest.current.doc, focus.id)) return;
    setPreview(false);
    stopWriting.current();
    setSel({ kind: 'block', id: focus.id });
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-block-id="${CSS.escape(focus.id)}"]`);
      if (!el) return;
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
      markFound(el, focus.query);
      pulse(el);
    }, 150);
    return () => clearTimeout(t);
  }, [focus?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard: Entf deletes, Esc clears the selection, Cmd/Ctrl+Z undoes, Cmd/Ctrl+D duplicates,
  // Cmd/Ctrl+C/X put the selected blocks into the Ablage, Cmd/Ctrl+V pastes the newest entry, Cmd/Ctrl+A selects
  // all blocks, arrow keys select the previous/next block, Alt+arrow keys move it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { doc, sel, jsonOpen, editing } = latest.current;
      if (jsonOpen || isTyping(document.activeElement) || document.querySelector('.search')) return;
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      const block = sel?.kind === 'block' ? sel.id : null;
      const ids = ops.selectedIds(doc, sel);
      const onCanvas = focusOnCanvas(document.activeElement);
      // Text marked with the mouse is copied as usual.
      const marked = !!window.getSelection()?.toString().trim();
      if (mod && key === 'z') {
        e.preventDefault();
        undo(e.shiftKey);
      } else if (mod && key === 'y') {
        e.preventDefault();
        undo(true);
      } else if (mod && key === 'd' && editing && ids.length) {
        e.preventDefault();
        actions.current.duplicateSelected();
      } else if (mod && (key === 'c' || key === 'x') && editing && ids.length && !marked && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        actions.current.toAblage(ids, key === 'x');
      } else if (mod && key === 'p' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setPrintOpen(true);
      } else if (e.key === '/' && !mod && editing && !document.querySelector('.dialog')) {
        e.preventDefault();
        actions.current.insert();
      } else if (e.key === '?' && !mod) {
        e.preventDefault();
        setKeysOpen(true);
      } else if (e.key === 'Enter' && !mod && !e.defaultPrevented && editing && block && onCanvas) {
        const target = document.querySelector(`[data-block-id="${block}"]`)?.querySelector(WRITABLE)?.getAttribute('data-edit');
        if (target) {
          e.preventDefault();
          actions.current.startEdit(target, { kind: 'block', id: block });
        }
      } else if (/^[0-3]$/.test(e.key) && !mod && !e.altKey && editing && ids.length && onCanvas) {
        e.preventDefault();
        actions.current.setLevel(ids, e.key === '0' ? '' : e.key);
      } else if (mod && key === 'a' && editing) {
        e.preventDefault();
        setSel(ops.selectionOf(ops.allBlockIds(doc)));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && editing && ids.length && onCanvas) {
        e.preventDefault();
        actions.current.deleteSelected();
      } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && editing && onCanvas && !mod) {
        const dir = e.key === 'ArrowUp' ? -1 : 1;
        if (e.altKey && block) {
          e.preventDefault();
          commit(ops.moveBlockBy(doc, block, dir));
          return;
        }
        const order = ops.allBlockIds(doc);
        let next: string | undefined;
        if (block) next = order[order.indexOf(block) + dir];
        else if (sel?.kind === 'page' && dir > 0) next = doc.pages[sel.p].blocks[0]?.id;
        if (next) {
          e.preventDefault();
          setSel({ kind: 'block', id: next });
          (document.querySelector(`[data-block-id="${next}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
        }
      } else if (e.key === 'Escape') {
        setSel(null);
        setPanelOpen(false);
        setPicking(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo]);

  // Persistence: save shortly after every change, and right away when the tab is hidden or closed.
  const saved = useRef(initialDoc);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const save = useCallback((d: Doc) => {
    if (d === saved.current) return;
    saved.current = d;
    onSaveRef.current(d).then(
      () => setSaveError(false),
      () => setSaveError(true),
    );
  }, []);
  useEffect(() => {
    const t = setTimeout(() => save(doc), 300);
    return () => clearTimeout(t);
  }, [doc, save]);
  useEffect(() => {
    const flush = () => save(latest.current.doc);
    const onVisibility = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      // Leaving the editor (back to the overview) must not lose the last edits.
      flush();
    };
  }, [save]);

  // — Drag and drop —
  // dnd-kit provides the sensors (mouse, and long-press on touch) and the drag overlay; the drop
  // position is computed from the pointer against the DOM, and the canvas scrolls near its edges.
  const sensors = useSensors(useSensor(MouseSensor, BY_MOUSE), useSensor(TouchSensor, BY_TOUCH));
  const pointer = useRef<{ x: number; y: number } | null>(null);

  const updateDrop = useCallback(() => {
    const { doc, dragItem, drop } = latest.current;
    const pt = pointer.current;
    if (!dragItem || !pt) return;
    const next = dropTargetAt(pt.x, pt.y, doc, dragItem);
    if (!sameDrop(next, drop)) {
      latest.current.drop = next;
      setDrop(next);
    }
  }, []);

  useEffect(() => {
    if (!dragItem) return;
    const onMouse = (e: MouseEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
      updateDrop();
    };
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      pointer.current = { x: t.clientX, y: t.clientY };
      updateDrop();
    };
    let raf = 0;
    const tick = () => {
      const pt = pointer.current;
      const c = canvasRef.current;
      if (pt && c) {
        const r = c.getBoundingClientRect();
        let dy = 0;
        if (pt.x >= r.left && pt.x <= r.right) {
          if (pt.y < r.top + AUTOSCROLL_EDGE) dy = -(r.top + AUTOSCROLL_EDGE - pt.y);
          else if (pt.y > r.bottom - AUTOSCROLL_EDGE) dy = pt.y - (r.bottom - AUTOSCROLL_EDGE);
        }
        if (dy) {
          c.scrollTop += Math.max(-18, Math.min(18, Math.round(dy / 3)));
          updateDrop();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('mousemove', onMouse);
    window.addEventListener('touchmove', onTouch, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMouse);
      window.removeEventListener('touchmove', onTouch);
    };
  }, [dragItem, updateDrop]);

  const onDragStart = (e: DragStartEvent) => {
    const item = e.active.data.current as DragItem | undefined;
    if (!item) return;
    const ev = e.activatorEvent;
    const pt = 'touches' in ev ? (ev as TouchEvent).touches[0] : (ev as MouseEvent);
    pointer.current = pt ? { x: pt.clientX, y: pt.clientY } : null;
    latest.current.dragItem = item;
    stopWriting.current();
    setDragItem(item);
    // On narrow screens the toolbox covers the page: get it out of the way while dragging.
    if (compact) {
      setToolboxOpen(false);
      setPanelOpen(false);
    }
  };

  const endDrag = () => {
    pointer.current = null;
    latest.current.dragItem = null;
    latest.current.drop = null;
    setDragItem(null);
    setDrop(null);
  };

  const onDragEnd = () => {
    const { doc, drop: target, dragItem: item } = latest.current;
    // A block of the page let go over the toolbox's Materialpool goes into the pool.
    const pt = pointer.current;
    const overPool = !!pt && !!document.elementFromPoint(pt.x, pt.y)?.closest('[data-pool-drop]');
    endDrag();
    if (item?.kind === 'move' && overPool && onAddMaterial) return toPool([item.id]);
    if (!target || !item) return;
    if (item.kind === 'pool') {
      insertPool(item.id, target);
    } else if (item.kind === 'new') {
      const r = ops.dropNewBlock(doc, item.type, target, freshProps(item.type));
      commit(r.doc, { select: { kind: 'block', id: r.id } });
    } else if (item.kind === 'clip') {
      paste(item.id, target);
    } else {
      commit(ops.moveBlockTo(doc, item.id, target), { select: { kind: 'block', id: item.id } });
    }
  };

  const dragClip = dragItem?.kind === 'clip' ? clips.find((c) => c.id === dragItem.id) : undefined;
  const dragPool = dragItem?.kind === 'pool' ? material.find((x) => x.id === dragItem.id) : undefined;
  const dragPoolBlocks = dragPool ? blocksFor(dragPool) : null;
  const ghostType = dragItem
    ? dragItem.kind === 'new'
      ? dragItem.type
      : dragItem.kind === 'clip'
        ? dragClip?.blocks[0].type
        : dragItem.kind === 'pool'
          ? dragPoolBlocks?.[0]?.type
          : ops.getBlock(doc, dragItem.id)?.type
    : undefined;
  const selIds = ops.selectedIds(doc, sel);

  const showPreview = (mode: PrintMode) => {
    setPrintMode(mode);
    setPrintOpen(false);
    setPreview(true);
    setSel(null);
    stopWriting.current();
    setPanelOpen(false);
    setToolboxOpen(false);
  };

  const print = (mode: PrintMode) => {
    const full = (mode.what === 'grading' ? [] : fullPages())
      .filter((p) => mode.solutions || doc.pages[p]?.type !== 'lehrkraft')
      .map((p) => ops.pageLabel(doc, p));
    if (full.length > 0) {
      if (!window.confirm(`${full.join(', ')} ${full.length === 1 ? 'ist' : 'sind'} voll: Inhalt wird unten abgeschnitten. Trotzdem drucken?`)) return;
    }
    // Back to editing once the print dialog closes, if that is where printing started.
    if (!preview) window.addEventListener('afterprint', () => setPreview(false), { once: true });
    flushSync(() => showPreview(mode));
    // Two pages to a sheet: A4 held sideways for this print only.
    if (mode.what === 'sheet' && mode.twoUp) {
      const style = document.createElement('style');
      style.textContent = '@page { size: A4 landscape; margin: 0; }';
      document.head.append(style);
      document.documentElement.classList.add('print-2up');
      window.addEventListener('afterprint', () => (style.remove(), document.documentElement.classList.remove('print-2up')), { once: true });
    }
    window.print();
  };

  // What the bar, the toolbox and the small parts around the desk do; the same functions all along, so they are only
  // drawn again when something they show changes.
  const bar = useSteady<TopBarActions>({
    onBack,
    onToggleToolbox: () => setToolboxOpen((o) => !o),
    onUndo: () => undo(),
    onRedo: () => undo(true),
    onOpenFile: () => fileInput.current?.click(),
    onSaveFile: saveFile,
    onOpenJson: () => setJsonOpen(true),
    onKeys: () => setKeysOpen(true),
    onTogglePreview: () => setPreview((p) => !p),
    onPrint: () => setPrintOpen(true),
    onSlides,
    onPresent,
    onDeleteSlides,
    onVersions,
    onReview,
    onShareAll: onShare && (() => onShare(doc, null)),
    onOpenHandout,
    onClaude: ai && (() => setAiOpen('lesson')),
    onCheckAi: ai && (() => setAiOpen('check')),
    onAiSettings: () => setAiOpen('settings'),
    onCanva,
    onSlidesAi,
  });
  /** On a narrow screen the drawer covers the page: closed, so the new block shows. */
  const closeDrawer = () => compact && setToolboxOpen(false);
  const box = useSteady<ToolboxActions>({
    onAdd: (type, write) => {
      act.addBlock(type, { write });
      closeDrawer();
    },
    onPaste: (id) => {
      paste(id);
      closeDrawer();
    },
    onRemoveClip: (id) => putClips(latest.current.clips.filter((c) => c.id !== id)),
    onInsertPool: (id) => {
      insertPool(id);
      closeDrawer();
    },
    onClearClips: () => {
      if (window.confirm('Alles aus der Ablage entfernen?')) putClips([]);
    },
    onClose: () => setToolboxOpen(false),
  });
  const parts = useSteady({
    addLearning,
    showBlock,
    /** A page pressed in the small pictures. */
    showOnDesk: (p: number) => {
      select({ kind: 'page', p });
      // On a tablet the panel would lie over the small pictures.
      if (compact) setPanelOpen(false);
      showPage(p);
    },
    closePanel: () => setPanelOpen(false),
  });

  const announcements: Announcements = {
    onDragStart: ({ active }) => `${dragLabel(active.data.current, latest.current.doc, latest.current.clips, material)} aufgenommen.`,
    onDragOver: () => undefined,
    onDragEnd: ({ active }) => `${dragLabel(active.data.current, latest.current.doc, latest.current.clips, material)} abgelegt.`,
    onDragCancel: ({ active }) => `Ziehen von ${dragLabel(active.data.current, latest.current.doc, latest.current.clips, material)} abgebrochen.`,
  };

  return (
    <DndContext
      sensors={sensors}
      autoScroll={false}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={endDrag}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: 'Mit der Maus ziehen oder auf dem Tablet gedrückt halten und ziehen. Mit Eingabe auswählen.' },
      }}
    >
      <div
        className={
          'app ' +
          (editing ? 'is-editing' : 'is-preview') +
          (compact ? ' is-compact' : '') +
          (dragItem ? ' is-dragging' : '') +
          (showNotes ? ' has-note' : '') +
          (compact && panelOpen && sel !== null && inline === null ? ' has-sheet' : '')
        }
      >
        <TopBar
          icon={doc.icon}
          place={place}
          editing={editing}
          compact={compact}
          canUndo={hist.past.length > 0}
          canRedo={hist.future.length > 0}
          toolboxOpen={toolboxOpen}
          modeLabel={
            !editing
              ? [
                  ...(printMode.what === 'grading'
                    ? ['Korrekturbogen']
                    : [printMode.solutions ? 'Lösungsfassung' : 'Schülerfassung', printMode.bw ? 'S/W' : 'Farbe', printMode.twoUp && 'A5']),
                  levelCode(printMode.levels) && `Niveau ${levelCode(printMode.levels)}`,
                  printMode.group && `Gruppe ${printMode.group}`,
                ]
                  .filter(Boolean)
                  .join(', ')
              : undefined
          }
          slideCount={slideCount}
          handouts={handouts}
          {...bar}
        />
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) openFile(f);
          }}
        />
        <input
          ref={pdfInput}
          type="file"
          accept=".pdf,application/pdf"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) setPdfFile(f);
          }}
        />
        {showNotes && (
          <div className="ed-notes" data-noprint="1">
            {mine && <MineBar {...mine} />}
            {review && showReview && (
              <div className={'ed-note is-review' + (review.status ? ' is-' + review.status : '')}>
                <Icon icon={review.status ? STATUS_ICONS[review.status] : NotebookPen} size={16} />
                <span title={`Nachbereitung ${review.label}: ${review.text}`}>
                  <b>Nachbereitung {review.label}:</b> {review.text}
                </span>
                <button type="button" className="iconbtn" title="Ausblenden" aria-label="Nachbereitung ausblenden" onClick={() => setReviewOpen(false)}>
                  <Icon icon={X} size={16} />
                </button>
              </div>
            )}
            {showNote && (
              <div className="ed-note">
                <span>
                  <b>Planung:</b> {note}
                </span>
                <button type="button" className="iconbtn" title="Ausblenden" aria-label="Planung ausblenden" onClick={() => setNoteOpen(false)}>
                  <Icon icon={X} size={16} />
                </button>
              </div>
            )}
          </div>
        )}
        <div className="workspace">
          {editing && (
            <Toolbox
              open={!compact || toolboxOpen}
              compact={compact}
              lang={doc.lang}
              favorites={favorites}
              clips={clips}
              pool={onAddMaterial ? material : undefined}
              poolDrop={dragItem?.kind === 'move'}
              {...box}
            />
          )}
          <div className="canvas-wrap">
            <SheetModeContext.Provider value={sheetMode}>
              <CompetenceNamesContext.Provider value={competenceNames}>
                {!editing && printMode.what === 'grading' ? (
                  <GradingSheets doc={shownDoc} title={doc.pages.find((pg) => pg.type !== 'lehrkraft')?.title || place || ''} names={competenceNames} zoom={zoom} />
                ) : (
                <Canvas
                  ref={canvasRef}
                  state={state}
                  act={act}
                  edit={writing.edit}
                  idle={writing.idle}
                  zoom={zoom}
                  draggingId={dragItem?.kind === 'move' ? dragItem.id : null}
                  onBackgroundClick={() => {
                    // While choosing blocks, a tap between them keeps the choice.
                    if (picking) return;
                    select(null);
                    setToolboxOpen(false);
                  }}
                />
                )}
              </CompetenceNamesContext.Provider>
            </SheetModeContext.Provider>
            {editing && (picking || sel?.kind === 'blocks') && (
              <div className="multi-bar" data-noprint="1" role="toolbar" aria-label="Ausgewählte Bausteine">
                <span className="multi-count">{selIds.length ? `${selIds.length} ${selIds.length === 1 ? 'Baustein' : 'Bausteine'}` : 'Bausteine antippen'}</span>
                <button type="button" disabled={!selIds.length} onClick={() => toAblage(selIds)} title="In die Ablage (⌘C)">
                  <Icon icon={ClipboardCopy} />
                  <span className="multi-label">In die Ablage</span>
                </button>
                {onAddMaterial && (
                  <button type="button" disabled={!selIds.length} onClick={() => toPool(selIds)} title="Vom Blatt in den Materialpool des Moduls">
                    <Icon icon={Archive} />
                    <span className="multi-label">In den Materialpool</span>
                  </button>
                )}
                <button type="button" disabled={!selIds.length} onClick={() => toAblage(selIds, true)} title="Ausschneiden (⌘X)">
                  <Icon icon={Scissors} />
                  <span className="multi-label">Ausschneiden</span>
                </button>
                <button type="button" disabled={!selIds.length} onClick={duplicateSelected} title="Duplizieren (⌘D)">
                  <Icon icon={Copy} />
                  <span className="multi-label">Duplizieren</span>
                </button>
                {onShare && (
                  <button type="button" disabled={!selIds.length} onClick={() => onShare(doc, selIds)} title="Digital austeilen (Link und QR-Code)">
                    <Icon icon={Send} />
                    <span className="multi-label">Austeilen</span>
                  </button>
                )}
                <button type="button" className="is-danger" disabled={!selIds.length} onClick={deleteSelected} title="Löschen (Entf)">
                  <Icon icon={Trash2} />
                  <span className="multi-label">Löschen</span>
                </button>
                <button type="button" className="multi-done" onClick={endPicking}>
                  Fertig
                </button>
              </div>
            )}
            {editing && stripOpen && (
              <PageStrip act={act} doc={shownDoc} sel={sel} onShow={parts.showOnDesk} />
            )}
            <ZoomDock
              zoom={zoom}
              pages={shownDoc.pages.length}
              strip={stripOpen}
              onStrip={
                editing
                  ? () => {
                      if (compact) setPanelOpen(false);
                      setStripOpen((o) => !o);
                    }
                  : undefined
              }
              left={editing && <LernCheckBar doc={doc} canRecall={canRecall} onAdd={parts.addLearning} onShow={parts.showBlock} />}
              onZoom={(dir) => setZoom(zoom + dir * 0.1)}
              onFit={fitZoom}
            />
          </div>
          {editing && <PropertiesPanel api={panelApi} open={!compact || (panelOpen && sel !== null && inline === null)} compact={compact} onClose={parts.closePanel} />}
        </div>
        {printOpen && (
          <PrintDialog
            mode={printMode}
            hasTeacherPages={doc.pages.some((pg) => pg.type === 'lehrkraft')}
            hasLevels={hasLevels(doc)}
            canShuffle={hasShuffle(doc)}
            canGrade={grading(doc, competenceNames).rows.length > 0}
            unfilled={unfilled(doc).filter((x) => doc.pages[x.p].type !== 'lehrkraft').map((x) => ops.pageLabel(doc, x.p))}
            emptyImages={doc.pages.flatMap((pg, k) => (pg.type === 'lehrkraft' ? [] : pg.blocks.filter((b) => b.type === 'image' && !String(b.props.image ?? '').trim()).map(() => ops.pageLabel(doc, k))))}
            onPreview={showPreview}
            onPrint={print}
            onClose={() => setPrintOpen(false)}
          />
        )}
        {editing && inline && writtenBlock && <MarkBar key={inline} target={inline} block={writtenBlock} />}
        {inserting?.anchor && editing && (
          <InsertMenu
            anchor={inserting.anchor}
            lang={doc.lang}
            favorites={favorites}
            clip={clips[0]}
            before={doc.pages[inserting.at.p]?.blocks[inserting.at.i - 1]}
            makes={act.makes}
            onMake={(id, m) => {
              setInserting(null);
              act.make(id, m);
            }}
            onAdd={(type) => {
              setInserting(null);
              act.addBlock(type, { at: inserting.at, write: window.matchMedia('(pointer: fine)').matches });
            }}
            onPaste={(id) => {
              setInserting(null);
              paste(id, dropAt(doc, inserting.at));
            }}
            onCopied={() => {
              setInserting(null);
              void clipboard.fromClipboard(dropAt(doc, inserting.at));
            }}
            onClose={() => setInserting(null)}
          />
        )}
        {keysOpen && <KeysDialog onClose={() => setKeysOpen(false)} />}
        {jsonOpen && (
          <JsonDialog
            doc={doc}
            onClose={() => setJsonOpen(false)}
            onApply={(next) => {
              const { icon, code } = latest.current.doc;
              commit(codeLocked ? { ...next, icon, code } : next, { select: { kind: 'page', p: 0 } });
              setJsonOpen(false);
              appliedNotice(next, '');
            }}
          />
        )}
        {aiOpen === 'lesson' && ai && (
          <LessonAiDialog
            doc={doc}
            ai={ai}
            initial={fixWishes === null ? undefined : { mode: 'revise', wishes: fixWishes }}
            onPdf={() => {
              setAiOpen(null);
              setFixWishes(null);
              pdfInput.current?.click();
            }}
            onVocab={ai.module.lang === 'en' ? () => (setFixWishes(null), setAiOpen('vocab')) : undefined}
            onSlides={
              onSlidesAi &&
              (() => {
                setAiOpen(null);
                setFixWishes(null);
                onSlidesAi();
              })
            }
            onClose={() => {
              setAiOpen(null);
              setFixWishes(null);
            }}
            onApply={async (draft) => {
              try {
                await Promise.all(Object.entries(draft.images).map(([id, url]) => putImageAs(id, dataUrlToBlob(url))));
              } catch (e) {
                window.alert('Ein Bild konnte nicht gespeichert werden: ' + errorText(e));
              }
              ai.onApplied(draft.added);
              const { icon, code } = latest.current.doc;
              commit({ ...draft.doc, icon, code }, { select: { kind: 'page', p: 0 } });
              setAiOpen(null);
              if (fixWishes !== null) setFindings(null);
              setFixWishes(null);
              appliedNotice(draft.doc, 'Von der KI übernommen. Mit Rückgängig oder unter „Frühere Fassungen“ kommst du zur vorherigen Fassung zurück.');
            }}
          />
        )}
        {aiOpen === 'settings' && <AiSettingsDialog onClose={() => setAiOpen(null)} />}
        {pdfFile && ai && (
          <PdfImportDialog
            file={pdfFile}
            doc={doc}
            ai={ai}
            onClose={() => setPdfFile(null)}
            onApply={(r) => {
              ai.onApplied(r.added);
              const { icon, code } = latest.current.doc;
              commit({ ...r.doc, icon, code }, { select: { kind: 'page', p: 0 } });
              if (r.title) ai.rename?.(r.title);
              setPdfFile(null);
              appliedNotice(r.doc, 'PDF eingepflegt. Mit Rückgängig oder unter „Frühere Fassungen“ kommst du zur vorherigen Fassung zurück.');
            }}
          />
        )}
        {aiOpen === 'check' && ai && (
          <CheckAiDialog
            doc={doc}
            context={{ subject: ai.module.subject, grade: ai.module.grade, topic: ai.module.title, lang: doc.lang, competences: ai.module.competences, notes: ai.notes() }}
            findings={findings}
            onFindings={setFindings}
            onShow={(id) => {
              setAiOpen(null);
              select({ kind: 'block', id });
              document.querySelector(`[data-block-id="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
            }}
            onFix={(list) => {
              setFixWishes(fixWishesOf(list));
              setAiOpen('lesson');
            }}
            onClose={() => setAiOpen(null)}
          />
        )}
        {aiOpen === 'vocab' && ai && (
          <VocabAiDialog
            scope="lesson"
            grade={ai.module.grade}
            topic={ai.module.title}
            lang={doc.lang}
            kicker={`${ai.module.lang === 'en' ? 'Class' : 'Klasse'} ${ai.module.grade} · Unit ${ai.module.number}`}
            sources={[{ title: ai.lesson.title, doc }]}
            known={[...ai.known(), ...vocabOf([doc]).map((w) => w.en)]}
            onClose={() => setAiOpen(null)}
            onFields={ai.addWordFields}
            onApply={(pages) => {
              const d = latest.current.doc;
              commit({ ...d, pages: [...d.pages, ...pages] }, { select: { kind: 'page', p: d.pages.length } });
              setAiOpen(null);
              startFit();
              setNotice(`${pages.length === 1 ? 'Seite' : `${pages.length} Seiten`} „Vocabulary“ angelegt. Bilder setzt du im Panel der Listen ein; Rückgängig nimmt sie wieder heraus.`);
            }}
          />
        )}
        <div className="toasts" data-noprint="1">
          {saveError && (
            <div className="toast is-warn" role="alert">
              <span>Speichern im Browser fehlgeschlagen. Sichere deine Arbeit über „Datei“ → „Als Datei sichern“.</span>
            </div>
          )}
          {notice && (
            <div className="toast" role="status">
              <span>{notice}</span>
            </div>
          )}
        </div>
      </div>
      <DragOverlay modifiers={[ghostBesideCursor]} dropAnimation={null} className="drag-overlay">
        {ghostType ? <DragGhost type={ghostType} label={dragClip ? clipLabel(dragClip) : dragPool ? dragPool.name : undefined} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
