# Handoff – 07.12.2026 (Baukasten überarbeitet und live; Lernquest ruht)

## Ziel
Arbeitsblatt-Baukasten alltagstauglich machen (Wunsch 06.12.: testen, Fehler beheben, Prompts und KI verbessern, neues
Aussehen). Lernquest ruht auf Wunsch der Lehrkraft (06.12.2026).

## Stand
- Alles gemergt und live (Pages-Deploy grün): #168 Aussehen „Ultraviolet“ (Hallmark), #169 Seiten passen von selbst,
  Stunden bauen aufeinander auf, #170 Bedienung (ein Esc pro Dialog, neue Stunden benennen, Jahresplan warnt),
  #171 KI robuster (Wachhund nach 3 Min. Stille, Kosten auch ohne Ergebnis, „Antwort reparieren“, Preise geprüft).
- Tests grün: 1010 (07.12.), Typecheck, Build, Labor-Build. KI-Abläufe nur mit nachgebauter API geprüft, noch keine
  echte Anfrage mit Schlüssel (kostet Geld, nur mit Zustimmung der Lehrkraft).
- Aufgeräumt 07.12.: nur noch `main` und `archiv` auf GitHub, keine Worktrees. Nie gemergte alte Branches als Tags
  `archiv/<name>` gesichert (18 Stück), gemergte Branches gelöscht (PRs behalten ihre Commits).

## Nächste Schritte Baukasten (je einer pro Session, neuer Branch von `main`)
1. Die Lehrkraft eine echte Stunde mit dem neuen Aussehen bauen lassen, Rückmeldungen einarbeiten.
2. Offen aus dem Audit: Klassenarbeit mit Claude aus dem Kompetenzraster; Browser-Tests (Playwright) im CI.
3. Runde 7 (Endziel 3): interaktive Modelle für die Naturwissenschaften, austeilbar und ausgewertet.
4. Danach laut Roadmap: Klassen und Kalender („Diese Woche“, gehalten, Nachbereitung), Druckhelfer (2 Seiten auf ein
   Blatt/A5, Korrekturbogen, lesefreundliche Fassung), Vorlagen je Blatt-Typ, Test auf echtem iPad/Mac (Safari).
5. Abgleich: Serverdaten löschen und alte Kopplungen aufräumen (braucht Freigabe für Supabase).

## Lernquest (wenn es weitergeht)
- Paket 2 „die Runde lehrt besser“, dann Pakete 3–4 aus `docs/lernquest-duolingo.md`; Einzelheiten in der HANDOFF vom
  06.12. (`git show a2a74a5:HANDOFF.md`) und in `docs/lernquest.md`.
- Jede sichtbare Änderung der Kinder-App kommt als Regler ins Varianten-Labor, die Lehrkraft wählt.

## Wichtig zu wissen
- Bauen mit KI läuft bewusst über den Chat (Auftrag kopieren, Antwort einfügen). Der Schlüssel im Baukasten dient
  „Stunde prüfen“, Bildern, PDF und der Reparatur. Preise in `src/ai/prices.ts` (Quelle: Preisseite platform.claude.com).
- `DIDACTICS_BRIEF` in `src/claude/instructions.ts` muss zu `src/claude/anleitung.md` passen.
- Aussehen: Tokens und Stempel in `src/styles/` (Hallmark), `.hallmark/` bleibt ungetrackt.
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
- Demo mit Beispieldaten: `npm run demo` (Port 5181).
