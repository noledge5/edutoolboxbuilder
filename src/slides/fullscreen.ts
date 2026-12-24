// Full screen for presenting. On its own, so the buttons „Präsentieren“ elsewhere do not load the slides.
type FullscreenEl = HTMLElement & { webkitRequestFullscreen?: () => void };

/** Full screen for presenting, where the browser allows it (it needs a click or a key press first). */
export function enterFullscreen(doc: Document = document) {
  const el = doc.documentElement as FullscreenEl;
  try {
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else el.webkitRequestFullscreen?.();
  } catch {
    // Not allowed here (e.g. an iPhone): the slides still fill the window.
  }
}
