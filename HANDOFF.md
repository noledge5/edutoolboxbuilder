# Handoff – 08.12.2026 (A1 und A2 Teil 1 fertig; als Nächstes A2 Teil 2: Stunde herausnehmen)

## Ziel
Ab dem Halbjahr (Februar 2027) planen drei Lehrkräfte Englisch 5 gemeinsam im Baukasten. Dazu: ein Jahresplan zum
Schieben, Wortfelder, Kompetenzen, Materialpool und Nachbereitung, dann das Teilen, dann alle KI-Anweisungen sichtbar,
dann Folien auf Keynote-Niveau. Lernquest ruht weiter (Paket 2: `git show a2a74a5:HANDOFF.md`).

## Stand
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
- Tests grün: 1030, Typecheck, Build. Nicht auf einem echten iPad geprüft, nur mit Touch-Emulation in Chrome.

## Nächste Schritte (je einer pro Session, neuer Branch von `main`)
1. **A2 Teil 2, Stunde herausnehmen:** statt Löschen in den Materialpool des Moduls (CONTEXT.md). Vorschlag: ein
   Feld an der Stunde (nicht `pool`, das ist der Lernquest-Fragenpool), `lessonsOf` lässt herausgenommene weg, ein
   Abschnitt „Materialpool“ unter den Stunden mit „Wieder einsetzen“. Vorher alle Stellen prüfen, die Stunden eines
   Moduls direkt filtern (`rg "moduleId ===" src`, etwa 20, viele in Lernquest), und den Abgleich Mac/iPad.
2. A3 Wortfelder; A4 Kompetenz-Jahresüberblick; A5 Materialpool mit Audio; A6 Nachbereitung (Plan, Teil A).
3. **Spätestens Mitte Januar** mit B (gemeinsames Curriculum) beginnen, auch wenn A nicht fertig ist; Probelauf mit den
   Kolleg:innen bis Ende Januar.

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
