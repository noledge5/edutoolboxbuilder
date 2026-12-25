# Handoff – 25.12.2026 (Labor „Unterricht“ öffnet echte Blätter, alles live)

## Ziel
Der Baukasten soll beim Bauen schneller und beim Lernen wirksamer werden („100x besser“), vor allem für Englisch,
Geographie und Informatik. Daneben: Labor „Unterricht“ (GoodNotes im Baukasten, `docs/plan-unterricht.md`) und ab
Februar 2027 gemeinsames Planen zu dritt in Englisch 5 (`docs/plan-gemeinsam-2027.md`).

## Stand
Alles gemergt und live (`main` cfeea06), keine offenen PRs, nichts Ungesichertes.
- **Labor Etappe 9 (#227):** „Blatt öffnen“ zeigt die eigenen Stunden, liest den Baukasten nur, eigener Stand je Blatt,
  Code-Sperre gilt auch dort. **Etappe 8 (#218):** Bildtools (Zuschneiden, Spiegeln, Rahmen, Hilfslinien).
- **Feste Kennungen (#226):** jede ausfüllbare Stelle trägt `data-slot` wie in `taskSlots`; Vertragstest
  `src/sheet/kennungen.test.tsx`.
- **Blätter (#224):** Schreiblinien 9 mm in Klasse 5 und 6, lange Texte auf Zweidrittel-Breite. **Details (#225):** 17 Punkte
  aus einem Reel, Liste in `design.md`.
- Tests: CI auf `main` grün (Typen, vitest, Build, Rundgang in Chromium und WebKit). Laborprüfung nur in Chromium, ohne Befund.
- **Nie geprüft:** das Labor in Safari und auf einem echten iPad, der neue Baukasten auf dem iPad, echte Word- und Excel-Dateien.

## Nächste Schritte (je einer pro Session)
1. Rückmeldung der Lehrkraft vom iPad zu den Prüfpunkten 33–38 (Prüfliste im Labor) abwarten und Fehler beheben.
2. Labor: Aufgaben-Werkzeuge (Lösung je Aufgabe, Spotlight, Schritt für Schritt, Hilfen), aufbauend auf den Kennungen.
   Danach Klasse aktiv, Zeitraffer, Hefteintrag, Beamer-Empfänger („Besser als GoodNotes“ im Plan).
3. Kleiner im Labor: Fassung G, M oder E wählen; Lasso-Kopie auf ein anderes Blatt; Dokument-Scan; Sticker und GIFs.
4. Laborprüfung auch in WebKit laufen lassen: Die CI installiert WebKit schon, öffnet das Labor aber nicht.
5. Gemeinsam planen: B3/B4 mit zwei Geräten ausprobieren, dann den Schalter klären (`localStorage.gemeinsam`), dann B5.
6. Lernquest: Mathe-Aufgaben kommen bald (angekündigt); Test auf echten Kindergeräten steht aus.

## Wichtig zu wissen
- Mergen nach `main` heißt veröffentlichen; vor PR und Merge fragen. Supabase schreiben nur nach „spiel ein“.
  `.hallmark/`, `supabase/.temp/` nie committen. Kein Prettier. `public/sw.js`: CRLF behalten, erst Dateien, dann Seite ablegen.
- Labor-Speicher: DB `unterricht-labor`, `stand:<Stunde>` und `fest:<Stunde>` (Blatt, wie es beschrieben wurde); das Beispiel
  behält `stand`. Getipptes hängt an `<Baustein>:<slot>`. In die Baukasten-DB schreibt das Labor nur den Zähler falscher Codes.
- iPad: Jedes Home-Bildschirm-Symbol hat eigenen Speicher. Das Labor sieht Stunden nur über „Labor: Unterricht“ im Baukasten.
- Labor: jede Etappe nur neue Prüfpunkte, alte raus. Die Fläche darf nie selbst scrollen. `--ul-getippt` nie direkt auf
  `.ul-app`. `npm run build` leert `dist`, danach `npm run build:labor`.
- Laborprüfung dauert 6–7 Min.: `TEIL=1` und `TEIL=3` gleichzeitig auf verschiedenen `PORT`s; `TEIL=9 GERAET=mac` ist kurz.
- Editor: Seiten und Bausteine bekommen nur eigene Angaben (`memo`), Funktionen über `useSteady` (`src/ui/useSteady.ts`).
- `anleitung-fuer-claude.md` ist fast voll (Grenze 40 000 Zeichen). DOM-Code prüft nur der Rundgang (vitest läuft in node).
- Offen aus Reviews: Tafelbild löschen markiert die gemeinsame Stunde als geändert (B3); neu Beitreten setzt den
  Monatszähler zurück, parallele Bilder überziehen die Grenze knapp (B4).
- Offene Frage: `AGENTS.md` fehlt im Repo, mehrere Dokumente und der Skill `aufgabe` verweisen noch darauf.
