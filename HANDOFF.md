# Handoff – 09.12.2026 (Teil A fertig, B1 Teil 1 fertig, Folien-Agent fertig; als Nächstes B1 Teil 2: Meine Fassung)

## Ziel
Ab dem Halbjahr (Februar 2027) planen drei Lehrkräfte Englisch 5 gemeinsam im Baukasten. Dazu: ein Jahresplan zum
Schieben, Wortfelder, Kompetenzen, Materialpool und Nachbereitung, dann das Teilen, dann alle KI-Anweisungen sichtbar,
dann Folien auf Keynote-Niveau. Lernquest ruht weiter (Paket 2: `git show a2a74a5:HANDOFF.md`).

## Stand
- Folien-Agent, Schritt 2 (09.12.2026): mit dem Schlüssel auf dem Gerät baut „Mit KI bauen: Folien“ direkt im
  Baukasten. `src/ai/slidesAgent.ts` (`runSlidesAgent`: Rückfragen `questionsPrompt` als Karten, Bauen, Bilder,
  Ansehen `checkSlidesPrompt`, einmal Nachbessern; ein abgebrochenes Ansehen behält die gebauten Folien),
  `src/ai/slidePictures.ts` (Openverse, dann Commons, mit Quelle; „Suchen, sonst mit KI erzeugen“ nur mit
  Bild-Schlüssel), `src/slides/shots.ts` + `SlideShooter.tsx` (Folien außer Sicht in voller Größe zeichnen, als JPEG
  über SVG-foreignObject mit eingebetteten Schriften und Bildern; misst „zu voll“ und „abgeschnitten“; gibt der
  Browser kein Bild, prüft Claude nur mit den Messungen). Rundgang-Schritt „folien-agent“ spielt Claude, Openverse und
  Commons mit `page.route` nach (SSE-Antworten), nichts geht ins Netz. Englische Arbeitsschritte „Me/You/We“ zählen
  jetzt als Sozialform.
- Folien-Agent, Schritt 1 (09.12.2026, vorgezogen vor B1 Teil 2): „Mit KI bauen: Folien“ über den Chat.
  `src/ai/slides.ts` (Auftrag `buildSlidesPrompt`/`slidesPrompt`, Einlesen `slidesFromAnswer`: `{"slides"}`, Liste
  oder Stundenpaket; Bilder nur vom Blatt, aus dem Materialpool oder den alten Folien; ohne Kompetenzraster),
  `src/ai/SlidesAiDialog.tsx` (Vorschau als kleine Folien). Erreichbar in der Folienansicht („Mit KI bauen“, leere
  Folienseite, Menü „Folien“), im Arbeitsblatt „Mit KI bauen“ → „Folien“ und im Folien-Menü von Arbeitsblatt und
  Modul. Rundgang-Schritt „folien-ki“.
- Lösungsblatt (09.12.2026): Lange Lösungen sind ganz sichtbar. Offene Frage und Sprachmittlung (`WriteLines` in
  `src/sheet/parts.tsx`) bekommen auf dem Lösungsblatt so viele Linien, wie die Lösung braucht (im Editor gestrichelt);
  Antworten auf Einzellinien brechen nach unten um statt über den Text darüber; Lücken werden nie breiter als ihre
  Zeile. Lösungen im Editor haben Stärke und Schräge des Lösungsblatts, nur die Farbe ist anders: so rechnet das
  Aufteilen voller Seiten mit dem Lösungsblatt. Rundgang-Schritt „loesungsblatt-lang“ prüft das.
