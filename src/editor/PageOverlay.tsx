// What the editor lays over a sheet and never prints: the frame of the chosen block with its handles and bar, and
// the places to insert a block. It stands outside the scaled page, so it is not cut off and keeps its size at every zoom.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { ChevronDown, ChevronUp, ClipboardCopy, Copy, ListChecks, Plus, Send, Split, Trash2 } from 'lucide-react';
import { Icon } from '../icons';
import { BLOCK_TYPES, SPAN_OPTIONS } from '../model/blockTypes';
import { canMoveBy, findBlock, getBlock } from '../model/ops';
import { num } from '../model/text';
import type { Block, Doc, Page, Selection } from '../model/types';
import type { SheetHead } from '../sheet/lang';
import type { EditorActions } from './api';
import { EmptyPage } from './EmptyPage';
import { gapAt, gapsOf, spanFor, type BlockBox, type Gap } from './layout';

/** Free room beside the text (margin of the sheet and desk) that the bar of a block needs: right behind the handle,
 *  left behind the plus. */
const ROOM_RIGHT = 72;
const ROOM_LEFT = 84;

interface Measured {
  boxes: BlockBox[];
  /** The area for blocks on the page. */
  body: { left: number; top: number; width: number; height: number };
  /** Where the bar has room beside the text. */
  right: boolean;
  left: boolean;
}

function measure(body: HTMLElement, zoom: number): Measured {
  const z = (n: number) => Math.round(n * zoom * 10) / 10;
  const boxes = Array.from(body.querySelectorAll<HTMLElement>(':scope > [data-block-id]')).map((el, i) => ({
    id: el.dataset.blockId!,
    i,
    left: z(body.offsetLeft + el.offsetLeft),
    top: z(body.offsetTop + el.offsetTop),
    width: z(el.offsetWidth),
    height: z(el.offsetHeight),
  }));
  const desk = body.closest<HTMLElement>('.canvas');
  // From the start of the desk, so scrolling sideways does not change it.
  const start = desk ? desk.getBoundingClientRect().left - desk.scrollLeft : 0;
  const r = body.getBoundingClientRect();
  return { boxes, body: { left: z(body.offsetLeft), top: z(body.offsetTop), width: z(body.offsetWidth), height: z(body.offsetHeight) }, right: !!desk && desk.scrollWidth - (r.right - start) >= ROOM_RIGHT, left: r.left - start >= ROOM_LEFT };
}

/** The measured places of a page, up to date after every change of it (also when a picture or font arrives late). */
function useMeasured(bodyRef: RefObject<HTMLElement | null>, zoom: number): Measured | null {
  const [m, setM] = useState<Measured | null>(null);
  const seen = useRef('');
  const check = useCallback(() => {
    if (!bodyRef.current) return;
    const next = measure(bodyRef.current, zoom);
    const key = JSON.stringify(next);
    if (key === seen.current) return;
    seen.current = key;
    setM(next);
  }, [bodyRef, zoom]);
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    check();
    const ro = new ResizeObserver(check);
    for (const child of Array.from(body.children)) ro.observe(child);
    const desk = body.closest('.canvas');
    if (desk) ro.observe(desk);
    return () => ro.disconnect();
  });
  return m;
}

/** The place between two blocks under the mouse (its index); null when it is elsewhere. */
function useNear(bodyRef: RefObject<HTMLElement | null>, m: Measured | null): number | null {
  const [near, setNear] = useState<number | null>(null);
  const gaps = useRef<Gap[]>([]);
  // The end of the page has its own line below.
  gaps.current = m ? gapsOf(m.boxes).slice(0, -1) : [];
  useEffect(() => {
    const page = bodyRef.current?.closest('.page-scale');
    if (!page) return;
    const move = (e: Event) => {
      const { clientY, pointerType, buttons } = e as PointerEvent;
      if (pointerType !== 'mouse' || buttons) return setNear(null);
      setNear(gapAt(gaps.current, clientY - page.getBoundingClientRect().top, 9)?.i ?? null);
    };
    const leave = () => setNear(null);
    page.addEventListener('pointermove', move);
    page.addEventListener('pointerleave', leave);
    return () => {
      page.removeEventListener('pointermove', move);
      page.removeEventListener('pointerleave', leave);
    };
  }, [bodyRef]);
  return near;
}

