// The slide being edited, with its free elements selectable, movable and resizable by mouse or finger.
// While dragging only a draft changes; the slide is saved once when the pointer is let go.
// A double click (on the iPad: a double tap) on a text writes right there, in the slide's own type.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import type { Stroke } from '../model/ink';
import { editText, TEXT_SIZES, type Slide, type SlideElement } from '../model/slides';
import { canStyle, partSelector, partStyleOf, removePart, setPartStyle, SIZE_MAX, SIZE_MIN, SIZE_STEPS, styleKey, type PartStyle } from '../model/partstyle';
import { Bold, BringToFront, Copy, Minus, Plus, RotateCcw, SendToBack, Trash2, Type } from 'lucide-react';
import { RESIZE, snapRect, type Guide, type Rect } from './guides';
import { Icon } from '../icons';
import { InkSvg } from './Ink';
import { useInkInput, type PenSettings } from './Pen';
import { SLIDE_H, SLIDE_W, SlideView, type SlideContext } from './SlideView';

type Box = Pick<SlideElement, 'x' | 'y' | 'w' | 'h'>;

interface SlideStageProps {
  slide: Slide;
  number: number;
  ctx: SlideContext;
  width: number;
  selected: string | null;
  onSelect(id: string | null): void;
  /** A part of the layout (heading, question 2, answer 2 …), chosen to set when it appears. */
  selectedPart: string | null;
  onPart(key: string | null): void;
  onBox(id: string, box: Box): void;
  /** Double click on a picture, video or QR code: its fields in the panel. */
  onOpen(id: string): void;
  /** A text edited on the slide (see `editText`). */
  onEditText(target: string, value: string): void;
  /** Sketching on the slide instead of choosing and moving. */
  sketch?: SketchState | null;
  /** The look of a part of the layout changed on the slide (moved, size, bold …; null: as the layout); `merge` joins
   *  quick changes into one undo step. */
  onStyle?(part: string, patch: Partial<PartStyle> | null, merge?: string): void;
  /** A part of the layout taken away (its text, entry or picture). */
  onRemovePart?(part: string): void;
  /** What the bar over a chosen free element does. */
  elTools?: ElementToolActions;
}

/** The bar over a chosen free element: copy, front, back, delete, and the size of a text field. */
export interface ElementToolActions {
  duplicate(): void;
  front(): void;
  back(): void;
  remove(): void;
  size(n: number): void;
}

/** Sketching: the strokes in slide pixels, the one being drawn, the pen; `hide` is the sketch being changed. */
export interface SketchState {
  strokes: Stroke[];
  live: Stroke | null;
  pen: PenSettings;
  hide: string | null;
  onBegin(): void;
  onChange(strokes: Stroke[]): void;
  onLive(s: Stroke | null): void;
}

/** Over the slide while sketching: pencil, mouse and finger draw. */
function SketchLayer({ sketch, scale }: { sketch: SketchState; scale: number }) {
  const handlers = useInkInput({ ...sketch, settings: { ...sketch.pen, finger: true }, on: true, scale });
  return (
    <div className="sl-sketch" style={{ touchAction: 'none' }} {...handlers}>
      <InkSvg strokes={sketch.live ? [...sketch.strokes, sketch.live] : sketch.strokes} />
    </div>
  );
}

/** Where the text being edited sits on the stage, and how it looks. */
interface EditBox {
  style: CSSProperties;
  multiline: boolean;
}

/** Targets whose text keeps Enter for a new line; the others finish on Enter. */
const MULTILINE = /^(text|help|el:.*)$/;

/** Which text a chosen part edits ("gaps" are in the Merksatz, pictures have no text). */
const partTarget = (key: string | null) => (key === 'gaps' ? 'title' : key === 'image' ? null : key);

const GRID = 10;
const MIN = 60;
const snap = (n: number) => Math.round(n / GRID) * GRID;

/** The next text size up or down. */
const stepSize = (size: number, up: boolean) => (up ? (SIZE_STEPS.find((s) => s > size) ?? SIZE_MAX) : ([...SIZE_STEPS].reverse().find((s) => s < size) ?? SIZE_MIN));

