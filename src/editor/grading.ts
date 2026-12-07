// The Korrekturbogen of a test: every task with points, its competence and the points it is worth, the sum and the
// point ranges of the grades (from the sheet's Notenschlüssel, else the usual thresholds). Printed instead of the sheet,
// two to an A4 page for cutting.
import { BLOCK_TYPES } from '../model/blockTypes';
import { gradeRanges, thresholds, type GradeRange } from '../model/language';
import { sheetNumbers } from '../model/ops';
import { num, str } from '../model/text';
import type { Block, Doc } from '../model/types';
import { taskNumbers, taskStart } from '../sheet/SheetPage';

export interface GradingRow {
  /** The task as it is numbered on the sheet: "3", or "S2 · 3" when the pages number their tasks anew. */
  label: string;
  /** The start of its instruction. */
  prompt: string;
  /** Name of its competence, '' without. */
  competence: string;
  points: number;
  langPoints: number;
}

export interface Grading {
  rows: GradingRow[];
  content: number;
  language: number;
  total: number;
  ranges: GradeRange[];
}

/** First words of an instruction, without the markup of gaps and bold text. */
const short = (t: string, n = 70) => {
  const s = t.replace(/\[\[(.*?)\]\]/g, '___').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1).trimEnd() + ' …' : s;
};

/** The Korrekturbogen of a document (the version that is printed: levels and test group already applied). */
export function grading(doc: Doc, competences: ReadonlyMap<string, string>): Grading {
  const sheets = sheetNumbers(doc);
  const found: { page: number; n: number; props: Block['props']; fresh: boolean }[] = [];
  doc.pages.forEach((page, p) => {
    if (sheets[p] === null) return;
    const nums = taskNumbers(page, taskStart(doc.pages, p));
    page.blocks.forEach((b, i) => {
      if (!BLOCK_TYPES[b.type]?.task) return;
      if (num(b.props.points, 0) <= 0 && num(b.props.langPoints, 0) <= 0) return;
      found.push({ page: sheets[p]!, n: nums[i] ?? 0, props: b.props, fresh: !page.back });
    });
  });
  // Several pages that number their tasks from 1: say which page a task is on.
  const runs = new Set(found.map((f) => (f.fresh ? f.page : -1))).size;
  const rows = found.map((f) => ({
    label: runs > 1 ? `S${f.page} · ${f.n}` : String(f.n),
    prompt: short(str(f.props.prompt)),
    competence: competences.get(str(f.props.competence)) ?? '',
    points: Math.max(0, num(f.props.points, 0)),
    langPoints: Math.max(0, num(f.props.langPoints, 0)),
  }));
  const content = rows.reduce((s, r) => s + r.points, 0);
  const language = rows.reduce((s, r) => s + r.langPoints, 0);
  const scale = doc.pages.flatMap((p) => p.blocks).find((b) => b.type === 'gradescale');
  const ranges = gradeRanges(content + language, thresholds(str(scale?.props.thresholds)), scale ? str(scale.props.half) !== 'nein' : true);
  return { rows, content, language, total: content + language, ranges };
}
