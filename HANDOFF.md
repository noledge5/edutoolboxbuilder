# Handoff – 11.12.2026 (Folien bearbeiten wie Keynote, Teil 1 und 2 fertig; Wunsch Figurenrunde Englisch 5)

## Ziel
Ab dem Halbjahr (Februar 2027) planen drei Lehrkräfte Englisch 5 gemeinsam im Baukasten (Plan:
`docs/plan-gemeinsam-2027.md`). Lernquest ruht weiter (Paket 2: `git show a2a74a5:HANDOFF.md`).

## Stand
- Erledigt: D2 Teil 2 (11.12.2026, Branch `claude/folien-keynote-2`): Ausrichtungslinien (`src/slides/guides.ts`,
  Ziele aus dem DOM in `targetsFor`, ⌘ gedrückt ohne Einrasten), Rahmen beim Darüberfahren, Leiste über freien
  Elementen (`ElementTools`, `FloatBar` misst sich selbst), Kopieren/Ausschneiden/Einfügen/Duplizieren
  (`src/slides/clip.ts`; die Arbeit machen die Zwischenablage-Ereignisse, ohne sie (Safari?) eine Kopie im Fenster,
  `clipEvents` verhindert doppeltes Einfügen). Safari/iPad mit Tastatur nie geprüft (kein WebKit installiert).
- Erledigt: D2 Teil 1, Folien bearbeiten wie Keynote (11.12.2026, Branch `claude/folien-keynote`): Die Teile der
  Folienarten (Überschrift, Text, Einträge, Antworten, Bild) lassen sich auf der Folie wählen, ziehen (Hilfslinie zur
  Mitte), mit dem runden Griff oder „kleiner/größer“ in der Textgröße ändern, fett, farbig, ausrichten, „Wie im
  Layout“, entfernen; Pfeiltasten und Entf; alles mit Rückgängig. Modell `src/model/partstyle.ts` (`slide.styles`,
  Einträge teilen sich `items`/`answers`), gezeichnet als `<style>` je Folie über `[data-sid]` mit CSS-`zoom`
  (die Verschiebung ist durch den Zoom geteilt, damit sie in Folienpixeln stimmt). Leiste `PartTools` in
  `SlideStage.tsx`, mehr im Seitenfeld (`PartPanel`). PowerPoint-Export rechnet den Zoom in die Schriftgröße ein.
  Rundgang-Schritt „folien-teil“.
- Erledigt: B1 Teil 2, Meine Fassung (11.12.2026, Branch `meine-fassung`): `src/library/meinefassung.ts` (Eintrag
  `mf-<lessonId>` mit Blatt, Folien, Design, Tafelbildern; Speicher `meine:`, Abgleich `f:` nur zwischen den
  eigenen Geräten: die neuere gilt, auf beiden geändert gibt einen Hinweis, „Gesehen“ zählt nicht als Änderung), Leiste
  `src/library/MineBar.tsx` in Editor und Folienansicht. App: `mineShown`, `putContent(lessonId, mine, patch)` (die
  Fassung steht fest, wenn die Ansicht öffnet), `making` (erst speichert die offene Ansicht, dann die Kopie),
  `sharedShown` gilt nur, solange die Stunde offen ist. Fassungen gelöschter Stunden gehen beim Start mit
  (`orphanMines`). Rundgang-Schritt „stunde-meine-fassung“.
- Erledigt: Folien-Agent Schritt 1 (#189, über den Chat) und Schritt 2 (#190, mit Schlüssel direkt im Baukasten:
  Rückfragen als Karten mit Vorschlag, Bauen, Bilder aus Blatt/Materialpool, dann Openverse/Commons mit Quelle, auf
  Wunsch KI-Bild; die Folien als Bild an Claude, einmal Nachbessern). Gemergt in `main`, live, keine offenen Branches.
- Vorher fertig: Teil A (A1–A6), B1 Teil 1 (gemeinsames Curriculum, Modell), lange Lösungen auf dem Lösungsblatt.
  Einzelheiten je Schritt (Dateien, Abgleich, Rundgang): `git show 7f9cf72:HANDOFF.md`.
- Tests: grün (vitest 1108, Typecheck, Build, Rundgang ohne Funde). Der Rundgang bricht ab und zu vor
  „loesungsblatt-lang“ mit einer Zeitüberschreitung ab (09.12. und 11.12., je einmal), danach grün: wacklig, beobachten.

## Nächste Schritte (je einer pro Session, neuer Branch von `main`)
1. **Figurenrunde Englisch 5 (Wunsch 11.12.), Teil 1 als wip auf Branch `claude/figurenrunde`** (nicht gemergt,
   Tests grün). Entscheidungen der Lehrkraft: realistische Bilder; Claude entwirft die Figuren (fertig:
   `src/library/figurenrunde.ts`, Lena aus Stuttgart, Maya, Sam, Priya, Jack, Mr Evans, Biscuit, Seaview School
   Brighton); die Runde gehört zum gemeinsamen Curriculum (Figuren je Fach+Stufe, B3 muss sie mitnehmen); Stimmen macht
   sie in einem externen Programm (Baukasten liefert Stimmbeschreibung + Probetext, nimmt die Hörprobe auf).
   Fertig: Modell `Figur` (types.ts), `src/library/figuren.ts` (lesen, Namen finden, Prompts) mit Tests, Speicher
   `figur:`, Abgleich `c:<id>`, Sicherung, App speichert, was der Abgleich bringt. Offen: Route
   `#/figuren?fach=&klasse=&figur=`, Seite Figurenrunde (Karten, „Figurenrunde für Englisch 5 übernehmen“, „Alle
   Bilder erzeugen“) und Figurenbogen (Felder, Porträt erzeugen/hochladen, Ansichten mit Porträt als Referenz über
   `runImages(..., inputs)`, Hörprobe hochladen mit `putImage`, Löschen über `deleted`), Links in Übersicht und
   Seitenleiste, dann Figuren in KI-Bildern (`figurenIn`, `figurenInPicture`, Referenzbilder in ImageAiPane und
   slidePictures), dann in KI-Texten/Hörtexten (Kontext, Sprecherskript). CONTEXT.md (Figurenrunde, Figurenbogen),
   roadmap-Entscheidungen, Rundgang-Schritt, PR.
   Danach D2 Teil 3 nach Wunsch: Mehrfachauswahl, Ausrichten und Verteilen, Gruppieren, Formen und Pfeile, Bild zuschneiden.
2. Rückmeldung der Lehrkraft zum Folien-Agenten aufnehmen (echte Stunde; auf dem iPad: kommen die Folien als Bild an?).
3. **B3 Abgleich je Raum**: zweiter Raum im `AutoSync` je Eintrag in `src/sync/gemeinsam.ts`; Module und Stunden des
   Curriculums gehen dorthin, private Einträge nie; danach `GEMEINSAM_SICHTBAR` entfernen. Testen ohne die
   Produktions-Datenbank (eigene Supabase oder PGlite), in die echte erst nach Rückfrage.
4. Offen aus A5: Audio in der digitalen Fassung für die Klasse, Prüfung am echten iPad (Blob-Audio, Dateiauswahl,
   Ziehen in den Pool), große Stundenpakete mit Audio/PDF, KI-Vorschläge im Pool.
5. Probelauf mit den Kolleg:innen bis Ende Januar (B2 bis B5 danach in dieser Reihenfolge).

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
