// How the parts of a slide's layout look when the teacher changed them right on the slide, as in Keynote: moved, text
// bigger or smaller, another colour, bold, aligned, or taken away. The layout stays (its order, clicks, cards, quiz);
// only the look of a part changes. Entries share one look (all questions, all answers), like the lines of a text box.
import { isObj } from './text';
import { slideItems, type PartAnim, type Slide } from './slides';

export type PartColor = 'accent' | 'red' | 'muted';
export type PartAlign = 'left' | 'center' | 'right';

export interface PartStyle {
  /** Moved by this much (slide pixels, 1920 × 1080). */
  dx: number;
  dy: number;
  /** Text size in percent of the layout's (100 = as designed). */
  size: number;
  /** '' = the design's colour. */
  color: PartColor | '';
  bold: boolean;
  /** '' = as the layout sets it. */
  align: PartAlign | '';
}

/** `css` is the colour; "Blass" fades the part instead (its own colour stays). */
export const PART_COLORS: { v: PartColor | ''; label: string; css: string }[] = [
  { v: '', label: 'Wie im Design', css: '' },
  { v: 'accent', label: 'Akzentfarbe', css: 'var(--color-accent-700)' },
  { v: 'red', label: 'Rot', css: '#c8362b' },
  { v: 'muted', label: 'Blass', css: '' },
];

export const SIZE_MIN = 40;
export const SIZE_MAX = 300;
/** Steps of „kleiner“ and „größer“. */
export const SIZE_STEPS = [40, 50, 60, 70, 80, 90, 100, 115, 130, 150, 175, 200, 250, 300];

const PLAIN: PartStyle = { dx: 0, dy: 0, size: 100, color: '', bold: false, align: '' };

/** The style of a part: entries (`item:2`, `answer:0`) share theirs. */
export const styleKey = (part: string) => (part.startsWith('item:') ? 'items' : part.startsWith('answer:') ? 'answers' : part);

// Gap words carry their part too (they come on a click), but stay in their sentence.
export const partSelector = (key: string) => (key === 'items' ? '[data-part^="item:"]' : key === 'answers' ? '[data-part^="answer:"]:not(.sl-gap)' : `[data-part="${key}"]`);

/** Whether a part's look can change: not the gap words of a sentence (Merksatz, task entries), not the solution or
 *  the cards of a sort (they move while presenting). */
export function canStyle(s: Slide, part: string): boolean {
  if (part === 'gaps' || part === 'solution') return false;
  if (s.layout === 'sort' && part.startsWith('item:')) return false;
  if (s.layout === 'task' && part.startsWith('answer:')) return false;
  // Corrections sit on their words, pins on their spot in the picture.
  if (s.layout === 'errors' && part.startsWith('answer:')) return false;
  if (s.layout === 'labels' && part.startsWith('item:')) return false;
  return true;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

function readStyle(raw: unknown): PartStyle | null {
  if (!isObj(raw)) return null;
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  if (raw.size !== undefined && num(raw.size) === null) return null;
  const st: PartStyle = {
    dx: clamp(num(raw.dx) ?? 0, -1920, 1920),
    dy: clamp(num(raw.dy) ?? 0, -1080, 1080),
    size: clamp(num(raw.size) ?? 100, SIZE_MIN, SIZE_MAX),
    color: PART_COLORS.some((c) => c.v === raw.color) ? (raw.color as PartColor | '') : '',
    bold: raw.bold === true,
    align: raw.align === 'left' || raw.align === 'center' || raw.align === 'right' ? raw.align : '',
  };
  return isPlain(st) ? null : st;
}

const isPlain = (st: PartStyle) => st.dx === 0 && st.dy === 0 && st.size === 100 && !st.color && !st.bold && !st.align;

/** The styles of a slide as stored or synced; undefined when there are none. */
export function readStyles(raw: unknown): Record<string, PartStyle> | undefined {
  if (!isObj(raw)) return undefined;
  const out: Record<string, PartStyle> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!/^[a-z]+$/.test(k)) continue;
    const st = readStyle(v);
    if (st) out[k] = st;
  }
  return Object.keys(out).length ? out : undefined;
}

