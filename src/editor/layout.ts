// Where the blocks of a page stand, in pixels of the desk, for what the editor lays over the sheet: the frame of the
// chosen block with its handles, the places to insert something.
import { SPAN_OPTIONS } from '../model/blockTypes';

export interface BlockBox {
  id: string;
  /** Position of the block on its page (index). */
  i: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A place between two rows of blocks. */
export interface Gap {
  /** Index a block put in here gets. */
  i: number;
  y: number;
}

/** Blocks side by side make one row. */
export function rowsOf(boxes: BlockBox[]): { first: number; top: number; bottom: number }[] {
  const rows: { first: number; top: number; bottom: number }[] = [];
  for (const b of boxes) {
    const last = rows[rows.length - 1];
    // A block beside the one before starts no lower than where that row ends.
    if (last && b.top < last.bottom - 1) last.bottom = Math.max(last.bottom, b.top + b.height);
    else rows.push({ first: b.i, top: b.top, bottom: b.top + b.height });
  }
  return rows;
}

/** The places to insert: above the first row, between the rows, below the last one. */
export function gapsOf(boxes: BlockBox[]): Gap[] {
  const rows = rowsOf(boxes);
  if (!rows.length) return [];
  return [
    { i: 0, y: rows[0].top - 8 },
    ...rows.slice(1).map((r, k) => ({ i: r.first, y: (rows[k].bottom + r.top) / 2 })),
    { i: boxes.length, y: rows[rows.length - 1].bottom + 8 },
  ];
}

/** The place nearest to `y`, if it is at most `reach` away. */
export function gapAt(gaps: Gap[], y: number, reach: number): Gap | null {
  const near = gaps.reduce<Gap | null>((best, g) => (!best || Math.abs(g.y - y) < Math.abs(best.y - y) ? g : best), null);
  return near && Math.abs(near.y - y) <= reach ? near : null;
}

/** The width (of twelve columns) nearest to `part` of the page's width. */
export const spanFor = (part: number): number => SPAN_OPTIONS.map((o) => o.v).reduce((best, v) => (Math.abs(v / 12 - part) < Math.abs(best / 12 - part) ? v : best));
