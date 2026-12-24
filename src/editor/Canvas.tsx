// The desk with the pages. Every key and every click changes the state of the editor, so a page and a block only get
// what concerns them (`memo`): the one written in is drawn again, the others stay as they are.
import { memo, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type RefObject } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { FilePlus2, Plus } from 'lucide-react';
import { Icon } from '../icons';
import { pageLabel, sheetNumbers, splitsToBack } from '../model/ops';
import type { Block, Doc, DragItem, DropTarget, Page, Selection } from '../model/types';
import { BlockContent } from '../sheet/BlockContent';
import { InlineEditContext, type InlineEdit } from '../sheet/inlineEdit';
import { SheetPagesContext, type SheetHead } from '../sheet/lang';
import { frontPage, PAGE_H, PAGE_W, Sheet, taskNumbers, taskStart } from '../sheet/SheetPage';
import { SheetModeContext } from '../sheet/sheetMode';
import { useHeadOf } from '../sheet/SheetProvider';
import type { EditorActions, EditorState } from './api';
import { firstCutBlock, overflows } from './fit';
import { Glide } from './Glide';
import { BlockBar, PageOverlay } from './PageOverlay';
import { caretAt, readTarget } from './target';

interface CanvasProps {
  ref: RefObject<HTMLElement | null>;
  state: EditorState;
  act: EditorActions;
  /** The text open for writing (`edit`), and what every other text of the sheet gets (`idle`). */
  edit: InlineEdit;
  idle: InlineEdit;
  zoom: number;
  draggingId: string | null;
  onBackgroundClick(): void;
}

/** The part of the selection that lies on a page. */
function selectionOn(page: Page, p: number, sel: Selection): Selection {
  if (sel?.kind === 'page') return sel.p === p ? sel : null;
  if (sel?.kind === 'block') return page.blocks.some((b) => b.id === sel.id) ? sel : null;
  return sel && page.blocks.some((b) => sel.ids.includes(b.id)) ? sel : null;
}

export function Canvas({ ref, state, act, edit, idle, zoom, draggingId, onBackgroundClick }: CanvasProps) {
  const { doc, editing, drop, inserting } = state;
  const mode = useContext(SheetModeContext);
  const head = useHeadOf(doc);
  const numbers = sheetNumbers(doc);
  const open = edit.target ? readTarget(edit.target) : null;
  return (
    <main className="canvas" ref={ref} onClick={onBackgroundClick}>
      <Glide desk={ref} order={doc.pages.map((pg) => pg.blocks.map((b) => b.id + b.span).join()).join('|')} quiet={!editing || state.writing}>
        <SheetPagesContext value={doc.pages}>
          <div className="pages">
            {doc.pages.map((page, p) => {
              // Teacher pages are not part of the student sheets.
              if (!editing && mode.solutions === 'hidden' && page.type === 'lehrkraft') return null;
              const sel = editing ? selectionOn(page, p, state.sel) : null;
              return (
                <PageFrame
                  key={p}
                  act={act}
                  head={head}
                  page={page}
                  front={frontPage(doc.pages, p)}
                  p={p}
                  number={numbers[p]}
                  label={pageLabel(doc, p)}
                  toBack={splitsToBack(doc, p)}
                  start={taskStart(doc.pages, p)}
                  zoom={zoom}
                  sel={sel}
                  doc={sel?.kind === 'block' ? doc : null}
                  drop={drop?.p === p ? drop : null}
                  dragging={draggingId && page.blocks.some((b) => b.id === draggingId) ? draggingId : null}
                  edit={!editing ? null : open && (open.id === null ? open.p === p : page.blocks.some((b) => b.id === open.id)) ? edit : idle}
                  idle={editing ? idle : null}
                  editing={editing}
                  compact={state.compact}
                  picking={state.picking}
                  shaping={state.shaping}
                  dropping={!!drop}
                  inserting={inserting?.p === p ? inserting.i : null}
                />
              );
            })}
            {editing && (
              <button
                type="button"
                className="btn btn-secondary ui-btn add-page"
                data-noprint="1"
                onClick={(e) => {
                  e.stopPropagation();
                  act.addPage();
                }}
              >
                <Icon icon={Plus} />
                Seite hinzufügen
              </button>
            )}
          </div>
        </SheetPagesContext>
      </Glide>
    </main>
  );
}

