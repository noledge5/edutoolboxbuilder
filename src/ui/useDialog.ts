// What every dialog needs: Esc closes it (one press, also while the screen behind re-renders), focus moves into it and
// stays there (Tab and Shift+Tab wrap), and goes back to where it was when the dialog closes.
import { useEffect, useRef } from 'react';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** The dialog on top: the last one in the page. */
const topDialog = () => {
  const all = document.querySelectorAll<HTMLElement>('.dialog');
  return all[all.length - 1] ?? null;
};
const focusables = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((x) => !x.hasAttribute('disabled') && x.offsetParent !== null);

/** `onEscape` runs on Esc (it may decide not to close, e.g. while busy). Registered once, so a new arrow every render is fine. */
export function useDialog(onEscape: () => unknown) {
  const cb = useRef(onEscape);
  cb.current = onEscape;
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const raf = requestAnimationFrame(() => {
      const el = topDialog();
      if (!el || el.contains(document.activeElement)) return;
      // With a mouse or trackpad the first field takes the focus; on a touch screen the dialog itself, so no keyboard pops up.
      const field = window.matchMedia?.('(pointer: fine)').matches ? focusables(el).find((x) => x.matches('input:not([type="checkbox"]):not([type="radio"]), textarea')) : undefined;
      const target = el.querySelector<HTMLElement>('[autofocus]') ?? field;
      if (target) target.focus();
      else {
        if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
        el.focus({ preventScroll: true });
      }
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cb.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const el = topDialog();
      if (!el) return;
      const f = focusables(el);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && (i < 0 || i === f.length - 1)) {
        e.preventDefault();
        f[0].focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
}
