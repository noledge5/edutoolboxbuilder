// An empty page: how a sheet of this subject is usually built, one press each, instead of a grey box. Whatever is
// chosen can be changed or taken back; the first text is open for writing at once.
import { ClipboardPaste } from 'lucide-react';
import { Icon, BLOCK_ICONS } from '../icons';
import { scaffoldsFor } from '../model/geruest';
import type { Page } from '../model/types';
import type { SheetHead } from '../sheet/lang';
import type { EditorActions } from './api';

interface EmptyPageProps {
  act: EditorActions;
  head: SheetHead;
  page: Page;
  p: number;
  body: { left: number; top: number; width: number; height: number };
}

export function EmptyPage({ act, head, page, p, body }: EmptyPageProps) {
  // The teacher's own pages are not built like a sheet for the class.
  const list = page.type === 'lehrkraft' ? [] : scaffoldsFor(head.sheet?.subject ?? '', head.lang);
  return (
    <div className="po" data-noprint="1">
      <section className="po-empty" style={{ left: body.left, top: body.top, width: body.width }} aria-label="Leere Seite">
        {list.length > 0 && (
          <>
            <h2>Womit fängt das Blatt an?</h2>
            <div className="po-scaffolds">
              {list.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    act.startWith(s, p);
                  }}
                >
                  <span className="po-scaffold-icons" aria-hidden="true">
                    {s.parts.slice(0, 5).map((x, k) => (
                      <Icon key={k} icon={BLOCK_ICONS[x.type]} size={16} />
                    ))}
                  </span>
                  <b>{s.title}</b>
                  <small>{s.about}</small>
                </button>
              ))}
            </div>
          </>
        )}
        <button
          type="button"
          className="po-end is-free"
          onClick={(e) => {
            e.stopPropagation();
            act.openInsert({ p, i: 0 }, e.currentTarget.getBoundingClientRect());
          }}
        >
          {list.length ? 'Oder leer beginnen: Baustein einfügen' : 'Baustein einfügen'}
          <kbd>/</kbd>
        </button>
        {navigator.clipboard && 'read' in navigator.clipboard && (
          <button
            type="button"
            className="po-end is-free"
            onClick={(e) => {
              e.stopPropagation();
              act.insertCopied({ p, i: 0 });
            }}
          >
            <Icon icon={ClipboardPaste} size={16} />
            Kopiertes einfügen: Text, Tabelle oder Bild aus Word, Excel, Internet
            <kbd>⌘V</kbd>
          </button>
        )}
      </section>
    </div>
  );
}
