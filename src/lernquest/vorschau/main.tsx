// Entry of the preview page (lernquest/vorschau.html, 04.12.2026): the teacher plays pool questions or a whole station
// as a child would, in the real round, inside the window „Als Kind spielen“ (teacher/AlsKind.tsx). No sign-in, no server.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-ext-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-ext-800.css';
import '../app/lernquest.css';
import '../app/runde.css';
import { VorschauSeite } from './VorschauSeite';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <VorschauSeite />
  </StrictMode>,
);
