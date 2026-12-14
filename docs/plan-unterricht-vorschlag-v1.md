# Vorschlag v1 (vor der Prüfung, überholt durch plan-unterricht.md): "GoodNotes im Baukasten" und die übrigen offenen Punkte (14.12.2026)

## Wunsch der Lehrkraft (wörtlich)
"Ich brauche eine Oberfläche die Goodnotes gleicht. Die Arbeitsblätter zeigt und in denen direkt mit Tastatur oder Stift markiert Lösungen ausgefüllt und geschrieben werden kann. in denen man zusätzliche bilder oder grafiken ablegen kann, mit textfeldern arbeiten usw. Also im prinzip ein goodnotes in arbeitsblattbaukasten. am besten so in harmonie mit den präsentationen. sodass man aufgaben und lösungen am arbeitsblatt besprechen kann, aber Unterrichtsgespräche dazwischen einstiege usw. mit visualisierungen und großer schrift unterstützt werden können."
Nachtrag: "Das tippen soll aber nicht nur in Lücken sondern alternativ auch mit schwebenden textfeldern möglich sein."
Und: "Mach keine Fehler denn ich vertraue dir und es hängt viel davon ab das es fehlerfrei und sauber läuft und impeccable aussieht."

## Nutzungsszene
Realschule BW, Lehrkraft für Geographie, Englisch, Informatik, Biologie, Klassen 5 bis 10. Geräte: Mac und iPad mit Pencil (Abgleich Mac und iPad gibt es). Beamer im Raum. Im Unterricht: Blatt am Beamer zeigen, Aufgaben besprechen, Lösungen eintragen (Stift oder Tastatur), zwischendurch Einstieg und Unterrichtsgespräch mit Bildern und großer Schrift, Ergebnisse festhalten.

## Was es schon gibt (Code-Fakten)
- Präsentieren (src/slides/Presenter.tsx 905 Z., PresentTools.tsx): Folien im Vollbild, Stift mit Druck (perfect-freehand, src/model/ink.ts), Marker, Radierer, Farben, Rückgängig, gerade Striche, Pfeile; leere Tafeln weiß/kariert/liniert zwischen Folien (DeckItem kind 'slide' | 'board', deckOrder); Lösungen antippen, Abdeckungen, Timer, Ampel.
- Pencil-Logik src/slides/Pen.tsx: Pencil schreibt immer, Finger blättert (Finger-Zeichnen zuschaltbar), Taste P am Mac.
- Tafelbild (Board in src/model/ink.ts, lesson.boards): Striche je Folie plus leere Tafeln; "Tafelbild sichern?" beim Beenden, wieder einblenden, drucken (BoardsDialog). Gespeichert an der Stunde (wird mit der Stunde abgeglichen; Meine Fassung nimmt sie mit).
- Referentenansicht am Mac (src/slides/speaker.ts): zweites Fenster, Chrome/Edge legen es selbst auf den Beamer, Safari per Ziehen.
- Folien-Editor wie Keynote (D2 Teil 1+2): freie Elemente SlideElement {kind text|image|video|audio|qr|cover|ink, x,y,w,h in 1920×1080}, Ausrichtungslinien (guides.ts), Kopieren (clip.ts), Leiste.
- Blatt: SheetPage.tsx rendert A4 794×1123 px; Seitenteilung im DOM (editor/fit.ts); Lösungsfassung über SheetModeContext (mode.solutions 'shown'); Blöcke tragen data-block-id im Editor-Canvas.
- Digitale Aufgaben für Schüler (Phase 7): src/student/Tasks.tsx und src/share/grade.ts taskSlots(block) kennen alle Eingabe-Slots je Aufgabentyp (Lücken, Ankreuzen, richtig/falsch, Zuordnen …) samt erwarteter Lösung.
- Bilder: IndexedDB (idb-keyval), Abgleich sammelt Bild-IDs aus Stunden (src/sync/engine.ts, slideImages); Bildsuche Openverse/Commons und KI-Bild (src/ai/slidePictures.ts).
- Plan gemeinsam 2027 (docs/plan-gemeinsam-2027.md): Probelauf mit zwei Kolleg:innen bis Ende Januar, B3 "Abgleich je Raum" muss bis Mitte Januar laufen; privat bleiben u. a. Meine Fassung, Nachbereitung. Klassen (7a/7b) bewusst nicht verfolgt. ADR 0003: Folien tragen die Plenumsphasen und wiederholen das Blatt nicht.

