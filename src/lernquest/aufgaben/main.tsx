// Entry of the Aufgaben-Werkstatt (lernquest/aufgaben.html, 04.12.2026): every exercise format with its samples, played
// in the real round. Not in the production build (vite.config.ts lists only the app's pages); open it with
// `npm run spieltest` → http://localhost:4174/lernquest/aufgaben.html. `?spiel=<id>` shows one exercise alone (the frames
// of the overview and the check script scripts/aufgaben-pruefen.mjs use it).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '../app/lernquest.css';
import '../app/runde.css';
import './aufgaben.css';
import { AufgabenWerkstatt, Spiel } from './AufgabenWerkstatt';

const spiel = new URLSearchParams(location.search).get('spiel');
// In a frame of the overview, an input with autofocus (Schreiben) would scroll the whole overview to itself: focus there
// never scrolls.
if (spiel && window.top !== window.self) {
  const fokus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (o?: FocusOptions) {
    fokus.call(this, { ...o, preventScroll: true });
  };
}
// The Varianten-Labor works here too: every frame shows the choice, the overview has the panel.
void import('../labor/start').then(async (l) => {
  await l.laborStart();
  createRoot(document.getElementById('root')!).render(<StrictMode>{spiel ? <Spiel id={spiel} /> : <AufgabenWerkstatt />}</StrictMode>);
  if (!spiel) l.tafelZeigen();
});
