// Small life without a reason (24.12.2026): a figure that waits does something now and then, never the same twice in a row,
// at uneven intervals, so it reads as a character and not as a loop. Off with „Bewegung reduzieren“.
import { useEffect, useState } from 'react';
import { ruhig } from '../figuren/Figur';

/** Moves the hero mixes into its breathing while it waits (figuren/animationen.ts). */
export const HELD_RUHE = ['umschauen', 'recken', 'wippen', 'nicken'];
export const FUCHS_RUHE = ['umschauen', 'nicken', 'wedeln'];

/** The move to play now (or none): hand it to `FigurBild` as `animation` with `danach="atmen"`. */
export function useRuheBewegung(zuege: readonly string[], an = true, von = 6, bis = 13): string | undefined {
  const [zug, setZug] = useState<string>();
  const liste = zuege.join();
  useEffect(() => {
    if (!an || ruhig() || typeof window === 'undefined') return;
    const alle = liste.split(',');
    let letzter = '';
    let uhr = 0;
    const weiter = () => {
      uhr = window.setTimeout(() => {
        if (document.visibilityState === 'visible') {
          const frei = alle.filter((z) => z !== letzter);
          letzter = frei[Math.floor(Math.random() * frei.length)] ?? alle[0];
          setZug(letzter);
        }
        weiter();
      }, (von + Math.random() * (bis - von)) * 1000);
    };
    weiter();
    return () => {
      window.clearTimeout(uhr);
      setZug(undefined);
    };
  }, [liste, an, von, bis]);
  return zug;
}