## Kernentscheidungen (Vorschlag)
1. **Eine Oberfläche, keine zweite.** Kein eigenes "GoodNotes-Programm" neben Präsentieren, sondern Präsentieren wird zur Unterrichtsoberfläche: die Reihe enthält Folien, Blattseiten, leere Tafeln und Seiten mit großer Schrift. Grund: Stift, Tafelbild, Referentenansicht, Lösungen antippen existieren schon; zwei Oberflächen hieße doppelte Pflege und zwei Bedienweisen im Unterricht.
2. **Seiten mit eigener Größe.** DeckItem bekommt kind 'sheet' (Seite n der Blattfassung) mit Seitengröße 794×1123; Striche und Objekte werden je Seite in deren Koordinaten gespeichert (InkSvg kann schon w/h).
3. **Schnappschuss des Blatts.** Eine Mitschrift speichert beim Start eine Kopie des Blatts (doc) und der Seitenteilung. So liegen Striche immer richtig, auch wenn das Blatt später geändert wird (wie ein beschriebener Ausdruck). Anzeige "Blatt wurde seitdem geändert" mit Angebot, eine neue Mitschrift zu beginnen.
4. **Tippen auf zwei Wegen.** (a) Lücken, Antwortlinien, Tabellenzellen: Eingabe genau dort, gespeichert über Block-ID plus Slot-Schlüssel aus taskSlots (robust, nicht über Koordinaten); dafür bekommen die Lücken im Blatt-Rendering data-Attribute. (b) Schwebende Textfelder überall (Seite, Folie, Tafel), wie SlideElement 'text' (verschieben, Größe normal/groß/sehr groß, Farbe), gespeichert in Seitenkoordinaten.
5. **Lösungen ohne Umbruch.** Lösung je Aufgabe einblenden, ohne dass sich das Blatt neu umbricht (sonst verrutschen Striche): Lückenlösungen erscheinen in der Lücke in Lösungsfarbe; lange Lösungen als verschiebbare Lösungskarte neben der Aufgabe. Ganze Seite: alle auf einmal.
6. **Objekte.** Bilder aus Datei, Einfügen, Ziehen, Materialpool, Bildsuche, KI-Bild; verschieben, skalieren; Lasso wählt Striche und Objekte; Formen und Pfeile gemeinsam mit Folien-Editor D2 Teil 3.
7. **Beamer-sauber.** iPad-Safari spiegelt per AirPlay/HDMI den ganzen Bildschirm (kein eigenes Bild für den Beamer möglich wie in der GoodNotes-App). Deshalb: Seite füllt den Schirm, eine schlanke Werkzeugleiste, Seitenleiste nur auf Abruf, nichts Privates (Notizen, ungezeigte Lösungen, Namen) sichtbar. Am Mac: Referentenansicht weiter nutzen (zweites Fenster sauber auf dem Beamer).
8. **Mitschrift ist privat.** Eigener Eintrag je Stunde und Sitzung (wie Nachbereitung), Abgleich nur zwischen den eigenen Geräten, nie ins gemeinsame Curriculum (B3) und nie ins Stundenpaket. Mehrere Mitschriften je Stunde (7a, 7b) mit Datum und frei wählbarem Namen, kein Klassen-Tracking. Bilder der Mitschrift kommen in den Abgleich (engine.ts sammelt ihre IDs).
9. **Begriff.** "Tafelbild" bleibt der bekannte Begriff und wird erweitert (Folien + Blattseiten + Tafeln + Text + Bilder + Eingaben). Alternative: "Mitschrift". Lehrkraft entscheidet; Eintrag in CONTEXT.md.
10. **Scribble.** Mit dem Text-Werkzeug sind Lücken echte Eingabefelder; iPadOS-Scribble wandelt Pencil-Handschrift darin in Text. Mit dem Stift-Werkzeug fängt die Seite den Pencil als Tinte. Am echten iPad prüfen.

