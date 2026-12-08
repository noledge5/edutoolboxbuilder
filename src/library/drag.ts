// Dragging by hand, shared by the year plan and the lessons of a module: following a pointer, and letting rows glide
// to their new place instead of jumping.
import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';

/**
 * Follows a pointer from its pointerdown until it lets go: `start` once it has moved a few pixels (or, with `delay`,
 * after resting that long, for a finger on something the page also scrolls by), then `move`, then `end`. Esc or a
 * lost pointer `cancel`s.
 */
export function follow(e: ReactPointerEvent, h: { delay?: number; start(): void; move(x: number, y: number): void; end(): void; cancel(): void }) {
  const id = e.pointerId;
  const x0 = e.clientX;
  const y0 = e.clientY;
  let on = false;
  const begin = () => {
    on = true;
    h.start();
  };
  const timer = h.delay ? window.setTimeout(begin, h.delay) : 0;
  const onMove = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return;
    if (!on) {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      // A finger that moves before it has rested scrolls the page.
      if (h.delay) return stop();
      begin();
    }
    h.move(ev.clientX, ev.clientY);
  };
  const onUp = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return;
    stop();
    if (on) h.end();
  };
  const onCancel = (ev: PointerEvent) => {
    if (ev.pointerId !== id) return;
    stop();
    if (on) h.cancel();
  };
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();
    stop();
    if (on) h.cancel();
  };
  // While a finger drags, it moves the thing, not the page.
  const noScroll = (ev: TouchEvent) => {
    if (on && ev.cancelable) ev.preventDefault();
  };
  function stop() {
    clearTimeout(timer);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('touchmove', noScroll);
  }
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('touchmove', noScroll, { passive: false });
}

const GLIDE = { duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' };

/**
 * After each render, the elements with `data-flip` inside `box` that changed place glide from the old place to the new
 * one. Places are layout offsets, so scrolling and transforms do not count; a glide still running goes on from where
 * it is. The element whose `data-flip` is `skip` (the one being dragged) is left alone. Nothing moves with
 * „Bewegung reduzieren“ or when the box changed its width.
 */
export function useFlip(box: RefObject<HTMLElement | null>, skip = '') {
  const last = useRef<{ width: number; at: Map<string, [number, number]> }>({ width: 0, at: new Map() });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const width = el.offsetWidth;
    const still = width !== last.current.width || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const at = new Map<string, [number, number]>();
    for (const x of el.querySelectorAll<HTMLElement>('[data-flip]')) {
      const key = x.dataset.flip!;
      if (key === skip) continue;
      const here: [number, number] = [x.offsetLeft, x.offsetTop];
      at.set(key, here);
      const was = last.current.at.get(key);
      if (still || !was) continue;
      let dx = was[0] - here[0];
      let dy = was[1] - here[1];
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      const running = x.getAnimations();
      if (running.length) {
        const t = getComputedStyle(x).transform;
        if (t && t !== 'none') {
          const m = new DOMMatrixReadOnly(t);
          dx += m.m41;
          dy += m.m42;
        }
        for (const a of running) a.cancel();
      }
      x.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], GLIDE);
    }
    last.current = { width, at };
  });
}

/** Lets a dragged element that followed the pointer (a transform in its style) glide into its place. */
export function settle(el: HTMLElement | null) {
  if (!el) return;
  const t = el.style.transform;
  el.style.transform = '';
  if (t && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ transform: t }, { transform: 'none' }], GLIDE);
}
