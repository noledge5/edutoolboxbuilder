# Plan: Gemeinsam planen (08.12.2026)

Grundlage: Fragerunde mit der Lehrkraft am 08.12.2026 (18 Fragen, je mit Empfehlung). Begriffe stehen in
[CONTEXT.md](../CONTEXT.md), die zwei schweren Entscheidungen in [ADR 0002](adr/0002-gemeinsames-curriculum-ohne-konten.md)
(gemeinsames Curriculum) und [ADR 0003](adr/0003-folien-wieder-hauptweg.md) (Folien).

## Ziel

Ab dem Halbjahr (Februar 2027) planen drei Lehrkräfte Englisch 5 gemeinsam im Baukasten: Jahresplan, Kompetenzraster,
Wortfelder, Stunden und Lernquest. Der Jahresplan wird beweglich statt starr, die KI-Anweisungen werden sichtbar,
und die Folien kommen auf das Niveau von PowerPoint, Canva und Keynote.

## Entscheidungen der Lehrkraft

| Frage | Entscheidung |
|---|---|
| Stundenplan, Kalender | Nein. Der Baukasten soll nicht wissen, welche Stunde dran ist; sie mischt mit anderem Material, hält Stunden abgeändert oder wird nicht fertig. Stattdessen: alles flexibel schieben. |
| Klassen (z. B. 9b) | Zurückgestellt, kein Tracking. |
| Nachbereitung | Ein Tipp (geschafft / teilweise / nicht geschafft) und eine kurze Notiz; die nächste Stunde zeigt sie, die KI kennt sie. Privat, auch im gemeinsamen Curriculum. |
| Kolleg:innen | Zwei Kolleg:innen ab dem Halbjahr, Februar 2027, in Englisch 5 und Lernquest. |
| Wer bearbeitet | Alle drei gleichberechtigt (ADR 0002). |
| Eigene Abweichung | Gemeinsame Stunde gilt für alle; wer abweicht, legt **Meine Fassung** an. |
| Jahresplan | Gemeinsame Abmachung (Reihenfolge, Richtwert für die Länge), kein Kalender. |
| Wortfelder | Je Modul, mit Wörtern (englisch = deutsch, wahlweise Beispielsatz); daraus Vokabellisten, Vokabeltests, Lernquest-Wortschatz und KI-Kontext. |
| Kompetenzraster | Je Modul wie bisher, dazu ein Jahresüberblick: Bildungsplan-Bereiche × Module, mit Lücken. |
| Materialpool | Je Modul neben den Stunden: herausgenommene Stunden, Aufgaben, Bilder, Audio, Links, PDFs, KI-Vorschläge. |
| Verschieben | Geht immer; der Baukasten weist auf didaktische Brüche hin, hindert aber nicht. |
| Audio | Nur zum Abspielen im Unterricht (Baustein „Hören“, Folie, Beamer); bleibt bei den drei Lehrkräften. |
| Canva | Bleibt als Nebenweg, eingefroren (ADR 0003). |
| Folien | Zuerst fehlerfrei und schön, Bearbeiten wie Keynote, KI baut Folien mit echter Gestaltungs-Expertise. Heute: „starre, fehleranfällige Übernahme“. |
| Folien-KI | Beide Wege: Chat (Abo) und Agent im Baukasten (Schlüssel, sieht seine Folien und bessert nach). |
| Rolle der Präsentation | Trägt die Plenumsphasen; das Blatt ist für die Arbeitsphase. |
| Sprache der Folien (Englisch) | Englisch als Arbeitssprache, Bildhilfen, feste Symbole; Deutsch nur als kleine Hilfe, wo das Modul sie eingeschaltet hat. |
| KI-Anweisungen | Alle sichtbar und änderbar; im gemeinsamen Curriculum gelten Änderungen für alle. Wer abweichen will, ändert den Auftrag in der eigenen KI-Anwendung. |
| Planungsgespräch | Die KI fragt vor dem Bauen von Stunden und Folien weiter eine Frage nach der anderen und schärft die pädagogische, didaktische und methodische Idee, auch im Baukasten. |
| KI-Zugang der Kolleg:innen | Der Schlüssel der Lehrkraft für alle (Empfehlung: eigener Schlüssel nur dafür, mit Ausgabengrenze). |
| Niveau auf Schülerseiten | Nie: kein G/M/E, keine Sterne, kein „Profi“. Erledigt mit #175 (Fußzeile, Folien). |
| Reihenfolge | Jahresplan zuerst, dann Teilen, dann Prompts, dann Folien. |

