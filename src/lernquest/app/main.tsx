// Entry of Lernquest (…/lernquest/#<Klassencode>): the children's learning app, without the editor and the library.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-ext-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-ext-800.css';
import './lernquest.css';
import './karte.css';
import './runde.css';
import { LernquestApp } from './LernquestApp';
import { BilderRahmen } from './hochgeladen';
import { leichtAn, ruhigAn, setzeLeicht, setzeRuhig } from './speicher';

setzeRuhig(ruhigAn());
setzeLeicht(leichtAn());

const zeigen = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BilderRahmen>
        <LernquestApp />
      </BilderRahmen>
    </StrictMode>,
  );

// The Varianten-Labor (src/lernquest/labor): only in development and in the lab build; in the app's build the condition
// is false at build time and the lab is not in the bundle.
if (import.meta.env.DEV || import.meta.env.VITE_LABOR === '1') {
  const testdaten = import.meta.env.VITE_LABOR === '1';
  void import('../labor/start').then(async (l) => {
    await l.laborStart({ testdaten });
    zeigen();
    l.tafelZeigen({ testdaten });
  });
} else zeigen();

// The app on the device: opens at once the next time, also without internet (public/lernquest/sw.js).
if (import.meta.env.PROD && import.meta.env.VITE_LABOR !== '1' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`./sw.js?v=${__BUILD_ID__}`).catch(() => {});
  });
}
// A part that loads later is gone from the server after an update: start over once with the new version.
window.addEventListener('vite:preloadError', (e) => {
  const zuletzt = Number(sessionStorage.getItem('lernquest:neu-geladen') ?? 0);
  if (Date.now() - zuletzt < 60_000) return;
  sessionStorage.setItem('lernquest:neu-geladen', String(Date.now()));
  e.preventDefault();
  location.reload();
});

// A new link in the same tab (another class code, `#probe=…`) only changes the hash: start over with it, or the page
// would stay on what it showed before.
window.addEventListener('hashchange', () => location.reload());
