// The browser's own full screen for the village (24.12.2026): without address bar on computers, Android phones and
// Chromebooks. iPhones cannot do it and iPads lay an own cross over the page, so there the village just fills the window.
let unseres = false;

const apple = () => /iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;

/** Only out of a tap (browsers ask for one). Whether it works or not, the page fills the window anyway. */
export function vollbildAn() {
  const w = document.documentElement;
  if (document.fullscreenElement || apple() || typeof w.requestFullscreen !== 'function') return;
  w.requestFullscreen({ navigationUI: 'hide' }).then(
    () => (unseres = true),
    () => {},
  );
}

export function vollbildAus() {
  if (unseres && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  unseres = false;
}
