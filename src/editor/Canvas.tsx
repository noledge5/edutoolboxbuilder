import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type RefObject } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { FilePlus2, Plus } from 'lucide-react';
import { Icon } from '../icons';
import { pageLabel, sheetNumbers, splitsToBack } from '../model/ops';
import type { Block, DragItem, Page, Selection } from '../model/types';
import { BlockContent } from '../sheet/BlockContent';
import { PAGE_H, PAGE_W, SheetPage, taskNumbers, taskStart } from '../sheet/SheetPage';
import { SheetModeContext } from '../sheet/sheetMode';
import type { EditorApi } from './api';
import { firstCutBlock, overflows } from './fit';
import { BlockBar, PageOverlay } from './PageOverlay';
import { caretAt } from './target';
import { useGlide } from './useGlide';

interface CanvasProps {
  ref: RefObject<HTMLElement | null>;
  api: EditorApi;
  zoom: number;
  draggingId: string | null;
  onBackgroundClick(): void;
}

export function Canvas({ ref, api, zoom, draggingId, onBackgroundClick }: CanvasProps) {
  const mode = useContext(SheetModeContext);
  useGlide(ref, api.doc, !api.editing || api.writing);
  return (
    <main className="canvas" ref={ref} onClick={onBackgroundClick}>
      <div className="pages">
        {api.doc.pages.map((page, p) =>
          // Teacher pages are not part of the student sheets.
          !api.editing && mode.solutions === 'hidden' && page.type === 'lehrkraft' ? null : <PageFrame key={p} api={api} page={page} p={p} zoom={zoom} draggingId={draggingId} />,
        )}
        {api.editing && (
          <button
            type="button"
            className="btn btn-secondary ui-btn add-page"
            data-noprint="1"
            onClick={(e) => {
              e.stopPropagation();
              api.addPage();
            }}
          >
            <Icon icon={Plus} />
            Seite hinzufügen
          </button>
        )}
      </div>
    </main>
  );
}

interface PageFrameProps {
  api: EditorApi;
  page: Page;
  p: number;
  zoom: number;
  draggingId: string | null;
}

/** Opens the text under a click for writing, with the cursor where the click was, or ticks the circle there; false when there is neither. */
function writeHere(api: EditorApi, e: MouseEvent, s: Selection): boolean {
  const circle = (e.target as Element).closest<HTMLElement>('[data-tick]');
  if (circle) {
    api.tick(circle.dataset.tick!, circle.dataset.answer);
    return true;
  }
  const el = (e.target as Element).closest<HTMLElement>('[data-edit]');
  if (!el) return false;
  api.startEdit(el.dataset.edit!, s, caretAt(el, e.clientX, e.clientY) ?? 'end');
  return true;
}

function PageFrame({ api, page, p, zoom, draggingId }: PageFrameProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [beside, setBeside] = useState(false);

  // "Seite ist voll": compare the body's content height with its box after every change,
  // and whenever a block resizes (images and fonts load late).
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const check = () => setOverflow(overflows(body));
    check();
    const ro = new ResizeObserver(check);
    for (const child of Array.from(body.children)) ro.observe(child);
    document.fonts?.ready.then(check);
    return () => ro.disconnect();
  });

  // While choosing several blocks, taps beside them change nothing.
  const selectPage = (e: MouseEvent) => {
    e.stopPropagation();
    if (api.editing && !api.picking) api.select({ kind: 'page', p });
  };
  const headerSelected = api.editing && api.sel?.kind === 'page' && api.sel.p === p;
  // Header band: a click on the title or kicker of the selected page edits it right there.
  const onHeaderClick = (e: MouseEvent) => {
    e.stopPropagation();
    if (!api.editing || api.picking) return;
    if (!((headerSelected || e.detail > 1) && writeHere(api, e, { kind: 'page', p }))) api.select({ kind: 'page', p });
  };
  const moveOverflow = () => {
    const i = bodyRef.current ? firstCutBlock(bodyRef.current) : null;
    if (i === null) window.alert('Der erste Baustein ist allein schon zu hoch für die Seite. Verkleinere ihn im Panel (Höhe, Zeilen oder Text).');
    else api.splitPage(p, i);
  };
  const nums = taskNumbers(page, taskStart(api.doc.pages, p));
  const drop = api.drop;

  return (
    <div className="page-frame">
      <div className="page-label" data-noprint="1">
        <span>{pageLabel(api.doc, p)}</span>
        {overflow && <span className="page-warn">Seite ist zu voll: unten wird abgeschnitten</span>}
        {overflow && api.editing && (
          <button type="button" className="page-warn-btn" onClick={moveOverflow}>
            <Icon icon={FilePlus2} size={14} />
            {splitsToBack(api.doc, p) ? 'Rest auf die Rückseite' : 'Rest auf ein neues Blatt'}
          </button>
        )}
      </div>
      <div className="page-scale" style={{ width: PAGE_W * zoom, height: PAGE_H * zoom }}>
        <SheetPage
          doc={api.doc}
          page={page}
          index={p}
          number={sheetNumbers(api.doc)[p]}
          editing={api.editing}
          headerSelected={headerSelected}
          onHeaderClick={onHeaderClick}
          onBodyClick={selectPage}
          bodyRef={bodyRef}
          dropEnd={!!drop && drop.p === p && drop.pos === 'end'}
          style={{ transform: `scale(${zoom})`, '--zoom': zoom } as CSSProperties}
        >
          {page.blocks.map((b, i) => (
            <BlockFrame key={b.id} api={api} block={b} p={p} i={i} taskNum={nums[i]} dragging={draggingId === b.id} ownBar={!beside} />
          ))}
        </SheetPage>
        {api.editing && <PageOverlay api={api} page={page} p={p} zoom={zoom} bodyRef={bodyRef} onBeside={setBeside} />}
      </div>
    </div>
  );
}