/** How close (screen pixels) an edge or middle snaps to a guide; a finger is less exact. */
const SNAP_MOUSE = 5;
const SNAP_TOUCH = 8;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Where a bar of tools goes: above the thing, else below it, else inside at its top (it fills the slide). */
const toolTop = (top: number, height: number, frameH: number) => (top >= 44 ? top - 44 : top + height + 52 <= frameH ? top + height + 8 : top + 8);

/** The next text size of a text field up or down (the sizes of the panel). */
const stepElSize = (size: number, up: boolean) =>
  up ? (TEXT_SIZES.find((s) => s.v > size)?.v ?? TEXT_SIZES[TEXT_SIZES.length - 1].v) : ([...TEXT_SIZES].reverse().find((s) => s.v < size)?.v ?? TEXT_SIZES[0].v);

/** How much the parts around a part are zoomed (bigger or smaller entries), up to the slide. */
function outerZoom(n: HTMLElement) {
  let z = 1;
  for (let p = n.parentElement; p && !p.classList.contains('sl-slide'); p = p.parentElement) z *= parseFloat(getComputedStyle(p).zoom) || 1;
  return z;
}

export function SlideStage({ slide, number, ctx, width, selected, onSelect, selectedPart, onPart, onBox, onOpen, onEditText, sketch = null, onStyle, onRemovePart, elTools }: SlideStageProps) {
  const scale = width / SLIDE_W;
  const frame = useRef<HTMLDivElement>(null);
  const [partBox, setPartBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [editing, setEditing] = useState<{ target: string; value: string } | null>(null);
  const [editBox, setEditBox] = useState<EditBox | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  /** A double tap waits for its click, so the keyboard opens within the tap (iPad). */
  const pendingEdit = useRef<string | null>(null);
  const lastTap = useRef({ t: 0, x: 0, y: 0 });

  /** The node of an editable text on the slide. */
  const nodeOf = (target: string) => {
    const f = frame.current;
    if (!f) return null;
    if (target.startsWith('el:')) return f.querySelector<HTMLElement>(`.sl-slide [data-el="${CSS.escape(target.slice(3))}"] > div`);
    return f.querySelector<HTMLElement>(`.sl-slide [data-edit="${CSS.escape(target)}"]`);
  };
  /** The editable text under a point, if any. */
  const targetAt = (x: number, y: number): string | null => {
    // The chosen part wins where parts lie on each other (one moved over another).
    const own = partTarget(selectedPart);
    if (own && document.elementsFromPoint(x, y).some((n) => n instanceof HTMLElement && frame.current?.contains(n) && n.closest<HTMLElement>('[data-edit]')?.dataset.edit === own)) return own;
    for (const n of document.elementsFromPoint(x, y)) {
      if (!(n instanceof HTMLElement) || !frame.current?.contains(n)) continue;
      const hit = n.closest<HTMLElement>('[data-edit], [data-el]');
      if (hit?.dataset.edit) return hit.dataset.edit;
      if (hit?.dataset.el && hit.classList.contains('sl-el-text')) return `el:${hit.dataset.el}`;
    }
    return null;
  };
  const startEdit = (target: string | null) => {
    const value = target ? editText(slide, target) : null;
    if (target === null || value === null || !nodeOf(target)) return;
    setEditing({ target, value });
  };
  const finish = () => setEditing(null);
  /** A second tap of a finger close to the first. */
  const doubleTap = (ev: PointerEvent) => {
    if (ev.pointerType === 'mouse') return false;
    const now = performance.now();
    const l = lastTap.current;
    const hit = now - l.t < 400 && Math.hypot(ev.clientX - l.x, ev.clientY - l.y) < 30;
    lastTap.current = hit ? { t: 0, x: 0, y: 0 } : { t: now, x: ev.clientX, y: ev.clientY };
    return hit;
  };

  // Another slide: stop editing.
  useEffect(() => setEditing(null), [slide.id]);

  // The editor lies exactly over the text, in its font and size; it grows as the text on the slide grows.
  useLayoutEffect(() => {
    const f = frame.current;
    const n = editing && nodeOf(editing.target);
    if (!f || !n || !editing) return setEditBox(null);
    const a = f.getBoundingClientRect();
    const b = n.getBoundingClientRect();
    const cs = getComputedStyle(n);
    // A part made bigger or smaller (zoom) writes in its size.
    let zoom = 1;
    for (let p: HTMLElement | null = n; p && p !== f && !p.classList.contains('sl-slide'); p = p.parentElement) zoom *= parseFloat(getComputedStyle(p).zoom) || 1;
    const px = (v: string) => (v.endsWith('px') ? `${parseFloat(v) * scale * zoom}px` : v);
    let bg = 'transparent';
    for (let p: HTMLElement | null = n; p && p !== f; p = p.parentElement) {
      const c = getComputedStyle(p).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) {
        bg = c;
        break;
      }
    }
    setEditBox({
      multiline: MULTILINE.test(editing.target),
      style: {
        left: b.left - a.left,
        top: b.top - a.top,
        width: Math.max(b.width, 80),
        minHeight: b.height,
        fontFamily: cs.fontFamily,
        fontSize: px(cs.fontSize),
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        lineHeight: cs.lineHeight === 'normal' ? 1.25 : px(cs.lineHeight),
        letterSpacing: px(cs.letterSpacing),
        textAlign: cs.textAlign as CSSProperties['textAlign'],
        textTransform: cs.textTransform as CSSProperties['textTransform'],
        color: cs.color,
        padding: `${px(cs.paddingTop)} ${px(cs.paddingRight)} ${px(cs.paddingBottom)} ${px(cs.paddingLeft)}`,
        borderRadius: px(cs.borderTopLeftRadius),
        background: bg,
      },
    });
  }, [editing, slide, width]);

  // The editor grows with its text.
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = el.scrollHeight + 'px';
  }, [editing?.value, editBox]);

  // A part being moved or resized: only a draft until the pointer is let go.
  const [partDraft, setPartDraft] = useState<{ part: string; mode: 'move' | 'size'; dx: number; dy: number; size: number } | null>(null);
  /** `anc`: how much the parts around it are zoomed (an answer inside a bigger entry), so the part follows the pointer.
   *  `to`: where it was last pulled (null: not yet). On letting go this counts, for the draft may not have been drawn yet. */
  const partDrag = useRef<{ part: string; mode: 'move' | 'size'; x: number; y: number; st: PartStyle; box: { left: number; top: number; width: number; height: number }; anc: number; slop: number; targets: Rect[]; tol: number; to: Partial<PartStyle> | null } | null>(null);
  /** The lines of what the thing being moved lines up with. */
  const [guides, setGuides] = useState<Guide[]>([]);
  /** The part under the mouse, framed thinly to show it can be chosen. */
  const [hover, setHover] = useState<{ key: string; box: { left: number; top: number; width: number; height: number } } | null>(null);
  useEffect(() => setHover(null), [slide, width]);

  /** What a moved thing can line up with (slide pixels): the parts of the layout and the free elements, except the
   *  moved part (with all that moves along: every entry when an entry moves) and the moved element. */
  const targetsFor = (part: string | null, el: string | null): Rect[] => {
    const f = frame.current;
    if (!f) return [];
    const a = f.getBoundingClientRect();
    const moving = part ? [...f.querySelectorAll<HTMLElement>(`.sl-slide ${partSelector(styleKey(part))}`)] : [];
    const out: Rect[] = [];
    for (const n of f.querySelectorAll<HTMLElement>('.sl-slide [data-part]')) {
      // Not the gap words, not what lies inside another part (an answer in its entry), not what cannot be seen: on a
      // full slide the lines would lie too close.
      if (n.classList.contains('sl-gap') || moving.some((m) => m.contains(n)) || n.parentElement?.closest('[data-part]')) continue;
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
      const b = n.getBoundingClientRect();
      if (b.width < 2 || b.height < 2) continue;
      out.push({ x: (b.left - a.left) / scale, y: (b.top - a.top) / scale, w: b.width / scale, h: b.height / scale });
    }
    for (const e of slide.elements) if (e.id !== el) out.push({ x: e.x, y: e.y, w: e.w, h: e.h });
    return out;
  };
  const tolFor = (ev: PointerEvent) => (ev.pointerType === 'mouse' ? SNAP_MOUSE : SNAP_TOUCH) / scale;

  // The chosen part gets a frame, measured where the slide shows it.
  useLayoutEffect(() => {
    const f = frame.current;
    const el = selectedPart ? f?.querySelector(`.sl-slide [data-part="${selectedPart}"]`) : null;
    if (!f || !el) return setPartBox(null);
    const a = f.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    // Kept on the slide, so its handle can be reached when the part was moved off the edge.
    const left = Math.max(0, b.left - a.left);
    const top = Math.max(0, b.top - a.top);
    setPartBox({ left, top, width: Math.max(8, Math.min(a.width, b.right - a.left) - left), height: Math.max(8, Math.min(a.height, b.bottom - a.top) - top) });
  }, [selectedPart, slide, width, partDraft]);

  /** Tapping the slide chooses the part under the finger, or nothing; tapping twice writes there. */
  const pickPart = (ev: PointerEvent) => {
    if (doubleTap(ev)) pendingEdit.current = targetAt(ev.clientX, ev.clientY);
    const hits = document.elementsFromPoint(ev.clientX, ev.clientY).filter((n): n is HTMLElement => n instanceof HTMLElement && !!n.dataset.part && !!frame.current?.contains(n));
    // The chosen part wins where parts lie on each other, so it can be pulled again; not over a part inside it (an
    // answer in its entry), which is chosen then.
    const own = hits.find((n) => n.dataset.part === selectedPart);
    const hit = own && !(own !== hits[0] && own.contains(hits[0])) ? own : hits[0];
    onSelect(null);
    const part = hit?.dataset.part ?? null;
    onPart(part);
    // Pressed on a part: pulling it moves it (after a few pixels, so a click or double click stays one). Gap words
    // stay in their sentence.
    if (part && hit && onStyle && frame.current && !hit.classList.contains('sl-gap') && canStyle(slide, part)) {
      const a = frame.current.getBoundingClientRect();
      const b = hit!.getBoundingClientRect();
      partDrag.current = { part, mode: 'move', x: ev.clientX, y: ev.clientY, st: partStyleOf(slide, part), box: { left: b.left - a.left, top: b.top - a.top, width: b.width, height: b.height }, anc: outerZoom(hit), slop: ev.pointerType === 'mouse' ? 5 : 12, targets: targetsFor(part, null), tol: tolFor(ev), to: null };
      (ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
    }
  };
  const startSize = (ev: PointerEvent) => {
    ev.stopPropagation();
    ev.preventDefault();
    if (!selectedPart || !partBox) return;
    partDrag.current = { part: selectedPart, mode: 'size', x: ev.clientX, y: ev.clientY, st: partStyleOf(slide, selectedPart), box: partBox, anc: 1, slop: 3, targets: [], tol: 0, to: null };
    // Caught by the layer that handles moving, so the pull ends wherever the pointer is let go.
    (ev.currentTarget as Element).closest('.sl-overlay')?.setPointerCapture?.(ev.pointerId);
  };
  /** Moves or resizes the part being pulled (draft only). */
  const dragPart = (ev: PointerEvent) => {
    const d = partDrag.current;
    if (!d) return false;
    const mx = ev.clientX - d.x;
    const my = ev.clientY - d.y;
    // A finger shakes a little on a tap: it moves only after a longer way.
    if (!d.to && Math.hypot(mx, my) < d.slop) return true;
    pendingEdit.current = null;
    if (d.mode === 'size') {
      // The handle sits on the bottom edge, which follows the text as it grows (its width stays the layout's).
      const size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round((d.st.size * Math.max(8, d.box.height + my)) / d.box.height / 5) * 5));
      d.to = { size };
      setPartDraft({ part: d.part, mode: 'size', dx: d.st.dx, dy: d.st.dy, size });
      return true;
    }
    // Where it would lie (slide pixels); its edges and middle snap to the guides, else to the grid. ⌘ or Ctrl held:
    // exactly where the pointer is.
    const loose = ev.metaKey || ev.ctrlKey;
    const rawX = d.st.dx + mx / scale / d.anc;
    const rawY = d.st.dy + my / scale / d.anc;
    const r = { x: d.box.left / scale + (rawX - d.st.dx) * d.anc, y: d.box.top / scale + (rawY - d.st.dy) * d.anc, w: d.box.width / scale, h: d.box.height / scale };
    const s = loose ? null : snapRect(r, d.targets, d.tol);
    const on = (axis: 'x' | 'y') => !!s?.guides.some((g) => g.axis === axis);
    const dx = on('x') ? Math.round(rawX + s!.dx / d.anc) : loose ? Math.round(rawX) : snap(rawX);
    const dy = on('y') ? Math.round(rawY + s!.dy / d.anc) : loose ? Math.round(rawY) : snap(rawY);
    setGuides(s?.guides ?? []);
    d.to = { dx, dy };
    setPartDraft({ part: d.part, mode: 'move', dx, dy, size: d.st.size });
    return true;
  };
  const endPart = () => {
    const d = partDrag.current;
    partDrag.current = null;
    setGuides([]);
    if (d?.to && onStyle) onStyle(d.part, d.to);
    setPartDraft(null);
    return !!d;
  };
  const onClick = () => {
    if (pendingEdit.current) startEdit(pendingEdit.current);
    pendingEdit.current = null;
  };
  const [draft, setDraft] = useState<{ id: string; box: Box } | null>(null);
  const drag = useRef<{ id: string; mode: 'move' | 'size'; x: number; y: number; box: Box; slop: number; targets: Rect[]; tol: number; to: Box | null } | null>(null);

  const dragged: Slide = partDraft ? { ...slide, ...setPartStyle(slide, partDraft.part, { dx: partDraft.dx, dy: partDraft.dy, size: partDraft.size }) } : slide;
  const moved: Slide = draft ? { ...dragged, elements: dragged.elements.map((e) => (e.id === draft.id ? { ...e, ...draft.box } : e)) } : dragged;
  // The sketch being changed is drawn by the sketch layer instead.
  const shown: Slide = sketch?.hide ? { ...moved, elements: moved.elements.filter((e) => e.id !== sketch.hide) } : moved;

  const start = (e: SlideElement, mode: 'move' | 'size') => (ev: PointerEvent) => {
    ev.stopPropagation();
    ev.preventDefault();
    if (mode === 'move' && doubleTap(ev) && e.kind === 'text') pendingEdit.current = `el:${e.id}`;
    onPart(null);
    onSelect(e.id);
    (ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
    // A click stays a click: it moves only after a few pixels (a finger: a few more), so it does not jump to the grid.
    const slop = mode === 'size' ? 2 : ev.pointerType === 'mouse' ? 4 : 10;
    drag.current = { id: e.id, mode, x: ev.clientX, y: ev.clientY, box: { x: e.x, y: e.y, w: e.w, h: e.h }, slop, targets: targetsFor(null, e.id), tol: tolFor(ev), to: null };
  };

  /** The part under the mouse gets a thin frame (not while something is pulled). */
  const hoverAt = (ev: PointerEvent) => {
    const f = frame.current;
    if (ev.pointerType !== 'mouse' || ev.buttons || !f) return;
    const n =
      ev.target === ev.currentTarget
        ? (document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x instanceof HTMLElement && !!x.dataset.part && f.contains(x)) as HTMLElement | undefined)
        : undefined;
    const key = n?.dataset.part;
    if (!n || !key) return hover && setHover(null);
    if (hover?.key === key) return;
    const a = f.getBoundingClientRect();
    const b = n.getBoundingClientRect();
    setHover({ key, box: { left: b.left - a.left, top: b.top - a.top, width: b.width, height: b.height } });
  };

  const move = (ev: PointerEvent) => {
    if (dragPart(ev)) return;
    const d = drag.current;
    if (!d) return hoverAt(ev);
    const mx = ev.clientX - d.x;
    const my = ev.clientY - d.y;
    if (!d.to && Math.hypot(mx, my) < d.slop) return;
    pendingEdit.current = null;
    const dx = mx / scale;
    const dy = my / scale;
    const b = d.box;
    // Edges and middle snap to the guides, else to the grid; ⌘ or Ctrl held: exactly where the pointer is.
    const loose = ev.metaKey || ev.ctrlKey;
    const fit = (n: number) => (loose ? Math.round(n) : snap(n));
    const r = d.mode === 'move' ? { ...b, x: b.x + dx, y: b.y + dy } : { ...b, w: b.w + dx, h: b.h + dy };
    const s = loose ? null : snapRect(r, d.targets, d.tol, d.mode === 'move' ? undefined : RESIZE);
    const on = (axis: 'x' | 'y') => !!s?.guides.some((g) => g.axis === axis);
    const box: Box =
      d.mode === 'move'
        ? { ...b, x: clamp(on('x') ? Math.round(r.x + s!.dx) : fit(r.x), 0, SLIDE_W - b.w), y: clamp(on('y') ? Math.round(r.y + s!.dy) : fit(r.y), 0, SLIDE_H - b.h) }
        : { ...b, w: clamp(on('x') ? Math.round(r.w + s!.dx) : fit(r.w), MIN, SLIDE_W - b.x), h: clamp(on('y') ? Math.round(r.h + s!.dy) : fit(r.h), MIN, SLIDE_H - b.y) };
    setGuides(s?.guides ?? []);
    d.to = box;
    setDraft({ id: d.id, box });
  };

  const end = () => {
    if (endPart()) return;
    const d = drag.current;
    drag.current = null;
    setGuides([]);
    if (d?.to) onBox(d.id, d.to);
    setDraft(null);
  };

  const chip = partTarget(selectedPart);
  const selEl = selected ? (shown.elements.find((e) => e.id === selected) ?? null) : null;
  const hidden = editing ? (editing.target.startsWith('el:') ? `[data-el="${CSS.escape(editing.target.slice(3))}"] > div` : `[data-edit="${CSS.escape(editing.target)}"]`) : '';
  return (
    <div ref={frame} className="sl-stage-frame sl-box-frame" style={{ width, height: SLIDE_H * scale }}>
      {hidden && <style>{`.sl-stage-frame .sl-slide ${hidden} { visibility: hidden; }`}</style>}
      <SlideView slide={shown} number={number} ctx={ctx} step={null} edit style={{ transform: `scale(${scale})` }} />
      {sketch && <SketchLayer sketch={sketch} scale={scale} />}
      <div
        hidden={!!sketch}
        className="sl-overlay"
        onPointerDown={pickPart}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={() => setHover(null)}
        onClick={onClick}
        onDoubleClick={(ev) => startEdit(targetAt(ev.clientX, ev.clientY))}
      >
        {guides.map((g) =>
          g.axis === 'x' ? (
            <div key={`x${g.at}`} className="sl-guide is-x" style={{ left: g.at * scale, top: g.from * scale, height: (g.to - g.from) * scale }} />
          ) : (
            <div key={`y${g.at}`} className="sl-guide is-y" style={{ top: g.at * scale, left: g.from * scale, width: (g.to - g.from) * scale }} />
          ),
        )}
        {hover && hover.key !== selectedPart && !editing && !partDraft && !draft && <div className="sl-part-hover" style={hover.box} />}
        {partDraft?.mode === 'size' && partBox && (
          <div className="sl-size-badge" style={{ left: partBox.left + partBox.width, top: partBox.top + partBox.height }}>
            {partDraft.size} %
          </div>
        )}
        {partBox && !selected && !editing && (
          <div className="sl-part-box" style={partBox}>
            {onStyle && selectedPart && canStyle(slide, selectedPart) && <span className="sl-resize" onPointerDown={startSize} aria-label="Größe ändern" title="Ziehen: Text größer oder kleiner" />}
          </div>
        )}
        {partBox && selectedPart && !selected && !editing && !partDraft && (
          <PartTools
            compact={width < 520}
            frame={width}
            left={partBox.left}
            top={toolTop(partBox.top, partBox.height, SLIDE_H * scale)}
            text={chip && editText(slide, chip) !== null ? () => startEdit(chip) : undefined}
            style={partStyleOf(slide, selectedPart)}
            entries={styleKey(selectedPart) !== selectedPart}
            onStyle={onStyle && canStyle(slide, selectedPart) ? (patch, merge) => onStyle(selectedPart, patch, merge) : undefined}
            onRemove={onRemovePart && removePart(slide, selectedPart) ? () => onRemovePart(selectedPart) : undefined}
          />
        )}
        {shown.elements.map((e) => {
          const on = e.id === selected;
          return (
            <div
              key={e.id}
              className={'sl-handle-box' + (on ? ' is-on' : '')}
              style={{ left: e.x * scale, top: e.y * scale, width: e.w * scale, height: e.h * scale }}
              onPointerDown={start(e, 'move')}
              onDoubleClick={(ev) => {
                ev.stopPropagation();
                if (e.kind === 'text') startEdit(`el:${e.id}`);
                else onOpen(e.id);
              }}
              title={e.kind === 'text' ? 'Ziehen zum Verschieben, Doppelklick zum Schreiben' : 'Ziehen zum Verschieben, Doppelklick zum Bearbeiten'}
            >
              {e.step > 0 && <span className="sl-step-badge is-el">{e.step}</span>}
              {on && <span className="sl-resize" onPointerDown={start(e, 'size')} aria-label="Größe ändern" />}
            </div>
          );
        })}
        {selEl && elTools && !editing && !draft && (
          <ElementTools
            compact={width < 520}
            frame={width}
            left={selEl.x * scale}
            top={toolTop(selEl.y * scale, selEl.h * scale, SLIDE_H * scale)}
            el={selEl}
            onText={selEl.kind === 'text' ? () => startEdit(`el:${selEl.id}`) : undefined}
            tools={elTools}
          />
        )}
        {editing && editBox && (
          <textarea
            ref={input}
            className="sl-inline"
            style={editBox.style}
            rows={1}
            lang={ctx.lang}
            spellCheck
            autoFocus
            aria-label="Text auf der Folie"
            value={editing.value}
            onFocus={(ev) => ev.currentTarget.setSelectionRange(ev.currentTarget.value.length, ev.currentTarget.value.length)}
            onChange={(ev) => {
              const value = editBox.multiline ? ev.target.value : ev.target.value.replace(/\n/g, ' ');
              setEditing({ target: editing.target, value });
              onEditText(editing.target, value);
            }}
            onKeyDown={(ev) => {
              if (ev.key === 'Escape' || (ev.key === 'Enter' && !ev.shiftKey && !editBox.multiline) || (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey))) {
                ev.preventDefault();
                finish();
              }
            }}
            onBlur={finish}
            onPointerDown={(ev) => ev.stopPropagation()}
            onClick={(ev) => ev.stopPropagation()}
            onDoubleClick={(ev) => ev.stopPropagation()}
          />
        )}
      </div>
    </div>
  );
}

