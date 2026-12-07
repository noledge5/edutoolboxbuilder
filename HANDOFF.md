# Handoff – 07.12.2026 (Baukasten: KI, Klassenarbeit, Druckhelfer, Rundgang im CI; Lernquest ruht)

## Ziel
Arbeitsblatt-Baukasten alltagstauglich machen (Wunsch 06.12.: testen, Fehler beheben, Prompts und KI verbessern, neues
Aussehen, Benutzbarkeit). Lernquest ruht auf Wunsch der Lehrkraft (06.12.2026).

## Stand
- Alles gemergt und live (Pages-Deploy grün), Branches gelöscht: #168 Aussehen „Ultraviolet“ (Hallmark), #169 Seiten
  passen von selbst, Stunden bauen aufeinander auf, #170 Bedienung, #171 KI robuster (Wachhund, Kosten ohne Ergebnis,
  „Antwort reparieren“, Preise), #172 Browser-Rundgang in der CI, #173 Klassenarbeit mit KI, #174 Druckhelfer (A5, Korrekturbogen).
- Tests grün: 1019 (07.12.), Typecheck, Build, Labor-Build, `npm run rundgang:baukasten`.
- KI-Wege nur mit nachgebauter API/Antwort geprüft; echte Anfragen mit Schlüssel kosten Geld, nur mit Zustimmung.
- Aufgeräumt 07.12.: auf GitHub nur `main` und `archiv`, keine Worktrees; nie gemergte alte Branches als Tags `archiv/<name>`.

## Nächste Schritte (je einer pro Session, neuer Branch von `main`)
1. Klassen und Kalender („Diese Woche“, gehalten, Nachbereitung, neues Schuljahr): erst die drei offenen Fragen an die
   Lehrkraft klären, Antworten stehen aus: Stundenplan eintragen? Klasse = Fach + Stufe + Buchstabe („Geo 9b“)?
   Nachbereitung = Notiz, was lief und was offen blieb, die die nächste Stunde und die KI kennen?
2. Rückmeldungen der Lehrkraft aus einer echten Stunde oder Klassenarbeit einarbeiten.
3. Lesefreundliche Fassung (größere Schrift braucht neuen Seitenumbruch), Vorlagen je Blatt-Typ, Vorlesen.
4. Mit der Lehrkraft: Test auf echtem iPad/Mac (Safari); Abgleich-Serverdaten löschen (braucht Supabase-Freigabe).
5. Lernquest, wenn es weitergeht: Paket 2 „die Runde lehrt besser“ (`git show a2a74a5:HANDOFF.md`, `docs/lernquest.md`).

## Wichtig zu wissen
- Simulationen (Runde 7) sind ausgelagert: Sie entstehen in Claude Code mit dem Skill „visualite“ (Lehrkraft, 07.12.).
  Ein Repo dieses Namens war auf GitHub nicht zu finden (nächster Treffer `qlawd/visualise`); Link erfragen.
- Bauen mit KI läuft bewusst über den Chat; der Schlüssel dient „Stunde prüfen“, Bildern, PDF und der Reparatur.
  Preise in `src/ai/prices.ts` (Preisseite platform.claude.com, geprüft 06.12.).
- Klassenarbeit = Stunde mit Rolle `leistung`: Auftrag in `src/ai/lesson.ts` (`EXAM_TASK`, `examText`), Prüfung
  `EXAM_CHECK` in `src/ai/check.ts`, Korrekturbogen `src/editor/grading.ts`, A5-Druck über `print-2up` in `src/styles/print.css`.
- `DIDACTICS_BRIEF` in `src/claude/instructions.ts` muss zu `src/claude/anleitung.md` passen.
- Nach sichtbaren Änderungen `npm run rundgang:baukasten` (läuft auch in der CI; bei Fund Bilder als Artefakt).
  Demo mit Beispieldaten: `npm run demo` (Port 5181).
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
  `.hallmark/` und `supabase/.temp/` nie committen.
