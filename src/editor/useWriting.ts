// Writing right on the page, without the mouse: a click puts the cursor where it was, Tab goes to the next text of the
// sheet and marks it, Enter in a list starts the next line, a line left empty goes away.
import { useMemo, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import * as ops from '../model/ops';
import { lines, setPart, str } from '../model/text';
import type { Doc, Selection } from '../model/types';
import { BLOCK_TYPES } from '../model/blockTypes';
import { pasteInto } from '../model/einfuegen';
import { markAnswer, withStar } from '../model/antworten';
import { addLine, NEW_LINE, removeLine } from '../model/zeilen';
import type { InlineEdit } from '../sheet/inlineEdit';
import { useSteady } from '../ui/useSteady';
import { caretIn, lineTarget, readTarget, WRITABLE, type CaretHint } from './target';

interface WritingOptions {
  latest: RefObject<{ doc: Doc }>;
  canvas: RefObject<HTMLElement | null>;
  commit(next: Doc, opts?: { mergeKey?: string; amend?: boolean; rebase?: (base: Doc) => Doc }): void;
  select(s: Selection): void;
}

/** Where the cursor starts: at the end, on the whole text, or where the click was. */
export type Caret = 'end' | 'all' | CaretHint;

const selectionFor = (target: string): Selection => {
  const t = readTarget(target);
  return t ? (t.id === null ? { kind: 'page', p: t.p } : { kind: 'block', id: t.id }) : null;
};

export function useWriting({ latest, canvas, commit, select }: WritingOptions) {
  const [target, setTargetState] = useState<string | null>(null);
  const open = useRef<string | null>(null);
  const setTarget = (t: string | null) => {
    open.current = t;
    setTargetState(t);
  };
  /** The line that was emptied while writing: it goes away when the cursor leaves it. */
  const emptied = useRef<string | null>(null);

  /** Opens a text of the page for writing. */
  const start = (next: string, s: Selection = selectionFor(next), caret: Caret = 'end') => {
    // Render the text field synchronously and focus it inside the tap, or iPadOS will not open the keyboard.
    flushSync(() => {
      select(s);
      setTarget(next);
    });
    const el = document.querySelector<HTMLTextAreaElement>('[data-inline-input]');
    if (!el) return;
    el.focus({ preventScroll: caret !== 'all' });
    const at = caret === 'end' || caret === 'all' ? -1 : caretIn(el.value, caret);
    if (caret === 'all') el.select();
    else el.setSelectionRange(at < 0 ? el.value.length : at, at < 0 ? el.value.length : at);
  };

  /** Takes the line written last out again when nothing stands there; true when it went. */
  const settle = (): boolean => {
    const name = open.current;
    const wasEmptied = emptied.current === name;
    emptied.current = null;
    const t = name ? readTarget(name) : null;
    if (!t?.id || t.mark !== '#') return false;
    const b = ops.getBlock(latest.current.doc, t.id);
    if (!b || (!wasEmptied && lines(b.props[t.key])[t.line!] !== NEW_LINE)) return false;
    commit(ops.updateBlock(latest.current.doc, t.id, { props: removeLine(b, t.key, t.line!) }));
    return true;
  };

  const done = () => {
    if (open.current === null) return;
    settle();
    setTarget(null);
  };

  /** To the text before or after this one, over the whole sheet. */
  const go = (dir: 1 | -1) => {
    const root = canvas.current;
    if (!root) return done();
    const at = Array.from(root.querySelectorAll(`${WRITABLE}, [data-inline-input]`)).findIndex((el) => el.hasAttribute('data-inline-input'));
    let gone = false;
    flushSync(() => {
      gone = settle();
      setTarget(null);
    });
    const next = root.querySelectorAll(WRITABLE)[dir < 0 ? at - 1 : gone ? at : at + 1]?.getAttribute('data-edit');
    if (next) start(next, undefined, 'all');
  };

  /** Enter: the next line of a list, a new one at its end; else the text is done. */
  const enter = () => {
    const t = open.current ? readTarget(open.current) : null;
    const b = t?.id ? ops.getBlock(latest.current.doc, t.id) : null;
    // An empty line ends the list.
    if (!t || !b || !t.mark || emptied.current === open.current || lines(b.props[t.key])[t.line!] === NEW_LINE) return done();
    const stands = (name: string) => !!canvas.current?.querySelector(`[data-edit="${CSS.escape(name)}"]`);
    // Down a column of cells; after its last row a new one, from its first cell. Plain lines get a new one in between.
    const down = t.cell !== undefined && stands(lineTarget(t, t.line! + 1));
    const first = t.cell === undefined ? t : { ...t, cell: 0 };
    const grows = !down && t.mark === '#' && (!t.cell || stands(lineTarget(first, t.line!)));
    const next = lineTarget(down ? t : first, t.line! + 1);
    const props = grows ? addLine(b, t.key, t.line!) : null;
    // The field closes first: a late blur of it must not take the new line for one left empty.
    flushSync(() => {
      setTarget(null);
      if (props) commit(ops.updateBlock(latest.current.doc, b.id, { props }));
    });
    if ((props || down) && stands(next)) start(next, undefined, 'all');
  };

  /** Lines or cells copied from a list or from Excel: they fill the list from here on. */
  const paste = (rows: string[][], over: boolean): boolean => {
    const t = open.current ? readTarget(open.current) : null;
    const b = t?.id ? ops.getBlock(latest.current.doc, t.id) : null;
    if (!t?.mark || !b) return false;
    const before = str(b.props[t.key]);
    const fresh = over && before === str(BLOCK_TYPES[b.type].defaults[t.key]);
    const r = pasteInto(b, t.key, { line: t.line!, cell: t.cell }, rows, { fresh, over: over || lines(before)[t.line!] === NEW_LINE });
    if (!r) return false;
    emptied.current = null;
    flushSync(() => {
      setTarget(null);
      commit(ops.updateBlock(latest.current.doc, b.id, { props: r.props }));
    });
    const next = lineTarget(t, r.line);
    if (canvas.current?.querySelector(`[data-edit="${CSS.escape(next)}"]`)) start(next);
    return true;
  };

  // Text edited right on the page goes through the same operations as the panel, so undo works.
  const does = useSteady<Omit<InlineEdit, 'target'>>({
    change: (name, value) => {
      const d = latest.current.doc;
      const t = readTarget(name);
      if (!t) return;
      if (t.id === null) return commit(ops.updatePage(d, t.p, { [t.key]: value }), { mergeKey: `page${t.p}.${t.key}` });
      const id = t.id;
      const text = str(ops.getBlock(d, id)?.props[t.key]);
      const next = t.mark ? setPart(text, t.line!, t.cell === undefined ? withStar(ops.getBlock(d, id)!, t.key, t.line!, value) : value, t.cell, t.mark === '!') : value;
      // An emptied line would vanish under the cursor and the next one slide in: it goes when writing ends.
      emptied.current = t.mark === '#' && lines(next).length < lines(text).length ? name : null;
      if (emptied.current) return;
      const patch = { props: { [t.key]: next } };
      commit(ops.updateBlock(d, id, patch), { mergeKey: name, rebase: (b) => ops.updateBlock(b, id, patch) });
    },
    done,
    go,
    enter,
    paste,
  });
  /** For the blocks nothing is written in: always the same, so they are not drawn again for the one that is. */
  const idle = useMemo((): InlineEdit => ({ ...does, target: null }), [does]);
  const edit = useMemo((): InlineEdit => (target ? { ...does, target } : idle), [does, target, idle]);

  /** A click on the circle of an answer: that is the right one (again: it is not). */
  const tick = (name: string, answer?: string) => {
    const t = readTarget(name);
    const d = latest.current.doc;
    const b = t?.id ? ops.getBlock(d, t.id) : null;
    if (b && t?.line !== undefined) commit(ops.updateBlock(d, b.id, { props: markAnswer(b, t.key, t.line, answer) }));
  };

  return { tick, target, edit, idle, start, stop: () => setTarget(null) };
}
