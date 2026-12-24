// Lines to write on. Its own file because the answer can be written on them in the editor (Editable needs parts.tsx).
import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { Editable, InlineEditContext } from './inlineEdit';
import { answerClass } from './parts';
import { SheetModeContext } from './sheetMode';

/** Height of a writing line (`.ws-lines > div` in sheet.css); the answer's line-height is the same. */
const LINE_H = 28;

interface WriteLinesProps {
  count: number;
  answer: string;
  /** The text field of the answer: in the editor it is written right on the lines. */
  target?: string;
  /** The answer is a cell of a line, so it has no lines of its own. */
  oneLine?: boolean;
}

/**
 * Lines to write on (offene Frage, Sprachmittlung). On the solution sheet the answer runs over them; when it needs more
 * lines than the students get, the solution sheet gets more lines, so the whole answer shows. While editing, those extra
 * lines are dashed (they are not on the student sheet), and the page layout counts them, so the solution sheet fits too.
 */
export function WriteLines({ count, answer, target, oneLine }: WriteLinesProps) {
  const { solutions } = useContext(SheetModeContext);
  const edit = useContext(InlineEditContext);
  const shown = solutions !== 'hidden' && answer.trim() ? answer : '';
  const writable = !!(edit && target && solutions !== 'hidden');
  const writing = writable && edit.target === target;
  const ref = useRef<HTMLDivElement>(null);
  const [needed, setNeeded] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setNeeded(Math.ceil((el.offsetHeight - 2) / LINE_H));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown, writing]);
  const total = shown ? Math.max(count, needed) : count;
  return (
    <div className="ws-lines">
      {Array.from({ length: total }, (_, k) => (
        <div key={k} className={k >= count && solutions === 'ghost' ? 'is-extra' : undefined} title={k >= count && solutions === 'ghost' ? 'Nur auf dem Lösungsblatt: Die Lösung braucht mehr Linien.' : undefined} />
      ))}
      {(shown || writable) && (
        // Without an answer the field covers all the lines, so a click anywhere on them starts writing it.
        <div ref={ref} className={'ws-lines-answer' + answerClass(solutions) + (shown || writing ? '' : ' is-open')}>
          {writable ? (
            <Editable target={target!} value={answer} multiline={!oneLine} hint="Lösung">
              {shown}
            </Editable>
          ) : (
            shown
          )}
        </div>
      )}
    </div>
  );
}
