# Handoff – 26.12.2026 (Lernquest-Anmeldung neu, Laborprüfung in WebKit, alles gemergt)

## Ziel
Der Baukasten soll beim Bauen schneller und beim Lernen wirksamer werden („100x besser“), vor allem für Englisch,
Geographie und Informatik. Daneben: Labor „Unterricht“ (GoodNotes im Baukasten, `docs/plan-unterricht.md`), Lernquest
„eine Stufe höher und professioneller“ und ab Februar 2027 gemeinsames Planen in Englisch 5 (`docs/plan-gemeinsam-2027.md`).

## Stand
Alles gemergt (`main` f0eeaff), keine offenen PRs, nichts Ungesichertes.
- **Lernquest (#228):** Anmeldung, Laden und Umbau in der Welt-Szene (`app/Anmeldung.tsx`), Ergebnis auf dem iPad quer
  zweispaltig, Menü, Karte am Handy, PIN per Tastatur. Einzelheiten: `docs/lernquest.md` „Anmeldung in der Welt“.
- **Laborprüfung (#229):** CI-Job `labor` prüft das Labor bei jedem Push in Chromium und WebKit, je drei Teile.
- Tests auf `main`: Typen, vitest (1813) und Build grün. CI grün, aber erst im zweiten Lauf: Im ersten fand der
  Baukasten-Rundgang `webkit-ipad bauen: Der Griff rechts macht den Baustein nicht halb so breit`. Ursache nicht belegt.
- **Nie geprüft:** Lernquest neu in Safari, auf einem echten iPad und am echten Server (Anmeldung!); das Labor und der neue
  Baukasten auf einem echten iPad; echte Word- und Excel-Dateien.

## Nächste Schritte (je einer pro Session)
1. Rückmeldung der Lehrkraft vom iPad: Lernquest-Anmeldung und Ergebnis quer, dazu die Prüfpunkte 33–38 im Labor.
   Fehler beheben.
2. Wackelnde Prüfung klären: `zug()` in `scripts/baukasten-rundgang-bauen.mjs` zieht mit der Maus und misst nach festen
   250 ms. Vermutung: zu knapp für WebKit auf dem CI-Rechner (wie beim Labor). Prüfen, ob es doch ein Fehler im Griff ist.
3. Labor: Aufgaben-Werkzeuge (Lösung je Aufgabe, Spotlight, Schritt für Schritt, Hilfen), aufbauend auf den Kennungen
   (`data-slot`). Danach Klasse aktiv, Zeitraffer, Hefteintrag, Beamer-Empfänger („Besser als GoodNotes“ im Plan).
4. Kleiner im Labor: Fassung G, M oder E wählen; Lasso-Kopie auf ein anderes Blatt; Dokument-Scan; Sticker und GIFs.
5. Gemeinsam planen: B3/B4 mit zwei Geräten ausprobieren, dann den Schalter klären (`localStorage.gemeinsam`), dann B5.
6. Lernquest: Mathe-Aufgaben kommen bald (angekündigt); Test auf echten Kindergeräten steht aus. Der Rundgang durch
   Lernquest läuft nicht in der CI, nur von Hand (Vorschlag: aufnehmen, auch in WebKit).

## Wichtig zu wissen
- Mergen nach `main` heißt veröffentlichen; vor PR und Merge fragen. Supabase schreiben nur nach „spiel ein“.
  `.hallmark/`, `supabase/.temp/` nie committen. Kein Prettier. `public/sw.js`: CRLF behalten, erst Dateien, dann Seite ablegen.
- Lernquest-Rundgang: `npm run spieltest`, dann `TEIL=start,kern,beamer,dorf2,welt` und `GERAET=handy,klein,ipad,quer`
  einzeln; höchstens zwei bis drei Läufe zugleich, sonst scheitert das Laden an der Zeit.
- Neue Lernquest-CSS-Datei: in `app/lernquest.css.test.ts` eintragen. Blatt der Runde heißt `lqr-blatt`, `lq-blatt` ist das Menü.
- Laborprüfung: `TEIL=1`, `3`, `9` gleichzeitig auf verschiedenen `PORT`s, hier nur `NUR=chromium`. Wird WebKit in der CI
  rot, zuerst an das Tempo denken: `steht(p)` wartet auf Bilder statt Zeit, `__takt` hält Gesten im Takt.
- Labor-Speicher: DB `unterricht-labor`, `stand:<Stunde>` und `fest:<Stunde>` (Blatt, wie es beschrieben wurde); das Beispiel
  behält `stand`. Getipptes hängt an `<Baustein>:<slot>`. In die Baukasten-DB schreibt das Labor nur den Zähler falscher Codes.
- iPad: Jedes Home-Bildschirm-Symbol hat eigenen Speicher. Das Labor sieht Stunden nur über „Labor: Unterricht“ im Baukasten.
- Labor: jede Etappe nur neue Prüfpunkte, alte raus. Die Fläche darf nie selbst scrollen. `--ul-getippt` nie direkt auf
  `.ul-app`. `npm run build` leert `dist`, danach `npm run build:labor`.
- Editor: Seiten und Bausteine bekommen nur eigene Angaben (`memo`), Funktionen über `useSteady` (`src/ui/useSteady.ts`).
- `anleitung-fuer-claude.md` ist fast voll (Grenze 40 000 Zeichen). DOM-Code prüft nur der Rundgang (vitest läuft in node).
- Offen aus Reviews: Tafelbild löschen markiert die gemeinsame Stunde als geändert (B3); neu Beitreten setzt den
  Monatszähler zurück, parallele Bilder überziehen die Grenze knapp (B4).
- Offene Frage: `AGENTS.md` fehlt im Repo, mehrere Dokumente und der Skill `aufgabe` verweisen noch darauf.