const stopPointer = (ev: PointerEvent) => ev.stopPropagation();
const stopEvent = (ev: { stopPropagation(): void }) => ev.stopPropagation();

/** A bar of tools over something on the slide: kept within the slide by its own width; clicks and double clicks
 *  stay in it (a quick second click on „Größer“ must not start writing in the text below). */
function FloatBar({ left, top, frame, label, children }: { left: number; top: number; frame: number; label: string; children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const n = bar.current?.offsetWidth ?? 0;
    if (n !== w) setW(n);
  });
  return (
    <div ref={bar} className="sl-part-tools" style={{ left: clamp(left, 0, Math.max(0, frame - w)), top }} role="toolbar" aria-label={label} onPointerDown={stopPointer} onClick={stopEvent} onDoubleClick={stopEvent}>
      {children}
    </div>
  );
}

/** A button of the bars on the slide (icon with its name for screen readers and as a tip). */
function ToolButton({ label, icon, onClick, on = false, disabled = false }: { label: string; icon: Parameters<typeof Icon>[0]['icon']; onClick(): void; on?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      className={'sl-tool' + (on ? ' is-on' : '')}
      title={label}
      aria-label={label}
      aria-pressed={on || undefined}
      disabled={disabled}
      onPointerDown={stopPointer}
      onClick={(ev) => {
        ev.stopPropagation();
        onClick();
      }}
    >
      <Icon icon={icon} size={16} />
    </button>
  );
}

