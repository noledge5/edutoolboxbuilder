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
import { LernquestApp } from './LernquestApp';
import { BilderRahmen } from './hochgeladen';
import { ruhigAn, setzeRuhig } from './speicher';

setzeRuhig(ruhigAn());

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

// A new link in the same tab (another class code, `#probe=…`) only changes the hash: start over with it, or the page
// would stay on what it showed before.
window.addEventListener('hashchange', () => location.reload());
