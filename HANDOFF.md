# Handoff – 19.12.2026 (Labor Etappe 2 live: Tippen)

## Ziel
Ab Februar 2027 planen drei Lehrkräfte Englisch 5 gemeinsam (`docs/plan-gemeinsam-2027.md`). Daneben „GoodNotes im
Baukasten“, Reihenfolge S0–S10 in `docs/plan-unterricht.md`.

## Stand
- Live: B3 (#206), B4 (#208), Labor-Zoom (#209; Zoomen und Heranholen von der Lehrkraft am 19.12. bestätigt).
  Schalter „Gemeinsam planen“ in der Live-App weiter aus (`localStorage.gemeinsam = '1'`).
- Live seit 19.12.: **Labor Etappe 2, Tippen** (#210). Werkzeug „Text“: Lücken, leere Zellen, Antwortlinien,
  Namensfelder bekommen Eingabefelder (`Felder.tsx`, `eingaben.ts`), Tab/Enter weiter, Regler „Tippen“ (Im Blatt /
  Eingabeleiste, `Eingabeleiste.tsx`), App schrumpft mit der Tastatur (`useTastatur` in `Unterricht.tsx`), Prüfpunkte
  5–8, Bericht „Etappe 2“. Details unter „Labor Etappe 2“ in `docs/plan-unterricht.md`.
- Tests: vitest 1303 grün, Typecheck, Build, CI; Labor-Prüfung Chromium + WebKit ohne Befund (prüft jetzt auch Tippen,
  Eingabeleiste, Hand beim Scribble, Neuladen). Review durch zweiten Agenten: 5 Funde, alle behoben.

## Nächste Schritte (je einer pro Session)
1. Bericht der Lehrkraft zu Etappe 2 abwarten (Prüfpunkte 5–8 am iPad, beide Tipp-Arten, Wahl). Bildschirmtastatur
   und Scribble sind nur am iPad prüfbar; danach nachbessern oder S7-Entscheidung (Eingabeweg) festhalten.
2. Wünsche für die Leiste (18.12.): Glättung, ganze Farbpalette, Formen geradeziehen, schwebende Textfelder (S7),
   Bilder/Foto (S9), Abdeckband. Die Leiste hat jetzt 9 statt höchstens 8 Knöpfe: neue Gliederung als Varianten im
   Labor vorschlagen, Reihenfolge mit der Lehrkraft klären.
3. B3/B4 mit zwei Geräten echt ausprobieren, dann Schalter für den Probelauf (Frage an die Lehrkraft); danach B5.

## Wichtig zu wissen
- Labor live: https://noledge5.github.io/edutoolboxbuilder/labor/unterricht/
- Getipptes hängt an „<Baustein-Stelle auf der Seite>:<n>“, weil die Demo-Stunde bei jedem Laden neue Block-Ids macht.
  Für S7 im echten Baukasten feste Kennungen nehmen (Plan S7).
- Die Fläche darf nie selbst scrollen: Der Browser scrollt sonst `overflow: hidden`-Kästen zu einem Feld mit Fokus,
  und Blatt und Tinte liegen auseinander (behoben in `Unterricht.tsx`, geprüft im Labor-Skript).
- Offen aus Reviews: Tafelbild löschen markiert die gemeinsame Stunde als geändert (B3); Verlassen und neu Beitreten
  setzt den Monatszähler zurück, parallele Bilder überziehen die Grenze knapp (B4).
- Demo- und Rundgang-Server ist offline (`127.0.0.1:9`). WebKit nur bei wachem Bildschirm (`caffeinate -dui`).
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
  `.hallmark/` und `supabase/.temp/` nie committen. Kein Prettier.
- Worktrees `.claude/worktrees/labor-link`, `labor-zoom`, `labor-tippen` (Symlink `node_modules`) sind gemergt und
  können weg.