/** „Text ändern“: writes right on the slide (on a phone only the icon). */
function TextButton({ compact, onClick }: { compact: boolean; onClick(): void }) {
  return (
    <button
      type="button"
      className="sl-tool is-text"
      aria-label="Text ändern"
      title="Text ändern"
      onPointerDown={stopPointer}
      onClick={(ev) => {
        ev.stopPropagation();
        onClick();
      }}
    >
      <Icon icon={Type} size={15} />
      {!compact && 'Text ändern'}
    </button>
  );
}

/** The tools of a chosen free element: write and its size (text fields), copy, to the front or back, delete. */
function ElementTools({ compact, frame, left, top, el, onText, tools }: { compact: boolean; frame: number; left: number; top: number; el: SlideElement; onText?: () => void; tools: ElementToolActions }) {
  const sizes = TEXT_SIZES.map((s) => s.v);
  return (
    <FloatBar left={left} top={top} frame={frame} label="Element gestalten">
      {onText && <TextButton compact={compact} onClick={onText} />}
      {el.kind === 'text' && (
        <>
          <ToolButton label="Kleiner" icon={Minus} onClick={() => tools.size(stepElSize(el.size, false))} disabled={el.size <= sizes[0]} />
          {!compact && <span className="sl-tool-size">{TEXT_SIZES.find((s) => s.v === el.size)?.l ?? el.size}</span>}
          <ToolButton label="Größer" icon={Plus} onClick={() => tools.size(stepElSize(el.size, true))} disabled={el.size >= sizes[sizes.length - 1]} />
          {!compact && <span className="sl-tool-sep" aria-hidden="true" />}
        </>
      )}
      <ToolButton label="Duplizieren (⌘D)" icon={Copy} onClick={tools.duplicate} />
      {/* On a phone the bar keeps to the slide; front and back are in the panel. */}
      {!compact && <ToolButton label="Nach vorne holen" icon={BringToFront} onClick={tools.front} />}
      {!compact && <ToolButton label="Nach hinten legen" icon={SendToBack} onClick={tools.back} />}
      <ToolButton label="Löschen" icon={Trash2} onClick={tools.remove} />
    </FloatBar>
  );
}

