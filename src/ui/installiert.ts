/** Opened from the home screen or the dock: an app without the browser's bar; on the iPad with a storage of its own. */
export const installiert = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
