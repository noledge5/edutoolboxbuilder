# Handoff – 14.12.2026 (Papier und Dunkelmodus live; Plan „Blatt im Unterricht“; zwei Zwischenstände pausiert)

## Ziel
Ab dem Halbjahr (Februar 2027) planen drei Lehrkräfte Englisch 5 gemeinsam im Baukasten (Plan:
`docs/plan-gemeinsam-2027.md`). Neu (Wunsch 14.12.): „GoodNotes im Baukasten“, also das Blatt im Unterricht mit Stift,
Tastatur, Textfeldern und Bildern, im Einklang mit den Folien. Plan mit Prüfung und Gegenkritik: `docs/plan-unterricht.md`.

## Stand
- Live (main): Figurenrunde Englisch 5 (#194); Oberfläche „Papier“ mit eigenen Fachfarben und Dunkelmodus (#195,
  System in `design.md`); im Dunkelmodus gedimmte Blätter und Folien, Einstellungen → Darstellung → „Blätter im
  Dunkelmodus“ (#196).
- Pausiert, nur lokal committet, nicht gepusht (Worktrees unter `.claude/worktrees/`):
  - `claude/neue-bausteine` (4d273b0): 8 neue Blatt-Bausteine (Reihenfolge, Sortieren, Zeitstrahl, Steckbrief,
    Fehlertext, Kreuzworträtsel, Wortgitter, Diagramm) und 4 Folienarten (Zeitstrahl, Diagramm, Bild beschriften,
    Fehler finden); Typecheck und neue Tests grün. Offen: „Aus dem Arbeitsblatt einfügen“ für die neuen Folien,
    `npm run anleitung`, alle Prüfungen, Bildschirmfotos der Folien, Roadmap.
  - `claude/lernquest-lehrkraft-neu` (bed5cfd): Lernquest-Klassen in der Seitenleiste, Kopf je Klasse, sechs Bereiche,
    Variante A (Reiter) und B (eine Seite mit Inhaltsverzeichnis, nur mit `?labor`), CSS auf Token; 1148 Tests grün.
    Offen: Kritik und Feinschliff, Doku, Build, Rundgang, Ausliefern, Wahl der Lehrkraft.
  - `claude/mappe-labor`: leer (gestoppt, bevor etwas gebaut war); kann weg.
- Tests auf main: 1134 grün, Typecheck, Build, Rundgang ohne Funde (12.12.).

## Nächste Schritte
Reihenfolge und Kriterien in `docs/plan-unterricht.md` (S0 bis S10, P1 bis P6). Die Antworten der Lehrkraft vom 14.12.
stehen dort. Jetzt S0: neue Bausteine fertig und live, Rundgang-Schritte fürs heutige Präsentieren, Playwright-WebKit;
parallel S1, das iPad-Labor (Blatt beschriften hat Priorität 1, externe PDFs kommen als S6 direkt danach). B3
(Abgleich je Raum) ist der kritische Pfad für den Probelauf Ende Januar; davor die Tafelbilder aus der Stunde lösen (S2).

## Wichtig zu wissen
- Begriffe: **Stunde** (nicht „Stundenpaket“, das ist die Datei), **Modul** (nicht „Einheit“), Jahresplan ist eine
  **Abmachung, kein Kalender**. Siehe `CONTEXT.md`; neue Begriffe dort nachtragen.
- Schüler sehen nie Niveau oder Schwierigkeit (Blatt, Fußzeile, Folien, digitale Fassung).
- Modulnummern ändern sich beim Ziehen; `lesson.doc.code` kann veralten, angezeigt wird es über `docForLesson`.
- Folien-Agent: Ablauf und Aufträge in `src/ai/slidesAgent.ts`, Bilder in `src/ai/slidePictures.ts`, Zeichnen in
  `src/slides/shots.ts` + `SlideShooter.tsx` (SVG-foreignObject; Safari/WebKit nie geprüft, gibt es kein Bild, prüft
  Claude nur mit Messungen). Kosten etwa 0,20–0,40 $ je Durchgang. Der Rundgang-Schritt „folien-agent“ spielt Claude,
  Openverse und Commons per `page.route` nach.
- Planungsgespräch: bei Folien im Baukasten schon da (Rückfragen-Karten); bei Stunden fällt die Regel „im Baukasten
  keine Rückfragen“ erst mit C3. Widerspruch für C1: `src/ai/lesson.ts` sagt „Keine Folien“, `ClaudeDialog.tsx`
  sagt, Claude baue die Folien mit.
- Gemeinsam planen ist nur außerhalb der Live-App sichtbar (`GEMEINSAM_SICHTBAR`), bis B3 läuft. Der Server legt
  Räume beim ersten Zugriff selbst an (höchstens 50), B2 braucht keine Migration.
- Der KI-Schlüssel der Lehrkraft soll im gemeinsamen Curriculum mitreisen (ihr Wunsch); empfohlen: eigener Schlüssel
  nur dafür, mit Ausgabengrenze.
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
  `.hallmark/` und `supabase/.temp/` nie committen. Nach sichtbaren Änderungen `npm run rundgang:baukasten`.
- Impeccable (pbakaus/impeccable, Apache 2.0) liegt als Skill unter `~/.claude/skills/impeccable`. Das Prüfprogramm
  `scripts/impeccable` lädt eine Programmdatei und wurde von der Rechteprüfung blockiert; Kritik deshalb nach den
  Playbooks (`reference/critique.md`, `craft-floor.md`, `polish.md`) mit Bildschirmfotos aus Playwright.
- Bildschirmfotos aus einem Worktree: Der Vite-Dev-Server liefert dort die Schriften nicht (403). Stattdessen
  `npx vite build --mode demo --outDir <scratch>` und `npx vite preview --outDir <scratch> --port 51xx`.
- Oberfläche und Blätter sind zwei Systeme: `--ui-*` in `src/ui/tokens.css` für die Oberfläche (hell und dunkel über
  `data-mode`), Organic in `src/styles/tokens.css` und `src/sheet/*.css` für Blätter und Folien (bleiben hell; im
  Dunkelmodus nur am Bildschirm gedimmt über `data-paper`).