interface PageOverlayProps {
  act: EditorActions;
  head: SheetHead;
  page: Page;
  p: number;
  zoom: number;
  /** What is chosen on this page. */
  sel: Selection;
  /** The whole document, on the page whose block is the only one chosen (for its bar). */
  doc: Doc | null;
  compact: boolean;
  picking: boolean;
  /** Something is being pulled or dragged. */
  shaping: boolean;
  dropping: boolean;
  /** A text of this page is open for writing. */
  writing: boolean;
  /** The insert menu is open for the place before this block. */
  inserting: number | null;
  bodyRef: RefObject<HTMLElement | null>;
  /** Whether the bar of a block stands beside the sheet (else the block carries it, see Canvas). */
  onBeside(beside: boolean): void;
}

export function PageOverlay({ act, head, page, p, zoom, sel, doc, compact, picking, shaping, dropping, writing, inserting, bodyRef, onBeside }: PageOverlayProps) {
  const m = useMeasured(bodyRef, zoom);
  const hover = useNear(bodyRef, m);
  // Where the panel lies over the right of the desk (tablet), the bar goes to the left.
  const side = m ? (compact ? (m.left ? 'left' : m.right ? 'right' : null) : m.right ? 'right' : m.left ? 'left' : null) : null;
  const beside = side !== null;
  useLayoutEffect(() => onBeside(beside), [beside]); // eslint-disable-line react-hooks/exhaustive-deps -- only its value counts
  if (!m) return null;
  if (!page.blocks.length) return <EmptyPage act={act} head={head} page={page} p={p} body={m.body} />;
  // The page has just been filled: its places are measured in a moment.
  if (!m.boxes.length) return null;

  const chosen = sel?.kind === 'block' && !picking ? sel.id : null;
  const single = m.boxes.find((b) => b.id === chosen);
  const block = single && page.blocks.find((b) => b.id === single.id);

  const ids = sel?.kind === 'block' ? [sel.id] : sel?.kind === 'blocks' ? sel.ids : [];
  const gaps = gapsOf(m.boxes);
  const last = gaps[gaps.length - 1];
  const open = inserting === null ? undefined : gaps.find((g) => g.i === inserting);
  const quiet = shaping || picking || dropping;
  const near = open || quiet || hover === null ? undefined : gaps.find((g) => g.i === hover);
  const room = m.body.top + m.body.height - last.y;
  // On a touch screen nothing hovers: the chosen block shows the place after it.
  const after = !near && !open && !quiet && !writing && single ? gaps.find((g) => g.i > single.i) : undefined;
  return (
    <div className="po" data-noprint="1">
      {m.boxes.map(
        (b) => ids.includes(b.id) && <div key={b.id} className="po-frame" style={{ transform: `translate(${b.left - 6}px, ${b.top - 6}px)`, width: b.width + 12, height: b.height + 12 }} />,
      )}
      {[open, near].map((g) => g && <InsertLine key={'line' + g.i} gap={g} body={m.body} p={p} act={act} open={g === open} />)}
      {after && after !== last && <InsertLine gap={after} body={m.body} p={p} act={act} quiet />}
      {room >= 44 && !quiet && (
        <button type="button" className={'po-end' + (open === last ? ' is-open' : '')} style={{ left: m.body.left, top: last.y + 4, width: m.body.width }} onClick={openAt(act, p, last.i)}>
          <Icon icon={Plus} size={16} />
          Baustein einfügen
          <kbd>/</kbd>
        </button>
      )}
      {single && block && !writing && <Handles key={block.id} act={act} block={block} box={single} body={m.body} zoom={zoom} />}
      {single && side && doc && !shaping && <BlockBar act={act} doc={doc} id={single.id} side style={{ left: side === 'left' ? m.body.left - 80 : m.body.left + m.body.width + 20, top: Math.max(0, single.top - 6) }} />}
    </div>
  );
}

