// The text of a cloze: written as usual, and below it every word can be tapped to become a gap, so nobody has to
// remember [[…]]. From the gaps a word bank can be made in one press.
import { useId, type KeyboardEvent } from 'react';
import { WholeWord } from 'lucide-react';
import { Icon } from '../icons';
import { gapTokens, gapWords, toggleGap } from '../model/luecken';
import type { Lang } from '../model/types';
import { AreaField } from './fields';

interface GapFieldProps {
  value: string;
  lang: Lang;
  onChange(v: string): void;
  /** Puts these words into a word bank in front of the block, or into the one that stands there. */
  onWordBank?(words: string[]): void;
}

export function GapField({ value, lang, onChange, onWordBank }: GapFieldProps) {
  const id = useId();
  const tokens = gapTokens(value);
  const first = tokens.findIndex((t) => t.word && !t.open);
  const words = gapWords(value, lang);
  /** One stop for the Tab key; the arrow keys go from word to word. */
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const all = Array.from(e.currentTarget.querySelectorAll('button'));
    const next = all[all.indexOf(document.activeElement as HTMLButtonElement) + (e.key === 'ArrowLeft' ? -1 : 1)];
    if (!next) return;
    e.preventDefault();
    next.focus();
  };
  return (
    <>
      <AreaField label="Text" value={value} onChange={onChange} />
      {first >= 0 && (
        <div className="field">
          <label id={id}>Lücken: Wörter antippen</label>
          <div className="gap-words" role="group" aria-labelledby={id} lang={lang} onKeyDown={move}>
            {tokens.map((t, k) =>
              t.open ? (
                <span key={k} className="gap-open" title="Lücke ohne Lösung">
                  ___
                </span>
              ) : t.word ? (
                <button key={k} type="button" className={t.gap ? 'is-gap' : undefined} aria-pressed={t.gap} tabIndex={k === first ? 0 : -1} onClick={() => onChange(toggleGap(value, k))}>
                  {t.text}
                </button>
              ) : t.joins ? (
                <button key={k} type="button" className="gap-join" tabIndex={-1} title="Zu einer Lücke verbinden" aria-label="Die beiden Lücken verbinden" onClick={() => onChange(toggleGap(value, k))}>
                  +
                </button>
              ) : (
                <span key={k}>{t.raw}</span>
              ),
            )}
          </div>
          <p className="panel-note">Das Wort steht dann in der Lösungsfassung. Drei Unterstriche ___ sind eine Lücke ohne Lösung.</p>
          {onWordBank && words.length > 1 && (
            <button type="button" className="btn btn-secondary ui-btn" onClick={() => onWordBank(words)}>
              <Icon icon={WholeWord} />
              Wortspeicher aus {words.length} Lücken
            </button>
          )}
        </div>
      )}
    </>
  );
}
