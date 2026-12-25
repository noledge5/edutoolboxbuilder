// Editing text right on the page. The editor provides the context; without it (e.g. print) text is plain.
// A target names one text field: "<blockId>:<prop>" for blocks, "page<p>:<field>" for the header band; a line of a
// multi-line field is "<blockId>:<prop>#<n>", a cell of it "#<n>.<c>" ("!" instead of "#" counts empty lines too).
// A circle to tick (`Tick`) carries the same name in data-tick: a click on it marks the right answer.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react';
import { pastedRows } from '../model/einfuegen';
import { codeKey } from '../model/programm';
import { typo, useSheetLang } from './lang';
import { Marked } from './parts';

export interface InlineEdit {
  /** The target being edited, if any. */
  target: string | null;
  change(target: string, value: string): void;
  done(): void;
  /** Tab: to the next text of the page, or the one before. */
  go?(dir: 1 | -1): void;
  /** Enter in a text of one line: the next line of its list (else it is done). */
  enter?(): void;
  /** Several lines or cells pasted into a text of one line; false: it takes no list. `over`: they replace its text. */
  paste?(rows: string[][], over: boolean): boolean;
}

export const InlineEditContext = createContext<InlineEdit | null>(null);

interface EditableProps {
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  target: string;
  value: string;
  /** Multi-line fields keep Enter for new lines; single-line fields finish on Enter. */
  multiline?: boolean;
  /** What the text looks like when not editing (defaults to the value). */
  children?: ReactNode;
  /** Shown in the chosen block while the text is empty, so it can be found. */
  hint?: string;
  /** Program code: Tab indents, Enter keeps the indentation, no spelling check. */
  code?: boolean;
  /** The class writes here: the key of the place (data-slot). */
  slot?: string;
}

/** A text on the page that can be edited in place. Marks itself with data-edit so the editor can start editing it. */
export function Editable({ as: Tag = 'div', className, style, target, value, multiline, children, hint, code, slot }: EditableProps) {
  const ctx = useContext(InlineEditContext);
  const lang = useSheetLang();
  if (ctx && ctx.target === target) {
    return (
      <Tag className={className} style={style} data-slot={slot}>
        <InlineInput value={value} lang={lang} multiline={!!multiline} code={!!code} onChange={(v) => ctx.change(target, v)} onDone={ctx.done} onGo={ctx.go} onEnter={ctx.enter} onPasteRows={ctx.paste} />
      </Tag>
    );
  }
  return (
    <Tag className={className} style={style} data-slot={slot} data-edit={ctx ? target : undefined} data-hint={ctx ? hint : undefined}>
      {children ?? <Marked text={typo(value, lang)} />}
    </Tag>
  );
}

interface TickProps {
  /** The answer it belongs to, named like a text ("<blockId>:options#2"). */
  target: string;
  /** What ticking it says, for answers with several circles (true, false …). */
  answer?: string;
  on: boolean;
  className?: string;
}

/** A circle the class ticks. In the editor a click on it marks (or unmarks) the right answer. */
export function Tick({ target, answer, on, className = '' }: TickProps) {
  const ctx = useContext(InlineEditContext);
  return (
    <span
      className={'ws-check' + (on ? ' is-correct' + className : '')}
      data-tick={ctx ? target : undefined}
      data-answer={ctx ? answer : undefined}
      title={ctx ? (on ? 'Richtige Antwort. Klick nimmt sie zurück.' : 'Klick: Das ist richtig.') : undefined}
    />
  );
}

interface InlineInputProps {
  value: string;
  lang: string;
  multiline: boolean;
  code: boolean;
  onChange(v: string): void;
  onDone(): void;
  onGo?(dir: 1 | -1): void;
  onEnter?(): void;
  onPasteRows?(rows: string[][], over: boolean): boolean;
}

function InlineInput({ value: initial, lang, multiline, code, onChange, onDone, onGo, onEnter, onPasteRows }: InlineInputProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  // Its own text while typing: a line or cell is stored trimmed, which would eat a space just typed.
  const [value, setValue] = useState(initial);
  const [first] = useState(initial);
  /** Where the cursor goes after a key that wrote more than its own character. */
  const caret = useRef<[number, number] | null>(null);
  // Grow with the text so the page layout moves exactly as it will when printed.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = el.scrollHeight + 'px';
    if (caret.current) el.setSelectionRange(...caret.current);
    caret.current = null;
  }, [value]);
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, []);
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();
  return (
    <textarea
      ref={ref}
      className="ws-inline"
      data-inline-input=""
      rows={1}
      lang={code ? undefined : lang}
      spellCheck={!code}
      autoCapitalize={code ? 'off' : undefined}
      autoCorrect={code ? 'off' : undefined}
      value={value}
      onChange={(e) => {
        const v = multiline ? e.target.value : e.target.value.replace(/\n/g, ' ');
        setValue(v);
        onChange(v);
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Escape') {
          // Only the writing ends; the block stays chosen (Esc again lets go of it).
          e.preventDefault();
          e.stopPropagation();
          onDone();
        } else if (e.key === 'Enter' && !multiline) {
          e.preventDefault();
          (onEnter ?? onDone)();
        } else if (code && (e.key === 'Tab' || e.key === 'Enter')) {
          const el = e.currentTarget;
          const edit = codeKey(value, el.selectionStart, el.selectionEnd, e.key, e.shiftKey);
          e.preventDefault();
          setValue(edit.text);
          onChange(edit.text);
          caret.current = [edit.start, edit.end];
        } else if (e.key === 'Tab' && onGo) {
          e.preventDefault();
          onGo(e.shiftKey ? -1 : 1);
        } else if (e.key === 'Backspace' && !value && first && !multiline && onGo) {
          // An emptied line: once more, and the cursor stands in the one before.
          e.preventDefault();
          onGo(-1);
        } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && value === first) {
          // Nothing written yet: Rückgängig means the step before, such as the block just put in.
          e.currentTarget.blur();
        }
      }}
      onPaste={(e) => {
        if (multiline || !onPasteRows) return;
        const rows = pastedRows(e.clipboardData.getData('text/plain'));
        if (rows.length < 2 && (rows[0]?.length ?? 0) < 2) return;
        const el = e.currentTarget;
        if (onPasteRows(rows, el.selectionStart === 0 && el.selectionEnd === value.length)) e.preventDefault();
      }}
      onBlur={onDone}
      // Keep drag-and-drop and block selection away from typing and text selection.
      onMouseDown={stop}
      onTouchStart={stop}
      onClick={stop}
      onDoubleClick={stop}
    />
  );
}