## Varianten der Anordnung (Labor zum Umschalten, Wahl der Lehrkraft)
- A "Eine Mappe": alle Seiten (Folien, Blatt, Tafeln) in einer Reihe, Miniaturen links wie GoodNotes, durchgehend scrollen.
- B "Blatt neben Tafel": links Blatt, rechts Tafel/Folie; Schalter, was am Beamer groß ist.
- C "Präsentieren plus Blatt": heutiges Präsentieren, Blattseiten als Seiten zwischen den Folien, Übersicht auf Abruf.
Meine Empfehlung vorab: C-Architektur (eine Reihe, eine Seite groß) mit GoodNotes-Seitenleiste auf Abruf aus A; B nur, wenn der Beamer zwei Dinge zeigen soll (Spiegelung zeigt beim iPad ohnehin alles).

## Schritte GoodNotes (je ein Branch, PR, Merge; hinter ?labor bis die Lehrkraft annimmt)
- G0 Labor zum Ausprobieren: echte Blattseiten der Demo-Stunde, Stift, Text, Varianten A/B/C, unter …/labor/mappe/ (eigene Labor-Seite, berührt die App nicht). Lehrkraft wählt Variante und beantwortet offene Fragen.
- G1 Modell und Speicher: Seiten mit Größe, Mitschrift-Eintrag (privat), Blatt-Schnappschuss, Abgleich eigene Geräte, Bilder im Abgleich, Tests.
- G2 Blatt im Präsentieren: Blattseiten in der Reihe, Stift/Marker/Radierer/Rückgängig darauf, Zoomen und Verschieben mit zwei Fingern, Seitenleiste, Beamer-sauber, Referentenansicht am Mac.
- G3 Tippen: Lücken/Linien/Zellen, schwebende Textfelder, Tastenkürzel, Scribble-Prüfung.
- G4 Objekte: Bilder, Lasso, Formen und Pfeile (mit D2 Teil 3).
- G5 Lösungen besprechen: je Aufgabe, ganze Seite, Lösungskarte.
- G6 Große Schrift und Vorlagen: Seite "Große Schrift" (passt sich an), Vorlagen (zwei Spalten, Venn, Zeitstrahl, Koordinatensystem, Mindmap, stumme Karte aus Bild).
- G7 Sichern, wieder öffnen, drucken/PDF (Blatt mit Eintragungen), später an die Klasse geben (Phase-7-Weg).
- G8 Feinschliff: impeccable critique/audit/polish, Abnahme am echten iPad mit Checkliste.
Qualität je Schritt: Tests für das Modell, Rundgang-Schritte mit Pencil-Simulation (PointerEvents pointerType 'pen'), Screenshots iPad quer/hoch und Mac, hell/dunkel; Abnahme am echten iPad durch die Lehrkraft (Safari/WebKit ist hier nicht installiert).

## Übrige Punkte
- P1 Neue Bausteine (Branch claude/neue-bausteine, WIP 4d273b0): 8 Blatt-Bausteine, 4 Folienarten fertig; offen: "Aus dem Arbeitsblatt einfügen" für neue Folien, KI-Anleitung neu erzeugen, alle Tests/Build/Rundgang, Screenshots, Roadmap. Dann ausliefern.
- P2 Lernquest-Lehrkraft neu (Branch claude/lernquest-lehrkraft-neu, WIP bed5cfd): Klassen in der Seitenleiste, Kopf je Klasse, sechs Bereiche, Variante A Reiter / B eine Seite mit Inhaltsverzeichnis (?labor), CSS auf Token; offen: Kritik/Feinschliff, Doku, Build, Rundgang, Ausliefern; dann Wahl der Lehrkraft.
- P3 Impeccable über alles: Detector-Programm wurde von der Rechteprüfung blockiert; stattdessen Kritik nach Playbook (zwei getrennte Agenten: Design-Review und Browser-Befunde) je Bereich, dann polish. Optional: Lehrkraft erlaubt den Detector.
- P4 Gemeinsam planen B3 (Abgleich je Raum) bis Mitte Januar für den Probelauf Ende Januar; dabei Mitschrift privat halten.
- P5 Aus dem Handoff: Rückmeldung Folien-Agent, Audio am iPad, Probelauf.
- P6 HANDOFF.md aktualisieren (Stand 11.12. ist veraltet).
Reihenfolge-Vorschlag: P1 und P2 fertig (klein) → G0 → G1–G3 → B3 spätestens Anfang Januar → G4–G8 → P3 laufend je Schritt.
