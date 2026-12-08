# Handoff – 08.12.2026 (Plan „Gemeinsam planen“ steht; Niveau weg von Schülerseiten)

## Ziel
Ab dem Halbjahr (Februar 2027) planen drei Lehrkräfte Englisch 5 gemeinsam im Baukasten. Dazu: ein Jahresplan zum
Schieben, Wortfelder, Kompetenzen, Materialpool und Nachbereitung, dann das Teilen, dann alle KI-Anweisungen sichtbar,
dann Folien auf Keynote-Niveau. Lernquest ruht weiter (Paket 2: `git show a2a74a5:HANDOFF.md`).

## Stand
- #175 live: Schüler sehen kein Niveau mehr (Fußzeile der Niveau-Fassung ohne „G“, Folien ohne Sterne und ohne
  „Profi-Aufgabe“; ältere Folien werden beim Lesen bereinigt).
- #176 gemergt (nur Doku): `docs/plan-gemeinsam-2027.md` (Entscheidungen der Fragerunde, Schritte A–D, Risiken),
  `CONTEXT.md` (Begriffe, neu), ADR 0002 (gemeinsames Curriculum ohne Konten), ADR 0003 (Folien wieder Hauptweg).
- Tests grün: 1021, Typecheck, Build. Auf GitHub nur `main` und `archiv`, keine Worktrees.

## Nächste Schritte (je einer pro Session, neuer Branch von `main`)
1. **A1 Module ziehen** im Jahresband (Maus, Finger, Tastatur), Länge am Rand ziehen, Nummern passen sich an,
   Rückgängig. Heute geht Reihenfolge nur über die Modul-Nr. (`ModuleView.tsx`), das Band ist nur Anzeige
   (`YearPlanView.tsx`, `yearplan.ts` `planModules`). dnd-kit gibt es schon (Editor).
2. A2 Stunden verschieben/einsetzen/herausnehmen mit didaktischen Hinweisen; A3 Wortfelder; A4 Kompetenz-Jahresüberblick;
   A5 Materialpool mit Audio; A6 Nachbereitung (Plan, Teil A).
3. **Spätestens Mitte Januar** mit B (gemeinsames Curriculum) beginnen, auch wenn A nicht fertig ist; Probelauf mit den
   Kolleg:innen bis Ende Januar.

## Wichtig zu wissen
- Begriffe: einzelne Stunde heißt **Stunde** (nicht „Stundenpaket“, das ist die Datei), „Einheit“ heißt **Modul**,
  Jahresplan ist eine **Abmachung, kein Kalender**. Siehe `CONTEXT.md`, bei neuen Begriffen dort nachtragen.
- Schüler sehen nie Niveau oder Schwierigkeit (Blatt, Fußzeile, Folien, digitale Fassung).
- Die KI führt vor Stunden und Folien ein **Planungsgespräch** (eine Frage nach der anderen, mit Vorschlag), künftig
  auch im Baukasten; die Regel „im Baukasten keine Rückfragen“ fällt mit Schritt C3.
- Gefundener Widerspruch (Schritt C1): `src/ai/lesson.ts` sagt „Keine Folien“, `src/library/ClaudeDialog.tsx` sagt,
  Claude baue die Folien mit.
- Der KI-Schlüssel der Lehrkraft soll im gemeinsamen Curriculum mitreisen (ihr Wunsch); empfohlen: eigener Schlüssel
  nur dafür, mit Ausgabengrenze.
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
  `.hallmark/` und `supabase/.temp/` nie committen. Nach sichtbaren Änderungen `npm run rundgang:baukasten`.
