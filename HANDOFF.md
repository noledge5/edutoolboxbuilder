# Handoff – 30.12.2026 (schnelles Loslassen beim Ziehen behoben und gemergt)

## Ziel
Der Baukasten soll beim Bauen schneller und beim Lernen wirksamer werden („100x besser“), vor allem für Englisch,
Geographie und Informatik. Daneben: Labor „Unterricht“ (GoodNotes im Baukasten, `docs/plan-unterricht.md`), Lernquest
„eine Stufe höher und professioneller“ und ab Februar 2027 gemeinsames Planen in Englisch 5 (`docs/plan-gemeinsam-2027.md`).

## Stand
Alles gemergt (`main` 9852d75), keine offenen PRs, nichts Ungesichertes.
- **Schnelles Loslassen (#230, veröffentlicht):** Die wackelnde Prüfung am Griff war ein echter Fehler: Beim Loslassen
  zählte, was zuletzt gezeichnet war, nicht, wohin zuletzt gezogen wurde.
  Behoben an den Griffen (Breite, Zeilen), in der Seitenleiste und auf den Folien. Der Rundgang prüft es mit `ruck()`.
- Tests: Typen, vitest (1813) und Build grün. CI auf `main` erst im zweiten Lauf grün: `labor (chromium, 9)` meldete einmal
  `chromium ipad-quer: Laden fehlgeschlagen: blob:… net::ERR_ABORTED`. Ursache offen. Folien prüft der Rundgang nur in Chromium.
  Der Größen-Griff auf Folien ist mitkorrigiert, hat aber keine eigene Prüfung.
- **Nie geprüft:** Lernquest neu in Safari, auf einem echten iPad und am echten Server (Anmeldung!); das Labor und der neue
  Baukasten auf einem echten iPad; echte Word- und Excel-Dateien.

## Nächste Schritte (je einer pro Session)
1. Rückmeldung der Lehrkraft vom iPad: Lernquest-Anmeldung und Ergebnis quer, Prüfpunkte 33–38 im Labor, dazu im
   Baukasten einen Baustein schnell schmaler ziehen und loslassen. Fehler beheben. (Am 29.12. kam „Passt alles“; ob das
   iPad gemeint war, ist offen: nachfragen.)
2. Laborprüfung Teil 9: Woher kommt `ERR_ABORTED` bei einem Bild (1 von 13 Läufen)? #230 fasst das Labor nicht an. Prüfen:
   Bild wird beim Laden ersetzt (harmlos) oder die Blob-Adresse zu früh freigegeben (`BildEbene.tsx`, `SeitenInhalt.tsx`)?
   Nicht einfach wegfiltern: Der wackelnde Griff war auch ein echter Fehler.
3. Labor: Aufgaben-Werkzeuge (Lösung je Aufgabe, Spotlight, Schritt für Schritt, Hilfen), aufbauend auf den Kennungen
   (`data-slot`). Danach Klasse aktiv, Zeitraffer, Hefteintrag, Beamer-Empfänger („Besser als GoodNotes“ im Plan).
4. Kleiner im Labor: Fassung G, M oder E wählen; Lasso-Kopie auf ein anderes Blatt; Dokument-Scan; Sticker und GIFs.
5. Gemeinsam planen: B3/B4 mit zwei Geräten ausprobieren, dann den Schalter klären (`localStorage.gemeinsam`), dann B5.
6. Lernquest: Mathe-Aufgaben kommen bald (angekündigt); Test auf echten Kindergeräten steht aus. Der Rundgang durch
   Lernquest läuft nicht in der CI, nur von Hand (Vorschlag: aufnehmen, auch in WebKit).

## Wichtig zu wissen
- Mergen nach `main` heißt veröffentlichen; vor PR und Merge fragen. Supabase schreiben nur nach „spiel ein“.
  `.hallmark/`, `supabase/.temp/` nie committen. Kein Prettier. `public/sw.js`: CRLF behalten, erst Dateien, dann Seite ablegen.
- Ziehen im Editor: Beim Loslassen nie aus dem State lesen, der letzte Zug ist evtl. noch nicht gezeichnet. Wert im Ref halten.
- Baukasten-Rundgang hier im Container: Playwright findet seinen Browser nicht (Version 1255 verlangt, 1243 da). Per
  `NODE_OPTIONS=--require <datei>` `chromium.launch` mit `executablePath: /opt/pw-browsers/chromium` aufrufen, nichts am
  Repo ändern. Geräte nebeneinander: `BK_ENGINE=chromium BK_GERAET=mac|ipad-quer|ipad`, je eigener `BK_PORT`.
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
