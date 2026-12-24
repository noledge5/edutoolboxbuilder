// What was copied somewhere else (Word, Excel, a web page, an old worksheet) as blocks of a sheet: a table becomes a
// Tabelle or a Vokabelliste, numbered questions become tasks, a), b), c) become answers to tick, a program stays one.
// The clipboard is read in editor/paste.ts; here only plain pieces of text come in, so it is tested without a browser.
import { hasOperator } from '../sheet/symbols';
import { createBlock } from './ops';
import { lines, setPart, str } from './text';
import { BLOCK_TYPES } from './blockTypes';
import type { Block, BlockProps, Lang } from './types';
import { addLine } from './zeilen';

export type Piece =
  | { kind: 'heading'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'list'; items: string[]; /** 'letters': a), b), c) or boxes to tick. */ mark: 'bullets' | 'numbers' | 'letters' }
  | { kind: 'table'; rows: string[][] };

/** More than this is not a worksheet any more; what is left out is named in the notice. */
export const MAX_ROWS = 60;

const BULLET = /^\s*(?:[•◦▪■●○*·–-]|\uf0b7|\u00a7)\s+(?=\S)/;
const NUMBER = /^\s*(?:Aufgabe\s+|Task\s+|Exercise\s+)?\d{1,2}\s*[.):]\s+(?=\S)/i;
const LETTER = /^\s*(?:\(?[a-hA-H]\)|[☐□❑❏▢◯○]|\[\s?\]|\(\s?\))\s*(?=\S)/;

/** Lines and cells of a copied text, without the bullets or numbers in front when every line has one; empty rows go. */
export function pastedRows(text: string): string[][] {
  const all = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.split('\t').map((c) => c.replace(/\s+/g, ' ').trim()))
    .filter((r) => r.some(Boolean));
  for (const mark of [BULLET, NUMBER, LETTER]) if (all.length > 1 && all.every((r) => mark.test(r[0]))) return all.map((r) => [r[0].replace(mark, ''), ...r.slice(1)]);
  return all;
}