const openAt = (act: EditorActions, p: number, i: number) => (e: MouseEvent<HTMLElement>) => {
  e.stopPropagation();
  act.openInsert({ p, i }, e.currentTarget.getBoundingClientRect());
};

/** A place between two blocks: a line over the page's width and a plus in its margin. */
function InsertLine({ act, gap, body, p, open, quiet }: { act: EditorActions; gap: Gap; body: Measured['body']; p: number; open?: boolean; quiet?: boolean }) {
  return (
    <div className={'po-gap' + (open ? ' is-open' : '') + (quiet ? ' is-quiet' : '')} style={{ left: body.left - 30, top: gap.y - 12, width: body.width + 30 }}>
      <button type="button" title="Baustein hier einfügen (/)" aria-label="Baustein hier einfügen" onClick={openAt(act, p, gap.i)}>
        <Icon icon={Plus} size={16} />
      </button>
    </div>
  );
}

// — Handles —

interface Growing {
  key: 'lines' | 'height';
  /** Pixels of the page for one step. */
  unit: number;
  step: number;
  min: number;
  max: number;
  value: number;
  text(v: number): string;
}

/** The writing lines or the height of a block, if its lower edge can be pulled. */
function growing(b: Block): Growing | null {
  for (const key of ['lines', 'height'] as const) {
    const f = BLOCK_TYPES[b.type].fields.find((x) => x.key === key);
    if (f?.kind !== 'number') continue;
    const lines = key === 'lines';
    // A writing frame has its lines under every sentence starter: the panel is clearer there.
    if (b.type === 'writing') return null;
    return {
      key,
      unit: lines ? 28 : 1,
      step: lines ? 1 : 10,
      min: f.min,
      max: f.max,
      value: num(b.props[key], f.min),
      text: lines ? (v) => (v === 1 ? '1 Zeile' : `${v} Zeilen`) : (v) => `${(v / 37.8).toFixed(1).replace('.', ',')} cm hoch`,
    };
  }
  return null;
}

/** Pull the right edge for the width, the lower one for lines or height; the sheet follows, and it is one step to undo. */
function Handles({ act, block, box, body, zoom }: { act: EditorActions; block: Block; box: BlockBox; body: Measured['body']; zoom: number }) {
  const grow = growing(block);
  const [label, setLabel] = useState<string | null>(null);
  /** Where a pull began, and what it last asked for (`at`; the block as drawn may still be a step behind). */
  const start = useRef<{ x: number; y: number; width: number; value: number; at: number; pulled: boolean } | null>(null);

  const cancel = useRef(() => {});
  cancel.current = () => {
    if (!start.current) return;
    start.current = null;
    setLabel(null);
    act.shape(null);
  };
  useEffect(() => {
    // Esc puts the block back as it was.
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !start.current) return;
      e.stopPropagation();
      cancel.current();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);

  /** Whether a pull has come to another value than the last one it asked for. */
  const changes = (s: NonNullable<typeof start.current>, to: number) => {
    if (to === s.at) return false;
    s.at = to;
    s.pulled = true;
    return true;
  };

  const pull = (what: 'width' | 'grow') => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = { x: e.clientX, y: e.clientY, width: box.width, value: grow?.value ?? 0, at: what === 'width' ? block.span : (grow?.value ?? 0), pulled: false };
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const s = start.current;
      if (!s) return;
      if (what === 'width') {
        const span = spanFor((s.width + e.clientX - s.x) / body.width);
        setLabel(SPAN_OPTIONS.find((o) => o.v === span)!.l);
        if (changes(s, span)) act.shape({ id: block.id, patch: { span } });
      } else if (grow) {
        const to = s.value + (e.clientY - s.y) / zoom / grow.unit;
        const v = Math.min(grow.max, Math.max(grow.min, Math.round(to / grow.step) * grow.step));
        setLabel(grow.text(v));
        if (changes(s, v)) act.shape({ id: block.id, patch: { props: { [grow.key]: v } } });
      }
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      e.stopPropagation();
      const pulled = start.current?.pulled;
      start.current = null;
      setLabel(null);
      act.shape(null, pulled);
    },
    onPointerCancel: () => cancel.current(),
    onClick: (e: MouseEvent) => e.stopPropagation(),
  });

  return (
    <>
      <span className="po-handle is-width" title="Breite ziehen" style={{ left: box.left + box.width + 6, top: box.top + box.height / 2 }} {...pull('width')} />
      {grow && <span className="po-handle is-grow" title={grow.key === 'lines' ? 'Zeilen ziehen' : 'Höhe ziehen'} style={{ left: box.left + box.width / 2, top: box.top + box.height + 6 }} {...pull('grow')} />}
      {label && (
        <span className="po-label" role="status" style={{ left: box.left + box.width / 2, top: box.top + box.height + 18 }}>
          {label}
        </span>
      )}
    </>
  );
}