- B1 Teil 1 (gemeinsames Curriculum, Modell): `Settings.name` („Dein Name“ in den Einstellungen und im Dialog),
  `changedBy` an `Module` und `Lesson` (gesetzt in `putModule`/`putLesson` über `changedByMe` in `model.ts`, nur
  bei echter Änderung und gesetztem Namen; Änderungen aus dem Abgleich behalten den Namen von dort). Anzeige: in
  gemeinsamen Curricula unter der Stunde „geändert von Anna · vor 5 Min.“ (nicht beim eigenen Namen), in „Frühere
  Fassungen“ „· von Anna“. Zugehörigkeit: `src/sync/gemeinsam.ts` (nur auf dem Gerät, Schlüssel
  `geraet:gemeinsam`, `{subject, grade, code, since}`, `useGemeinsam`, `setShared`, `sharedOf`). Codes:
  `keys.ts` kennt `CodeKind` `eigen`/`gemeinsam` (andere Prüfsumme, anderes Salt), so ist ein Mac/iPad-Code nie ein
  Curriculum-Code und umgekehrt; `sharedLink` → `#/gemeinsam/<code>?fach=…&klasse=…` öffnet den Jahresplan mit dem
  Dialog. Dialog `GemeinsamDialog.tsx` im Jahresplan („Gemeinsam planen“): Name, „Code für die Kolleg:innen“ (QR,
  Link kopieren) oder „Ich habe einen Code“ (abtippen, scannen), „Nicht mehr gemeinsam“. **Sichtbar nur außerhalb
  der Live-App** (`GEMEINSAM_SICHTBAR`: Demo, Entwicklung, oder `localStorage.gemeinsam = '1'`), bis der Abgleich je
  Raum (B3) läuft. Befund: Der Server legt Räume beim ersten Zugriff selbst an (`abgleich_pruefen` in
  `supabase/migrations/20261114_grenzen.sql`, höchstens 50 Räume), B2 braucht also keine Migration.
- A6 (Nachbereitung): eigener Eintrag je Stunde, nicht an der Stunde (`Library.reviews`, `Nachbereitung` in
  `types.ts`: `{id: nb-<lessonId>, lessonId, status: ja|teilweise|nein|'', note, at, updatedAt}`), damit er im
  gemeinsamen Curriculum (B) privat im eigenen Raum bleiben kann und eine Notiz die Stunde nicht „ändert“. Logik in
  `src/library/nachbereitung.ts` (`readReview`, `lessonBefore`: Stunde davor im Modul, bei der ersten die letzte des
  Moduls davor; `reviewBefore`, `reviewText`), Dialog `NachbereitungDialog.tsx` (drei Knöpfe, Notiz, ⌘Enter,
  Löschen). Öffnen: in der Modulansicht am Chip unter der Stunde oder „Mehr“ → „Nachbereitung …“, im Editor im
  Datei-Menü, und von selbst nach dem Präsentieren ab 10 Minuten („Wie lief die Stunde?“, `REVIEW_AFTER_MS`;
  `Presenter.onClose(at, ms)`, `SlidesView.onPresented`). Die nächste Stunde zeigt sie oben über der Seite
  (`.ed-notes`, nie gedruckt, auf dem Handy zwei Zeilen). KI-Kontext (`lessonContext`): Abschnitt „Nachbereitung der
  Lehrkraft“ mit den Stunden davor und der eigenen; war die Stunde davor nicht ganz geschafft, soll die KI das Offene
  am Anfang aufgreifen. Abgleich: eigene Einträge `n:nb-…` (neuere gewinnt, Löschen über `deleted`), Speicher
  `nachbereitung:`, in der Bibliothekssicherung, nicht im Stundenpaket. Demo: Englisch 6 M1 Stunde 1 hat eine.
