// The cells of a Tabelle: for the class to fill in (what stands there is the solution), or with the values printed
// (`fill` "werte": data to read), where a cell with [[…]] or ___ is still one to fill in.
import { cellRows, lines, segments, str } from './text';
import type { BlockProps } from './types';

export interface TableCell {
  /** What is printed in the cell for everybody ('' in a cell to fill in); with its gaps, if it has any. */
  given: string;
  /** The class writes here. */
  open: boolean;
  /** The solution of a cell to fill in. */
  solution: string;
}

export const hasValues = (p: BlockProps) => str(p.fill) === 'werte';

/** The cells right of the row labels, row by row. */
export function tableCells(p: BlockProps): TableCell[][] {
  const width = Math.max(0, lines(p.cols).length - 1);
  const all = cellRows(p.solution);
  return lines(p.rows).map((_, k) =>
    Array.from({ length: width }, (_, j) => {
      const text = all[k]?.[j] ?? '';
      if (!hasValues(p)) return { given: '', open: true, solution: text };
      const gaps = segments(text).filter((s) => s.blank);
      return { given: text, open: gaps.length > 0, solution: gaps.map((g) => g.solution ?? '').join(', ') };
    }),
  );
}
