// The pages as small pictures above the bar of the desk: a press jumps to one, pulling a sheet puts it elsewhere (its
// back comes along), and below the chosen one stand moving, copying and deleting.
import { memo, useDeferredValue, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from 'lucide-react';
import { Icon } from '../icons';
import { findBlock, pageLabel, sheetRanges } from '../model/ops';
import { PagePreview } from '../sheet/PagePreview';
import type { Doc, Selection } from '../model/types';
import type { EditorActions } from './api';

const SCALE = 0.13;

interface PageStripProps {
  act: EditorActions;
  doc: Doc;
  sel: Selection;
  onShow(p: number): void;
}

export const PageStrip = memo(function PageStrip({ act, doc: now, sel, onShow }: PageStripProps) {
  // The small pictures may lag behind the typing, never the other way round.
  const doc = useDeferredValue(now);
  const sheets = sheetRanges(doc);
  const first = sel?.kind === 'block' ? sel.id : sel?.kind === 'blocks' ? sel.ids[0] : undefined;
  const here = sel?.kind === 'page' ? sel.p : first ? (findBlock(now, first)?.p ?? -1) : -1;
  const own = sheets.findIndex((s) => here >= s.from && here <= s.to);

  const list = useRef<HTMLOListElement>(null);
  /** Where the hand went down on page `p`, and where the pulled sheet would go (`to`; null: not pulled yet). On letting
   *  go this counts, for the last pull may not have been drawn yet. */
  const start = useRef<{ x: number; y: number; p: number; to: number | null } | null>(null);
  /** Page `p` is being pulled; it goes before sheet `to` (counted with the pulled one). */
  const [pull, setPull] = useState<{ p: number; to: number } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    list.current?.querySelector('.is-on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [here]);

  const onMove = (e: ReactPointerEvent) => {
    const s = start.current;
    if (!s || !list.current) return;
    if (s.to === null && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
    // A finger that pushes the row sideways scrolls it; pulling is for the mouse and the pen.
    if (e.pointerType === 'touch') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    moved.current = true;
    const mids = Array.from(list.current.querySelectorAll('[data-sheet]')).map((el) => {
      const r = el.getBoundingClientRect();
      return r.left + r.width / 2;
    });
    s.to = mids.filter((x) => x < e.clientX).length;
    setPull({ p: s.p, to: s.to });
  };
  const onUp = () => {
    const last = start.current;
    start.current = null;
    setPull(null);
    if (!last || last.to === null) return;
    const from = sheets.findIndex((s) => last.p >= s.from && last.p <= s.to);
    // Counted without the pulled sheet, as moveSheet wants it.
    act.moveSheet(last.p, last.to > from ? last.to - 1 : last.to);
  };

  const pulled = pull ? sheets.findIndex((s) => pull.p >= s.from && pull.p <= s.to) : -1;
  const lands = pull && pull.to !== pulled && pull.to !== pulled + 1 ? pull.to : -1;
  return (
    <div className={'strip' + (pull ? ' is-pulling' : '')} data-noprint="1">
      <ol ref={list} className="strip-list" aria-label="Seiten">
        {sheets.map((s, k) => (
          <li key={s.from} data-sheet={k} className={'strip-sheet' + (k === pulled ? ' is-pulled' : '') + (k === lands ? ' is-before' : '') + (lands === sheets.length && k === sheets.length - 1 ? ' is-after' : '')}>
            {Array.from({ length: s.to - s.from + 1 }, (_, j) => s.from + j).map((p) => (
              <button
                key={p}
                type="button"
                className={'strip-page' + (p === here ? ' is-on' : '')}
                aria-current={p === here || undefined}
                onPointerDown={(e) => {
                  moved.current = false;
                  if (e.button === 0) start.current = { x: e.clientX, y: e.clientY, p, to: null };
                }}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={() => {
                  start.current = null;
                  setPull(null);
                }}
                onClick={() => !moved.current && onShow(p)}
              >
                <PagePreview doc={doc} p={p} scale={SCALE} />
                <span>{pageLabel(doc, p)}</span>
              </button>
            ))}
          </li>
        ))}
        <li>
          <button type="button" className="strip-add" onClick={act.addPage} title="Seite hinzufügen" aria-label="Seite hinzufügen">
            <Icon icon={Plus} size={20} />
          </button>
        </li>
      </ol>
      <div className="strip-acts" role="group" aria-label="Gewählte Seite">
        <button type="button" className="iconbtn" disabled={own < 1} onClick={() => act.moveSheet(here, own - 1)} title="Blatt nach vorne" aria-label="Blatt nach vorne">
          <Icon icon={ChevronLeft} size={18} />
        </button>
        <button type="button" className="iconbtn" disabled={own < 0 || own === sheets.length - 1} onClick={() => act.moveSheet(here, own + 1)} title="Blatt nach hinten" aria-label="Blatt nach hinten">
          <Icon icon={ChevronRight} size={18} />
        </button>
        <button type="button" className="iconbtn" disabled={here < 0} onClick={() => act.duplicatePage(here)} title="Seite duplizieren" aria-label="Seite duplizieren">
          <Icon icon={Copy} size={18} />
        </button>
        <button type="button" className="iconbtn" disabled={here < 0 || doc.pages.length < 2} onClick={() => act.deletePage(here)} title="Seite löschen" aria-label="Seite löschen">
          <Icon icon={Trash2} size={18} />
        </button>
      </div>
    </div>
  );
});