/** The look of a part (the layout's when it was not changed). */
export const partStyleOf = (s: Slide, part: string): PartStyle => s.styles?.[styleKey(part)] ?? PLAIN;

/** The change to a slide when a part's look changes (`null`: back to the layout's). */
export function setPartStyle(s: Slide, part: string, patch: Partial<PartStyle> | null): Partial<Slide> {
  const key = styleKey(part);
  const next = patch ? readStyle({ ...partStyleOf(s, part), ...patch }) : null;
  const rest = Object.fromEntries(Object.entries(s.styles ?? {}).filter(([k]) => k !== key));
  const styles = next ? { ...rest, [key]: next } : rest;
  return { styles: Object.keys(styles).length ? styles : undefined };
}

/** The CSS of the slide's changed parts, for the slide under `scope`. Colour and weight also go to the headings inside
 *  a part (task, quote, Merksatz …), which set their own. */
export function partCss(s: Slide, scope: string): string {
  return Object.entries(s.styles ?? {})
    .map(([key, st]) => {
      const d: string[] = [];
      const inner: string[] = [];
      // Zoom scales the part's own lengths too, so the move is divided by it: dx, dy stay slide pixels.
      const zoom = Math.round(st.size) / 100;
      const px = (n: number) => `${Math.round((n / zoom) * 100) / 100}px`;
      if (st.dx || st.dy) d.push(`translate: ${px(st.dx)} ${px(st.dy)};`);
      if (st.size !== 100) d.push(`zoom: ${zoom};`);
      const color = PART_COLORS.find((c) => c.v === st.color)?.css;
      if (color) inner.push(`color: ${color};`);
      if (st.color === 'muted') d.push('opacity: 0.55;');
      if (st.bold) inner.push('font-weight: 800;');
      if (st.align) inner.push(`text-align: ${st.align};`);
      const own = d.concat(inner);
      const sel = `${scope} ${partSelector(key)}`;
      return [own.length ? `${sel} { ${own.join(' ')} }` : '', inner.length ? `${sel} :is(h1, h2, h3, blockquote) { ${inner.join(' ')} }` : ''].filter(Boolean).join('\n');
    })
    .filter(Boolean)
    .join('\n');
}

/** Moves the click settings of entries after a removed one up by one. */
function withoutEntry(anims: Record<string, PartAnim>, i: number): Record<string, PartAnim> {
  const out: Record<string, PartAnim> = {};
  for (const [k, a] of Object.entries(anims)) {
    const m = /^(item|answer):(\d+)$/.exec(k);
    if (!m) out[k] = a;
    else if (Number(m[2]) < i) out[k] = a;
    else if (Number(m[2]) > i) out[`${m[1]}:${Number(m[2]) - 1}`] = a;
  }
  return out;
}

/** The change to a slide when a part is taken away: its text, its entry or its picture; null for parts that cannot go
 *  on their own (the gaps of a Merksatz, the solution of a sort). */
export function removePart(s: Slide, part: string): Partial<Slide> | null {
  if (part === 'title' || part === 'text' || part === 'label' || part === 'help') return { [part]: '' };
  if (part === 'image') return { image: '', source: '' };
  const m = /^(item|answer):(\d+)$/.exec(part);
  if (!m) return null;
  const i = Number(m[2]);
  const lines = s.items.split('\n');
  const at = lines.map((l, k) => (l.trim() ? k : -1)).filter((k) => k >= 0)[i];
  if (at === undefined) return null;
  if (m[1] === 'answer') {
    // The tick of a quiz is not an answer to take away (the right one would go silently); nothing to take: no change.
    const [head, second] = slideItems(lines[at])[0];
    // A label's answer is its word (the line itself), a correction belongs to its mistake: nothing to take alone.
    if (s.layout === 'quiz' || s.layout === 'labels' || s.layout === 'errors' || !second) return null;
    lines[at] = head;
    return { items: lines.join('\n') };
  }
  lines.splice(at, 1);
  const hasEntryAnims = Object.keys(s.anims ?? {}).some((k) => /^(item|answer):/.test(k));
  return { items: lines.join('\n'), ...(hasEntryAnims ? { anims: withoutEntry(s.anims, i) } : {}) };
}
