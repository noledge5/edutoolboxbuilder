// What a child's phone loads at the start stays small (22.12.2026): two helper functions once pulled the Baukasten's block
// types, slides and 2000 icons into Lernquest (about 80 kB packed). This follows the imports from main.tsx on.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '../..');

/** Every file loaded at once from `start`; `import type` and `import(…)` do not count. */
function geladen(start: string): { dateien: string[]; pakete: string[] } {
  const dateien = new Set<string>();
  const pakete = new Set<string>();
  const gehe = (f: string) => {
    if (dateien.has(f)) return;
    dateien.add(f);
    for (const [, von] of readFileSync(f, 'utf8').matchAll(/^(?:import|export)\s+(?!type\b)(?:[^;'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
      if (!von.startsWith('.')) pakete.add(von);
      else {
        const p = join(dirname(f), von);
        const ziel = [p, `${p}.ts`, `${p}.tsx`, join(p, 'index.ts')].find((x) => /\.tsx?$/.test(x) && existsSync(x));
        if (ziel) gehe(ziel);
      }
    }
  };
  gehe(start);
  return { dateien: [...dateien].map((f) => relative(SRC, f).replaceAll('\\', '/')), pakete: [...pakete] };
}

it('the children’s app does not load the Baukasten', () => {
  const { dateien, pakete } = geladen(join(SRC, 'lernquest/app/main.tsx'));
  expect(dateien.length).toBeGreaterThan(50);
  expect(dateien.filter((f) => !f.startsWith('lernquest/')).sort()).toEqual(['model/text.ts', 'model/zufall.ts', 'share/normalize.ts', 'share/server.ts', 'sync/QrScanner.tsx']);
  expect(pakete.filter((p) => /lucide|immer|uqr|jsqr|canvas-confetti|supabase/.test(p))).toEqual([]);
  expect(dateien).not.toContain('lernquest/app/Boss.tsx');
  expect(dateien).not.toContain('lernquest/app/Probe.tsx');
  // The treasure chamber (24.12.2026): its scene, the flying pieces and the ways out of the chest
  for (const f of ['app/Truhe.tsx', 'app/Buehne.tsx', 'app/teilchen.ts', 'app/auftritte.ts', 'app/Schaustueck.tsx', 'figuren/schatzkammer.tsx']) expect(dateien).not.toContain(`lernquest/${f}`);
  // Dorf 2.0: rooms, furniture and stories come when the child goes there
  for (const f of ['app/HausInnen.tsx', 'app/Geschichte.tsx', 'app/Schmiede.tsx', 'app/Heldenpfad.tsx', 'figuren/moebel.tsx', 'figuren/moebelAussen.tsx']) expect(dateien).not.toContain(`lernquest/${f}`);
});