interface BlockFrameProps {
  api: EditorApi;
  block: Block;
  p: number;
  i: number;
  taskNum: number | null;
  dragging: boolean;
  /** No room beside the sheet: the block carries its bar itself. */
  ownBar: boolean;
}

function BlockFrame({ api, block, p, i, taskNum, dragging, ownBar }: BlockFrameProps) {
  const { editing, drop } = api;
  const sel = api.sel;
  /** The only selected block: it has the toolbar, and a second click edits its text. */
  const selected = editing && sel?.kind === 'block' && sel.id === block.id;
  const inSelection = selected || (editing && sel?.kind === 'blocks' && sel.ids.includes(block.id));
  const data: DragItem = { kind: 'move', id: block.id };
  const { setNodeRef, listeners, attributes } = useDraggable({ id: 'block:' + block.id, data, disabled: !editing });
  const el = useRef<HTMLDivElement | null>(null);
  const [toolbarBelow, setToolbarBelow] = useState(false);

  // The toolbar sits above the block; blocks at the top of the page body would clip it, so it goes below.
  useLayoutEffect(() => {
    if (selected && el.current) setToolbarBelow(el.current.offsetTop < 46);
  }, [selected, i, block.span]);

  // A block selected by inserting it (toolbox click, drop, duplicate) may be off-screen.
  useEffect(() => {
    if (selected) el.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected]);

  const here = !!drop && drop.p === p && drop.i === i && drop.pos !== 'end';
  const partial = block.span < 12;
  const bar = here ? (partial ? (drop.pos === 'before' ? 'is-left' : 'is-right') : drop.pos === 'before' ? 'is-top' : 'is-bottom') : null;

  return (
    <div
      ref={(node) => {
        el.current = node;
        setNodeRef(node);
      }}
      className={'ed-block' + (inSelection ? ' is-selected' : '') + (dragging ? ' is-dragging' : '')}
      style={{ gridColumn: `span ${block.span}` }}
      data-block-id={block.id}
      {...(editing ? { ...attributes, ...listeners } : {})}
      onClick={(e) => {
        e.stopPropagation();
        // The click a "Bild wählen" button passes on to its hidden file field is not a click on the block.
        if (!editing || (e.target as Element).matches('input[type=file]')) return;
        // Several blocks: ⌘-click (or a tap while choosing) adds or removes one, ⇧-click selects a range.
        if (api.picking || e.metaKey || e.ctrlKey || e.shiftKey) {
          api.pickBlock(block.id, e.shiftKey && !api.picking);
          return;
        }
        // A second click (or tap) on a text of the selected block edits it right on the page.
        const own: Selection = { kind: 'block', id: block.id };
        if (!((selected || e.detail > 1) && writeHere(api, e, own))) api.select(own);
      }}
      onKeyDown={(e) => {
        if (editing && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          api.select({ kind: 'block', id: block.id });
        }
      }}
    >
      {bar && <div className={'ed-bar ' + bar} />}
      <BlockContent
        block={block}
        taskNum={taskNum}
        editing={editing}
        onImageFile={block.type === 'image' || block.type === 'hook' || block.type === 'profile' ? (f) => api.setImage(block.id, f) : undefined}
        onPicFile={block.type === 'picvocab' || block.type === 'vocab' ? (i, f) => api.setPic(block.id, i, f) : undefined}
      />
      {selected && ownBar && !api.picking && <BlockBar api={api} id={block.id} below={toolbarBelow} />}
    </div>
  );
}