interface PageFrameProps {
  act: EditorActions;
  head: SheetHead;
  page: Page;
  front: Page | null;
  p: number;
  number: number | null;
  label: string;
  /** A split of this page would go on its back. */
  toBack: boolean;
  /** The tasks before this page on the same sheet. */
  start: number;
  zoom: number;
  /** What is chosen on this page. */
  sel: Selection;
  /** The whole document, on the page whose block is the only one chosen (its bar moves it to other pages). */
  doc: Doc | null;
  drop: DropTarget | null;
  /** The block of this page being dragged. */
  dragging: string | null;
  edit: InlineEdit | null;
  idle: InlineEdit | null;
  editing: boolean;
  compact: boolean;
  picking: boolean;
  shaping: boolean;
  /** Something is being dragged over some page. */
  dropping: boolean;
  inserting: number | null;
}

/** Opens the text under a click for writing, with the cursor where the click was, or ticks the circle there; false when there is neither. */
function writeHere(act: EditorActions, e: MouseEvent, s: Selection): boolean {
  const circle = (e.target as Element).closest<HTMLElement>('[data-tick]');
  if (circle) {
    act.tick(circle.dataset.tick!, circle.dataset.answer);
    return true;
  }
  const el = (e.target as Element).closest<HTMLElement>('[data-edit]');
  if (!el) return false;
  act.startEdit(el.dataset.edit!, s, caretAt(el, e.clientX, e.clientY) ?? 'end');
  return true;
}

const PageFrame = memo(function PageFrame(props: PageFrameProps) {
  const { act, head, page, front, p, number, label, toBack, start, zoom, sel, doc, drop, dragging, edit, idle, editing, compact, picking, shaping, dropping, inserting } = props;
  const bodyRef = useRef<HTMLDivElement>(null);
  const mode = useContext(SheetModeContext);
  const [overflow, setOverflow] = useState(false);
  const [beside, setBeside] = useState(false);

  // "Seite ist voll": compare the body's content height with its box after every change of the page,
  // and whenever a block resizes (images and fonts load late, a block sums up other pages).
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const check = () => setOverflow(overflows(body));
    check();
    const ro = new ResizeObserver(check);
    for (const child of [body, ...Array.from(body.children)]) ro.observe(child);
    document.fonts?.ready.then(check);
    return () => ro.disconnect();
  }, [page, head, front, mode, editing]);

  // While choosing several blocks, taps beside them change nothing.
  const selectPage = (e: MouseEvent) => {
    e.stopPropagation();
    if (editing && !picking) act.select({ kind: 'page', p });
  };
  const headerSelected = sel?.kind === 'page';
  // Header band: a click on the title or kicker of the selected page edits it right there.
  const onHeaderClick = (e: MouseEvent) => {
    e.stopPropagation();
    if (!editing || picking) return;
    if (!((headerSelected || e.detail > 1) && writeHere(act, e, { kind: 'page', p }))) act.select({ kind: 'page', p });
  };
  const moveOverflow = () => {
    const i = bodyRef.current ? firstCutBlock(bodyRef.current) : null;
    if (i === null) window.alert('Der erste Baustein ist allein schon zu hoch für die Seite. Verkleinere ihn im Panel (Höhe, Zeilen oder Text).');
    else act.splitPage(p, i);
  };
  const nums = taskNumbers(page, start);
  const written = edit?.target ? readTarget(edit.target)?.id : undefined;

  return (
    <div className="page-frame">
      <div className="page-label" data-noprint="1">
        <span>{label}</span>
        {overflow && <span className="page-warn">Seite ist zu voll: unten wird abgeschnitten</span>}
        {overflow && editing && (
          <button type="button" className="page-warn-btn" onClick={moveOverflow}>
            <Icon icon={FilePlus2} size={14} />
            {toBack ? 'Rest auf die Rückseite' : 'Rest auf ein neues Blatt'}
          </button>
        )}
      </div>
      <div className="page-scale" style={{ width: PAGE_W * zoom, height: PAGE_H * zoom }}>
        <InlineEditContext value={written === null ? edit : idle}>
          <Sheet
            head={head}
            page={page}
            front={front}
            index={p}
            number={number}
            editing={editing}
            headerSelected={headerSelected}
            onHeaderClick={onHeaderClick}
            onBodyClick={selectPage}
            bodyRef={bodyRef}
            dropEnd={drop?.pos === 'end'}
            style={{ transform: `scale(${zoom})`, '--zoom': zoom } as CSSProperties}
          >
            {page.blocks.map((b, i) => {
              const only = sel?.kind === 'block' && sel.id === b.id;
              return (
                <BlockFrame
                  key={b.id}
                  act={act}
                  block={b}
                  i={i}
                  taskNum={nums[i]}
                  editing={editing}
                  picking={picking}
                  only={only}
                  chosen={only || (sel?.kind === 'blocks' && sel.ids.includes(b.id))}
                  dragging={dragging === b.id}
                  drop={drop && drop.i === i && drop.pos !== 'end' ? drop.pos : null}
                  edit={written === b.id ? edit : idle}
                  // No room beside the sheet: the block carries its bar itself.
                  barDoc={only && !beside && !picking ? doc : null}
                />
              );
            })}
          </Sheet>
        </InlineEditContext>
        {editing && (
          <PageOverlay
            act={act}
            head={head}
            page={page}
            p={p}
            zoom={zoom}
            sel={sel}
            doc={doc}
            compact={compact}
            picking={picking}
            shaping={shaping}
            dropping={dropping}
            writing={written !== undefined}
            inserting={inserting}
            bodyRef={bodyRef}
            onBeside={setBeside}
          />
        )}
      </div>
    </div>
  );
});

