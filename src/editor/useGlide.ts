// Blocks glide to their new place when the order or a width changes, so the eye can follow what went where. Not while
// writing (a line more would make the whole sheet slide) and not under reduced motion.
import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { Doc } from '../model/types';

const TIME = 200;
/** --ease-out of the app. */
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

interface Spot {
  x: number;
  y: number;
  /** The page it stands on. */
  on: string;
}

export function useGlide(root: RefObject<HTMLElement | null>, doc: Doc, quiet: boolean) {
  const order = doc.pages.map((p) => p.blocks.map((b) => b.id + b.span).join()).join('|');
  const last = useRef<{ order: string; at: Map<string, Spot> } | null>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const desk = el.getBoundingClientRect();
    const at = new Map<string, Spot>();
    const blocks = Array.from(el.querySelectorAll<HTMLElement>('.page-frame [data-block-id]'));
    const before = last.current;
    const moved = before && before.order !== order && !quiet && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const b of blocks) {
      // Where it stands without a movement still running.
      const page = b.closest<HTMLElement>('.page-scale');
      const body = b.offsetParent as HTMLElement | null;
      if (!page || !body) continue;
      const r = page.getBoundingClientRect();
      const zoom = r.width / 794 || 1;
      const x = r.left - desk.left + el.scrollLeft + (body.offsetLeft + b.offsetLeft) * zoom;
      const y = r.top - desk.top + el.scrollTop + (body.offsetTop + b.offsetTop) * zoom;
      const on = body.dataset.pageBody ?? '';
      at.set(b.dataset.blockId!, { x, y, on });
      if (!moved) continue;
      const from = before.at.get(b.dataset.blockId!);
      if (from?.on !== on) {
        // New here or from another page (which cuts off what stands outside it): not on the first look at a sheet.
        if (before.at.size) b.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: TIME, easing: EASE });
      } else if (Math.abs(from.x - x) + Math.abs(from.y - y) > 1) {
        b.animate([{ transform: `translate(${(from.x - x) / zoom}px, ${(from.y - y) / zoom}px)` }, { transform: 'none' }], { duration: TIME, easing: EASE });
      }
    }
    last.current = { order, at };
  });
}
