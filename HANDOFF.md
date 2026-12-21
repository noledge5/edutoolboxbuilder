# Handoff – 21.12.2026 (Labor Etappe 7 live: Lasso, Tafeln, Pfeile)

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
- Live seit 19.12.: **Labor Etappe 3, Leiste** (#211). Die Lehrkraft hat Etappe 2 (Prüfpunkte 5–8) bestätigt und
  entschieden: was nicht in die Leiste passt, kommt in Menüs. 8 Knöpfe; Text, Laser und Abdeckband teilen sich einen
  Platz (Regler „Werkzeuge“: Zuletzt benutzt / Mehr-Knopf). Stift: Palette mit 14 Farben und eigener Farbe, Glättung
  je Strich, „Formen gerade ziehen“ durch Halten (`formen.ts`). Abdeckband (Strich-Art `band`, Antippen deckt auf).
  Prüfpunkte 15–19, Bericht „Etappe 3“. Details unter „Labor Etappe 3“ in `docs/plan-unterricht.md`.
- Live seit 20.12.: **Labor Etappe 3.1** (#212). Die Lehrkraft fand Glättung und Stabilisierung „gar nicht spürbar“
  und wollte Regler und mehr Optionen beim Band. Jetzt kommen echte Glättung (Gauß über die Länge) und Stabilisierung
  (Regler „Stabilisierung“: Schnur / Nachlauf) aus `glaetten.ts`. Stärke (in mm), Glättung und Stabilisierung sind
  Regler mit Vorschaubild, für Stift und Marker je eigene. Das Band hat Streifen oder Fläche, eine Breite als Regler,
  Einrasten, 10 Farben und eine eigene, 4 Muster, Abziehen und „Alle aufdecken/zudecken“. Prüfpunkte 17, 20, 21,
  Bericht „Etappe 3.1“. Details unter „Labor Etappe 3.1“ in `docs/plan-unterricht.md`.
- Live seit 21.12.: **Labor Etappe 4** (#214). Die Lehrkraft hat am 21.12. die Prüfpunkte 1 bis 23 bestätigt („alles klappt
  außer die Autoformen nach handgezogenen Kreisen“) und will im Labor **nur noch neue Punkte** zur Diskussion. Neu:
  `formen.ts` erkennt Handformen (über den Anfang hinaus, eiförmig, schräg, runde Ecken, Dreiecke, Einrasten). Die
  Prüfliste hat nur 24 und 25, die fünf Regler sind entschieden (`entschieden` in `varianten.ts`, nicht mehr im
  Labor). Jede neue Etappe: alte Punkte raus, nur neue rein.
- Live seit 21.12.: **Labor Etappe 3.2** (#213). Die Lehrkraft fand 3.1 gut („alles Eingebaute passt“) und wollte
  eine breitere Leiste und Untermenüs für Text usw. Jetzt ist „Werkzeuge: Alle in der Leiste“ der neue Standard (10 Knöpfe;
  frühere Wahl einmal umgestellt). Jedes Werkzeug öffnet bei einem zweiten Tipp seine Einstellungen:
  - Text: Farbe, Schrift Blatt/Handschrift/Maschine, fett, kursiv, zentriert, Größe, Autokorrektur. Das gilt für allen
    getippten Text, nicht je Feld.
  - Laser: Punkt mit Spur oder Spotlight, Farbe, Größe, Spur.
  - Radierer: Größe, alles/nur Stift/nur Marker, Bänder, „Seite leeren“ (rückgängig machbar).
  Dazu Prüfpunkte 22 und 23 und Bericht „Etappe 3.2“. Details unter „Labor Etappe 3.2“ in `docs/plan-unterricht.md`.
- Live seit 21.12.: **Labor Etappe 5** (#215). Werkzeug Text: Eine freie Stelle antippen bringt ein Textfeld mit Fokus
  (`textfelder.ts`, `TextfeldEbene.tsx`). Leiste darüber: Griff, Größe Klein/Mittel/Groß, Löschen (zweimal). Ein leeres
  Feld verschwindet; bei einem Tipp aufs Band, beim Stoppen eines Wischens und bei einem Tipp mit zwei Fingern entsteht keins.
  `Stand.textfelder` je Seite, `textfeldStufe` in StiftWahl. Prüfpunkte 26 und 27 (24 und 25 stehen noch).
- Live seit 21.12.: **Labor Etappe 6** (#216). Werkzeug Bild (`bilder.ts`, `BildEbene.tsx`, `bildverkleinern.ts`):
  einfügen aus Dateien/Kamera/Zwischenablage/⌘V/Ziehen, verschieben, Ecke skalieren, drehen, duplizieren, löschen;
  „Foto als neue Seite“ (Seitenart `foto`). Bytes als {typ, daten: ArrayBuffer} unter `bild:<datei>` (Blobs gingen in
  WebKit beim Neuladen verloren). Ein Finger auf einem nicht gewählten Bild scrollt. Prüfliste nur 28, 29; die
  Lehrkraft will **alte Prüfpunkte mit jeder Etappe raus** und **schneller**. Konkurrenzanalyse im Plan.
- Live seit 21.12.: **Labor Etappe 7** (#217). Werkzeug Lasso (`lasso.ts`, `LassoEbene.tsx`): Schleife um Striche,
  Textfelder, Bilder; ziehen, Ecke skaliert, Farbe, Kopieren/Ausschneiden/Einfügen (Ablage bis Neuladen), Duplizieren,
  Löschen; für Striche ein Rückgängig-Schritt (Aktion `aendern`). Live-Vorschau beim Ziehen über `lassoLive` im
  Bildlauf von `Flaeche.tsx`. „Neue Tafel“ mit Vorlage (`Stand.tafeln`, Seiten `tafel-<id>`, `TafelVorlage`),
  Tafeln und Fotoseiten duplizieren/entfernen (`SeitenAktionen` in `Miniaturen.tsx`). Pfeile (`pfeilVon` in
  `formen.ts`). Prüfliste nur 30–32.
- **Weitere Wünsche 21.12. (offen):** Bildtools (Spezifikation vom Experten: Zuschneiden, Dokument-Scan mit Entzerren
  aus `src/lernquest/karten/lesen.ts`, Hilfslinien, Spiegeln, Deckkraft, Ebenen, Ersetzen; vorher `bilder.ts`
  Vergleich und `bilderLesen` auf alle Felder umstellen); Sticker und GIFs, Gezeichnetes (Lasso) als Sticker
  speichern; Baukasten-Editor „100x smoother“ und Ladezeiten „100x schneller“ mit Experten-Agenten (Perf- und
  UX-Audit scheiterten am Limit, Worktree `audit` liegt bereit).
- **Auftrag 21.12.:** „make it 100x better, it has to be way better than GoodNotes, OneNote or any competitor, + the
  Baukasten“. Der Vorsprung kommt aus dem Baukasten: Das Blatt kennt seine Aufgaben, Lösungen und Felder.
- Tests: vitest 1375 grün (Etappe 7), 1359 (Etappe 6), 1345 (Etappe 5), 1339 (Etappe 4), davor 1331, 1328, 1315, Typecheck, Build, CI; Labor-Prüfung Chromium + WebKit ohne Befund (prüft jetzt auch Tippen,
  Eingabeleiste, Hand beim Scribble, Neuladen). Review durch zweiten Agenten: 5 Funde, alle behoben.

## Nächste Schritte (je einer pro Session)
1. Etappe 8, Bildtools (Spezifikation oben), danach Sticker und GIFs (Lasso-Auswahl als Sticker), dann der
   Baukasten-Editor schneller und glatter (Audit zuerst). Prüfpunkte ab 33, 30 bis 32 dann raus.
2. Echte Blätter aus dem Baukasten mit festen Kennungen, dann Aufgaben-Werkzeuge (Lösung je Aufgabe, Spotlight,
   Schritt für Schritt), Klasse aktiv (Prüfen, Ziehkarten, Kartenfrage), Zeitraffer, Beamer-Empfänger
   (Reihenfolge im Plan unter „Besser als GoodNotes“).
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
- Stabilisierung rechnet in Bildschirm-Pixeln mit Zeitstempeln der Events; gespeichert wird die geglättete Linie
  (nicht die rohe). Vorhergesagte Punkte nur ohne Stabilisierung.
- Getippter Text: Stil über CSS-Variablen auf `.ul-app` (`--ul-text-*`); `.ul-seite` setzt `--ul-getippt` daraus. Nie
  `--ul-getippt` direkt auf `.ul-app` setzen, `.ul-seite` würde es überschreiben.
- Gemergte Worktrees (`labor-lasso`, `labor-bilder`, `labor-etappe4`, `labor-textfelder`, `labor-breit`, `labor-regler`, `labor-leiste`, …) können weg.
- Labor-Prüfung danach: `npm run build` löscht `dist/labor`, also vor der Prüfung `npm run build:labor`.
- Labor-Prüfung: `TEIL=3 node scripts/labor-unterricht-pruefen.mjs` prüft nur die Leiste (etwa 2 Minuten).