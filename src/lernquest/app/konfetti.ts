// Confetti with real flight (22.12.2026): canvas-confetti (github.com/catdad/canvas-confetti, ISC) throws the pieces, gravity
// and air do the rest; before, pieces fell straight down as CSS animations. Loaded on demand (4 KB), so the start of the
// app does not wait for it. Colours only from the app's tokens. „Bewegung reduzieren“: nothing flies.
import { ruhig } from '../figuren/Figur';

type Werfer = ReturnType<typeof import('canvas-confetti').create>;
let werfer: Werfer | undefined;
/** Without its web worker (24.12.2026): the page's security rule (CSP) allows no worker from a blob. Chrome falls back by
 *  itself, but a browser that only reports the refusal later would never show a piece. */
const laden = () => import('canvas-confetti').then((m) => (werfer ??= m.default.create(undefined, { resize: true, useWorker: false })));

/** Fetches the confetti ahead of the moment (at the start of a round); a failure just means no confetti. */
export const konfettiHolen = () => void laden().catch(() => {});

const FARBEN = ['--lq-gold', '--lq-primary', '--lq-antwort-1', '--lq-antwort-2', '--lq-antwort-4', '--lq-herz'];
const farben = () => {
  const s = getComputedStyle(document.documentElement);
  return FARBEN.map((f) => s.getPropertyValue(f).trim()).filter(Boolean);
};

const werfen = (f: (k: Awaited<ReturnType<typeof laden>>) => void) => {
  if (ruhig()) return;
  void laden().then((k) => ruhig() || f(k), () => {});
};

/** A burst out of the middle of an element, e.g. the star just won. */
export function salveAus(el: Element | null, n = 26, gold = false) {
  const r = el?.getBoundingClientRect();
  if (!r?.width) return;
  const origin = { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight };
  werfen((k) => void k({ particleCount: n, spread: 360, startVelocity: 17, gravity: 0.9, ticks: 55, scalar: 0.75, origin, colors: gold ? farben().slice(0, 1) : farben(), shapes: gold ? ['star'] : ['square', 'circle'], zIndex: 60 }));
}

/** The big moment: from both lower corners towards the middle; `stark` a second time. Returns what stops the second. */
export function kanonen(stark = false): () => void {
  const wurf = (n: number) =>
    werfen((k) => {
      const alle = { particleCount: n, spread: 62, startVelocity: Math.min(62, 34 + innerHeight / 40), ticks: 120, gravity: 1.15, colors: farben(), shapes: ['square', 'circle'] as ('square' | 'circle')[], zIndex: 60 };
      void k({ ...alle, angle: 62, origin: { x: 0, y: 0.82 } });
      void k({ ...alle, angle: 118, origin: { x: 1, y: 0.82 } });
    });
  wurf(stark ? 60 : 36);
  if (!stark) return () => {};
  const t = window.setTimeout(() => wurf(40), 480);
  return () => window.clearTimeout(t);
}
