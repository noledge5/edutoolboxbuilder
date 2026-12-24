# Design: Arbeitsblatt-Baukasten

The locked system of the app around the worksheets. Every Hallmark run reads this first and screens share it. Change it on purpose; the file is the rule. The worksheets and slides have their own system (`src/styles/tokens.css`, Organic, and `src/sheet/blatt.css`); the chrome never reaches into them.

## System
- Genre: modern-minimal
- Shape of the first page: app screen (sidebar + class board)
- Theme: Garden as **Papier** (by request: whiter, papery, few rounded corners, away from the usual AI look), since 11.12.2026; before: Ultraviolet (06.12.2026), Dose (26.11.2026)
- Axes: light + dark / serif display / warm · posture: committed · ground: white paper with a faint fibre, the A4 sheet the brightest thing on it
- Modes: Hell, Dunkel, Wie das System (`data-mode` on `<html>`, set before the first paint by `public/modus.js`, kept by `src/ui/modus.ts`; one setting per device, in localStorage, not synced)

## Tokens
`src/ui/tokens.css` is the source of truth. The roles (light; the dark block re-derives each):
```css
:root {
  --ui-paper: oklch(98.3% 0.006 95);  --ui-paper-2: oklch(96.3% 0.009 95);  --ui-paper-3: oklch(93.6% 0.012 95);  --ui-desk: oklch(95% 0.009 95);
  --ui-surface: oklch(99.5% 0.003 95);  --ui-ink: oklch(23% 0.05 152);  --ui-ink-2: oklch(33% 0.045 150);  --ui-muted: oklch(45% 0.03 142);
  --ui-rule: oklch(89% 0.012 110);  --ui-rule-2: oklch(64% 0.03 140);
  --ui-accent: the ink without a subject, the subject's ink inside one (see Subjects);  --ui-on-accent: oklch(98.5% 0.006 95);
  --ui-danger / --ui-good / --ui-warn: toned to the paper;  --ui-grain: an SVG fibre on the shell and the sidebar
  --ui-font-display: "Vollkorn" 600, lining figures;  --ui-font: "Hanken Grotesk" 400/500/600;  --ui-font-mono: the text face with tabular figures
  --ui-radius-control / box / card: 3px;  depth: hairlines; only menus and dialogs cast a short shadow (--ui-shadow-pop)
}
:root[data-mode='dark'] { paper oklch(19.5% 0.01 100), surface 23%, ink 94%, rules 33% / 56%; cards are lighter than the canvas, no shadows }
```
On `<body>` the shared Organic names (`--color-text`, `--color-neutral-*`, `--color-accent-*`) are re-pointed to these (the neutral ramp runs from a quiet fill at 100 to strong text at 900 in both modes); `.ws-page`, `.sl-slide` and `.grading-page` point them back and stay `color-scheme: light`, so a sheet looks the same in the app, in dark mode and in print. In Dunkel the screen dims them (`data-paper` on `<html>`: Gedimmt by default, Warm, or Hell; a CSS filter on `.ws-page`/`.sl-slide` inside `@media screen`), so the white sheet does not glare; presenting, the speaker view, exports and print show the full sheet. Things that are dark in both modes (the presenting screen, chips over pictures, the Ampel) use `--ui-beamer-black` and `--ui-chip-dark`, never the flipping neutral ramp.

## Subjects
- Colour belongs to the subjects. Each of the seven subject colours has a hue (`SUBJECT_HUE` in `src/library/subjectColor.ts`, at least 30° apart); lightness and chroma come from `--sa-*` in tokens.css, different in light and dark, so contrast holds in both.
- `subjectTint()` sets `--ui-accent`, `-deep`, `-soft`, `-wash`, `--ui-focus` and the shared `--color-accent-*` on the subject scope, the sidebar's subject and the recent-lesson cards: inside a subject the primary button, chosen chips, the current place, focus, tabs and progress take its ink. `--subject-mark` is its small square swatch.
- Without a subject (Lernquest, settings outside a subject) the ink itself signals.

