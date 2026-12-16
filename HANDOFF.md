# Handoff – 16.12.2026 (S0 und S1 Etappe 1 live, Stunde löschen, Anleitung als Textfeld)

## Ziel
Ab Februar 2027 planen drei Lehrkräfte Englisch 5 gemeinsam (`docs/plan-gemeinsam-2027.md`). Daneben „GoodNotes im
Baukasten“: das Blatt im Unterricht mit Stift, Tastatur, Textfeldern, PDFs. Plan mit Antworten der Lehrkraft (14.12.)
und Reihenfolge S0–S10: `docs/plan-unterricht.md`.

## Stand
- Live (alles auf main gemergt): Antworten im Plan (#198), neue Bausteine: 8 Blatt-Arten, 4 Folienarten (#200),
  Stunde löschen im Modul-Menü „Mehr“ mit Aufrücken und Rückgängig (#201), Anleitung für die KI als bearbeitbares
  Textfeld in „Mit KI bauen“ (#202), iPad-Labor S1 Etappe 1 unter …/labor/unterricht/ (#203), Rundgang fürs
  Präsentieren in Chromium und WebKit, CI mit WebKit, `BK_ENGINE`, `BK_PORT` (#199). S0 ist damit fertig.
- Tests auf main (8a7416e): 1267 grün, 22 übersprungen; CI und Deploy grün.
- Pausiert: `claude/lernquest-lehrkraft-neu` (bed5cfd, nur lokal, P2): Lernquest-Seite der Lehrkraft, Varianten A/B.
- `claude/mappe-labor` (leer) kann weg, sobald die Lehrkraft zustimmt.

## Nächste Schritte (je einer pro Session)
1. Bericht der Lehrkraft aus dem iPad-Labor abwarten (Prüfliste, Wahl Anordnung/Leiste, Gerätedaten). Danach S1
   Etappe 2: Tippen in Lücken (direkt und Eingabeleiste), Scribble, Hardware-Tastatur, Prüflisten-Punkte 5–8.
2. Bekannte Funde aus dem Präsentieren-Rundgang beheben (Lehrkraft gefragt, Antwort offen): Knopf
   „Referentenansicht“ am iPad sichtbar (`app.css:976` verliert gegen `.ui-btn` in `src/ui/controls.css`);
   `onTouchEnd` ruft preventDefault ohne `e.cancelable`. Danach die TODO-Funde im Rundgang zu echten Prüfungen machen.
3. S2 Mitschrift privat (Tafelbilder aus der Stunde lösen) vor S3/B3; P2 Lernquest-Seite nebenher.

## Wichtig zu wissen
- Offene Punkte aus dem Labor (#203): Rückgängig verdeckt eine Lösung nicht wieder; verdeckte Seite nimmt volle
  Höhe (Frage an die Lehrkraft); PDF ohne Ladeplatzhalter; keine Tastenkürzel am Mac; Speicherbudget fehlt.
  Grenze Finger/Handballen 80 px: Wert aus „Fingerkontakt“ im Bericht nachstellen.
- Gelöschte Stunde: geht als Materialpool-Stunde („war S2“) in den Papierkorb, damit sie beim Wiederherstellen keine
  Nummer belegt; `remove(…, { trashed, afterUndo })` in `src/App.tsx`.
- Dialoge der Seitenleiste laufen über `createPortal`: Die iPad-Schublade nutzt `translate` und hielt fixe Dialoge fest.
- Rundgang: `BK_URL` muss ein Demo-Dev-Server sein (`npm run demo`). WebKit auf dem Mac nur bei wachem Bildschirm
  (`caffeinate -dui`). Im Worktree liefert der Dev-Server keine Schriften (403, harmlos). Kein Prettier im Repo:
  nicht formatieren lassen, sonst riesige Diffs.
- Labor prüfen: `node scripts/labor-unterricht-pruefen.mjs` (Chromium + WebKit, nicht im CI).
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
  `.hallmark/` und `supabase/.temp/` nie committen. Nach sichtbaren Änderungen `npm run rundgang:baukasten`.
- Impeccable-Prüfprogramm (`~/.claude/skills/impeccable/scripts`) ist blockiert; Kritik nach den Playbooks von Hand.
- Begriffe: Stunde, Modul, Jahresplan ist eine Abmachung (`CONTEXT.md`). Schüler sehen nie Niveau.
- Oberfläche (`--ui-*`, `src/ui/tokens.css`) und Blätter (`src/styles/tokens.css`) sind zwei Systeme.
