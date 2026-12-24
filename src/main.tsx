import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/caprasimo/400.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import '@fontsource/figtree/800.css';
import '@fontsource/kalam/400.css';
import '@fontsource/kalam/700.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-ext-400.css';
// Heading fonts of the subject designs (Fachdesigns) and the code block: Latin only, one weight each.
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-ext-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-ext-800.css';
import '@fontsource/archivo/latin-700.css';
import '@fontsource/archivo/latin-ext-700.css';
import '@fontsource/ibm-plex-sans-condensed/latin-600.css';
import '@fontsource/ibm-plex-sans-condensed/latin-ext-600.css';
import '@fontsource/sniglet/latin-800.css';
import '@fontsource/sniglet/latin-ext-800.css';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/patrick-hand/latin-ext-400.css';
import '@fontsource/rubik/latin-800.css';
import '@fontsource/rubik/latin-ext-800.css';
import '@fontsource/lilita-one/latin-400.css';
import '@fontsource/lilita-one/latin-ext-400.css';
import '@fontsource/bangers/latin-400.css';
import '@fontsource/bangers/latin-ext-400.css';
import '@fontsource/luckiest-guy/latin-400.css';
import '@fontsource/luckiest-guy/latin-ext-400.css';
import '@fontsource/dm-serif-display/latin-400.css';
import '@fontsource/dm-serif-display/latin-ext-400.css';
import '@fontsource/bricolage-grotesque/latin-700.css';
import '@fontsource/bricolage-grotesque/latin-ext-700.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-600.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import '@fontsource/jetbrains-mono/latin-ext-700.css';
import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/space-grotesk/latin-ext-700.css';
// The app's own faces (Papier, 11.12.2026): Vollkorn for heads, Hanken Grotesk for the interface, codes and figures.
import '@fontsource/vollkorn/latin-600.css';
import '@fontsource/vollkorn/latin-ext-600.css';
import '@fontsource/hanken-grotesk/latin-400.css';
import '@fontsource/hanken-grotesk/latin-ext-400.css';
import '@fontsource/hanken-grotesk/latin-500.css';
import '@fontsource/hanken-grotesk/latin-ext-500.css';
import '@fontsource/hanken-grotesk/latin-600.css';
import '@fontsource/hanken-grotesk/latin-ext-600.css';
// The worksheets' faces (src/sheet/blatt.css): titles, labels and the lesson code.
import '@fontsource/schibsted-grotesk/latin-700.css';
import '@fontsource/instrument-sans/latin-400.css';
import '@fontsource/instrument-sans/latin-500.css';
import '@fontsource/instrument-sans/latin-600.css';
import '@fontsource/dm-mono/latin-400.css';
import '@fontsource/dm-mono/latin-500.css';
import './styles/tokens.css';
import './ui/tokens.css';
import './sheet/sheet.css';
import './slides/slides.css';
import './sheet/fachdesigns.css';
import './sheet/faecher.css';
import './sheet/blatt.css';
import './sheet/moreblocks.css';
import './styles/app.css';
import './library/library.css';
import './ui/controls.css';
// Their views load later (App.tsx), their styles do not: board.css and module.css share rules, so the order counts.
import './library/module.css';
import './editor/editor.css';
import './styles/print.css';
import { App } from './App';
import { SperreRahmen } from './sperre/SperreRahmen';
import { watchModus } from './ui/modus';

// Hell oder Dunkel: public/modus.js set it before the first paint; this keeps following the system.
watchModus();

// Offline support and "Zum Home-Bildschirm" (only in the built app, not while developing).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`./sw.js?v=${__BUILD_ID__}`).catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SperreRahmen>
      <App />
    </SperreRahmen>
  </StrictMode>,
);
