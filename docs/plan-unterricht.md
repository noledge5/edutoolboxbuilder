# Plan: Blatt im Unterricht („GoodNotes im Baukasten“) und die offenen Punkte (14.12.2026)

**Status:** Entwurf. Wartet auf die Antworten der Lehrkraft (Fragen am Ende). Danach je Schritt ein Branch und ein PR.

**Wie der Plan entstand:** Vorschlag v1 ([plan-unterricht-vorschlag-v1.md](plan-unterricht-vorschlag-v1.md)) →
unabhängige Prüfung durch einen zweiten Agenten am Code (22 Befunde, mit Belegen) → Gegenkritik (unten) → dieser Plan.

## Wunsch der Lehrkraft (14.12.2026, wörtlich)

> Ich brauche eine Oberfläche die Goodnotes gleicht. Die Arbeitsblätter zeigt und in denen direkt mit Tastatur oder
> Stift markiert Lösungen ausgefüllt und geschrieben werden kann. in denen man zusätzliche bilder oder grafiken ablegen
> kann, mit textfeldern arbeiten usw. … am besten so in harmonie mit den präsentationen. sodass man aufgaben und
> lösungen am arbeitsblatt besprechen kann, aber Unterrichtsgespräche dazwischen einstiege usw. mit visualisierungen
> und großer schrift unterstützt werden können.
>
> Das tippen soll aber nicht nur in Lücken sondern alternativ auch mit schwebenden textfeldern möglich sein.
>
> Mach keine Fehler denn ich vertraue dir und es hängt viel davon ab das es fehlerfrei und sauber läuft und impeccable
> aussieht.

## Leitentscheidungen

1. **Ein Ort im Unterricht, ohne Umbau am offenen Herzen.** Die neue Unterrichtsansicht entsteht auf einem gemeinsamen
   Seiten-Kern. Jede Seitenart hat eigene Regeln: Folie (Klickschritte), Blattseite (scrollen, zoomen), Tafel und
   später Foto- oder PDF-Seite. Das heutige Präsentieren bleibt unverändert, bis die neue Ansicht abgenommen ist; dann
   ersetzt sie es. Grund: Präsentieren ist täglich im Einsatz und hat heute keinen automatischen Test.
2. **Nichts geht verloren.** Das Geschriebene wird ab dem ersten Strich laufend gesichert (nach jedem Strich, bei
   Seitenwechsel, beim Verlassen der Seite). Beim nächsten Öffnen: „Weiter, wo du warst“. Heute liegt es bis zum
   Beenden nur im Arbeitsspeicher (`src/slides/Presenter.tsx`, gesichert erst mit „Tafelbild sichern?“).
3. **Privat.** Was im Unterricht entsteht, ist ein eigener Eintrag je Sitzung, nur zwischen den eigenen Geräten
   abgeglichen, nie im gemeinsamen Curriculum, nie im Stundenpaket. Mehrere Sitzungen je Stunde (z. B. „7a“, „7b“) als
   freier Name, kein Klassen-Tracking. Die vorhandenen Tafelbilder werden aus der Stunde gelöst, bevor die
   Kolleg:innen dazukommen: Heute hängen sie an der Stunde (`lesson.boards`), und Sichern schreibt die ganze Stunde neu.
4. **Liegt immer richtig.** Beim Start wird das Blatt in seiner Fassung festgehalten (Schnappschuss wie ein
   beschriebener Ausdruck; Hinweis, wenn sich das Blatt danach ändert). Striche, Textfelder und Bilder speichern
   Seitenkoordinaten und einen Anker an der Aufgabe, weil Safari und Chrome Text leicht anders umbrechen. Eingaben in
   Lücken hängen an Aufgabe und Lücke, nicht an Koordinaten.
5. **Lesbar am Beamer.** Blattseiten werden in der Breite eingepasst und gescrollt, nicht als ganze A4-Seite gezeigt.
   Ganz eingepasst wäre Fließtext am Beamer nur etwa 14 px hoch. „Aufgabe heranholen“: Antippen der Aufgabennummer
   zoomt auf die Aufgabe. Maßstab: Fließtext mindestens 28 px bei 1920 × 1080.
6. **Beamer-sauber.** Am iPad zeigt der Beamer den ganzen Bildschirm, weil Safari kein eigenes Beamer-Bild kann. Also
   höchstens 8 sichtbare Werkzeuge, alles Weitere dort, wo es gebraucht wird, und nichts Privates sichtbar (Notizen,
   noch nicht gezeigte Lösungen, Namen). Am Mac bleibt die Referentenansicht mit zweitem Fenster.