- A5 Teil 2 (Aufgaben im Materialpool): neue Art `aufgabe` (`Material.blocks` und `from`, „Stunde 2: Telling the
  time“), Name aus dem Arbeitsauftrag (`taskName`), sonst „Wortspeicher: Maths, English, …“. Im Editor: Knopf „In
  den Materialpool“ im Panel und in der Leiste für mehrere Bausteine, oder einen Baustein auf den Bereich
  „Materialpool“ der Toolbox ziehen (`data-pool-drop`, `toPool` in `Editor.tsx`): der Baustein geht vom Blatt in den
  Pool, Rückgängig holt ihn zurück (die Kopie im Pool bleibt). Die Toolbox zeigt unter der Ablage den Pool des Moduls
  (Aufgaben, Bilder, Audio, Links; antippen fügt nach der Auswahl ein, ziehen an eine Stelle, `DragItem` `pool`).
  Ablage = Zwischenablage nur auf diesem Gerät (gestrichelt), Materialpool = gehört zum Modul (durchgezogen).
  Modulansicht: Aufgaben als Zeilen; „In eine Stunde …“ geht jetzt über den Editor (`insert`/`onInsertTaken`,
  wie das PDF): eingefügt am Ende der letzten Schüler-Seite als ein Rückgängig-Schritt. Menü „Mehr“: „Stunde daraus
  machen“ (neue Stunde mit der Aufgabe oder dem Baustein der Datei) und bei PDFs „Stunde daraus machen (PDF
  einlesen)“ wie „Neue Stunde aus PDF“. Stundenpaket nimmt Aufgaben mit (Bilder und Kompetenzen bekommen neue IDs).
  Durchgesehen und nachgebessert: Der Abgleich nimmt bei einem Modul, das auf beiden Geräten geändert wurde, das
  neuere, aber behält, was das andere seit dem letzten Abgleich in den Pool gelegt hat (`unionMaterial` in
  `merge.ts`), sonst wäre die Datei verloren und würde aufgeräumt. Jede Pool-Datei außer kleinen Bildern, die der
  Server nicht nimmt, wird übersprungen (nicht mehr erst ab 3 MB); die Zeile im Pool sagt dann „nur auf diesem
  Gerät, der Abgleich hat die Datei nicht angenommen“ (`src/sync/refused.ts`). Demo: Englisch 6 M1 hat eine Aufgabe im Pool.
- A5 Teil 1 (Materialpool mit Dateien und Audio): Modul hat `material?: Material[]` (`{id, kind: bild|audio|pdf|link,
  name, file, url, type, size, seconds, at}`), Logik in `src/library/material.ts` (`readMaterial`, `materialFiles`,
  `blockFor`, `blocksFor`, `withBlocks`, `mergeMaterial`), Ablegen in `src/storage/files.ts` (`storeMaterialFile`: Bilder wie
  im Blatt verkleinert, sonst die Datei bis 20 MB im selben Speicher wie Bilder; `linkMaterial`). Abschnitt
  „Materialpool“ (`MaterialPool.tsx`) steht jetzt immer unter den Stunden: „Datei ablegen …“, „Link ablegen …“,
  Dateien hineinziehen, Name direkt ändern, Audio spielt in der Zeile, „Öffnen“, „Herunterladen“, „In eine Stunde …“
  (Bild → Abbildung, Audio → Hörverstehen, Link → QR-Code am Ende der letzten Schüler-Seite; die Stunde öffnet sich
  mit dem Baustein ausgewählt), „Aus dem Materialpool nehmen“ mit Rückgängig (ein `useUndo` für Stunden und Pool).
  Herausgenommene Stunden stehen darunter. Audio: Prop `audio` am Hörverstehen (Feldart `audio`, `AudioField` in
  `fields.tsx`: aus dem Pool wählen oder neue Datei, die in den Pool kommt); auf dem Blatt ein Abspielknopf über den
  Kopfhörern (nur am Bildschirm). Folien: neues Element „Audio“ (`SlideElement.audio`), großer Spieler beim
  Präsentieren (Tippen blättert nicht weiter), „Aus dem Arbeitsblatt einfügen“ setzt ihn auf die Hörverstehen-Folie.
  Gemeinsamer Spieler `src/ui/AudioPlayer.tsx` (immer nur einer spielt). Audio und Pool-Dateien zählen in
  `blockImages`/`slideImages`/`materialFiles`: bleiben beim Aufräumen, gehen in den Abgleich, die
  Bibliothekssicherung und Stundenpakete (`material` mit Datei-IDs aus `images`, die jetzt auch `data:audio/` und
  PDF nehmen). Abgleich: eine Pool-Datei, die der Server nicht nimmt, wird bis zum nächsten Start übersprungen,
  statt den ganzen Abgleich anzuhalten (Grenze des Servers unbekannt, die SQL-Funktion liegt nicht im Repo).
