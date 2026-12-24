// The clipboard as pieces of text and tables for a sheet (see model/einfuegen.ts), or as a picture. Copied HTML is
// only read for its words: it is parsed into a document of its own that runs and loads nothing.
import { blocksFrom, isCode, piecesOf, type Piece } from '../model/einfuegen';
import { createBlock } from '../model/ops';
import type { Block, Lang } from '../model/types';

export interface Copied {
  html: string;
  text: string;
  image: File | null;
}

const SKIP = new Set(['STYLE', 'SCRIPT', 'NOSCRIPT', 'TITLE', 'META', 'LINK', 'TEMPLATE', 'SVG', 'BUTTON', 'SELECT', 'TEXTAREA', 'IFRAME', 'OBJECT', 'AUDIO', 'VIDEO']);
const BLOCK = /^(?:P|DIV|LI|UL|OL|DL|DT|DD|SECTION|ARTICLE|ASIDE|HEADER|FOOTER|MAIN|NAV|BLOCKQUOTE|PRE|FIGURE|FIGCAPTION|ADDRESS|TR|TD|TH|TBODY|THEAD|H[1-6]|HR|FORM|FIELDSET)$/;
/** Footnote numbers and edit links of Wikipedia. */
const NOISE = '.reference, .mw-editsection, .mw-ref, .noprint, [hidden], [aria-hidden="true"]';
const LOW: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋' };
const HIGH: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻' };

interface Look {
  bold: boolean;
  mark: boolean;
  script: Record<string, string> | null;
  pre: boolean;
}
interface Run {
  text: string;
  bold: boolean;
  mark: boolean;
}

const letterList = (el: Element) => /^[aA]$/.test(el.getAttribute('type') ?? '') || /alpha|latin/.test((el as HTMLElement).style.listStyleType);

/** The runs of one paragraph as text with **bold** and {{marked}} words; a paragraph that is bold as a whole is not. */
function written(runs: Run[], plain = false): string {
  const same: Run[] = [];
  for (const r of runs) {
    const last = same.at(-1);
    // Spaces between two words of the same kind belong to them.
    if (last && ((last.bold === r.bold && last.mark === r.mark) || !r.text.trim())) last.text += r.text;
    else same.push({ ...r });
  }
  const bold = same.some((r) => !r.bold && r.text.trim());
  const text = same
    .map((r) => {
      const [, before, words, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.text)!;
      if (plain || !words || /[*{}\n]/.test(words)) return r.text;
      const marked = r.mark ? `{{${words}}}` : words;
      return before + (r.bold && bold ? `**${marked}**` : marked) + after;
    })
    .join('');
  return text
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .trim();
}