7. **Lösungen ohne Verrutschen.** Die Lösungsfassung ändert heute die Höhen auf der Seite (Kopf mit Stempel statt
   Namensfeld, zusätzliche Schreiblinien, Antworten in Tabellen und Beschriftungen). Darum zuerst eine eigene
   Lösungsseite direkt neben der Blattseite, mit eigener Tinte. Später Lösung je Aufgabe mit einem Anzeigemodus ohne
   Umbruch, abgesichert durch einen Höhentest je Bausteintyp.
8. **Tippen auf zwei Wegen.** In Lücken, Antwortlinien und Tabellenzellen, und in schwebenden Textfeldern überall
   (normal, groß, sehr groß; verschieben, Farbe, löschen). Mit „sehr groß“ auf einer leeren Tafel ist auch das
   Unterrichtsgespräch mit großer Schrift abgedeckt. Scribble (Pencil-Handschrift wird Text) nur im Textmodus; im
   Stiftmodus bleibt alles Tinte.
9. **Qualität vor Termin.** Jeder Schritt hat „fertig, wenn“-Kriterien. Ist eines nicht erfüllt, geht der Schritt
   nicht live, der Termin rutscht. Neues liegt hinter einem Schalter, Datenformate haben eine Versionsnummer, alte Daten
   (Tafelbilder) werden nie umgeschrieben, nur gelesen.

## Schritte

| Schritt | Inhalt | Ziel | Fertig, wenn |
|---|---|---|---|
| **S0 Sicherheitsnetz** | Neue Bausteine (P1) fertig und live, bevor jemand Folien- oder Präsentieren-Code anfasst. Rundgang-Schritte fürs heutige Präsentieren: Mac, iPad quer und hoch; ein Pencil-Strich (simuliert); Rückgängig; leere Tafel; Tafelbild sichern und laden; Referentenansicht. | diese Woche | Rundgang mit den neuen Schritten grün; P1 live. |
| **S1 Durchstich am iPad** (Labor, die App bleibt unberührt) | Eine echte Blattseite der Demo-Stunde, dargestellt wie im Druck. Stift, Marker, Radierer, Laserpointer. Breite einpassen, Zoomen mit zwei Fingern, Aufgabe heranholen. Testfelder: Lücke direkt und über eine Eingabeleiste über der Tastatur; Scribble an und aus; Vollbild und Tippen; Hardware-Tastatur. Zwei Anordnungen (Reihe mit Miniaturen wie GoodNotes oder Präsentieren mit Übersicht auf Abruf) und zwei Leisten zum Umschalten. Eine Prüfliste zum Antippen (12 Punkte) mit „Bericht kopieren“. Adresse: …/labor/unterricht/. | vor den Ferien | Die Lehrkraft schickt Bericht und Wahl. |
| **S2 Mitschrift privat** | Eintrag je Sitzung; Seiten mit eigener Größe; Striche, Textfelder und Bilder mit Anker; Schnappschuss mit Fassung; laufende Sicherung mit „Weiter, wo du warst“. Alte Tafelbilder werden nur noch gelesen. Abgleich, Sicherung und Bilderlisten nach dem Muster von Meine Fassung und Nachbereitung. | Ferienbeginn | Tests: alte Tafelbilder unverändert; Neuladen verliert nichts; die Mitschrift kommt nie in einen Eintrag für den gemeinsamen Raum; Tafelbild sichern ändert die Stunde nicht; Abgleich Mac und iPad gegen einen Test-Server. |
| **S3 Gemeinsam planen B3** (Abgleich je Raum) | Wie in [plan-gemeinsam-2027.md](plan-gemeinsam-2027.md); die Privat-Liste bekommt Mitschrift und Tafelbilder dazu. Kritischer Pfad für den Probelauf mit den Kolleg:innen Ende Januar. | bis Mitte Januar | Wie im Plan, dazu: Eine Stunde mit Tafelbild geht ohne Tafelbild in den Raum. |
| **S4 Präsentieren entflechten** | Ohne sichtbare Änderung: Seitengröße je Seite, Tinte als eigener Baustein mit Sicherung, ein Schiedsrichter für Stift, Finger, zwei Finger und Handballen, Tastenbelegung je Seitenart. | Januar, neben S3 | Rundgang aus S0 unverändert grün; Folien-Bildschirmfotos pixelgleich. |
| **S5 Blatt im Unterricht** (das kleinste Stück mit vollem Nutzen) | Blattseiten der gewählten Fassung in der Reihe (ohne Lehrkraft-Seiten). Breite einpassen, scrollen, zoomen, Aufgabe heranholen. Stift, Marker, Radierer, Laser, Rückgängig und Wiederholen; Strichstärken passend zur Seitenart; Marker, der Schrift nicht grau macht. Lösungsseite neben der Blattseite. Mitschriften-Liste, PDF mit Eintragungen. Design: Kritik nach Impeccable mit zwei getrennten Prüfern, Feinschliff, Wahl der Lehrkraft bei der Leiste. | Ende Januar, erst nur für die Lehrkraft hinter einem Schalter | 45 Minuten Probe am echten iPad ohne Verlust; der Handballen blättert nie; Fließtext am Beamer mindestens 28 px; Rundgang Mac und iPad (Chromium und WebKit), hell und dunkel, ohne Befund; Design-Kritik ohne offenen Hauptpunkt. |
| **S6 Tippen** | Lücken, Linien, Zellen und Beschriftungen bekommen eine feste Kennung; Eingabeweg nach dem Ergebnis aus S1; schwebende Textfelder in drei Größen; Tab und Enter am Mac. | Februar | Vertragstest: Für jeden Bausteintyp stimmen Kennungen auf dem Blatt und Eingabefelder überein; Eingaben überstehen Neuladen und stehen im PDF. |
| **S7 Lösung je Aufgabe** | Anzeigemodus ohne Umbruch; lange Lösungen, Hörtexte und offene Antworten als verschiebbare Karte. | danach | Höhentest je Bausteintyp in Chromium und WebKit: aufgedeckt gleich hoch wie verdeckt. |
| **S8 Bilder und fremde Seiten** | Bilder einfügen (Datei, Einfügen, Ziehen, Materialpool, Bildsuche), verschieben, skalieren; Foto oder PDF-Seite als eigene Seite (Schulbuch, Ersatz für die Dokumentenkamera); Lasso; Seite duplizieren. Formen und Pfeile zusammen mit dem Folien-Editor (D2 Teil 3). | danach | Rundgang und Abnahme am iPad. |
| **S9 Vorlagen und Weitergabe** | Nach Rückmeldung: Vorlagen für Tafeln (zwei Spalten, Venn, Zeitstrahl, Koordinatensystem, stumme Karte), Mitschrift an die Klasse geben (Weg aus Phase 7). | nach Rückmeldung | – |

