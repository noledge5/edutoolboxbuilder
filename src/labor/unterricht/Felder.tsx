// Labor Unterricht, stage 2: the places to type in on a sheet page. In the text tool each place holds a real field,
// so the keyboard, the hardware keyboard and Scribble (the pencil's handwriting turned into text) all work; with the
// other tools the text only shows, and the pencil writes ink over it (decision 8). The fields are put into the printed
// page itself (portals into its gaps, cells and lines), so they scale and move with it; they lie over the page and
// never change its layout.
import { createPortal } from 'react-dom';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { nachbarFeld, stellenFinden, type Stelle } from './eingaben';

interface Props {
  seite: string;
  werte: Record<string, string> | undefined;
  tippen: boolean;
  /** The keyboard's spelling check and corrections (the text tool's switch). */
  korrektur?: boolean;
  onText(seite: string, stelle: string, text: string): void;
  /** The places of a page as found: text typed under their old keys moves to them. */
  onStellen(seite: string, stellen: Stelle[]): void;
}

/** Fired on window when a page's fields come or go (a page scrolled into or out of view). */
export const FELDER_EREIGNIS = 'ul-felder';

export function springe(von: HTMLElement, r: 1 | -1): boolean {
  const n = nachbarFeld(von, r);
  if (!n) return false;
  n.focus({ preventScroll: true });
  if (n instanceof HTMLInputElement || n instanceof HTMLTextAreaElement) {
    const l = n.value.length;
    n.setSelectionRange(l, l);
  }
  return true;
}

function taste(e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
  if (e.nativeEvent.isComposing) return;
  const el = e.currentTarget;
  if (e.key === 'Tab') {
    e.preventDefault();
    springe(el, e.shiftKey ? -1 : 1);
  } else if (e.key === 'Enter' && el instanceof HTMLInputElement) {
    e.preventDefault();
    if (!springe(el, 1)) el.blur();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    // only the field lets go, nothing else reacts (a task brought near stays)
    e.stopPropagation();
    el.blur();
  }
}

export function Felder({ seite, werte, tippen, korrektur = false, onText, onStellen }: Props) {
  const anker = useRef<HTMLSpanElement>(null);
  const [stellen, setStellen] = useState<Stelle[]>([]);

  // the printed page is in the same page element, already laid out
  useLayoutEffect(() => {
    const w = anker.current?.parentElement;
    const s = w ? stellenFinden(w) : [];
    setStellen(s);
    onStellen(seite, s);
  }, [seite, onStellen]);

  // the input bar's previous and next, and a focused field that went with its page (Safari tells no blur then)
  useEffect(() => {
    window.dispatchEvent(new Event(FELDER_EREIGNIS));
    return () => {
      window.dispatchEvent(new Event(FELDER_EREIGNIS));
    };
  }, [stellen, tippen]);

  return (
    <>
      <span ref={anker} hidden />
      {stellen.map((s) => {
        const text = werte?.[s.key] ?? '';
        if (!tippen) return text ? createPortal(<span className={`ul-getippt is-${s.art}`}>{text}</span>, s.el, s.key) : null;
        const gemeinsam = {
          className: `ul-eingabe is-${s.art}`,
          value: text,
          'aria-label': s.name,
          'data-seite': seite,
          'data-stelle': s.key,
          spellCheck: korrektur,
          autoComplete: 'off',
          onKeyDown: taste,
        };
        return createPortal(
          s.art === 'linien' ? (
            <textarea {...gemeinsam} rows={s.zeilen} style={{ height: `calc(${s.zeilen ?? 1} * var(--line-h, 28px))` }} autoCapitalize="sentences" autoCorrect={korrektur ? 'on' : 'off'} enterKeyHint="enter" onChange={(e) => onText(seite, s.key, e.target.value)} />
          ) : (
            <input {...gemeinsam} type="text" autoCapitalize={s.art === 'name' ? 'words' : korrektur ? 'sentences' : 'off'} autoCorrect={korrektur ? 'on' : 'off'} enterKeyHint="next" onChange={(e) => onText(seite, s.key, e.target.value)} />
          ),
          s.el,
          s.key,
        );
      })}
    </>
  );
}
