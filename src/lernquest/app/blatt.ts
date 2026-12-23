// A sheet from below that follows the finger: pull it down by its head and let go, and it leaves (or springs back) with the
// speed the finger had, as sheets of phones do (idea: github.com/emilkowalski/vaul). Comes up on a spring by itself.
import { useCallback, useRef, type PointerEvent, type RefObject } from 'react';
import { ruhig } from '../figuren/Figur';
import { RUHIG, spiele } from './feder';

/** Does the sheet leave? Far enough (a third of its height) or flicked down. `tempo` in px/ms. Pure, for the test. */
export const gehtWeg = (weg: number, hoehe: number, tempo: number) => weg > 8 && (weg > hoehe / 3 || tempo > 0.5) && tempo > -0.3;

export function useBlatt(blatt: RefObject<HTMLElement | null>, onClose: () => void) {
  const zug = useRef<{ id: number; y0: number; y: number; t: number; tempo: number } | null>(null);

  const zu = useCallback(
    (von = 0, tempo = 0) => {
      const el = blatt.current;
      if (!el || ruhig() || typeof el.animate !== 'function') return onClose();
      const rest = Math.max(1, window.innerHeight - el.getBoundingClientRect().top);
      const a = el.animate([{ transform: `translateY(${von}px)` }, { transform: `translateY(${von + rest}px)` }], { duration: Math.max(110, Math.min(220, rest / Math.max(tempo, 1.6))), easing: 'ease-in', fill: 'forwards' });
      a.finished.then(onClose, onClose);
    },
    [blatt, onClose],
  );

  const griff = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button || (e.target as Element).closest('button')) return;
      zug.current = { id: e.pointerId, y0: e.clientY, y: e.clientY, t: e.timeStamp, tempo: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const z = zug.current;
      if (!z || z.id !== e.pointerId || !blatt.current) return;
      const dt = e.timeStamp - z.t;
      if (dt > 0) z.tempo = 0.7 * ((e.clientY - z.y) / dt) + 0.3 * z.tempo;
      z.y = e.clientY;
      z.t = e.timeStamp;
      const weg = z.y - z.y0;
      // Upwards it gives way only a little, like rubber.
      blatt.current.style.transform = `translateY(${weg > 0 ? weg : weg / 6}px)`;
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const z = zug.current;
      const el = blatt.current;
      zug.current = null;
      if (!z || !el) return;
      const weg = Math.max(0, z.y - z.y0);
      // Held still before letting go: no speed left.
      const tempo = e.timeStamp - z.t > 80 ? 0 : z.tempo;
      el.style.transform = '';
      if (e.type === 'pointerup' && gehtWeg(weg, el.offsetHeight, tempo)) return zu(weg, tempo);
      if (weg) spiele(el, [{ transform: `translateY(${weg}px)` }, { transform: 'none' }], RUHIG);
    },
  };
  return { zu, griff: { ...griff, onPointerCancel: griff.onPointerUp } };
}
