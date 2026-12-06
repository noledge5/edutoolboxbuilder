# Design: Arbeitsblatt-Baukasten

The locked system of the app around the worksheets. Every Hallmark run reads this first and screens share it. Change it on purpose; the file is the rule. The worksheets and slides have their own system (`src/styles/tokens.css`, Organic, and `src/sheet/blatt.css`); the chrome never reaches into them.

## System
- Genre: modern-minimal
- Shape of the first page: app screen (sidebar + class board)
- Theme: Ultraviolet, lavender colourway (dealt 2/3, seed worksheet-lesson-builder-teacher-d13c·eb728414·2026-12-06·r0), since 06.12.2026; before: Dose (26.11.2026)
- Axes: light/geometric-sans/cool · posture: committed · ground: lavender paper, the A4 sheet the only true white

## Tokens
`src/ui/tokens.css` is the source of truth. The roles:
```css
:root {
  --ui-paper: oklch(96% 0.016 300);  --ui-paper-2: oklch(93.2% 0.024 300);  --ui-paper-3: oklch(90% 0.032 300);  --ui-desk: oklch(91.5% 0.022 300);
  --ui-surface: oklch(99.3% 0.005 300);  --ui-ink: oklch(19% 0.02 300);  --ui-ink-2: oklch(30% 0.03 300);  --ui-muted: oklch(46% 0.05 300);
  --ui-rule: oklch(86% 0.035 300);  --ui-rule-2: oklch(70% 0.08 295);
  --ui-accent: oklch(50% 0.25 290);  --ui-accent-deep: oklch(43% 0.22 290);  --ui-accent-soft: oklch(88% 0.07 295);  --ui-accent-wash: oklch(94% 0.035 295);
  --ui-on-accent: oklch(98% 0.01 300);  --ui-focus: oklch(50% 0.25 290);  --ui-danger: oklch(50% 0.19 27);
  --ui-font-display: "Outfit" 500;  --ui-font: "Onest" 400/500/600;  --ui-font-mono: "JetBrains Mono" 400;
  --ui-radius-control: 999px;  --ui-radius-box: 10px;  --ui-radius-card: 16px;  depth: a hairline and one soft shadow (--ui-shadow-*).
}
```
On `<body>` the shared Organic names (`--color-text`, `--color-neutral-*`, `--color-accent-*`) are re-pointed to these; `.ws-page` and `.sl-slide` point them back, so a sheet looks the same in the app and in print.

## Subjects
- A subject is identity, never a signal: `subjectTint()` gives `--subject-mark`, shown only as a small square swatch (sidebar, class head). No tinted bands or trays. The violet does every signal.

## Controls
- Every control is a pill, 32 to 40 px. Primary: filled violet, deep violet on hover. Secondary: an inset ring of the second rule, ink on hover; quiet (no ring) in a top bar. Press: scale 0.97.
- Choices: pills, pale violet with a violet ring when chosen. Fields: a pill for one line, a 10 px box for several; ring of the second rule, ink on hover, violet on focus.
- Disabled: a paler ink, no ring, the not-allowed cursor; never only faded.
- Codes and numbers (K9 · M1 · S2, counts, weeks): JetBrains Mono 400. Heads: Outfit 500, tracked -0.02 to -0.03 em. Labels: Onest 500, sentence case, never tracked capitals. German capitalises nouns, so the theme's lowercase heads are set aside.

## Screens
- Every library screen opens with a plain head on the paper: the subject's swatch and name, the title in Outfit, figures in muted Onest, the actions at the right with one primary (Neues Modul, Neue Stunde; on the year plan Drucken), then a hairline. The sidebar is the navigation; where you are is the one violet-ringed row.
- Class board: modules as white cards, each with its first real sheet on a lavender tray; a planned or empty module carries a quiet pill tag.
- Module page: lessons first, one white row each with its real sheets fanned on a lavender tray (a planned lesson: a blank dashed sheet, an outlined row); title, Lehrwerk, role and plan are quiet fields that show their ring on hover. Module data in a side panel. Tabs underlined in violet.
- Year plan: the year as a strip of weeks (holidays hatched, a violet line at this week), each module a pale violet pill bar (dashed while only planned); below it the modules and weeks as tables.
- Editor: a lavender bar (back, topic key, path over the lesson's title, undo, Bearbeiten/Vorschau, the menus, the one primary Drucken / PDF). The toolbox is a grid of white keys, two to a row, a violet ring on hover; the subject's favourites on a lavender tray; the Ablage a dashed tray. The page's guide columns show only while a block is dragged. Selection on the page is the violet.
- Slides view: the same bar, rail and panel as the editor; an empty lesson says what to do in one head and one sentence.
- Ranges in the chrome are written with "bis" (KW 38 bis 42), never with a dash.

## Motion
- Character: calm; press and hover only, 120 to 220 ms, one easing; rings appear at once; under reduced motion everything ends at once.

## Exports
`src/ui/tokens.css` and `src/ui/controls.css` in this project.
