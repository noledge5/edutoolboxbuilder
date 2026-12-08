# Handoff – 08.12.2026 (A1 Module ziehen fertig; als Nächstes A2 Stunden verschieben)

## Ziel
Ab dem Halbjahr (Februar 2027) planen drei Lehrkräfte Englisch 5 gemeinsam im Baukasten. Dazu: ein Jahresplan zum
Schieben, Wortfelder, Kompetenzen, Materialpool und Nachbereitung, dann das Teilen, dann alle KI-Anweisungen sichtbar,
dann Folien auf Keynote-Niveau. Lernquest ruht weiter (Paket 2: `git show a2a74a5:HANDOFF.md`).

## Stand
- #177 (A1): Im Jahresband („Das Jahr im Überblick“, `YearStrip` in `src/library/YearPlanView.tsx`) hat jedes Modul
  einen Griff; ziehen ändert die Reihenfolge, Nummern passen sich an (`moveModule` in `yearplan.ts`). Der rechte
  Rand eines Balkens zieht die Dauer (`schoolWeeksBetween`). Tastatur, Rückgängig-Knopf und ⌘Z (Verlauf nur in der
  Ansicht, geht beim Verlassen verloren), Esc bricht ab. Ein verschobenes Modul verliert seinen festen Beginn.
  Ziehen ist selbst gebaut (`follow` in `YearPlanView.tsx`), nicht dnd-kit: Griff und Rand `touch-action: none`,
  der Balken mit dem Finger erst nach 350 ms Halten.
- Der Rundgang (`npm run rundgang:baukasten`, auch im CI) zieht jetzt auf dem Mac ein Modul nach oben, den Rand um
  eine Woche und nimmt beides mit ⌘Z zurück.
- #175 live (Schüler sehen kein Niveau), #176 Doku (`docs/plan-gemeinsam-2027.md`, `CONTEXT.md`, ADR 0002, 0003).
- Tests grün: 1025, Typecheck, Build. Nicht auf einem echten iPad geprüft, nur mit Touch-Emulation in Chrome.

## Nächste Schritte (je einer pro Session, neuer Branch von `main`)
1. **A2 Stunden verschieben:** Stunden innerhalb eines Moduls und in ein anderes Modul ziehen, einsetzen, herausnehmen
   (vorerst in den Materialpool, den es mit A5 erst gibt; bis dahin klären, wohin). Danach leise Hinweise (Rolle in
   falscher Reihenfolge, Abruf fragt späteren Stoff, Klassenarbeit vor der letzten Übung). Nummern, Kürzel
   („K5 · M2 · S3“) und KI-Kontext müssen sofort stimmen. Heute: Nummer per Zahlenfeld und „Nummern schließen“ in
   `ModuleView.tsx` (`LessonList`). Das Ziehen aus A1 (`follow`) lässt sich wiederverwenden.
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
