// The Lern-Check in the bar under the sheet: the time the sheet takes and what it does for learning, always up to
// date while editing. A press opens the list; what is missing can be added with one press (model/lerncheck.ts).
import { memo, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Brain, Check, ChevronUp, Circle, Plus, Search, X } from 'lucide-react';
import { Icon } from '../icons';
import { lernCheck, minutesText, type Sign } from '../model/lerncheck';
import type { Doc } from '../model/types';

const ADD_LABEL: Record<NonNullable<Sign['add']>, string> = {
  warmup: '„Weißt du noch?“ einfügen',
  control: 'Selbstkontrolle einfügen',
  erklaeren: 'Erklär-Aufgabe einfügen',
  example: 'Lösungsbeispiel davor einfügen',
};

interface LernCheckBarProps {
  doc: Doc;
  /** Earlier lessons have questions to ask. */
  canRecall: boolean;
  onAdd(s: Sign): void;
  onShow(blockId: string): void;
}

export const LernCheckBar = memo(function LernCheckBar({ doc: now, canRecall, onAdd, onShow }: LernCheckBarProps) {
  // It reads the whole sheet: after the letter just typed stands there, not before.
  const doc = useDeferredValue(now);
  const { minutes, signs } = useMemo(() => lernCheck(doc, { canRecall }), [doc, canRecall]);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const title = useId();
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !box.current?.contains(document.activeElement)) return;
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [open]);
  /** The list closes for what it does, so the new block is in full view; the button shows the new count. */
  const close = (then: () => void) => {
    setOpen(false);
    then();
  };
  if (!signs.length) return null;
  const good = signs.filter((s) => s.ok).length;
  // A test only has its time.
  const checks = signs.length > 1;
  return (
    <div className="lc" ref={box}>
      <span className="lc-time">{minutesText(minutes)}</span>
      {checks && (
        <button ref={button} type="button" className={'lc-button' + (open ? ' is-open' : '')} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon icon={Brain} size={16} />
          Lern-Check
          <span className="lc-dots" aria-hidden="true">
            {signs.map((s) => (
              <span key={s.key} className={s.ok ? 'is-ok' : undefined} />
            ))}
          </span>
          <span className="lc-count">
            {good} von {signs.length}
          </span>
          <Icon icon={ChevronUp} size={14} />
        </button>
      )}
      {open && checks && (
        <section className="lc-panel" aria-labelledby={title}>
          <div className="lc-head">
            <h2 id={title}>Lern-Check</h2>
            <button type="button" className="iconbtn" onClick={() => setOpen(false)} title="Schließen" aria-label="Lern-Check schließen">
              <Icon icon={X} size={16} />
            </button>
          </div>
          <ul>
            {signs.map((s) => (
              <li key={s.key} className={s.ok ? 'is-ok' : undefined}>
                <span className="lc-mark">
                  <Icon icon={s.ok ? Check : Circle} size={14} />
                </span>
                <div>
                  <b>
                    {s.title}
                    <span className="sr-only">{s.ok ? ': gut' : ': fehlt'}</span>
                  </b>
                  {(!s.ok || s.key === 'zeit') && <p>{s.text}</p>}
                  {!s.ok && (s.add || s.blockId) && (
                    <div className="lc-acts">
                      {s.add && (
                        <button type="button" className="btn btn-secondary ui-btn" onClick={() => close(() => onAdd(s))}>
                          <Icon icon={Plus} size={14} />
                          {ADD_LABEL[s.add]}
                        </button>
                      )}
                      {s.blockId && (
                        <button type="button" className="btn btn-secondary ui-btn" onClick={() => close(() => onShow(s.blockId!))}>
                          <Icon icon={Search} size={14} />
                          Aufgabe zeigen
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="lc-foot">Hinweise ohne KI, die Zeit ist geschätzt. Du entscheidest.</p>
        </section>
      )}
    </div>
  );
});
