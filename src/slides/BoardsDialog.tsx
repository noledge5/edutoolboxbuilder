// The Mitschriften of a lesson: what was written on the slides and Tafeln while presenting, one per session, kept on
// the teacher's own devices to show again or print. Below them the older Tafelbilder that were kept at the lesson
// before (only shown, printed or deleted now).

import { Play, Printer, Trash2 } from 'lucide-react';
import { Icon } from '../icons';
import { boardPagesWithInk, type Board } from '../model/ink';
import type { Slide, SlideDesign } from '../model/slides';
import type { Mitschrift } from '../library/types';
import { boardOf, hasContent, slidesChanged } from '../library/mitschrift';
import { BoardView, InkSvg } from './Ink';
import { SlideBox, type SlideContext } from './SlideView';
import { useDialog } from '../ui/useDialog';

interface BoardsDialogProps {
  mitschriften: Mitschrift[];
  oldBoards: Board[];
  /** The lesson's slides now (the older Tafelbilder are shown on them). */
  slides: Slide[];
  ctx: SlideContext;
  onShow(m: Mitschrift): void;
  onPrint(m: Mitschrift): void;
  onRename(m: Mitschrift, name: string): void;
  onDelete(m: Mitschrift): void;
  onShowOld(b: Board): void;
  onPrintOld(b: Board): void;
  onDeleteOld(b: Board): void;
  onClose(): void;
}

const THUMB = 168;

/** The first page written on, small. */
function Thumb({ b, slides, ctx }: { b: Board; slides: Slide[]; ctx: SlideContext }) {
  const page = boardPagesWithInk(b.pages)[0];
  if (!page) return <div className="sl-boards-thumb" />;
  const k = slides.findIndex((s) => s.id === page.slideId);
  const h = (THUMB * 1080) / 1920;
  return (
    <div className="sl-boards-thumb" style={{ width: THUMB, height: h }}>
      {k >= 0 ? <SlideBox slide={slides[k]} number={k + 1} ctx={ctx} width={THUMB} /> : <BoardView paper={page.paper} design={ctx.design} style={{ transform: `scale(${THUMB / 1920})` }} />}
      <InkSvg strokes={page.strokes} className="sl-ink" />
    </div>
  );
}

/** „17.12.2026, 09:41 · 2 Folien · 1 Tafel“ */
function summary(b: Board, at: number) {
  const pages = boardPagesWithInk(b.pages);
  const blanks = pages.filter((p) => !p.slideId).length;
  const slides = pages.length - blanks;
  return `${new Date(at).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })} · ${slides} ${slides === 1 ? 'Folie' : 'Folien'}${blanks ? ` · ${blanks} ${blanks === 1 ? 'Tafel' : 'Tafeln'}` : ''}`;
}

const withDesign = (ctx: SlideContext, design: SlideDesign): SlideContext => (ctx.design === design ? ctx : { ...ctx, design });