- A4 (Kompetenzen im Jahr): `src/library/competenceyear.ts` (`competenceYear(lib, subject, grade)`: Zeilen = die
  Bereiche der Vorlage aus `curriculum.ts`, dann frei getippte, dann „Ohne Bereich“; je Modul die Kompetenzen mit
  den Stunden, die daran arbeiten; `gaps`, `repeated`). Ansicht `CompetenceYearView.tsx` (Dateiname wegen der
  Groß-/Kleinschreibung auf macOS): Abschnitt im Jahresplan zwischen „Module“ und „Woche für Woche“, Tabelle mit
  fester erster Spalte, Lücken schraffiert, „in 2 Modulen“, gestrichelt = noch in keiner Stunde; „Kompetenzen
  drucken“ (A4 über `MeasuredPages`, jetzt exportiert). Demo: Englisch 6 und Geographie 9 M1 haben Bereiche.
- A3 Teil 2 (aus Wortfeldern üben): `wordfields.ts` hat `fieldEntries`, `uniqueEntries`, `moduleVocab` (Wortfelder,
  dann Vokabellisten der Stunden), `fieldsDraft` (für `vocabPages`) und `draftFields` (KI-Entwurf → Wortfelder).
  Modul → „Vokabeln“: „Vokabelliste aus den Wortfeldern …“ (`FieldVocabDialog.tsx`, neue Stunde „Vocabulary“);
  „Vokabeltest erstellen …“ (`VocabTestDialog` mit Quellen zum Ankreuzen: jedes Wortfeld und „Vokabellisten der
  Stunden“; `onVocabTest(o, entries)`); CSV aus `moduleVocab`. Im Reiter „Wortfelder“ unten „Vokabelliste …“ und
  „Vokabeltest …“, im Menü „Mehr“ je Feld „… daraus“. Vokabel-KI (Modul und Editor): Häkchen „auch in die
  Wortfelder“ (`onFields`, im Editor `ai.addWordFields`). Lernquest: `vokabelListen` bietet je Modul erst die
  Wortfelder (`wf-<id>`, „M2 Wortfeld: family“), dann die Listen.
- Nachrutschen (Wunsch 08.12.): Läuft eine Seite beim Bearbeiten über (Bild größer, Text länger, Baustein
  eingefügt), rutscht der Rest von selbst weiter: oben auf die nächste Seite, wenn die diese fortsetzt (ihre Rückseite
  oder gleicher Titel und Typ, `ops.continuesOn`/`ops.flowRest`), sonst auf die Rückseite oder ein neues Blatt. Das
  gehört zum Rückgängig-Schritt der Änderung (`amend` in `history.ts`); dreht man am selben Wert gleich wieder
  zurück, rutscht es zurück (`rebase`/`unflowed`). Der Baustein, in dem man tippt, wartet, bis das Tippen endet.
  Effekt in `Editor.tsx` nach dem Auto-Fit; `startFit` gibt es nur noch beim Öffnen und für KI/PDF/JSON/Vokabeln.
- A3 Teil 1 (Wortfelder): Modul hat `wordFields?: WordField[]` (`{id, name, words: {en, de, example}[]}`), Logik in
  `src/library/wordfields.ts` (`parseWord(s)` liest „en = de | Beispiel“, Tab, Gedankenstrich, „;“; `mergeFields`,
  `fieldsFromVocab`, `fieldsContext`, `readWordFields`). Reiter „Wortfelder“ in der Modulansicht
  (`WordFieldsTab.tsx`; nur Englisch-Module oder wenn schon welche da sind): Tabelle zum Tippen (Enter = nächstes
  Wort, Backspace in leerer Zeile löscht sie), „Liste einfügen …“, mehrzeiliges Einfügen direkt in eine Zelle,
  „Aus den Vokabellisten übernehmen“, eigenes Rückgängig/⌘Z (`useUndo` hat jetzt `active`). Stundenpaket:
  `wordFields` mit Wörtern als Zeilen; beim Import kommen Wörter in das Wortfeld gleichen Namens. Anleitung für
  Claude (Abschnitt „Englisch“), KI-Kontext der Stunde („Wortfelder des Moduls“), Jahresplan-Tabelle („Wortfelder:
  family · looks“). Demo: „My family and me“ hat zwei Wortfelder. Auf dem Handy fallen die Zahlen an den Reitern weg.