const CODE_LINE = /^\s*(?:(?:def|for|while|if|elif|else|try|except|class|return|import|from|print|public|private|static|void|int|String|let|const|var|function)\b.*[:;({)]?\s*$|#(?!\s*\d+\s*$).*|\/\/.*|[}\])];?|[\w.[\]]+\s*(?:[-+*/]?=|\+\+)\s*\S.*|[\w.]+\(.*\);?)$/;

/** Whether a text is a program: most of its lines look like one, and more than one of them does. */
export function isCode(text: string): boolean {
  const all = text.split('\n').filter((l) => l.trim());
  const hits = all.filter((l) => CODE_LINE.test(l) && (/[=(){}:;#]/.test(l) || /^\s*(?:return|import|else)\b/.test(l))).length;
  return all.length > 1 && hits >= 2 && hits / all.length >= 0.7;
}

/** A plain text in pieces: tab-separated lines are a table, marked ones a list, empty lines part paragraphs. */
export function piecesOf(text: string): Piece[] {
  const out: Piece[] = [];
  const all = text.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n');
  const tabs = (l: string | undefined) => (l ?? '').includes('\t') && /\S/.test(l ?? '');
  for (let i = 0; i < all.length; i++) {
    if (!all[i].trim()) continue;
    if (tabs(all[i]) && (tabs(all[i + 1]) || all.filter((l) => l.trim()).length === 1)) {
      const rows: string[][] = [];
      for (; tabs(all[i]); i++) rows.push(all[i].split('\t').map((c) => c.trim()));
      i--;
      out.push({ kind: 'table', rows });
      continue;
    }
    const mark = ([['letters', LETTER], ['numbers', NUMBER], ['bullets', BULLET]] as const).find(([, re]) => re.test(all[i]));
    if (mark) {
      const items: string[] = [];
      for (; i < all.length && mark[1].test(all[i]); i++) items.push(all[i].replace(mark[1], '').trim());
      i--;
      out.push({ kind: 'list', items, mark: mark[0] });
      continue;
    }
    const start = i;
    while (i + 1 < all.length && all[i + 1].trim() && !tabs(all[i + 1]) && ![LETTER, NUMBER, BULLET].some((re) => re.test(all[i + 1]))) i++;
    const part = all.slice(start, i + 1).map((l) => l.trim());
    // A short line on its own before more text, without a full stop: a heading.
    const alone = part.length === 1 && part[0].length <= 60 && !/[.!?:;,…]$/.test(part[0]) && !part[0].includes('___') && all.slice(i + 1).some((l) => l.trim());
    out.push({ kind: alone ? 'heading' : 'text', text: part.join('\n') });
  }
  return out;
}

const cell = (s: string | undefined) => (s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const IPA = /[ˈˌəɪʊɒʌæɑɔɜʃʒθðŋɡː]|^\s*[[/].+[\]/]\s*$/;
const HEADS: [number, RegExp][] = [
  [0, /^(?:englisch|english|word|words|vocabulary|vocab|new words?|en)$/i],
  [1, /^(?:lautschrift|aussprache|pronunciation|ipa|phonetics)$/i],
  [2, /^(?:deutsch|german|übersetzung|translation|bedeutung|meaning|de)$/i],
  [3, /^(?:beispiel|beispielsatz|beispielsätze|example|examples|example sentence|sentence|kontext|context|satz)$/i],
];

/** How much a column looks German: articles, umlauts, nouns with a capital. */
const german = (column: string[]) =>
  column.reduce((n, c) => n + (/^(?:der|die|das|ein|eine|sich|etw\.?|jdn?\.?|jmdn?\.?)\s/i.test(c) ? 2 : 0) + (/[äöüß]/i.test(c) ? 2 : 0) + (/^\p{Lu}\p{Ll}/u.test(c) ? 1 : 0) - (/^(?:to|the|a|an)\s/i.test(c) ? 2 : 0), 0);

/** Copied word lists as lines of a Vokabelliste (Englisch | Lautschrift | Deutsch | Beispielsatz), in whatever order the columns stood; null when it is no word list. */
export function vocabLines(table: string[][]): string[] | null {
  let rows = table.map((r) => r.map(cell)).filter((r) => r.some(Boolean));
  const width = Math.max(0, ...rows.map((r) => r.length));
  if (width < 2 || width > 5 || !rows.length) return null;
  const place = new Array<number>(width).fill(-1);
  const heads = rows[0].map((h) => HEADS.find(([, re]) => re.test(h))?.[0] ?? -1);
  if (heads.filter((h) => h >= 0).length > 1) {
    heads.forEach((h, k) => (place[k] = h));
    rows = rows.slice(1);
  } else {
    const column = (k: number) => rows.map((r) => r[k] ?? '').filter(Boolean);
    // Numbers in front of the words are no words.
    const free = place.map((_, k) => k).filter((k) => column(k).length && !column(k).every((c) => /^\d+[.)]?$/.test(c)));
    const most = (k: number, test: (c: string) => boolean) => column(k).filter(test).length > column(k).length / 2;
    const take = (at: number, k: number | undefined) => {
      if (k === undefined) return;
      place[k] = at;
      free.splice(free.indexOf(k), 1);
    };
    take(1, free.find((k) => most(k, (c) => IPA.test(c))));
    if (free.length > 2) take(3, [...free].reverse().find((k) => most(k, (c) => c.split(' ').length > 3)));
    if (free.length < 2 || free.some((k) => most(k, (c) => c.length > 60 || /^[\d.,%−-]+(?:\s?\S{1,4})?$/.test(c)))) return null;
    const [a, b] = free;
    take(german(column(a)) > german(column(b)) ? 2 : 0, a);
    take(place[a] === 0 ? 2 : 0, b);
  }
  if (!place.includes(0) || !place.includes(2) || !rows.length) return null;
  return rows.map((r) => {
    const out = ['', '', '', ''];
    r.forEach((c, k) => place[k] >= 0 && (out[place[k]] = c));
    out[1] = out[1].replace(/^[[/]\s*|\s*[\]/]$/g, '');
    while (out.length > 1 && !out[out.length - 1]) out.pop();
    return out.join(' | ');
  });
}

/** A copied table as the props of a Tabelle: the first row on top, the first column as labels, the rest printed as values (nothing there: to fill in). */
export function tableProps(table: string[][]): BlockProps {
  const rows = table.map((r) => r.map(cell));
  const width = Math.max(...rows.map((r) => r.length));
  const label = (s: string | undefined) => s || '–';
  const [head, ...body] = rows;
  const cells = body.map((r) => Array.from({ length: width - 1 }, (_, k) => r[k + 1] ?? ''));
  return {
    cols: Array.from({ length: width }, (_, k) => label(head[k])).join('\n'),
    rows: body.map((r) => label(r[0])).join('\n'),
    solution: cells.some((r) => r.some(Boolean)) ? cells.map((r) => r.join(' | ')).join('\n') : '',
    fill: cells.some((r) => r.some(Boolean)) ? 'werte' : '',
  };
}

const isQuestion = (s: string) => /\?\s*$/.test(s) || hasOperator(s);

/** The pieces as blocks, in their order. */
export function blocksFrom(pieces: Piece[], lang: Lang): Block[] {
  const en = lang === 'en';
  const out: Block[] = [];
  const texts: string[] = [];
  /** Paragraphs that follow each other are one block. */
  const flush = () => {
    if (!texts.length) return;
    const text = texts.splice(0).join('\n');
    const head = out.at(-1);
    if (/_{3,}|\.{6,}|…{2,}/.test(text)) out.push(createBlock('gap', { text: text.replace(/_{3,}|\.{6,}|…{2,}/g, '___'), ...(en ? { prompt: 'Fill in the gaps.' } : {}) }));
    else if (en && text.length > 350) {
      // An English text to read gets its line numbers; the heading before it is its title.
      const title = head?.type === 'heading' ? str(out.pop()!.props.text) : '';
      out.push(createBlock('reading', { title, text, glossary: '' }));
    } else out.push(createBlock('text', { text }));
  };
  pieces.forEach((p, k) => {
    if (p.kind === 'text') {
      const next = pieces[k + 1];
      // A question right before its answers belongs to them; one with an operator on its own is a task.
      if (next?.kind === 'list' && next.mark === 'letters') return;
      if (p.text.length <= 220 && !p.text.includes('\n') && !p.text.includes('___') && hasOperator(p.text) && /[.?!:]$/.test(p.text) && !/[.?!]\s+\S.*[.?!]\s+\S/.test(p.text)) {
        flush();
        out.push(createBlock('open', { prompt: p.text }));
        return;
      }
      texts.push(p.text);
      return;
    }
    flush();
    if (p.kind === 'heading') out.push(createBlock('heading', { text: p.text }));
    else if (p.kind === 'table') {
      const rows = p.rows.filter((r) => r.some((c) => c.trim())).slice(0, MAX_ROWS);
      if (!rows.length) return;
      const vocab = en ? vocabLines(rows) : null;
      const width = Math.max(...rows.map((r) => r.length));
      if (vocab) out.push(createBlock('vocab', { rows: vocab.join('\n') }));
      else if (rows.length < 2 || width < 2) out.push(createBlock('text', { text: rows.map((r) => r.filter(Boolean).join(' · ')).join('\n') }));
      else {
        const props = tableProps(rows);
        const read = en ? 'Look at the table.' : 'Lies die Tabelle.';
        const fill = en ? 'Complete the table.' : 'Ergänze die Tabelle.';
        out.push(createBlock('table', { prompt: props.fill ? read : fill, ...props }));
      }
    } else if (p.mark === 'letters') {
      const before = pieces[k - 1];
      const asked = before?.kind === 'text' ? before.text.replace(/\s*\n\s*/g, ' ') : before?.kind === 'list' && before.mark === 'numbers' ? before.items.at(-1) : undefined;
      // The last numbered question before a), b), c) is theirs: it stands there as a task of its own.
      if (before?.kind === 'list' && out.at(-1)?.type === 'open') out.pop();
      out.push(createBlock('mc', { options: p.items.join('\n'), ...(asked ? { prompt: asked } : en ? { prompt: 'Tick the correct answer.' } : {}) }));
    } else if (p.mark === 'numbers' && (p.items.filter(isQuestion).length > p.items.length / 2 || pieces[k + 1]?.kind === 'list')) for (const item of p.items) out.push(createBlock('open', { prompt: item }));
    else out.push(createBlock('text', { text: p.items.map((i, n) => (p.mark === 'numbers' ? `${n + 1}. ${i}` : `• ${i}`)).join('\n') }));
  });
  flush();
  return out;
}

// — Several lines or cells pasted into a list of a block, while writing in it —

/** Whether the lines of a field have parts: "Wort | Hinweis". */
const hasParts = (b: Block, key: string) => str(BLOCK_TYPES[b.type].defaults[key]).includes('|');

/** Fills a Tabelle from one of its cells on, as Excel does; `row` -1 is the head, `col` 0 the labels. */
function intoTable(b: Block, row: number, col: number, rows: string[][]): BlockProps {
  const cols = lines(b.props.cols);
  const labels = lines(b.props.rows);
  const cells = str(b.props.solution).split('\n').map((r) => r.split('|').map((c) => c.trim()));
  rows.forEach((r, n) =>
    r.forEach((value, k) => {
      const [i, j, v] = [row + n, col + k, cell(value)];
      while (cols.length <= j) cols.push('–');
      if (i < 0) cols[j] = v || '–';
      else {
        while (labels.length <= i) labels.push('–');
        while (cells.length <= i) cells.push([]);
        while (cells[i].length < j) cells[i].push('');
        if (j === 0) labels[i] = v || '–';
        else cells[i][j - 1] = v;
      }
    }),
  );
  return { cols: cols.join('\n'), rows: labels.join('\n'), solution: cells.map((r) => r.join(' | ').replace(/[\s|]+$/, '')).join('\n').trimEnd() };
}

/**
 * The props after pasting `rows` into line `line` (and `cell`) of a list: cells fill down and to the right as in Excel,
 * plain lines go in one after the other. `fresh`: the field still has its example, so the copied lines take its place.
 * `over`: the first line replaces what stands in the open one. With it the line where the pasted text ends; null: this
 * field takes no lines.
 */
export function pasteInto(b: Block, key: string, at: { line: number; cell?: number }, rows: string[][], { fresh = false, over = true } = {}): { props: BlockProps; line: number } | null {
  if (!rows.length) return null;
  const width = Math.max(...rows.map((r) => r.length));
  if (b.type === 'table') {
    if (fresh && key === 'cols' && at.line === 0 && rows.length > 1 && width > 1) return { props: tableProps(rows), line: 0 };
    if (key === 'cols') return width > 1 || rows.length > 1 ? { props: intoTable(b, -1, at.line, width > 1 ? rows : [rows.map((r) => r[0])]), line: at.line } : null;
    if (key === 'rows' || key === 'solution') return { props: intoTable(b, at.line, key === 'rows' ? 0 : (at.cell ?? 0) + 1, rows), line: at.line + rows.length - 1 };
  }
  const vocab = b.type === 'vocab' && key === 'rows' && !at.cell && width > 1 ? vocabLines(rows)?.map((l) => l.split(' | ')) : null;
  const list = vocab ?? rows;
  const parts = at.cell !== undefined || hasParts(b, key);
  const join = (r: string[]) => (parts ? r.map(cell).join(' | ').replace(/[\s|]+$/, '') : r.map((c) => c.trim()).filter(Boolean).join(' '));
  if (fresh && !at.cell) {
    const beside: BlockProps = {};
    // What belonged to the lines of the example goes with them.
    for (const f of ['solution', 'pics', 'picwords']) if (str(b.props[f])) beside[f] = '';
    return { props: { [key]: list.map(join).join('\n'), ...beside }, line: list.length - 1 };
  }
  let props: BlockProps = {};
  let line = at.line;
  const now = () => ({ ...b, props: { ...b.props, ...props } });
  const text = () => str(now().props[key]);
  list.forEach((r, n) => {
    const below = lines(text()).length > line + 1;
    if (n > 0 || !over) {
      // Cells go over the ones below, as in Excel; plain lines go in between.
      if (!(at.cell !== undefined && below && n > 0)) {
        const more = addLine(now(), key, line);
        props = { ...props, ...(more ?? { [key]: `${text().replace(/\n+$/, '')}\n…` }) };
        line = more ? line + 1 : lines(text()).length - 1;
      } else line++;
    }
    if (at.cell === undefined) props = { ...props, [key]: setPart(text(), line, join(r)) };
    else r.forEach((v, k) => (props = { ...props, [key]: setPart(text(), line, cell(v) || (k === 0 && at.cell === 0 ? '…' : ''), at.cell! + k) }));
  });
  return { props, line };
}
