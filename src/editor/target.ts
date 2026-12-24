// The texts of a page that can be written in place, by name (see sheet/inlineEdit.tsx), and where the cursor goes.
import type { Block, BlockType } from '../model/types';

export interface Target {
  /** The block, or null for the header band of page `p`. */
  id: string | null;
  p: number;
  key: string;
  /** A line of a list field: "#" counts the lines that are not empty, "!" all of them. */
  mark?: '#' | '!';
  line?: number;
  cell?: number;
}

/** "b1:options#2", "b1:rows#1.0", "page0:title". */
export function readTarget(target: string): Target | null {
  const m = /^(?:page(\d+)|(.+)):(\w+)(?:([#!])(\d+)(?:\.(\d+))?)?$/.exec(target);
  if (!m) return null;
  return {
    id: m[2] ?? null,
    p: Number(m[1] ?? -1),
    key: m[3],
    ...(m[4] ? { mark: m[4] as '#' | '!', line: Number(m[5]) } : {}),
    ...(m[6] === undefined ? {} : { cell: Number(m[6]) }),
  };
}

/** The same field, another line. */
export const lineTarget = (t: Target, line: number) => `${t.id}:${t.key}${t.mark}${line}${t.cell === undefined ? '' : `.${t.cell}`}`;

/** Where writing starts in a new block whose instruction mostly stays as it is. */
const FIRST: Partial<Record<BlockType, string>> = {
  gap: 'text',
  match: 'left#0',
  order: 'items#0',
  sort: 'items#0.0',
  table: 'cols#0',
  truefalse: 'items#0.0',
  jumble: 'items#0',
  transform: 'items#0.0',
  foldtest: 'rows#0.0',
  vocab: 'rows#0.0',
  forms: 'rows#0.0',
  syntax: 'rows#0.0',
  phrases: 'items#0.0',
  bingo: 'items#0',
  writing: 'starters#0',
  wordweb: 'center',
  code: 'code',
  warmup: 'items#0.0',
  timeline: 'items#0.0',
  wordsearch: 'words#0',
};

/** The texts of a page in the order the Tab key goes through them. The number of a material (M1) is right as it is. */
export const WRITABLE = '[data-edit]:not([data-edit$=":mat"])';

/** The text of a new block that is written first, as far as it stands on the page; else its first one. */
export function firstTarget(b: Block, root: ParentNode): string | null {
  const el = root.querySelector(`[data-block-id="${CSS.escape(b.id)}"]`);
  const want = FIRST[b.type];
  const hit = want && el?.querySelector(`[data-edit="${CSS.escape(`${b.id}:${want}`)}"]`);
  return (hit || el?.querySelector(WRITABLE))?.getAttribute('data-edit') ?? null;
}

export interface CaretHint {
  before: string;
  after: string;
}

/** What stands before and after a point in a text on the page, to put the cursor there once it becomes a field. */
export function caretAt(el: Element, x: number, y: number): CaretHint | null {
  const doc = document as Document & { caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null; caretRangeFromPoint?(x: number, y: number): Range | null };
  const pos = doc.caretPositionFromPoint?.(x, y);
  const range = pos ? null : doc.caretRangeFromPoint?.(x, y);
  const node = pos?.offsetNode ?? range?.startContainer;
  if (!node || !el.contains(node)) return null;
  const cut = document.createRange();
  cut.selectNodeContents(el);
  cut.setEnd(node, pos?.offset ?? range!.startOffset);
  const before = cut.toString();
  return { before, after: (el.textContent ?? '').slice(before.length) };
}

/** The place in the field that belongs to a point in the printed text (which shows gaps and markings otherwise); -1: unknown. */
export function caretIn(value: string, { before, after }: CaretHint): number {
  if (before + after === value) return before.length;
  if (!before.trim()) return after ? 0 : value.length;
  if (!after.trim()) return value.length;
  for (let n = Math.min(24, before.length, value.length); n > 1; n--) {
    const piece = before.slice(-n);
    const at = value.indexOf(piece);
    if (at >= 0 && value.indexOf(piece, at + 1) < 0) return at + n;
  }
  return -1;
}
