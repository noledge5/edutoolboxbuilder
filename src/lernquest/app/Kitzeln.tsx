// Tap a figure and it answers (22.12.2026): each tap plays the next of its moves with a small hop and a sound, as the hero
// on its own page has done since November. Only for fun, so it is no button: nothing for the keyboard or a screen reader.
import { useRef, useState, type ReactNode } from 'react';
import { brumm, spiele } from './feder';
import { tonAn } from './speicher';
import { ton } from './ton';

/** `zuege`: ids of figuren/animationen.ts, played in turn. `children` gets the move (undefined before the first tap) and a
 *  number for the figure's `key`, so the same move can start again. */
export function Kitzeln({ zuege, className, children }: { zuege: readonly string[]; className?: string; children: (zug: string | undefined, nr: number) => ReactNode }) {
  const [n, setN] = useState(0);
  const el = useRef<HTMLSpanElement>(null);
  return (
    <span
      ref={el}
      className={`lq-kitzeln${className ? ` ${className}` : ''}`}
      onClick={() => {
        ton('tipp');
        brumm(8, tonAn());
        spiele(el.current, [{ transform: 'scale(1.1, 0.88)' }, { transform: 'none' }]);
        setN(n + 1);
      }}
    >
      {children(n ? zuege[(n - 1) % zuege.length] : undefined, n)}
    </span>
  );
}
export const FUCHS_ZUEGE = ['huepfen', 'winken', 'jubeln', 'nicken'] as const;
export const HELD_ZUEGE = ['huepfen', 'hallo', 'jubeln', 'nicken'] as const;
