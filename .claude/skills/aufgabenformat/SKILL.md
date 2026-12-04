---
name: aufgabenformat
description: Add or change an exercise format of Lernquest (waehlen, luecke, schreiben … or a new one like Zahlenstrahl) and check it on every device size. Use for any change to how an exercise looks, is answered or is checked, and before releasing pool questions of a new kind.
---

# Ein Aufgabenformat bauen und prüfen

Lernquest's exercise formats live in many places; the completeness test (`src/lernquest/aufgaben/formate.test.tsx`)
names every one that is missing. Work through it in this order.

## Steps for a new format
1. **Type:** add the variant to `UebungArt` and its id to `UEBUNGS_ARTEN` in `src/lernquest/types.ts`. TypeScript now
   demands an entry in `FORMATE` (`src/lernquest/aufgaben/beispiele.ts`): German name, whether Claude may write it for
   the pool (`prompt`), whether the boss fight asks it (`boss`).
2. **Samples first:** at least two in `BEISPIELE` – a plain one and edge cases (long words, many options, numbers,
   pictures, English). Extend `falscheAntwort`.
3. **Rules** (`src/lernquest/rules.ts`): `Antwort` variant, `istRichtig`, `richtigeAntwort`, `loesungText`,
   `merksatz` (or null on purpose), `fehlgriffHinweis` if slips are possible.
4. **Reader and Claude** (`src/lernquest/fragenpool.ts`): `readUebung` (limits, ids), `kurzText`, and – when `prompt` –
   the drafting format in `poolSystem` (`- name: {"art":"…", …}` with rules) and `ausEntwurf`/`ohneZusatz`.
5. **Screen** (`src/lernquest/app/Uebungen.tsx`): a component in `UebungView`; keyboard (digits for answers, Enter,
   arrows where it is spatial), names for every button (`aria-label` where the text is empty), 44 px targets,
   `prueftSelbst` in `Runde.tsx` if it checks itself. Playful is welcome (Lernquest is a game): bounce, pop, sound –
   always without motion under „Bewegung reduzieren“ (`.lq-ruhig`, `prefers-reduced-motion`).
6. **Around it:** read-aloud texts (`src/lernquest/stimme.ts`), boss (`src/lernquest/boss.ts` `fragenAus`), teacher
   preview (`Vorschau` in `src/lernquest/teacher/Fragenpool.tsx`), playtest helper (`T.solve` in
   `scripts/spieltest-helfer.js`, the walkthrough and the check play every format with it).
7. **Check:** `npx vitest run src/lernquest/aufgaben` (completeness), then with `npm run spieltest` running:
   - look and play: http://localhost:4174/lernquest/aufgaben.html (filter by format, Gerät Handy/kleines Handy/iPad,
     „Richtig lösen“, „Falsch lösen“, „Einzeln“);
   - `npm run aufgaben -- <ordner>` plays every sample right and wrong on three sizes and checks each screen; exit 0 or
     it lists what is wrong; `<ordner>/index.html` shows all screenshots – look at them;
   - `npm run rundgang` for the whole app; `npm run typecheck`, `npx vitest run`, `npm run build` (exit codes).

## Let the user decide the look
Every visible change goes into the Varianten-Labor first (2–4 versions, the first is today): `src/lernquest/labor/`
(docs/lernquest.md „Varianten-Labor“). He switches them at https://noledge5.github.io/edutoolboxbuilder/labor/lernquest/
and pastes his „Wahl kopieren“ text into the chat; build the winner in and remove the switch.

## Checking pool questions from Claude
- In the workshop: „Eigene Aufgaben einfügen“, paste Claude's answer (`{"uebungen": [...]}`), play them.
- Automatically: save the answer as a file, `npm run aufgaben -- <ordner> --datei antwort.json --lang en`.

## Pitfalls
- `readUebung` must accept what `BEISPIELE` holds unchanged (the test round-trips through JSON).
- The check script reads the screen: keep `.lq-uebung`, `.lq-fuss.ok/.nein` and the classes `T.solve` uses.
- A finding „verdeckt“ means an answer sits under the footer; before answering it is a real bug, after answering the
  round glides the answers above the feedback (`Runde.tsx`).