## Schritte

Je ein Branch und ein PR, nach dem Merge live. Nach sichtbaren Änderungen `npm run rundgang:baukasten`.

### A. Jahresplan, Wortfelder, Kompetenzen, Materialpool

1. **Module ziehen.** Im Jahresband Module mit Maus, Finger und Tastatur umordnen, die Länge am Rand ziehen; die
   Modulnummern passen sich an. *Fertig, wenn* sich auf Mac und iPad ein Modul an eine andere Stelle ziehen und um
   Wochen verlängern lässt, ohne Zahlen einzutippen, mit Rückgängig. *Erledigt 08.12.2026 (#177): Griff und Balken
   ziehen, Rand ziehen, Tastatur, Rückgängig mit ⌘Z; ein verschobenes Modul verliert seinen festen Beginn.*
2. **Stunden verschieben.** Stunden innerhalb eines Moduls und in ein anderes Modul ziehen, an einer Stelle einsetzen,
   herausnehmen (in den Materialpool statt in den Papierkorb). Danach leise Hinweise: Rolle in falscher Reihenfolge,
   Abruf fragt späteren Stoff, Klassenarbeit vor der letzten Übung. *Fertig, wenn* Nummern, Kürzel auf dem Blatt
   („K5 · M2 · S3“) und KI-Kontext sofort stimmen. *Teil 1 erledigt 08.12.2026 (#178): ziehen, Pfeiltasten,
   „Verschieben …“ in ein anderes Modul, „Neue Stunde davor/danach“, Hinweise, Rückgängig. Teil 2 erledigt
   08.12.2026: „In den Materialpool“ nimmt eine Stunde heraus (Feld `takenOut`), „Wieder einsetzen“ bringt sie an
   ihre alte Stelle, „Einsetzen an …“ an eine gewählte; gelöscht wird erst aus dem Materialpool.*
3. **Wortfelder je Modul.** Anlegen, Wörter einfügen (Liste „englisch = deutsch“), im Stundenpaket und in der
   Anleitung für Claude; daraus Vokabelliste, Vokabeltest und Lernquest-Wortschatz; im Jahresplan je Modul sichtbar.
   *Teil 1 erledigt 08.12.2026: Reiter „Wortfelder“ (Englisch-Module), Tabelle zum Tippen, „Liste einfügen …“ und
   Einfügen direkt aus einer Tabelle, „Aus den Vokabellisten übernehmen“, Rückgängig; Feld `wordFields` am Modul, im
   Stundenpaket (je Wort eine Zeile), in der Anleitung, im KI-Kontext der Stunde und als Zeile im Jahresplan.
   Teil 2 erledigt 08.12.2026: „Vokabelliste …“ macht aus gewählten Wortfeldern eine Stunde „Vocabulary“ (je Feld
   eine Liste, Wortnetz); der Vokabeltest wählt aus Wortfeldern und Vokabellisten; die CSV nimmt beide; Lernquest
   bietet die Wortfelder als Wörter für ein Wortschatz-Paket an; die Vokabel-KI legt ihre Wörter auf Wunsch in die
   Wortfelder.*
4. **Kompetenz-Jahresüberblick.** Bildungsplan-Bereiche × Module aus den Kompetenzrastern, Lücken und
   Wiederholungen sichtbar, druckbar.
   *Erledigt 08.12.2026: Abschnitt „Kompetenzen im Jahr“ im Jahresplan (Bereiche × Module, Lücken schraffiert,
   „in 2 Modulen“, gestrichelt: noch in keiner Stunde), „Kompetenzen drucken“ auf A4.*
5. **Materialpool je Modul**, mit Audio: Dateien ablegen (Bild, Audio, PDF, Link), herausgenommene Stunden, einzelne
   Aufgaben; in eine Stunde ziehen oder eine Stunde daraus machen. Audio im Baustein „Hören“ und auf Folien abspielen.
   *Teil 1 erledigt 08.12.2026: Dateien und Links im Materialpool, „In eine Stunde …“, Audio im Hörverstehen und als
   Folien-Element. Teil 2 erledigt 09.12.2026: Aufgaben vom Blatt in den Materialpool (Knopf oder auf die Toolbox
   ziehen), aus der Toolbox zurück aufs Blatt, „Stunde daraus machen“ (auch aus einem PDF); der Abgleich verliert
   gleichzeitig Abgelegtes nicht mehr. Offen: KI-Vorschläge im Pool.*
6. **Nachbereitung.** Nach der Stunde (auch beim Beenden des Präsentierens) ein Tipp und eine Notiz; die nächste
   Stunde zeigt sie oben, der KI-Kontext enthält sie. *Erledigt 09.12.2026: eigener, privater Eintrag je Stunde;
   Chip in der Modulansicht, Datei-Menü im Editor, Frage nach dem Präsentieren ab 10 Minuten.*

### B. Gemeinsames Curriculum (Probelauf mit den Kolleg:innen spätestens Ende Januar)

Beginnt spätestens Mitte Januar, auch wenn A noch nicht fertig ist.

1. **Modell:** Name je Gerät, Curriculum-Zugehörigkeit, Meine Fassung, „geändert von“.
   *Teil 1 erledigt 09.12.2026: Name in den Einstellungen, „geändert von“ an Modulen und Stunden, Zugehörigkeit je
   Fach und Stufe nur auf dem Gerät, Dialog „Gemeinsam planen“ mit Code, QR und Link (sichtbar erst mit B3).
   Teil 2 erledigt 11.12.2026: Meine Fassung (`src/library/meinefassung.ts`, eigener Eintrag `mf-<lessonId>` mit
   Blatt, Folien, Design und Tafelbildern; Speicher `meine:`, Abgleich `f:` nur zwischen den eigenen Geräten, in der
   Bibliothekssicherung, nie im Stundenpaket). Leiste „Gemeinsame Stunde | Meine Fassung“ über Blatt und Folien
   (`MineBar.tsx`); wer eine hat, sieht sie zuerst; Hinweis, wenn eine Kollegin die gemeinsame Stunde danach geändert
   hat („Gesehen“).*
2. **Server:** ein verschlüsselter Raum je gemeinsamem Curriculum, Einladungscode und QR. Migration erst nach
   PGlite-Test und Probelauf, einspielen nur nach „spiel ein“. *Befund 09.12.2026: Der Abgleich-Server legt einen
   Raum beim ersten Zugriff selbst an (`abgleich_pruefen`, höchstens 50 Räume, Datenbank bis 300 MB); ein gemeinsames
   Curriculum ist ein weiterer Raum mit eigenem Code (eigene Prüfsumme und Ableitung, siehe `src/sync/keys.ts`).
   Eine Migration braucht es dafür nicht; Einladungscode und QR gibt es seit B1 Teil 1.*
3. **Abgleich je Raum:** Module, Stunden, Wortfelder, Materialpool, Bilder, Audio, Fachanleitung, Lernquest-Fragenpool;
   privat bleiben Meine Fassung, Nachbereitung, Klassenprofile, Aufträge, Lernquest-Klassen.
   *Erledigt 18.12.2026 (S3): je gemeinsamem Curriculum ein eigener Abgleich (`src/sync/raum.ts`, `AutoSync` mit
   Raum), neben dem Abgleich der eigenen Geräte. In den Raum gehen nur Module (mit Wortfeldern und Materialpool), ihre
   Stunden **ohne Tafelbilder** (mit Lernquest-Fragenpool), Figuren und Lernquest-Pakete dieses Fachs und dieser Stufe,
   ihre Dateien und ihre Löschungen. Privat bleiben Nachbereitung, Meine Fassung, Mitschriften, Tafelbilder, Aufträge,
   Einstellungen (Klassenprofile, Grundsätze) und die Lernquest-Klassen. Aus dem Raum kommt nur dieses Curriculum: nichts
   mit der Id eines anderen Fachs, keine Löschung außerhalb, die eigenen Tafelbilder bleiben an der Stunde. Stand und
   „Jetzt abgleichen“ im Dialog „Gemeinsam planen“. Fachanleitung folgt mit C2. Der Schalter bleibt bis zum Probelauf
   (`localStorage.gemeinsam = '1'`). Wer beitritt, sollte das Curriculum noch nicht selbst angelegt haben: eigene Module
   mit anderen Ids kämen doppelt (die unberührte Beispielstunde fällt beim ersten Abgleich weg).*
4. **KI-Schlüssel im Curriculum**, verschlüsselt, mit Monatsgrenze je Lehrkraft und „Schlüssel sperren“.
   *Erledigt 18.12.2026: Abschnitt „KI-Schlüssel für die Kolleg:innen“ in „Gemeinsam planen“ (`src/ai/SharedKeyCard.tsx`):
   Schlüssel eintragen oder den des Geräts nehmen, Grenze in Dollar je Lehrkraft und Monat, „Schlüssel sperren“. Er
   reist als Eintrag `k` im Raum (nur vom Gerät, das ihn geteilt hat) und liegt nur auf dem Gerät
   (`geraet:ki-gemeinsam`, `src/ai/shared.ts`), nie in Bibliothek, Sicherung, eigenem Abgleich oder Stundenpaket. Ein
   Gerät ohne eigenen Schlüssel nutzt ihn (`useAi.ts`); an der Grenze ist dort Schluss (`goOverLimit`). Wer verlässt,
   sperrt den eigenen geteilten Schlüssel vorher; ohne Verbindung bleibt das Curriculum gemeinsam, bis die Sperre
   angekommen ist. Die Grenze zählt jedes Gerät für sich und ist ohne Server nicht zu erzwingen: Empfehlung bleibt ein
   eigener Schlüssel nur dafür, mit Ausgabengrenze beim Anbieter.*
5. **Lernquest für die Kolleg:innen:** eigene Klassen (geht schon, je Gerät ein Lehrkraft-Schlüssel), Stationen aus den
   gemeinsamen Stunden senden; kurze Einführung für die beiden.

### C. Prompt-Werkstatt

1. Alle KI-Anweisungen an einem Ort (heute 16, keine sichtbar), jede mit Vorschau am echten Beispiel; die Teile, die
   das Antwortformat festlegen, sind sichtbar, aber geschützt; „Standard wiederherstellen“. Dabei den Widerspruch
   beheben: Der Stundenauftrag sagt „Keine Folien“, der Hinweis im Claude-Dialog sagt, Claude baue die Folien mit.
2. **Fachanleitung** je Curriculum, im gemeinsamen Curriculum gemeinsam.
3. **Planungsgespräch im Baukasten:** Fragekarten mit Vorschlag („ok“ oder eigene Antwort), für Stunde und Folien.

### D. Folien

1. **Fehlerfrei und schön:** Browser-Rundgang durch alle 18 Folienarten (Mac, iPad), Fehler beheben; Designs im
   Stil des Baukastens.
2. **Bearbeiten wie Keynote:** Mehrfachauswahl, Hilfslinien und Ausrichten, Gruppieren, vor/zurück, Formen und
   Pfeile, Bild zuschneiden, Pfeiltasten, Kopieren zwischen Folien, alles mit Rückgängig.
   *Teil 1 erledigt (11.12.2026, Wunsch der Lehrkraft):* Die Teile der Folienarten (Überschrift, Text, Einträge,
   Antworten, Bild) lassen sich auf der Folie anfassen: ziehen verschiebt (Hilfslinie zur Folienmitte), der runde
   Griff und „kleiner/größer“ ändern die Textgröße, dazu fett, Farbe, Ausrichtung, „Wie im Layout“ und Entfernen;
   Pfeiltasten schieben, Entf entfernt, alles mit Rückgängig. Einträge teilen sich ein Aussehen (alle Fragen, alle
   Antworten). Gespeichert als `styles` der Folie (`src/model/partstyle.ts`), gezeichnet als `<style>` in der Folie
   (Zoom statt Schriftgröße, damit jede Folienart mitwächst), auch im PowerPoint-Export. Offen: Mehrfachauswahl,
   Ausrichten an anderen Teilen, Gruppieren, vor/zurück, Formen und Pfeile, Bild zuschneiden, Kopieren zwischen Folien.
   *Teil 2 erledigt (11.12.2026):* Ausrichtungslinien wie in Keynote für Teile und freie Elemente (Folienrand, Mitte,
   Ränder der Folienarten, Kanten und Mitten der anderen; ⌘ gedrückt: ohne Einrasten; `src/slides/guides.ts`), dünner
   Rahmen beim Darüberfahren, Leiste über freien Elementen (Text ändern, kleiner/größer, Duplizieren, nach vorn/hinten,
   Löschen), Kopieren, Ausschneiden, Einfügen, Duplizieren mit ⌘C/⌘X/⌘V/⌘D auch auf andere Folien und in andere
   Stunden, Bild oder Text aus der Zwischenablage (z. B. ein Bildschirmfoto) wird ein Bild- oder Textfeld
   (`src/slides/clip.ts`). Ein Klick verschiebt nichts mehr. Offen: Mehrfachauswahl, Ausrichten und Verteilen,
   Gruppieren, Formen und Pfeile, Bild zuschneiden.
3. **Folien-Anleitung und Folien-Agent** (ADR 0003): Planungsgespräch, roter Faden, Folienarten, Bilder (eigenes
   Material, dann Openverse mit Quelle, dann erzeugt), Selbstprüfung am Bild; derselbe Text für den Chat-Weg.
   *Vorgezogen am 09.12.2026 (die Lehrkraft braucht es dringend). Schritt 1 erledigt: „Mit KI bauen: Folien“ über
   den Chat (`src/ai/slides.ts`, `src/ai/SlidesAiDialog.tsx`): in der Folienansicht „Mit KI bauen“, im Arbeitsblatt
   „Mit KI bauen“ → „Folien“, im Menü „Folien“; Auftrag mit Stundenverlauf, Lernweg, Blättern, Material (auch Bilder
   im Materialpool), Jahresplan und Nachbereitung, höchstens drei Rückfragen im Chat; Vorschau als kleine Folien.
   Schritt 2 erledigt (09.12.2026): mit dem Schlüssel auf dem Gerät baut der Folien-Agent direkt im Baukasten
   (`src/ai/slidesAgent.ts`): Rückfragen als Karten mit Vorschlag (abschaltbar), Bauen, fehlende Bilder (Openverse,
   dann Wikimedia Commons mit Quelle, auf Wunsch sonst KI-Bild; `src/ai/slidePictures.ts`), die Folien als Bild
   (`src/slides/shots.ts`, SVG-foreignObject; dazu gemessen, was abgeschnitten oder zu voll ist) an Claude, das einmal
   nachbessert. Ohne Schlüssel oder per „Über den Chat“ bleibt Schritt 1. System-Anweisung: Abschnitte „Wie du planst“
   und „Folien“ der Anleitung.*

## Risiken

- **Zeit:** Mit „Jahresplan zuerst“ wird das Teilen bis Februar knapp. Deshalb beginnt B spätestens Mitte Januar.
- **Überschreiben:** Bei drei Bearbeitern gewinnt die neueste Änderung; frühere Fassungen fangen das auf.
- **Schlüssel auf fremden Geräten:** eigener Schlüssel mit Grenze, sperrbar.
- **Lehrbuch-Audio:** nur unter den drei Lehrkräften, nie öffentlich (digitale Aufträge liegen öffentlich auf
  GitHub); die Lizenz der Green-Line-Ausgabe kurz prüfen.
- **Speicher:** Audio füllt den freien Supabase-Speicher schnell; Grenze je Datei und Anzeige des Verbrauchs.
- **Breite statt Tiefe** (`docs/kritik-und-plan.md`): Jeder Schritt wird mit echter Nutzung geprüft, bevor der
  nächste beginnt.