export function BoardsDialog(p: BoardsDialogProps) {
  useDialog(() => p.onClose());
  const list = p.mitschriften.filter(hasContent);
  return (
    <div className="dialog-backdrop" onClick={p.onClose}>
      <div className="dialog sl-boards" role="dialog" aria-modal="true" aria-label="Mitschriften" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-title">Mitschriften</div>
        {list.length === 0 && p.oldBoards.length === 0 ? (
          <p className="dialog-body">
            Noch keine. Beim Präsentieren schreibst du mit dem Stift (am iPad mit dem Pencil, am Mac mit P oder dem Stift-Knopf) auf die Folien und Tafeln. Der Baukasten sichert es laufend als Mitschrift, nur auf deinen
            Geräten.
          </p>
        ) : (
          <ul className="sl-boards-list">
            {list.map((m) => {
              const b = boardOf(m);
              const ctx = withDesign(p.ctx, m.snapshot.slideDesign);
              return (
                <li key={m.id} className="sl-boards-item" data-mitschrift={m.id}>
                  <Thumb b={b} slides={m.snapshot.slides} ctx={ctx} />
                  <div className="sl-boards-info">
                    <input className="input" value={m.name} onChange={(e) => p.onRename(m, e.target.value)} aria-label="Name der Mitschrift" />
                    <span>
                      {summary(b, m.endedAt || m.updatedAt)}
                      {!m.endedAt ? ' · nicht beendet' : ''}
                    </span>
                    {slidesChanged(m, p.slides, p.ctx.design) && <span className="sl-boards-note">Die Folien wurden seitdem geändert. Die Mitschrift zeigt sie, wie sie damals waren.</span>}
                    <div className="sl-boards-actions">
                      <button type="button" className="btn btn-primary ui-btn" onClick={() => p.onShow(m)} title="Präsentieren, mit dieser Mitschrift auf den Folien; was du dazuschreibst, kommt in sie hinein">
                        <Icon icon={Play} />
                        Zeigen
                      </button>
                      <button type="button" className="btn btn-secondary ui-btn" onClick={() => p.onPrint(m)} title="Die beschriebenen Folien und Tafeln drucken oder als PDF sichern">
                        <Icon icon={Printer} />
                        Drucken
                      </button>
                      <button type="button" className="iconbtn" title="Mitschrift löschen" aria-label="Mitschrift löschen" onClick={() => window.confirm(`„${m.name || 'Mitschrift'}“ löschen?`) && p.onDelete(m)}>
                        <Icon icon={Trash2} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
            {p.oldBoards.length > 0 && (
              <li className="sl-boards-head">
                Ältere Tafelbilder, noch bei der Stunde gesichert
              </li>
            )}
            {p.oldBoards.map((b) => (
              <li key={b.id} className="sl-boards-item is-old">
                <Thumb b={b} slides={p.slides} ctx={p.ctx} />
                <div className="sl-boards-info">
                  <b className="sl-boards-name">{b.name || 'Tafelbild'}</b>
                  <span>{summary(b, b.at)}</span>
                  <div className="sl-boards-actions">
                    <button type="button" className="btn btn-primary ui-btn" onClick={() => p.onShowOld(b)} title="Präsentieren, mit diesem Tafelbild auf den Folien; was du dazuschreibst, wird eine neue Mitschrift">
                      <Icon icon={Play} />
                      Zeigen
                    </button>
                    <button type="button" className="btn btn-secondary ui-btn" onClick={() => p.onPrintOld(b)} title="Die beschriebenen Folien drucken oder als PDF sichern">
                      <Icon icon={Printer} />
                      Drucken
                    </button>
                    <button type="button" className="iconbtn" title="Tafelbild löschen" aria-label="Tafelbild löschen" onClick={() => window.confirm(`„${b.name || 'Tafelbild'}“ löschen?`) && p.onDeleteOld(b)}>
                      <Icon icon={Trash2} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={p.onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
}

/** Where a Mitschrift was left: „auf Folie 3“, „auf einer Tafel“. */
function whereLeft(m: Mitschrift): string {
  const k = m.snapshot.slides.findIndex((s) => s.id === m.at);
  if (k >= 0) return ` auf Folie ${k + 1}`;
  return m.pages.some((p) => p.kind === 'tafel' && p.id === m.at) ? ' auf einer Tafel' : '';
}

/** Presenting starts, but a Mitschrift of the lesson was not ended (the page was reloaded, the iPad dropped it). */
export function WeiterDialog({ m, changed, onGoOn, onNew, onClose }: { m: Mitschrift; changed: boolean; onGoOn(): void; onNew(): void; onClose(): void }) {
  useDialog(() => onClose());
  const when = new Date(m.updatedAt);
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Weiter, wo du warst?" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-title">Weiter, wo du warst?</div>
        <p className="dialog-body">
          Am {when.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' })} um {when.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} hast du beim Präsentieren
          geschrieben, zuletzt{whereLeft(m) || ' hier'}. Die Mitschrift ist gesichert.
          {changed ? ' Die Folien wurden seitdem geändert: Weitermachen zeigt sie, wie sie damals waren.' : ''}
        </p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary ui-btn" onClick={onNew} title="Die bisherige Mitschrift bleibt unter „Mitschriften“">
            Neu beginnen
          </button>
          <button type="button" className="btn btn-primary ui-btn" onClick={onGoOn} autoFocus>
            Weitermachen
          </button>
        </div>
      </div>
    </div>
  );
}
