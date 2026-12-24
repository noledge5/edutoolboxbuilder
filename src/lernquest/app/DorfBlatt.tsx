// A sheet from below over the village (24.12.2026): the menus of the class page – own house, building site, class task,
// classmates. Pulled down by its head, closed by the cross, Escape or a tap beside it (blatt.ts); the focus goes in and back.
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBlatt } from './blatt';
import { RUHIG, spiele } from './feder';

export function DorfBlatt({ titel, neben, breit = false, onZu, children }: { titel: string; /** A few words beside the title: „Fachwerkhaus“. */ neben?: string; breit?: boolean; onZu: () => void; children: ReactNode }) {
  const zu = useRef<HTMLButtonElement>(null);
  const blatt = useRef<HTMLDivElement>(null);
  const { zu: schliessen, griff } = useBlatt(blatt, onZu);
  const zuJetzt = useRef(schliessen);
  zuJetzt.current = schliessen;
  useEffect(() => void spiele(blatt.current, [{ transform: 'translateY(100%)' }, { transform: 'none' }], RUHIG), []);
  useEffect(() => {
    const vorher = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    zu.current?.focus({ preventScroll: true });
    const taste = (e: KeyboardEvent) => e.key === 'Escape' && zuJetzt.current();
    window.addEventListener('keydown', taste);
    // The page below rests: not reachable by keyboard or screen reader while the sheet is up.
    const wurzel = document.getElementById('root');
    wurzel?.setAttribute('inert', '');
    return () => {
      window.removeEventListener('keydown', taste);
      wurzel?.removeAttribute('inert');
      vorher?.focus({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div className="lq-dialog-grund lq-blatt-grund lqd-blatt-grund" onClick={(e) => e.target === e.currentTarget && schliessen()}>
      <div ref={blatt} className={`lq-dialog lqd-blatt ${breit ? 'ist-breit' : ''}`} role="dialog" aria-modal="true" aria-labelledby="lqd-blatt-titel">
        <div className="lq-blatt-kopf lqd-blatt-kopf" {...griff}>
          <div>
            <h2 id="lqd-blatt-titel">{titel}</h2>
            {neben && <p className="lq-klein">{neben}</p>}
          </div>
          <button ref={zu} type="button" className="lq-x" aria-label="Schließen" onClick={() => schliessen()}>
            ×
          </button>
        </div>
        <div className="lqd-blatt-inhalt">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