/** Copied HTML in pieces. */
export function piecesOfHtml(html: string): Piece[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll(NOISE).forEach((el) => el.remove());
  const out: Piece[] = [];
  let runs: Run[] = [];
  let paragraphs: string[] = [];

  const endParagraph = (mark = '') => {
    const text = written(runs);
    runs = [];
    if (text) paragraphs.push(mark + text);
  };
  /** The paragraphs so far, read like a plain text: Word writes its lists as paragraphs with a bullet or number in front. */
  const endText = () => {
    endParagraph();
    const listed = (l: string | undefined) => /^\s*(?:[•◦▪■●○*·–-]|\uf0b7|\u00a7|\d{1,2}[.)]|\(?[a-h]\)|[☐□])\s/i.test(l ?? '');
    const text = paragraphs.reduce((all, l, k) => all + (k ? (listed(l) || listed(paragraphs[k - 1]) ? '\n' : '\n\n') : '') + l, '');
    paragraphs = [];
    if (text) out.push(...piecesOf(text));
  };

  const read = (node: Node, look: Look, mark = ''): void => {
    if (node.nodeType === 3) {
      let text = node.nodeValue ?? '';
      if (!look.pre) text = text.replace(/[\s\u00a0]+/g, ' ');
      if (look.script && [...text.trim()].every((c) => look.script![c])) text = [...text].map((c) => look.script![c] ?? c).join('');
      if (text) runs.push({ text, bold: look.bold, mark: look.mark });
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();
    if (SKIP.has(tag) || el.style?.display === 'none') return;
    if (tag === 'BR') return void runs.push({ text: '\n', bold: false, mark: false });
    if (tag === 'TABLE' && !el.querySelector('table')) {
      const rows = tableOf(el as HTMLTableElement);
      // One column is a frame around text, not a table.
      if (rows.some((r) => r.length > 1)) {
        endText();
        out.push({ kind: 'table', rows });
        return;
      }
    }
    const weight = el.style?.fontWeight ?? '';
    const next: Look = {
      bold: weight ? weight === 'bold' || weight === 'bolder' || Number(weight) >= 600 : look.bold || tag === 'B' || tag === 'STRONG',
      mark: look.mark || tag === 'MARK' || /yellow|lime|#ff0\b|#ffff00/i.test(`${el.style?.backgroundColor ?? ''}${/mso-highlight/.test(el.getAttribute('style') ?? '') ? 'yellow' : ''}`),
      script: tag === 'SUB' ? LOW : tag === 'SUP' ? HIGH : look.script,
      pre: look.pre || tag === 'PRE' || /^pre/.test(el.style?.whiteSpace ?? ''),
    };
    const heading = /^H[1-6]$/.test(tag) || /Mso(?:Title|Heading)/.test(el.className);
    if (heading) {
      endText();
      el.childNodes.forEach((n) => read(n, { ...next, bold: false }));
      const text = written(runs, true).replace(/\s*\n\s*/g, ' ');
      runs = [];
      if (text) out.push({ kind: 'heading', text });
      return;
    }
    if (tag === 'UL' || tag === 'OL') {
      endParagraph(mark);
      let n = Number(el.getAttribute('start') ?? 1) || 1;
      for (const li of Array.from(el.children)) read(li, next, tag === 'UL' ? '• ' : letterList(el) ? `${String.fromCharCode(96 + n++)}) ` : `${n++}. `);
      return;
    }
    if (!BLOCK.test(tag)) return el.childNodes.forEach((x) => read(x, next));
    endParagraph();
    const before = paragraphs.length;
    el.childNodes.forEach((x) => read(x, next));
    endParagraph();
    // The first paragraph of a list item carries its bullet or number.
    if (mark && paragraphs.length > before) paragraphs[before] = mark + paragraphs[before].replace(/\n/g, ' ');
  };

  /** The cells of a table; a cell over several columns or rows stands in the first, so the others stay in their place. */
  const tableOf = (table: HTMLTableElement): string[][] => {
    const rows: string[][] = [];
    const taken = new Set<string>();
    Array.from(table.rows).forEach((tr, i) => {
      const row: string[] = [];
      for (const td of Array.from(tr.cells)) {
        while (taken.has(`${i},${row.length}`)) row.push('');
        const kept = [runs, paragraphs] as const;
        [runs, paragraphs] = [[], []];
        td.childNodes.forEach((n) => read(n, { bold: false, mark: false, script: null, pre: false }));
        endParagraph();
        const text = paragraphs.join(' ').replace(/\s+/g, ' ');
        [runs, paragraphs] = kept;
        const at = row.length;
        for (let r = 1; r < Math.min(td.rowSpan, 100); r++) for (let c = 0; c < td.colSpan; c++) taken.add(`${i + r},${at + c}`);
        row.push(text, ...new Array<string>(Math.min(td.colSpan, 20) - 1).fill(''));
      }
      if (row.some(Boolean)) rows.push(row);
    });
    return rows;
  };

  read(doc.body, { bold: false, mark: false, script: null, pre: false });
  endText();
  return out;
}

/** What the clipboard holds. Word and Excel add a picture of the text: the text counts then. */
export function copiedOf(data: DataTransfer): Copied {
  const text = data.getData('text/plain').replace(/\r\n?/g, '\n');
  const image = Array.from(data.files).find((f) => f.type.startsWith('image/')) ?? null;
  return { html: data.getData('text/html'), text, image: text.trim() ? null : image };
}

/** The same for a button instead of ⌘V: the browser may ask first. */
export async function readClipboard(): Promise<Copied> {
  const out: Copied = { html: '', text: '', image: null };
  for (const item of await navigator.clipboard.read()) {
    for (const type of item.types) {
      const blob = await item.getType(type);
      if (type === 'text/html') out.html ||= await blob.text();
      else if (type === 'text/plain') out.text ||= (await blob.text()).replace(/\r\n?/g, '\n');
      else if (type.startsWith('image/')) out.image ??= new File([blob], 'Bild.' + type.slice(6), { type });
    }
  }
  return { ...out, image: out.text.trim() ? null : out.image };
}

const LINK = /^https?:\/\/\S+$/;

/** The copied text as blocks; empty when nothing of it can stand on a sheet. */
export function blocksOf({ html, text }: Copied, lang: Lang): Block[] {
  const plain = text.trim();
  if (LINK.test(plain)) return [createBlock('qr', { url: plain, ...(lang === 'en' ? { caption: 'Scan the code.' } : {}) })];
  // A program as it stands: HTML of an editor or a web page would lose its indentation.
  if (isCode(text)) {
    const code = text.replace(/\t/g, '    ').replace(/^\n+|\s+$/g, '');
    return [createBlock('code', { code, language: /[;{}]\s*$/m.test(code) ? 'plain' : 'python' })];
  }
  const pieces = html.length < 3_000_000 && html ? piecesOfHtml(html) : [];
  return blocksFrom(pieces.length ? pieces : piecesOf(text), lang);
}
