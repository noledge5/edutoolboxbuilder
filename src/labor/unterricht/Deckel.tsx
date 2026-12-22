// Labor Unterricht, stage 8: the bars of a page above the ink. The ink is drawn on canvases over all pages (Flaeche.tsx),
// and the pages lie in one layer of their own (`.ul-inhalt` moves and scales them), so nothing inside a page can come
// over the ink. Flaeche keeps a second layer after the canvases, moved and scaled with the first, with an empty box in
// the place of each page shown; a bar put there (a portal) lies where it would on the page, but over the ink.
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function Deckel({ seite, children }: { seite: string; children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setHost(document.querySelector<HTMLElement>(`.ul-seite-deckel[data-deckel="${CSS.escape(seite)}"]`));
  }, [seite]);
  return host ? createPortal(children, host) : null;
}