// — The bar of the chosen block —

export function BlockBar({ act, doc, id, side, below, style }: { act: EditorActions; doc: Doc; id: string; side?: boolean; below?: boolean; style?: React.CSSProperties }) {
  const stop = (fn: () => void) => (e: MouseEvent) => {
    e.stopPropagation();
    fn();
  };
  const block = getBlock(doc, id);
  const loc = findBlock(doc, id);
  const makes = block ? act.makes(block).length > 0 : false;
  return (
    <div
      className={'ed-toolbar' + (side ? ' is-side' : below ? ' is-below' : '')}
      role="toolbar"
      aria-label="Baustein"
      aria-orientation={side ? 'vertical' : 'horizontal'}
      data-noprint="1"
      style={style}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <button type="button" title="Nach oben (⌥↑)" aria-label="Nach oben" disabled={!canMoveBy(doc, id, -1)} onClick={stop(() => act.moveBlock(id, -1))}>
        <Icon icon={ChevronUp} />
      </button>
      <button type="button" title="Nach unten (⌥↓)" aria-label="Nach unten" disabled={!canMoveBy(doc, id, 1)} onClick={stop(() => act.moveBlock(id, 1))}>
        <Icon icon={ChevronDown} />
      </button>
      <button type="button" title="Duplizieren (⌘D)" aria-label="Duplizieren" onClick={stop(() => act.duplicateBlock(id))}>
        <Icon icon={Copy} />
      </button>
      <button type="button" title="In die Ablage (⌘C), zum Einfügen hier oder in einer anderen Stunde" aria-label="In die Ablage" onClick={stop(() => act.toAblage([id]))}>
        <Icon icon={ClipboardCopy} />
      </button>
      <button type="button" title="Mehrere auswählen (⌘-Klick, ⇧-Klick)" aria-label="Mehrere auswählen" onClick={stop(() => act.startPicking(id))}>
        <Icon icon={ListChecks} />
      </button>
      {makes && loc && (
        <button
          type="button"
          title="Daraus machen: Übungen aus diesem Baustein"
          aria-label="Daraus machen"
          aria-haspopup="dialog"
          onClick={(e) => {
            e.stopPropagation();
            act.openInsert({ p: loc.p, i: loc.i + 1 }, e.currentTarget.getBoundingClientRect());
          }}
        >
          <Icon icon={Split} />
        </button>
      )}
      {act.share && (
        <button type="button" title="Digital austeilen (Link und QR-Code)" aria-label="Digital austeilen" onClick={stop(() => act.share!([id]))}>
          <Icon icon={Send} />
        </button>
      )}
      <button type="button" className="is-danger" title="Löschen (Entf)" aria-label="Löschen" onClick={stop(() => act.deleteBlock(id))}>
        <Icon icon={Trash2} />
      </button>
    </div>
  );
}