**Prüfliste für S1** (zum Antippen im Labor, etwa 15 Minuten):

1. Fühlt sich die Verzögerung beim Schreiben an wie in GoodNotes?
2. Mit aufgelegter Hand schreiben: Wird nichts geblättert oder gezoomt?
3. Zoomen mit zwei Fingern: flüssig, und der Text danach scharf?
4. Aufgabe heranholen: von hinten im Raum lesbar?
5. Lücke antippen und mit der Bildschirmtastatur tippen: Bleibt die Lücke sichtbar?
6. Mit dem Pencil im Textmodus in die Lücke schreiben: Wird daraus Text?
7. Im Stiftmodus über einer Lücke schreiben: Bleibt es Tinte?
8. Mit der Hardware-Tastatur tippen: Löst sie keine Kürzel aus?
9. Vollbild in Safari und Home-Bildschirm-App: Bleibt alles sichtbar?
10. Zur Kamera wechseln und zurück: Sind die Striche noch da?
11. Am Beamer gespiegelt: Ist nichts Privates zu sehen?
12. Mit 300 Strichen auf der Seite: Läuft es noch flüssig?

## Die übrigen Punkte

- **P1 Neue Bausteine** (Branch `claude/neue-bausteine`, Zwischenstand 4d273b0: 8 Blatt-Bausteine, 4 Folienarten): Rest
  fertig machen (aus dem Blatt einfügen, KI-Anleitung, Prüfungen, Bildschirmfotos, Roadmap), live in S0.
- **P2 Lernquest-Seite der Lehrkraft** (Branch `claude/lernquest-lehrkraft-neu`, Zwischenstand bed5cfd): neben den
  anderen Schritten fertig machen, weil sie andere Dateien betrifft. Zwei Anordnungen im Labor, die Lehrkraft wählt,
  Merge nach P1.
- **P3 Impeccable über alles:** je Schritt (P1, P2, S1, S5) eine Kritik nach dem Playbook mit zwei getrennten Prüfern
  (Design-Review und Befunde im Browser), dann Feinschliff. Das Prüfprogramm des Skills (lädt eine Programmdatei) wurde
  von der Rechteprüfung blockiert; es läuft nur, wenn die Lehrkraft es ausdrücklich erlaubt.
