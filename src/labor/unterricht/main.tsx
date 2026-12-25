// Entry of the lab "Unterricht" (…/labor/unterricht/, only in the lab build): write on a worksheet with the pencil.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// The worksheet's faces, as in the app (src/main.tsx); a face is only fetched when a page uses it.
import '@fontsource/caprasimo/400.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import '@fontsource/figtree/800.css';
import '@fontsource/kalam/400.css';
import '@fontsource/kalam/700.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-ext-400.css';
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
import '@fontsource/vollkorn/latin-600.css';
import '@fontsource/vollkorn/latin-ext-600.css';
import '@fontsource/hanken-grotesk/latin-400.css';
import '@fontsource/hanken-grotesk/latin-ext-400.css';
import '@fontsource/hanken-grotesk/latin-500.css';
import '@fontsource/hanken-grotesk/latin-ext-500.css';
import '@fontsource/hanken-grotesk/latin-600.css';
import '@fontsource/hanken-grotesk/latin-ext-600.css';
import '@fontsource/schibsted-grotesk/latin-700.css';
import '@fontsource/instrument-sans/latin-400.css';
import '@fontsource/instrument-sans/latin-500.css';
import '@fontsource/instrument-sans/latin-600.css';
import '@fontsource/dm-mono/latin-400.css';
import '@fontsource/dm-mono/latin-500.css';
import '../../styles/tokens.css';
import '../../ui/tokens.css';
import '../../sheet/sheet.css';
import '../../sheet/fachdesigns.css';
import '../../sheet/faecher.css';
import '../../sheet/blatt.css';
import '../../sheet/moreblocks.css';
import '../../ui/controls.css';
import './labor.css';
import { watchModus } from '../../ui/modus';
import { Labor } from './Labor';
import { antwortenLesen } from './pruefliste';
import { ladeAntworten, ladeOffenes } from './speicher';
import { ladeWahl, wendeAn } from './varianten';
import { wacheAnbringen } from './wache';

// Hell oder Dunkel as in the app (public/modus.js set it before the first paint); the pages stay bright in both.
watchModus();
wendeAn(ladeWahl());
wacheAnbringen();
// Safari's own pinch zoom (on the Mac's trackpad and outside the surface on the iPad) would zoom the whole page
for (const art of ['gesturestart', 'gesturechange']) document.addEventListener(art, (e) => e.preventDefault());
// the same in Chrome on the Mac: a trackpad pinch comes as ctrl + wheel; over the bars and the lab it must not zoom the page
document.addEventListener('wheel', (e) => e.ctrlKey && e.preventDefault(), { passive: false });

async function starten() {
  const [offen, antworten] = await Promise.all([ladeOffenes().catch(() => null), ladeAntworten().catch(() => antwortenLesen(null))]);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Labor start={offen} antworten={antworten} />
    </StrictMode>,
  );
}
void starten();