/** The tools of a chosen part, right on the slide: write, smaller, bigger, bold, back to the layout, take away. */
function PartTools(props: {
  /** A small slide (phone): icons only. */
  compact: boolean;
  /** Width of the slide on screen (the bar stays within it). */
  frame: number;
  left: number;
  top: number;
  text?: () => void;
  style: PartStyle;
  entries: boolean;
  onStyle?: (patch: Partial<PartStyle> | null, merge?: string) => void;
  onRemove?: () => void;
}) {
  const { compact, frame, left, top, text, style, entries, onStyle, onRemove } = props;
  const changed = style.dx || style.dy || style.size !== 100 || style.color || style.bold || style.align;
  return (
    <FloatBar left={left} top={top} frame={frame} label={entries ? 'Alle Einträge gestalten' : 'Teil der Folie gestalten'}>
      {text && <TextButton compact={compact} onClick={text} />}
      {onStyle && (
        <>
          <ToolButton label={entries ? 'Alle Einträge kleiner' : 'Kleiner'} icon={Minus} onClick={() => onStyle({ size: stepSize(style.size, false) }, 'size')} disabled={style.size <= SIZE_MIN} />
          {!compact && <span className="sl-tool-size">{style.size} %</span>}
          <ToolButton label={entries ? 'Alle Einträge größer' : 'Größer'} icon={Plus} onClick={() => onStyle({ size: stepSize(style.size, true) }, 'size')} disabled={style.size >= SIZE_MAX} />
          <ToolButton label="Fett" icon={Bold} onClick={() => onStyle({ bold: !style.bold })} on={style.bold} />
          {changed ? <ToolButton label="Wie im Layout" icon={RotateCcw} onClick={() => onStyle(null)} /> : null}
        </>
      )}
      {onRemove && <ToolButton label="Entfernen" icon={Trash2} onClick={onRemove} />}
    </FloatBar>
  );
}
