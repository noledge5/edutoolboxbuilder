// Starts the Varianten-Labor (04.12.2026): puts the stored choice on the page, follows changes from other windows and
// frames, in the lab build fills in the made-up child of the playtest (no server: scripts/spieltest-daten.js), and
// shows the panel. Loaded only in development and in the lab build (npm run labor, …/labor/lernquest/ on Pages).
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import datenUrl from '../../../scripts/spieltest-daten.js?url';
import { setzeLaborClips } from '../app/clips';
import { klasseErfinden } from './klasse-beispiel';
import beispielClip from './beispiel-clip.webm?url';
import { LABOR_ZEIGEN, ladeWahl, WAHL_SCHLUESSEL, wendeAn } from './varianten';
import { Tafel } from './Tafel';
import './varianten.css';

const skript = (src: string) =>
  new Promise<void>((fertig) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = s.onerror = () => fertig();
    document.head.appendChild(s);
  });

export async function laborStart({ testdaten = false }: { testdaten?: boolean } = {}) {
  wendeAn(ladeWahl());
  // the stand-in clip for the weekly goal (recorded 05.12.2026 from the hero and the fox); not in walkthroughs and checks
  if (!navigator.webdriver || localStorage.getItem(LABOR_ZEIGEN) === '1') setzeLaborClips([beispielClip]);
  window.addEventListener('storage', (e) => e.key === WAHL_SCHLUESSEL && wendeAn(ladeWahl()));
  if (testdaten && !localStorage.getItem('lernquest:daten')) await skript(datenUrl);
  // no server in the lab build: the class page and the village get a made-up class (not in development: the walkthrough
  // answers those calls itself)
  if (testdaten) klasseErfinden();
}

/** The panel – not in automated browsers (walkthrough, checks), unless localStorage['lernquest:labor'] is '1'. */
export function tafelZeigen({ testdaten = false }: { testdaten?: boolean } = {}) {
  if (navigator.webdriver && localStorage.getItem(LABOR_ZEIGEN) !== '1') return;
  const el = document.createElement('div');
  el.id = 'lq-labor';
  document.body.appendChild(el);
  createRoot(el).render(createElement(Tafel, { testdaten }));
}