## Controls
- Every control is cut at 3px, 32 to 40 px tall. Primary: filled with the accent, the deep step on hover. Secondary: an inset hairline of the second rule, ink on hover; quiet (no line) in a top bar. Press: scale 0.97.
- Choices: hairline chips, the accent's pale step and an accent line when chosen, never wrapped. Fields: an inset hairline of the second rule, ink on hover, the accent on focus.
- Disabled: a paler ink, no line, the not-allowed cursor; never only faded.
- Codes and numbers (K9 M1 S2, counts, weeks): Hanken Grotesk with tabular figures, muted. Heads: Vollkorn 600 with lining figures, tracked -0.01 em. Labels: Hanken Grotesk 500, sentence case, never tracked capitals. No weight above 600 in the chrome.
- Icons are drawn free at text size in the text's colour: no coins, no tiles.

## Screens
- Every library screen opens with a plain head on the paper: the subject's swatch and name, the title in Vollkorn, figures in muted text, the actions at the right with one primary (Neues Modul, Neue Stunde; on the year plan Drucken), then a hairline. The sidebar is the navigation; where you are is the one white slip ruled in the subject's ink (only one row at a time).
- Class board: modules as white cards drawn with a hairline, each with its first real sheet on a paper tray; a planned or empty module carries a quiet tag; progress is a 2px line. Cards never move on hover.
- Module page: lessons first, one white row each with its real sheets fanned on a paper tray (a planned lesson: a blank dashed sheet); title, Lehrwerk, role and plan are quiet fields that show their line on hover. Tabs underlined in the accent; counts are plain muted numbers.
- Year plan: the year as a strip of weeks (holidays hatched, a line at this week), each module a pale bar in the subject's ink (dashed while only planned); below it the modules and weeks as tables.
- Editor and slides: a paper bar (back, topic key, path as crumbs over the title, undo, Bearbeiten/Vorschau, the menus, the one primary). The toolbox is a grid of white keys; the subject's favourites on a paper tray; the Ablage a dashed tray. Selection on the page is the subject's ink. What belongs to a chosen block (frame, handles at the right and lower edge, its bar beside the sheet, the quiet „+“ in the margin) lies above the page, so nothing on the sheet moves for it and nothing of it is printed. Text is written on the sheet itself; the panel holds what has no place there, the rare settings of a task closed under „Mehr zur Aufgabe“. Over chosen words stands a small ink bar (Fett, Farbe, Lücke), below them on a touch screen, where the system puts its own menu above. What can be made out of a block comes first in the menu of its place and in the panel, as keys with the picture and name of the task.
- Settings: Darstellung (Hell, Dunkel, Wie das System) and Blätter im Dunkelmodus (Gedimmt, Warm, Hell) apply at once on this device; the subject colours are square swatches.
- Ranges in the chrome are written with "bis" (KW 38 bis 42), never with a dash; meta is set apart by space or crumbs, never joined with middle dots.

## Motion
- Character: calm; press and hover only, 120 to 220 ms, one easing; rings appear at once; under reduced motion everything ends at once.
- In the editor movement also shows where something went: blocks glide to their new place in 200 ms, the insert menu opens where the block will stand. Never while writing, never on the first look at a page.

## Details
Seventeen small things that show when a page goes live (24.12.2026, after a reel the teacher chose). Check them on every new screen.
1. Edges: everything in a group begins at one edge.
2. Link preview: each page has a title, a description and `og:` tags (`index.html`, `a/`, `lernquest/`).
3. Movement is smooth (transform and opacity, no steps); only the timer blinks on purpose.
4. Colours: steps of one hue, no mix (Tokens, Subjects).
5. Buttons: short labels on one line, also at 360 px.
6. Gradients are long and soft, never a hard band.
7. Codes to type: a zero that cannot be read as O (JetBrains Mono), and typed O, I, L, U are read as 0, 1, 1, V (`codeZeichen`).
8. A group fades as a whole, not part by part.
9. Marked text has air around it and keeps it when it wraps.
10. Good, bad and links have tones of the palette, not plain green, red and blue.
11. Focus is always visible; a field may show it with its line and a ring.
12. Nothing pushes the page sideways: long words and addresses break.
13. No thin weights (400 and up).
14. Meaning never by colour alone: right and wrong also carry a check or a cross.
15. Heights on the phone in `dvh` or `svh` (with `vh` before it as a fallback).
16. Shadows take the tone of the ground, never black.
17. An opening quotation mark in large text hangs in the margin (`.is-hanging`).

## Exports
`src/ui/tokens.css` and `src/ui/controls.css` in this project.