- A2 Teil 2 (Materialpool, PR nach #178): Statt „Löschen“ hat jede Stunde „In den Materialpool“ (`takeOut` in
  `lessonorder.ts`). Die Stunde bekommt `takenOut` (Zeitpunkt) und behält ihre letzte Nummer; die anderen rücken
  auf. `lessonsOf` lässt sie weg, `takenOutOf` liefert den Pool, `inOrder(lib)` ist die Bibliothek ohne Pool (für
  Lernquest, das selbst über `lib.lessons` geht). Unter den Stunden steht der Abschnitt „Materialpool“
  (`LessonPool` in `ModuleView.tsx`): „Wieder einsetzen“ (`putBack`, an die alte Stelle), „Einsetzen an …“
  (`MoveLessonDialog` im Einsetz-Modus), „Öffnen“, „In den Papierkorb“. Rückgängig/⌘Z wie beim Verschieben. Suche,
  „Zuletzt bearbeitet“, Abruf früherer Stunden und KI-Kontext lassen Pool-Stunden aus; Modul löschen nimmt sie mit.
  Abgleich Mac/iPad: das Feld reist mit der Stunde (`readLesson`); ein Gerät mit altem Stand verliert es erst, wenn
  es die Stunde selbst ändert.
- #178 (A2 Teil 1): In der Modulansicht (`LessonList` in `src/library/ModuleView.tsx`) hat jede Stunde einen Griff:
  ziehen mit Mitscrollen am Rand, Pfeil hoch/runter. Menü „Mehr“ je Stunde: Verschieben … (`MoveLessonDialog.tsx`,
  Modul und Stelle), Neue Stunde davor/danach (`onAddLesson(at)` in `App.tsx`), Duplizieren. Logik in
  `src/library/lessonorder.ts` (`moveLesson`, `moveLessonTo`, `insertLesson`, `orderHints`). Das Zahlenfeld der
  Stundennummer ist weg. Hinweise stehen leise an der Stunde. Ziehen und Gleiten: `drag.ts` (`follow`, `useFlip`,
  `settle`), Rückgängig mit ⌘Z: `useUndo.ts`; beides nutzt auch der Jahresplan.
- #177 (A1): Im Jahresband („Das Jahr im Überblick“, `YearStrip` in `src/library/YearPlanView.tsx`) hat jedes Modul
  einen Griff; ziehen ändert die Reihenfolge, Nummern passen sich an (`moveModule` in `yearplan.ts`). Der rechte
  Rand eines Balkens zieht die Dauer (`schoolWeeksBetween`). Tastatur, Rückgängig-Knopf und ⌘Z (Verlauf nur in der
  Ansicht, geht beim Verlassen verloren), Esc bricht ab. Ein verschobenes Modul verliert seinen festen Beginn.
  Ziehen ist selbst gebaut (`follow` in `drag.ts`), nicht dnd-kit: Griffe und Rand `touch-action: none`, der
  Balken mit dem Finger erst nach 350 ms Halten.
- Der Rundgang (`npm run rundgang:baukasten`, auch im CI) zieht auf dem Mac ein Modul nach oben und den Rand um eine
  Woche, im Modul die letzte Stunde nach oben (mit Mitscrollen) und eine per Pfeil runter, und nimmt alles mit ⌘Z
  zurück.
- #175 live (Schüler sehen kein Niveau), #176 Doku (`docs/plan-gemeinsam-2027.md`, `CONTEXT.md`, ADR 0002, 0003).
- Der Rundgang nimmt außerdem die zweite Stunde in den Materialpool und setzt sie wieder ein.
- Der Rundgang fügt außerdem zwei Wörter in ein Wortfeld ein und nimmt sie zurück.
- Der Rundgang legt außerdem eine Audiodatei in den Materialpool von Englisch 6 M1 und fügt sie in Stunde 2 ein,
  setzt dort die Aufgabe aus der Toolbox aufs Blatt und legt sie mit „In den Materialpool“ zurück.
