import type { Make } from '../model/daraus';
import type { Scaffold } from '../model/geruest';
import type { Block, BlockProps, BlockType, Doc, DropTarget, Page, PropValue, Selection } from '../model/types';
import type { Caret } from './useWriting';

/** A place on a page for a new block: before block `i`. */
export interface Place {
  p: number;
  i: number;
}

/** What the editor shows its parts. */
export interface EditorState {
  doc: Doc;
  sel: Selection;
  editing: boolean;
  /** Toolbox and panel lie over the desk (tablet, narrow window). */
  compact: boolean;
  drop: DropTarget | null;
  /** Icon and code come from the module in the library (not edited per worksheet). */
  codeLocked: boolean;
  /** The module's competences, for linking tasks. */
  competences: { id: string; area: string }[];
  /** The audio files of the module's Materialpool, for „Hörverstehen“. */
  audios: { id: string; name: string }[];
  /** Choosing several blocks by tapping them (started from a block's toolbar, for the iPad). */
  picking: boolean;
  /** A text on the page is open for writing. */
  writing: boolean;
  /** The place the insert menu is open for. */
  inserting: Place | null;
  /** A width or a height is being pulled with the mouse. */
  shaping: boolean;
}

/** What its parts can do. The same functions as long as the editor is open (ui/useSteady.ts). */
export interface EditorActions {
  select(s: Selection): void;
  /** A block joins the selection or leaves it; `range`: all blocks from the one clicked last up to it (⇧-click). */
  pickBlock(id: string, range: boolean): void;
  /** Starts choosing several blocks, with this one. */
  startPicking(id: string): void;
  /** Puts blocks into the Ablage, for pasting them here or in another lesson. */
  toAblage(ids: string[]): void;
  /** Moves blocks from the sheet into the module's Materialpool (in the library only). */
  toPool?(ids: string[]): void;
  /** Hands out blocks digitally (in the library only). */
  share?(ids: string[]): void;
  /** Starts editing a text right on the page (see useWriting.ts), selecting its block or page. */
  startEdit(target: string, s?: Selection, caret?: Caret): void;
  /** Marks the answer beside a circle to tick as right, or takes that back. */
  tick(target: string, answer?: string): void;
  /** Puts a new block in after the selection or at a place; `write`: its first text is open for writing at once. */
  addBlock(type: BlockType, opts?: { at?: Place; write?: boolean }): void;
  /** Opens the insert menu for a place, beside `anchor` (default: where the place is on the screen). */
  openInsert(at: Place, anchor?: DOMRect): void;
  /** Puts in what was copied in another app (text, table, picture). */
  insertCopied(at: Place): void;
  /** Puts a ready-made structure for this subject on an empty page. */
  startWith(s: Scaffold, p: number): void;
  /** Shows a block as it is being pulled; null ends it, and `keep` makes it one step to undo. */
  shape(change: { id: string; patch: { span?: number; props?: BlockProps } } | null, keep?: boolean): void;
  /** The lines of a „Weißt du noch?“ with questions of earlier lessons, others for another `n`; '' when there are none. */
  recall?(n: number): string;
  duplicateBlock(id: string): void;
  deleteBlock(id: string): void;
  moveBlock(id: string, dir: -1 | 1): void;
  setSpan(id: string, span: number): void;
  setProp(id: string, key: string, value: PropValue): void;
  /** Stores the image file and sets it, together with `props` (e.g. the source line), in one step. */
  setImage(id: string, file: File, props?: Record<string, string>): void;
  /** Stores an audio file in the module's Materialpool and sets it as the block's prop "audio". */
  setAudio(id: string, file: File): void;
  /** Sets several props at once (one undo step). */
  setProps(id: string, props: BlockProps): void;
  /** Stores an image as picture `index` of a picture grid (prop "pics", one id per line). */
  setPic(id: string, index: number, file: File): void;
  /** Puts words into a word bank in front of block `id`, or into the one that stands there. */
  setWordBank(id: string, words: string[]): void;
  /** What can be made out of a block („Daraus machen“), and making it: below the block, or in its place. */
  makes(b: Block): Make[];
  make(id: string, m: Make): void;
  setPage(p: number, patch: Partial<Omit<Page, 'blocks'>>): void;
  setMeta(patch: Partial<Pick<Doc, 'icon' | 'footer' | 'code' | 'lang' | 'help'>>): void;
  addPage(): void;
  deletePage(p: number): void;
  /** Moves the sheet of page `p` (front and back) before sheet `to` of the others. */
  moveSheet(p: number, to: number): void;
  duplicatePage(p: number): void;
  /** Moves blocks `i`… of page `p` to a new page right after it (its back while that is free). */
  splitPage(p: number, i: number): void;
  /** Puts `blocks` right after block `id` (one undo step) and selects them. */
  insertAfter(id: string, blocks: Block[]): void;
  /** Puts `blocks` in place of block `id` (one undo step). */
  replaceBlock(id: string, blocks: Block[]): void;
}
