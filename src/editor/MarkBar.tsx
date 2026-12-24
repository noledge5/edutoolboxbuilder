// The small bar over words chosen while writing on the sheet: bold, marked, or a gap with this solution. ⌘B works
// without it. It stands outside the page, so it keeps its size at every zoom, and never takes the cursor away.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bold, Highlighter, RectangleEllipsis } from 'lucide-react';
import { Icon } from '../icons';
import { marksOf, toggleMark, type Mark } from '../model/auszeichnen';
import type { Block } from '../model/types';
import { readTarget } from './target';

interface MarkBarProps {
  /** The text open for writing. */
  target: string;
  block: Block;
}

const field = () => (document.activeElement?.matches('[data-inline-input]') ? (document.activeElement as HTMLTextAreaElement) : null);

const COPIED = ['font', 'letterSpacing', 'wordSpacing', 'textTransform', 'textAlign', 'textIndent', 'padding', 'border', 'boxSizing', 'hyphens', 'overflowWrap', 'wordBreak', 'tabSize'] as const;

/** Where the chosen words stand on the screen: a textarea does not say, so its text is laid out once more beside it. */
function choiceRect(el: HTMLTextAreaElement): { left: number; right: number; top: number; bottom: number } {
  const css = getComputedStyle(el);
  const copy = document.createElement('div');
  for (const k of COPIED) copy.style[k] = css[k];
  Object.assign(copy.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', width: `${el.offsetWidth}px`, lineHeight: css.lineHeight, top: '0', left: '0' });
  copy.lang = el.lang;
  const words = document.createElement('span');
  words.textContent = el.value.slice(el.selectionStart, el.selectionEnd);
  copy.append(el.value.slice(0, el.selectionStart), words, el.value.slice(el.selectionEnd));
  el.parentElement!.append(copy);
  const [box, at] = [copy.getBoundingClientRect(), words.getClientRects()[0] ?? words.getBoundingClientRect()];
  const low = words.getBoundingClientRect().bottom;
  copy.remove();
  const r = el.getBoundingClientRect();
  return { left: r.left + at.left - box.left, right: r.left + at.right - box.left, top: r.top + at.top - box.top, bottom: r.top + low - box.top };
}

export function MarkBar({ target, block }: MarkBarProps) {
  const t = readTarget(target);
  const marks = t ? marksOf(block, t.key, t.cell) : [];
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const width = marks.includes('gap') ? 232 : 148;

  const press = (mark: Mark) => {
    const el = field();
    if (!el || !marks.includes(mark)) return;
    const r = toggleMark(el.value, el.selectionStart, el.selectionEnd, mark);
    if (r.text !== el.value) {
      // As if it was typed: the field, the sheet and Rückgängig go on as usual.
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, r.text);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    el.setSelectionRange(r.start, r.end);
  };
  const now = useRef(press);
  now.current = press;

  useEffect(() => {
    if (!marks.length) return;
    let pulling = false;
    const show = () => {
      const el = field();
      if (pulling || !el || el.selectionStart === el.selectionEnd || !el.value.slice(el.selectionStart, el.selectionEnd).trim()) return setAt(null);
      const r = choiceRect(el);
      const left = Math.max(8, Math.min((r.left + r.right) / 2 - width / 2, window.innerWidth - width - 8));
      // A tablet puts its own menu over the words: there the bar goes below them.
      const below = window.matchMedia('(pointer: coarse)').matches || r.top < 120;
      setAt({ left, top: below ? Math.min(r.bottom + 12, window.innerHeight - 60) : r.top - 48 });
    };
    const down = (e: PointerEvent) => {
      if (bar.current?.contains(e.target as Node)) return;
      pulling = true;
      setAt(null);
    };
    const up = () => {
      pulling = false;
      requestAnimationFrame(show);
    };
    const key = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'b' || !field()) return;
      e.preventDefault();
      now.current('bold');
    };
    document.addEventListener('selectionchange', show);
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    document.addEventListener('keydown', key, true);
    document.addEventListener('scroll', show, true);
    return () => {
      document.removeEventListener('selectionchange', show);
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', up, true);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('scroll', show, true);
    };
  }, [target, marks.join()]); // eslint-disable-line react-hooks/exhaustive-deps -- `press` is read from `now`

  if (!at || !marks.length) return null;
  const button = (mark: Mark, icon: typeof Bold, label: string, title: string) =>
    marks.includes(mark) && (
      <button type="button" title={title} aria-label={title} onClick={() => press(mark)}>
        <Icon icon={icon} size={16} />
        {label}
      </button>
    );
  return createPortal(
    // The cursor stays in the text: pressing here takes no focus.
    <div ref={bar} className="mark-bar" role="toolbar" aria-label="Ausgewählte Wörter" data-noprint="1" style={{ ...at, width }} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
      {button('bold', Bold, 'Fett', 'Fett (⌘B)')}
      {button('mark', Highlighter, 'Farbe', 'Farbig hervorheben')}
      {button('gap', RectangleEllipsis, 'Lücke', 'Lücke mit diesem Wort als Lösung')}
    </div>,
    document.body,
  );
}
