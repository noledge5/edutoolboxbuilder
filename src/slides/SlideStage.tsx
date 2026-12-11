// The slide being edited, with its free elements selectable, movable and resizable by mouse or finger.
// While dragging only a draft changes; the slide is saved once when the pointer is let go.
// A double click (on the iPad: a double tap) on a text writes right there, in the slide's own type.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { Stroke } from '../model/ink';
import { editText, type Slide, type SlideElement } from '../model/slides';
import { canStyle, partStyleOf, removePart, setPartStyle, SIZE_MAX, SIZE_MIN, SIZE_STEPS, styleKey, type PartStyle } from '../model/partstyle';
import { Bold, Minus, Plus, RotateCcw, Trash2, Type } from 'lucide-react';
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

/** How close (slide pixels) a part's middle snaps to the middle of the slide. */
const GUIDE_SNAP = 14;

/** How much the parts around a part are zoomed (bigger or smaller entries), up to the slide. */
function outerZoom(n: HTMLElement) {
  let z = 1;
  for (let p = n.parentElement; p && !p.classList.contains('sl-slide'); p = p.parentElement) z *= parseFloat(getComputedStyle(p).zoom) || 1;
  return z;
}

export function SlideStage({ slide, number, ctx, width, selected, onSelect, selectedPart, onPart, onBox, onOpen, onEditText, sketch = null, onStyle, onRemovePart }: SlideStageProps) {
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
  const [partDraft, setPartDraft] = useState<{ part: string; dx: number; dy: number; size: number } | null>(null);
  /** `anc`: how much the parts around it are zoomed (an answer inside a bigger entry), so the part follows the pointer. */
  const partDrag = useRef<{ part: string; mode: 'move' | 'size'; x: number; y: number; st: PartStyle; box: { left: number; top: number; width: number; height: number }; anc: number; slop: number; moved: boolean } | null>(null);
  /** Guides through the middle of the slide while a part's middle sits on it. */
  const [guides, setGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });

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
      partDrag.current = { part, mode: 'move', x: ev.clientX, y: ev.clientY, st: partStyleOf(slide, part), box: { left: b.left - a.left, top: b.top - a.top, width: b.width, height: b.height }, anc: outerZoom(hit), slop: ev.pointerType === 'mouse' ? 5 : 12, moved: false };
      (ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
    }
  };
  const startSize = (ev: PointerEvent) => {
    ev.stopPropagation();
    ev.preventDefault();
    if (!selectedPart || !partBox) return;
    partDrag.current = { part: selectedPart, mode: 'size', x: ev.clientX, y: ev.clientY, st: partStyleOf(slide, selectedPart), box: partBox, anc: 1, slop: 3, moved: false };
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
    if (!d.moved && Math.hypot(mx, my) < d.slop) return true;
    d.moved = true;
    pendingEdit.current = null;
    if (d.mode === 'size') {
      // The handle sits on the bottom edge, which follows the text as it grows (its width stays the layout's).
      const size = Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round((d.st.size * Math.max(8, d.box.height + my)) / d.box.height / 5) * 5));
      setPartDraft({ part: d.part, dx: d.st.dx, dy: d.st.dy, size });
      return true;
    }
    let dx = snap(d.st.dx + mx / scale / d.anc);
    let dy = snap(d.st.dy + my / scale / d.anc);
    // Its middle snaps to the middle of the slide (guides show it).
    const cx = (d.box.left + d.box.width / 2) / scale + (dx - d.st.dx) * d.anc;
    const cy = (d.box.top + d.box.height / 2) / scale + (dy - d.st.dy) * d.anc;
    const gx = Math.abs(cx - SLIDE_W / 2) < GUIDE_SNAP;
    const gy = Math.abs(cy - SLIDE_H / 2) < GUIDE_SNAP;
    if (gx) dx += Math.round((SLIDE_W / 2 - cx) / d.anc);
    if (gy) dy += Math.round((SLIDE_H / 2 - cy) / d.anc);
    setGuides({ x: gx, y: gy });
    setPartDraft({ part: d.part, dx, dy, size: d.st.size });
    return true;
  };
  const endPart = () => {
    const d = partDrag.current;
    partDrag.current = null;
    setGuides({ x: false, y: false });
    if (d?.moved && partDraft && onStyle) onStyle(d.part, d.mode === 'size' ? { size: partDraft.size } : { dx: partDraft.dx, dy: partDraft.dy });
    setPartDraft(null);
    return !!d;
  };
  const onClick = () => {
    if (pendingEdit.current) startEdit(pendingEdit.current);
    pendingEdit.current = null;
  };
  const [draft, setDraft] = useState<{ id: string; box: Box } | null>(null);
  const drag = useRef<{ id: string; mode: 'move' | 'size'; x: number; y: number; box: Box } | null>(null);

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
    drag.current = { id: e.id, mode, x: ev.clientX, y: ev.clientY, box: { x: e.x, y: e.y, w: e.w, h: e.h } };
  };

  const move = (ev: PointerEvent) => {
    if (dragPart(ev)) return;
    const d = drag.current;
    if (!d) return;
    const dx = (ev.clientX - d.x) / scale;
    const dy = (ev.clientY - d.y) / scale;
    const b = d.box;
    let box: Box;
    if (d.mode === 'move') box = { ...b, x: Math.min(SLIDE_W - b.w, Math.max(0, snap(b.x + dx))), y: Math.min(SLIDE_H - b.h, Math.max(0, snap(b.y + dy))) };
    else box = { ...b, w: Math.min(SLIDE_W - b.x, Math.max(MIN, snap(b.w + dx))), h: Math.min(SLIDE_H - b.y, Math.max(MIN, snap(b.h + dy))) };
    setDraft({ id: d.id, box });
  };

  const end = () => {
    if (endPart()) return;
    const d = drag.current;
    drag.current = null;
    if (d && draft && draft.id === d.id) onBox(d.id, draft.box);
    setDraft(null);
  };

  const chip = partTarget(selectedPart);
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
        onClick={onClick}
        onDoubleClick={(ev) => startEdit(targetAt(ev.clientX, ev.clientY))}
      >
        {guides.x && <div className="sl-guide is-x" style={{ left: (SLIDE_W / 2) * scale }} />}
        {guides.y && <div className="sl-guide is-y" style={{ top: (SLIDE_H / 2) * scale }} />}
        {partBox && !selected && !editing && (
          <div className="sl-part-box" style={partBox}>
            {onStyle && selectedPart && canStyle(slide, selectedPart) && <span className="sl-resize" onPointerDown={startSize} aria-label="Größe ändern" title="Ziehen: Text größer oder kleiner" />}
          </div>
        )}
        {partBox && selectedPart && !selected && !editing && !partDraft && (
          <PartTools
            compact={width < 520}
            left={Math.max(0, Math.min(partBox.left, width - (width < 520 ? 250 : 300)))}
            top={partBox.top >= 44 ? partBox.top - 44 : partBox.top + partBox.height + 8}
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

/** The tools of a chosen part, right on the slide: write, smaller, bigger, bold, back to the layout, take away. */
function PartTools(props: {
  /** A small slide (phone): icons only. */
  compact: boolean;
  left: number;
  top: number;
  text?: () => void;
  style: PartStyle;
  entries: boolean;
  onStyle?: (patch: Partial<PartStyle> | null, merge?: string) => void;
  onRemove?: () => void;
}) {
  const { compact, left, top, text, style, entries, onStyle, onRemove } = props;
  const stop = (ev: PointerEvent) => ev.stopPropagation();
  const changed = style.dx || style.dy || style.size !== 100 || style.color || style.bold || style.align;
  const btn = (label: string, icon: Parameters<typeof Icon>[0]['icon'], run: () => void, on = false, disabled = false) => (
    <button
      type="button"
      className={'sl-tool' + (on ? ' is-on' : '')}
      title={label}
      aria-label={label}
      aria-pressed={on || undefined}
      disabled={disabled}
      onPointerDown={stop}
      onClick={(ev) => {
        ev.stopPropagation();
        run();
      }}
    >
      <Icon icon={icon} size={16} />
    </button>
  );
  return (
    <div className="sl-part-tools" style={{ left, top }} role="toolbar" aria-label={entries ? 'Alle Einträge gestalten' : 'Teil der Folie gestalten'} onPointerDown={stop}>
      {text && (
        <button
          type="button"
          className="sl-tool is-text"
          aria-label="Text ändern"
          title="Text ändern"
          onPointerDown={stop}
          onClick={(ev) => {
            ev.stopPropagation();
            text();
          }}
        >
          <Icon icon={Type} size={15} />
          {!compact && 'Text ändern'}
        </button>
      )}
      {onStyle && (
        <>
          {btn(entries ? 'Alle Einträge kleiner' : 'Kleiner', Minus, () => onStyle({ size: stepSize(style.size, false) }, 'size'), false, style.size <= SIZE_MIN)}
          {!compact && (
            <span className="sl-tool-size" aria-live="polite">
              {style.size} %
            </span>
          )}
          {btn(entries ? 'Alle Einträge größer' : 'Größer', Plus, () => onStyle({ size: stepSize(style.size, true) }, 'size'), false, style.size >= SIZE_MAX)}
          {btn('Fett', Bold, () => onStyle({ bold: !style.bold }), style.bold)}
          {changed ? btn('Wie im Layout', RotateCcw, () => onStyle(null)) : null}
        </>
      )}
      {onRemove && btn('Entfernen', Trash2, onRemove)}
    </div>
  );
}