- Der Rundgang prüft außerdem, dass Stunde 2 die Nachbereitung von Stunde 1 oben zeigt, und öffnet den Dialog.
- Der Rundgang legt außerdem für Englisch 6 einen Code an und nimmt das gemeinsame Planen wieder zurück.
- Tests grün: 1062, Typecheck, Build. Nicht auf einem echten iPad geprüft, nur mit Touch-Emulation in Chrome.

## Nächste Schritte (je einer pro Session, neuer Branch von `main`)
1. **Folien-Agent mit echter Stunde ausprobieren lassen** (die Lehrkraft): Rückmeldung zu Folien, Bildern und
   Nachbessern abwarten; auf dem iPad prüfen, ob die Folien als Bild ankommen (sonst prüft Claude nur mit Messungen).
2. **B1 Teil 2: Meine Fassung** (privat wie die Nachbereitung: eigener Eintrag `mf-<lessonId>` mit Blatt, eigener
   Abgleich-Schlüssel, nie im gemeinsamen Raum): im Editor einer Stunde eines gemeinsamen Curriculums „Meine Fassung
   anlegen“, Umschalter gemeinsam/meine, Hinweis wenn die gemeinsame Stunde danach geändert wurde (von wem).
   Danach **B3 Abgleich je Raum** (zweiter Raum im `AutoSync` je Eintrag in `gemeinsam.ts`; Module und Stunden des
   Curriculums gehen dorthin, private Einträge nie), dann `GEMEINSAM_SICHTBAR` entfernen. Testen ohne die
   Produktions-Datenbank (eigene Supabase oder PGlite); in die echte erst nach Rückfrage.
   Offen aus A5: Audio in der digitalen Fassung für die Klasse (die Datei müsste mit hochgeladen werden), Prüfung am
   echten iPad (Safari spielt Blob-Audio, Dateiauswahl, Ziehen in den Pool mit dem Finger), Stundenpakete mit Audio
   oder PDF werden groß (Datei als data-URL im JSON; beim Geben an Claude ggf. weglassen), KI-Vorschläge im Pool.
2. Probelauf des gemeinsamen Curriculums mit den Kolleg:innen bis Ende Januar (B2 bis B5 danach in dieser Reihenfolge).

## Wichtig zu wissen
- Begriffe: einzelne Stunde heißt **Stunde** (nicht „Stundenpaket“, das ist die Datei), „Einheit“ heißt **Modul**,
  Jahresplan ist eine **Abmachung, kein Kalender**. Siehe `CONTEXT.md`, bei neuen Begriffen dort nachtragen.
- Schüler sehen nie Niveau oder Schwierigkeit (Blatt, Fußzeile, Folien, digitale Fassung).
- Modulnummern ändern sich jetzt beim Ziehen. Das gespeicherte Kürzel `lesson.doc.code` kann danach veralten; angezeigt
  wird es immer über `docForLesson` neu berechnet. Lernquest nutzt `m.number` für den Boss einer Region (`bossVon`).
- Die KI führt vor Stunden und Folien ein **Planungsgespräch** (eine Frage nach der anderen, mit Vorschlag), künftig
  auch im Baukasten; die Regel „im Baukasten keine Rückfragen“ fällt mit Schritt C3.
- Gefundener Widerspruch (Schritt C1): `src/ai/lesson.ts` sagt „Keine Folien“, `src/library/ClaudeDialog.tsx` sagt,
  Claude baue die Folien mit.
- Der KI-Schlüssel der Lehrkraft soll im gemeinsamen Curriculum mitreisen (ihr Wunsch); empfohlen: eigener Schlüssel
  nur dafür, mit Ausgabengrenze.
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
  `.hallmark/` und `supabase/.temp/` nie committen. Nach sichtbaren Änderungen `npm run rundgang:baukasten`.