interface BlockFrameProps {
  act: EditorActions;
  block: Block;
  i: number;
  taskNum: number | null;
  editing: boolean;
  picking: boolean;
  /** The only selected block: it has the toolbar, and a second click edits its text. */
  only: boolean;
  chosen: boolean;
  dragging: boolean;
  /** What is being dragged lands before or after this block. */
  drop: 'before' | 'after' | null;
  edit: InlineEdit | null;
  /** The document, when the block carries its bar itself. */
  barDoc: Doc | null;
}

const BlockFrame = memo(function BlockFrame({ act, block, i, taskNum, editing, picking, only, chosen, dragging, drop, edit, barDoc }: BlockFrameProps) {
  const { id, type } = block;
  const data: DragItem = { kind: 'move', id };
  const { setNodeRef, listeners, attributes } = useDraggable({ id: 'block:' + id, data, disabled: !editing });
  const el = useRef<HTMLDivElement | null>(null);
  const [toolbarBelow, setToolbarBelow] = useState(false);

  // The toolbar sits above the block; blocks at the top of the page body would clip it, so it goes below.
  useLayoutEffect(() => {
    if (only && el.current) setToolbarBelow(el.current.offsetTop < 46);
  }, [only, i, block.span]);

  // A block selected by inserting it (toolbox click, drop, duplicate) may be off-screen.
  useEffect(() => {
    if (only) el.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [only]);

  const files = useMemo(
    () => ({
      image: type === 'image' || type === 'hook' || type === 'profile' ? (f: File) => act.setImage(id, f) : undefined,
      pic: type === 'picvocab' || type === 'vocab' ? (k: number, f: File) => act.setPic(id, k, f) : undefined,
    }),
    [act, id, type],
  );
  const partial = block.span < 12;
  const bar = drop && (partial ? (drop === 'before' ? 'is-left' : 'is-right') : drop === 'before' ? 'is-top' : 'is-bottom');

  return (
    <div
      ref={(node) => {
        el.current = node;
        setNodeRef(node);
      }}
      className={'ed-block' + (chosen ? ' is-selected' : '') + (dragging ? ' is-dragging' : '')}
      style={{ gridColumn: `span ${block.span}` }}
      data-block-id={id}
      {...(editing ? { ...attributes, ...listeners } : {})}
      onClick={(e) => {
        e.stopPropagation();
        // The click a "Bild wählen" button passes on to its hidden file field is not a click on the block.
        if (!editing || (e.target as Element).matches('input[type=file]')) return;
        // Several blocks: ⌘-click (or a tap while choosing) adds or removes one, ⇧-click selects a range.
        if (picking || e.metaKey || e.ctrlKey || e.shiftKey) {
          act.pickBlock(id, e.shiftKey && !picking);
          return;
        }
        // A second click (or tap) on a text of the selected block edits it right on the page.
        const own: Selection = { kind: 'block', id };
        if (!((only || e.detail > 1) && writeHere(act, e, own))) act.select(own);
      }}
      onKeyDown={(e) => {
        if (editing && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          act.select({ kind: 'block', id });
        }
      }}
    >
      {bar && <div className={'ed-bar ' + bar} />}
      <InlineEditContext value={edit}>
        <BlockContent block={block} taskNum={taskNum} editing={editing} onImageFile={files.image} onPicFile={files.pic} />
      </InlineEditContext>
      {barDoc && <BlockBar act={act} doc={barDoc} id={id} below={toolbarBelow} />}
    </div>
  );
});