- **P4 B3** ist S3.
- **P5 Aus dem alten Handoff:** Rückmeldung zum Folien-Agenten, Audio am echten iPad, Probelauf mit den Kolleg:innen
  bis Ende Januar.
- **P6 HANDOFF.md** ist mit diesem Plan aktualisiert.

## Gegenkritik: was aus der Prüfung übernommen wird

| Befund der Prüfung | Urteil |
|---|---|
| 1 Keine laufende Sicherung (kritisch) | Übernommen, am Code bestätigt. In S2, Kriterium in S5. |
| 2 Tafelbilder hängen an der gemeinsamen Stunde (kritisch) | Übernommen, am Code bestätigt (`App.tsx` putContent mit neuem Zeitstempel, `sync/merge.ts` ein Eintrag je Stunde, Privat-Liste ohne Tafelbilder). S2 vor S3. |
| 3 A4 am Beamer nicht lesbar | Übernommen (Fließtext 15 px, ganz eingepasst etwa 14 px). Variante „Blatt neben Tafel“ gestrichen. |
| 4 Lösungen verschieben die Seite | Übernommen, am Code bestätigt (Kopf in `SheetPage.tsx`). **Abweichung:** zuerst eine eigene Lösungsseite neben der Blattseite statt Umschalten in derselben Seite mit eigener Tinte; sonst verschwinden Notizen beim Umschalten, und das verwirrt im Unterricht. |
| 5 Nur Seitenkoordinaten zu fragil | Übernommen: Anker an der Aufgabe gehört von Anfang an ins Datenformat. |
| 6 Lücken passen nicht zu den Aufgaben-Schlüsseln | Übernommen: eigene Liste der ausfüllbaren Stellen mit Vertragstest. |
| 7 Präsentieren nicht einfach erweitern | Übernommen: gemeinsamer Kern, altes Präsentieren bleibt bis zur Abnahme, vorher Rundgang-Schritte und Entflechtung. |
| 8 Reihenfolge gefährdet B3 | Übernommen für B3 als kritischen Pfad. **Abweichung:** P2 wird nicht geparkt. Es betrifft andere Dateien und ist ein ausdrücklicher Wunsch; es läuft nebenher. |
| 9 bis 15, 17, 18 (Strichstärken, Vollbild und Speicher am iPad, Scribble, Gesten, Fassung am Beamer, Datenmenge, höchstens 8 Werkzeuge, Leistung messen, Tastatur verdeckt das Blatt) | Übernommen, in S1, S2, S4 und S5 eingeplant. |
| 16 Lücken gegenüber GoodNotes | Übernommen (Laser, Foto- und PDF-Seite, Wiederholen, Seite duplizieren). **Ergänzt:** große Schrift für das Unterrichtsgespräch kommt nicht erst mit den Vorlagen, sondern mit den schwebenden Textfeldern in S6. |
| 19 Labor als technischer Durchstich | Übernommen. **Ergänzt** um die feste Arbeitsweise der Lehrkraft: zwei Anordnungen und zwei Leisten live zum Umschalten. |
| 20 bis 22 (Code-Fakten, Begriffe, Spiegelung) | Übernommen. |
| Nicht in der Prüfung | Eine eigene Designrunde für die Unterrichtsleiste mit Varianten; Impeccable-Kritik in S5; Termine sind Ziele, die Kriterien sind Pflicht. |

## Fragen an die Lehrkraft

1. Was ist im Januar wichtiger: das Blatt am Beamer mit dem Stift beschriften (S5) oder Lücken tippen (S6)? Reicht
   für Lösungen zuerst eine eigene Lösungsseite neben dem Blatt?
2. Wie kommt das Bild zum Beamer: Kabel am iPad, Apple TV/AirPlay oder Mac am Beamer? Welches iPad, welcher Pencil?
3. iPad: Baukasten im Safari-Tab oder als Home-Bildschirm-App? Mac: Safari oder Chrome?
4. Welche Fassung zeigt der Beamer meist: alle Aufgaben, G/M/E oder Gruppe B?
5. Wie oft werden Schulbuchseiten, PDFs oder Fotos beschriftet? Davon hängt ab, wie früh S8 kommt.
6. Sollen Tafelbilder für die Kolleg:innen unsichtbar sein (Empfehlung: ja)? Welcher Begriff: „Tafelbild“ oder
   „Mitschrift“?
7. Darf Playwright-WebKit installiert werden (lokal und im CI), damit Safari-Verhalten automatisch geprüft wird?
8. Gibt es in den Ferien 15 Minuten für den Labortest am iPad mit Pencil und Beamer?
