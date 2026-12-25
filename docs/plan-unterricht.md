# Plan: Blatt im Unterricht („GoodNotes im Baukasten“) und die offenen Punkte (14.12.2026)

**Status:** Die Antworten der Lehrkraft vom 14.12. sind eingearbeitet (unten). S0 und S1 laufen. Je Schritt ein Branch und ein PR. S2 (Mitschrift privat) ist fertig (17.12.2026, `src/library/mitschrift.ts`). S1 Etappe 1 (Blatt und eigene PDFs mit dem Stift beschriften, Prüfpunkte 1 bis 4 und 9 bis 14) ist live, Labor: https://noledge5.github.io/edutoolboxbuilder/labor/unterricht/. Etappe 2 (Tippen, Prüfpunkte 5 bis 8) ist seit 19.12.2026 im Labor und bestätigt; Zoomen und Heranholen aus dem Bericht vom 18.12. hat die Lehrkraft am 19.12. bestätigt. Etappe 3 (Leiste mit Menüs, Palette, Glättung, Formen, Abdeckband, Prüfpunkte 15 bis 19) ist seit 19.12.2026 im Labor, Etappe 3.1 (Regler, echte Glättung und Stabilisierung, mehr Band, Prüfpunkte 17, 20, 21) seit 20.12.2026, Etappe 3.2 (breitere Leiste, Einstellungen für Text, Laser und Radierer, Prüfpunkte 22, 23) seit 21.12.2026. Am 21.12. bestätigte die Lehrkraft die Prüfpunkte 1 bis 23 („alles klappt“) bis auf die Formen; Etappe 4 (Formen, wie Hände sie zeichnen; das Labor fragt nur noch Neues, Prüfpunkte 24, 25) seit 21.12.2026, Etappe 5 (Textfelder überall auf der Seite, Prüfpunkte 26, 27) seit 21.12.2026, Etappe 6 (Bilder und Fotos, Prüfpunkte 28, 29) seit 21.12.2026, Etappe 7 (Lasso, Tafeln mit Vorlagen, Seiten duplizieren, Pfeile, Prüfpunkte 30 bis 32) seit 21.12.2026, Etappe 8 (Bildtools: Zuschneiden, Spiegeln, Deckkraft, Rahmen, Ebenen, Ersetzen, Hilfslinien, Prüfpunkte 33 bis 35) seit 22.12.2026.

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

## Antworten der Lehrkraft (14.12.2026)

| Frage | Antwort | Folge für den Plan |
|---|---|---|
| 1 Was zuerst? | Alles; das Blatt beschriften hat Priorität 1. | Die Reihenfolge bleibt: S5 (Stift auf dem Blatt) kommt vor dem Tippen. Nichts wird gestrichen. |
| 2 Weg zum Beamer | Apple TV | Am iPad läuft die Bildschirmsynchronisierung über AirPlay: Der Beamer zeigt den ganzen iPad-Bildschirm im iPad-Format, mit Rändern links und rechts. Die Lesbarkeit wird darum an der Bildhöhe gemessen (Leitentscheidung 5); quer zu arbeiten ist der Normalfall. iPad- und Pencil-Modell liest der Labor-Bericht selbst aus. |
| 3 Browser | iPad: App auf dem Home-Bildschirm. Mac: Chrome. | Das Labor lässt sich selbst zum Home-Bildschirm hinzufügen, damit unter echten Bedingungen getestet wird. Home-Bildschirm-Apps behalten ihre Daten (keine Löschung nach 7 Tagen). Am Mac wird Chrome geprüft, mit WebKit wird das iPad nachgestellt. |
| 4 Fassung am Beamer | Alle Aufgaben | Die Unterrichtsansicht startet mit „Alle Aufgaben“; G/M/E und Gruppe B bleiben wählbar. |
| 5 Fremde Seiten | Oft, als externe PDFs | Das Beschriften von PDFs wird vorgezogen und bekommt einen eigenen Schritt S6 direkt nach S5. Das Labor (S1) bekommt einen PDF-Test. |
| 6 Tafelbilder privat | Ja | Wie geplant (S2 vor S3). Begriff (Vorschlag, Widerspruch jederzeit möglich): „Mitschrift“ für alles, was im Unterricht entsteht, „Tafel“ für eine leere Seite. |
| 7 Playwright-WebKit | Ja | Kommt in S0: Der Rundgang läuft lokal und im CI auch in WebKit. |
| 8 Zeit für Tests | Ja, viel Zeit | Das Labor kommt in Etappen. Jede Etappe wird am iPad getestet, nicht erst am Ende. |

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
   zoomt auf die Aufgabe. Maßstab: Fließtext mindestens 1/38 der Bildhöhe am Beamer (28 px bei 1080 px). Über Apple TV
   gespiegelt heißt das am iPad quer mindestens 1/38 der iPad-Bildschirmhöhe (rund 22 px beim 11-Zoll-iPad);
   hochkant wird das Bild am Beamer deutlich kleiner.
6. **Beamer-sauber.** Am iPad zeigt der Beamer den ganzen Bildschirm, weil Safari kein eigenes Beamer-Bild kann. Also
   höchstens 8 sichtbare Werkzeuge (gilt genauso für Apple TV), alles Weitere dort, wo es gebraucht wird (Entscheidung
   der Lehrkraft vom 19.12.2026: was nicht mehr passt, kommt in Menüs), und nichts Privates sichtbar (Notizen,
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
| **S0 Sicherheitsnetz** | Neue Bausteine (P1) fertig und live, bevor jemand Folien- oder Präsentieren-Code anfasst. Rundgang-Schritte fürs heutige Präsentieren: Mac, iPad quer und hoch; ein Pencil-Strich (simuliert); Rückgängig; leere Tafel; Tafelbild sichern und laden; Referentenansicht. Playwright-WebKit lokal und im CI; die Präsentieren-Schritte laufen in Chromium und WebKit. | diese Woche | Rundgang mit den neuen Schritten in beiden Engines grün; P1 live. |
| **S1 Durchstich am iPad** (Labor, die App bleibt unberührt) | Eine echte Blattseite der Demo-Stunde, dargestellt wie im Druck. Stift, Marker, Radierer, Laserpointer. Breite einpassen, Zoomen mit zwei Fingern, Aufgabe heranholen. Testfelder: Lücke direkt und über eine Eingabeleiste über der Tastatur; Scribble an und aus; Vollbild und Tippen; Hardware-Tastatur. Eigene PDF öffnen und beschriften (Test für S6). Laufende Sicherung, damit Neuladen nichts verliert. Zwei Anordnungen (Reihe mit Miniaturen wie GoodNotes oder Präsentieren mit Übersicht auf Abruf) und zwei Leisten zum Umschalten. Eine Prüfliste zum Antippen (14 Punkte) mit „Bericht kopieren“; der Bericht enthält Wahl, Gerät, Bildschirm, Pencil-Druck und -Neigung und gemessene Bildraten. Lässt sich zum Home-Bildschirm hinzufügen. Adresse: …/labor/unterricht/. | vor den Ferien, in Etappen | Die Lehrkraft schickt Bericht und Wahl. |
| **S2 Mitschrift privat** | Eintrag je Sitzung; Seiten mit eigener Größe; Striche, Textfelder und Bilder mit Anker; Schnappschuss mit Fassung; laufende Sicherung mit „Weiter, wo du warst“. Alte Tafelbilder werden nur noch gelesen. Abgleich, Sicherung und Bilderlisten nach dem Muster von Meine Fassung und Nachbereitung. | Ferienbeginn | Tests: alte Tafelbilder unverändert; Neuladen verliert nichts; die Mitschrift kommt nie in einen Eintrag für den gemeinsamen Raum; Tafelbild sichern ändert die Stunde nicht; Abgleich Mac und iPad gegen einen Test-Server. |
| **S3 Gemeinsam planen B3** (Abgleich je Raum) | Wie in [plan-gemeinsam-2027.md](plan-gemeinsam-2027.md); die Privat-Liste bekommt Mitschrift und Tafelbilder dazu. Kritischer Pfad für den Probelauf mit den Kolleg:innen Ende Januar. | bis Mitte Januar | Wie im Plan, dazu: Eine Stunde mit Tafelbild geht ohne Tafelbild in den Raum. |
| **S4 Präsentieren entflechten** | Ohne sichtbare Änderung: Seitengröße je Seite, Tinte als eigener Baustein mit Sicherung, ein Schiedsrichter für Stift, Finger, zwei Finger und Handballen, Tastenbelegung je Seitenart. | Januar, neben S3 | Rundgang aus S0 unverändert grün; Folien-Bildschirmfotos pixelgleich. |
| **S5 Blatt im Unterricht** (das kleinste Stück mit vollem Nutzen) | Blattseiten der gewählten Fassung in der Reihe (ohne Lehrkraft-Seiten). Breite einpassen, scrollen, zoomen, Aufgabe heranholen. Stift, Marker, Radierer, Laser, Rückgängig und Wiederholen; Strichstärken passend zur Seitenart; Marker, der Schrift nicht grau macht. Lösungsseite neben der Blattseite. Mitschriften-Liste, PDF mit Eintragungen. Design: Kritik nach Impeccable mit zwei getrennten Prüfern, Feinschliff, Wahl der Lehrkraft bei der Leiste. | Ende Januar, erst nur für die Lehrkraft hinter einem Schalter | 45 Minuten Probe am echten iPad ohne Verlust; der Handballen blättert nie; Fließtext mindestens 1/38 der Bildhöhe (Leitentscheidung 5); Rundgang Mac und iPad (Chromium und WebKit), hell und dunkel, ohne Befund; Design-Kritik ohne offenen Hauptpunkt. |
| **S6 Externe PDFs beschriften** (vorgezogen, Antwort 5) | PDF öffnen (Dateien-App, Ziehen), ihre Seiten als Seiten der Mitschrift; beim Zoomen neu gerendert, damit sie scharf bleiben; Stift, Marker, Radierer und Laser wie in S5; PDF mit Eintragungen ausgeben. Die PDF bleibt privat auf den eigenen Geräten, nie im gemeinsamen Raum (Urheberrecht). Abgleich zwischen Mac und iPad wie bei Bildern, mit festgelegter Grenze für die Dateigröße. | Februar | PDF mit 20 Seiten am iPad ohne Ruckeln und ohne Absturz; scharf bei dreifachem Zoom; die Ausgabe enthält alle Striche; Rundgang in Chromium und WebKit. |
| **S7 Tippen** | Lücken, Linien, Zellen und Beschriftungen bekommen eine feste Kennung; Eingabeweg nach dem Ergebnis aus S1; schwebende Textfelder in drei Größen; Tab und Enter am Mac. | Februar/März | Vertragstest: Für jeden Bausteintyp stimmen Kennungen auf dem Blatt und Eingabefelder überein; Eingaben überstehen Neuladen und stehen im PDF. |
| **S8 Lösung je Aufgabe** | Anzeigemodus ohne Umbruch; lange Lösungen, Hörtexte und offene Antworten als verschiebbare Karte. | danach | Höhentest je Bausteintyp in Chromium und WebKit: aufgedeckt gleich hoch wie verdeckt. |
| **S9 Bilder und Fotos** | Bilder einfügen (Datei, Einfügen, Ziehen, Materialpool, Bildsuche), verschieben, skalieren; Foto als eigene Seite (Schulbuch, Ersatz für die Dokumentenkamera); Lasso; Seite duplizieren. Formen und Pfeile zusammen mit dem Folien-Editor (D2 Teil 3). | danach | Rundgang und Abnahme am iPad. |
| **S10 Vorlagen und Weitergabe** | Nach Rückmeldung: Vorlagen für Tafeln (zwei Spalten, Venn, Zeitstrahl, Koordinatensystem, stumme Karte), Mitschrift an die Klasse geben (Weg aus Phase 7). | nach Rückmeldung | – |

**Bericht der Lehrkraft, Labor Etappe 1 (18.12.2026):** Wahl: Anordnung Reihe, Leiste schwebend, Finger schreibt nicht.
Ja: Verzögerung wie GoodNotes, Handballen, Home-Bildschirm, Beamer, 300 Striche, PDF, Apple TV. Nein: Zoomen mit zwei
Fingern (ging gar nicht), Aufgabe heranholen (nichts passiert), Kamera (Prüfpunkt missverstanden). Messwerte: iPad
820 × 1180, Fingerkontakt 63 px im Median, bis 167 px (die Handballen-Grenze von 80 px verwarf Daumen und viele Finger),
Bildzeit 17 ms. **Wünsche für die Leiste (18.12.):** Bilder einfügen und Fotos machen, Formen, Abdeckband zum Verdecken von
Elementen, Textfelder zum Tippen, Glättung des Stifts einstellbar, ganze Farbpalette für die Stifte, Stift halten macht
Linien gerade, Kreise rund und Rechtecke rechteckig.

**Labor Etappe 2 (19.12.2026): Tippen.** Neues Werkzeug „Text“ in der Leiste. Damit tragen Lücken, leere
Tabellenzellen, Antwortlinien und die Namensfelder des Blatts ein echtes Eingabefeld: Bildschirmtastatur,
Hardware-Tastatur und Scribble gehen. Mit den anderen Werkzeugen steht der Text nur da, und der Stift schreibt Tinte
darüber (Leitentscheidung 8). Die Felder liegen über dem Blatt und ändern seinen Umbruch nie. Getipptes hängt an Aufgabe
und Stelle (Baustein nach seiner Stelle auf der Seite, `src/labor/unterricht/eingaben.ts`) und wird wie die Tinte auf
dem Gerät gesichert. Tab und Enter springen zum nächsten Feld, Umschalt+Tab zurück, Esc lässt los, ⌘Z gehört im Feld
dem Feld. Ein Finger, der auf einem Feld aufsetzt und sich bewegt, scrollt; ein Tipp gibt dem Feld den Fokus. Ein
neuer Regler „Tippen“: **Im Blatt** (das Blatt rückt, damit das Feld über der Tastatur bleibt) oder **Eingabeleiste**
(eine Leiste über der Tastatur mit dem Namen des Felds, dem Text in groß, Vorige, Nächste und Fertig). Kommt die
Tastatur, schrumpft die App auf den sichtbaren Teil (`visualViewport`). Der Bericht zählt die Höhe der
Bildschirmtastatur, Tasten von einer Hardware-Tastatur und Scribble-Eingaben (Text kurz nach einem Stift-Tipp auf ein
Feld). Offen: Die Leiste hat jetzt 9 Knöpfe statt höchstens 8 (Leitentscheidung 6); mit den Wünschen vom 18.12.
(Formen, Bilder, Abdeckband) braucht sie ohnehin eine neue Gliederung. Die Bildschirmtastatur und Scribble lassen sich
nur am echten iPad prüfen (Playwright-WebKit hat keine). Die Lehrkraft hat die Prüfpunkte 5 bis 8 am 19.12. bestätigt.

**Labor Etappe 3 (19.12.2026): Leiste mit Menüs und die Wünsche vom 18.12.** Die Lehrkraft entschied: Was nicht mehr in
die Leiste passt, kommt in Menüs. Sichtbar bleiben 8 Knöpfe: Stift, Marker, Radierer, ein Platz für Text, Laser und
Abdeckband, Rückgängig, Wiederholen, Einpassen, Seiten. Neuer Regler „Werkzeuge“: **Zuletzt benutzt** (der Platz zeigt
das zuletzt gewählte Werkzeug, ein Tipp nimmt es, noch ein Tipp öffnet das Menü) oder **Mehr-Knopf** (ein Knopf „Mehr“
öffnet das Menü mit Namen). Der Stift noch einmal angetippt öffnet die ganze Palette (14 Farben und „Eigene Farbe“ über
den Farbwähler des Systems), die Breite, die **Glättung** (Wenig, Mittel, Stark; sie wird an jedem Strich gespeichert)
und den Schalter **Formen gerade ziehen**: Wer am Ende eines Strichs den Stift etwa eine halbe Sekunde still hält,
bekommt eine gerade Linie, einen runden Kreis oder eine Ellipse, oder ein Rechteck (`src/labor/unterricht/formen.ts`;
Schrift, Haken, Dreiecke bleiben, wie sie sind; das Ende einer Linie folgt dem Stift noch). Der Marker hat 6 Farben.
Neues Werkzeug **Abdeckband**: ein gerader, deckender Streifen mit Muster (schmal oder breit, 4 Farben). Ein Tipp mit
dem Finger (mit jedem Werkzeug) oder mit dem Band-Werkzeug deckt auf, der nächste wieder zu; das ist kein Schritt für
Rückgängig. Stift und Marker schreiben auf dem Band wie auf Papier (der Marker liegt immer darunter). Der Radierer
nimmt geschlossene Bänder wie Striche, ein aufgedecktes nicht. Der Bericht nennt Glättung, Formen und Bänder. Offen für Etappe 4:
Bilder und Fotos (S9), schwebende Textfelder (S7), Formen mit Pfeilen.

**Labor Etappe 3.1 (20.12.2026): Regler, echte Glättung und Stabilisierung, mehr Band.** Rückmeldung der Lehrkraft:
„Mehr Optionen bei Strichstärke und Glättung, am besten ein Regler. Stabilisierung und Glättung noch gar nicht spürbar.
Mehr Optionen beim Tape.“ Ursache: Die Glättung war nur der `streamline`-Wert von perfect-freehand, der kaum wirkt.
Jetzt (`src/labor/unterricht/glaetten.ts`, mit Tests):
- **Glättung** (Regler 0 bis 100 %) mittelt jeden Punkt mit seinen Nachbarn entlang der Linie (Gauß über die Länge,
  bis 16 Bildschirmpixel breit; Anfang und Ende bleiben am Stift). Gespeichert wird die geglättete Linie.
- **Stabilisierung** (Regler 0 bis 100 %, Standard aus) wirkt schon beim Schreiben. Regler „Stabilisierung“ im Labor:
  **Schnur** (die Linie hängt an einer bis 40 px langen Schnur und bewegt sich erst, wenn der Stift weiter weg ist; eine
  dünne Linie mit Ring zeigt die Schnur) oder **Nachlauf** (die Linie läuft bis 90 ms nach). Beim Abheben und beim
  Halten für eine Form holt die Linie den Stift ein. Vorhergesagte Punkte gibt es nur ohne beides.
- **Stärke** als Regler in Millimetern auf dem A4-Blatt (Stift 0,2 bis 4 mm, Marker 1,6 bis 10,6 mm); der Farbstrich
  unter dem Stift wird mit dicker. Marker hat eigene Regler.
- Über den Reglern ein **Vorschaubild**, mit demselben Code gezeichnet wie die Seite: eine Handschrift-Linie mit
  leichtem Zittern, die mit mehr Glättung oder Stabilisierung sichtbar ruhiger wird.
- **Abdeckband:** Form **Streifen** (Breite als Regler, 3,7 bis 40 mm; „Gerade einrasten“ waagerecht, senkrecht und
  45°, wenn es bis 6° daneben liegt) oder **Fläche** (Rechteck von Ecke zu Ecke); 10 Farben (auch Weiß für Lücken und
  Schwarz) und eine eigene; Muster Streifen, Einfarbig, Punkte, Karo; ein leichter Schatten und eine helle Kante;
  „Alle aufdecken“ und „Alle zudecken“ (kein Schritt für Rückgängig); beim Antippen wird das Band vom Anfang her
  abgezogen (260 ms, nicht bei reduzierter Bewegung).
- Gespeicherte Einstellungen von vorher werden übernommen (fein/kräftig, wenig/mittel/stark, schmal/breit).
- Prüfpunkte 17 (neu gefasst), 20 und 21; der Bericht nennt Stift, Marker und Band mit allen Werten.

**Labor Etappe 3.2 (21.12.2026): breitere Leiste, jedes Werkzeug mit Einstellungen.** Rückmeldung der Lehrkraft zu
3.1: „Passt ganz gut, nur die Leiste darf auch breiter sein, ich brauch auch ein Submenü für Texteinstellungen usw.
Alles Eingebaute passt.“ Jetzt:
- Regler „Werkzeuge“ hat als Standard **Alle in der Leiste**: Stift, Marker, Radierer, Text, Laser, Abdeckband je ein
  Knopf, dann Rückgängig, Wiederholen, Einpassen, Seiten (10 Knöpfe). „Zuletzt benutzt“ und „Mehr-Knopf“ bleiben zum
  Vergleich. Ein Gerät, das vorher eine Wahl hatte, wird einmal auf den neuen Standard gestellt.
- **Jedes Werkzeug** öffnet noch einmal angetippt seine Einstellungen (ein kleines Dreieck am gewählten Knopf zeigt
  das), jeweils mit Vorschaubild:
  - **Text:** Farbe (Palette und eigene), Schrift (Blatt, Handschrift = Kalam, Maschine = JetBrains Mono), Fett,
    Kursiv, linksbündig oder zentriert, Größe 70 bis 170 %, Autokorrektur (Standard aus, damit Sprachaufgaben nicht
    verbessert werden). Das gilt für allen getippten Text auf dem Gerät, nicht je Feld.
  - **Laser:** Punkt mit Spur oder **Spotlight** (alles außer einem Kreis um den Stift wird abgedunkelt), 5 Farben,
    Größe, Spur von aus bis 3 s.
  - **Radierer:** Größe (10 bis 96 px auf dem Bildschirm), Alles / Nur Stift / Nur Marker, „Abdeckband mit radieren“,
    **Seite leeren** (fragt einmal nach, ein Schritt für Rückgängig).
  - **Abdeckband:** wie in 3.1, jetzt vom eigenen Knopf.
- Prüfpunkte 22 und 23; der Bericht nennt Text, Laser und Radierer und wie oft eine Seite geleert wurde.

**Labor Etappe 4 (21.12.2026): Formen, wie Hände sie zeichnen; das Labor fragt nur noch Neues.** Rückmeldung der
Lehrkraft: „Alles klappt außer die Autoformen nach handgezogenen Kreisen usw. Lösche alle Fragen aus dem Labor, baue
weiter und setze nur neue Punkte im Labor zur Diskussion.“ Ursache: Die Erkennung von Etappe 3 nahm einen Kreis nur,
wenn sein Ende nahe am Anfang lag. Wer an der Tafel zügig kreist, zeichnet aber über den Anfang hinaus (ein Viertel
mehr ist üblich), und dann war das Ende weit weg. Eiförmige Kreise lagen über der Fehlergrenze. Jetzt
(`src/labor/unterricht/formen.ts`, getestet mit nachgebildeten Handformen und 300 zufälligen je Art):
- Ein Strich gilt als geschlossen, wenn er ab der Hälfte wieder nahe an seinen Anfang kommt. Was danach noch kommt,
  muss am Umriss bleiben (sonst ist es ein Buchstabe wie „a“) und zählt nicht für die Form.
- **Kreise und Ellipsen:** eiförmig, zu kurz (bis 88 % rund), über den Anfang hinaus, klein um ein Wort, groß über die
  Seite, andersherum; fast so breit wie hoch (ab 78 %) wird ein Kreis. Ellipsen dürfen schräg liegen.
- **Rechtecke, Dreiecke, Fünfecke:** Ecken aus den Kanten (jede Kante ist die Gerade, die am besten zu ihrer Mitte
  passt), runde Ecken werden spitz, schräge Rechtecke bleiben schräg und rechtwinklig. Ein Rechteck braucht rechte
  Winkel (bis 12° daneben) und parallele Gegenseiten; Parallelogramme und Trapeze bleiben schief. Kanten bis 3,5° neben
  waagerecht oder senkrecht werden es genau (zwei Nachbarkanten nie beide, ein schmales Dreieck bleibt spitz).
- **Linien** unter 3,5° rasten waagerecht oder senkrecht ein, auch während das Ende noch dem Stift folgt.
- Keine Form werden: Schrift (D, a, e, 6, eine kleine 0), Haken, Zickzack, Spiralen, Achten, Gekritzel, Halbkreise,
  Tropfen, ein Stern in einem Zug, offene U und L. Eine echte Ecke knickt dort, wo sie ist; ein Bogen, der in ein paar
  Kanten zerlegt wurde, biegt sich die ganze Kante entlang und bleibt deshalb, wie er ist.
- Antworten auf die Punkte 1 bis 23 bleiben auf dem Gerät gespeichert (eigener Schlüssel), auch nach „Neu beginnen“.
- Halten heißt jetzt: bis 5 Bildschirmpixel Bewegung (vorher 3), weil eine ruhende Hand etwas wandert.
- Das Labor zeigt nur noch neue Punkte: Die Prüfpunkte 1 bis 23 sind bestätigt und aus der Prüfliste entfernt (alte
  Antworten zählen nicht für neue). Die fünf Regler (Anordnung, Leiste, Werkzeuge, Stabilisierung, Tippen) sind
  entschieden und nicht mehr im Labor; eine auf dem Gerät gespeicherte Wahl bleibt, der Bericht nennt sie weiter.
  „300 Teststriche einfügen“ steht jetzt unter „Einstellungen“.
- Prüfpunkte 24 und 25; der Bericht zählt auch Dreiecke, schräge Rechtecke und Vielecke.

**Labor Etappe 5 (21.12.2026): Textfelder überall auf der Seite (S7, Wunsch vom 18.12. „Textfelder zum Tippen“).**
Auftrag: „baue weiter“. Mit dem Werkzeug Text kommt ein Tipp auf eine freie Stelle (Finger, Pencil oder Maus) dort ein
Textfeld hin (`src/labor/unterricht/textfelder.ts`, `TextfeldEbene.tsx`). Es nimmt den Fokus noch im Tipp selbst, damit das
iPad die Tastatur bringt; Tastatur, Hardware-Tastatur und Scribble gehen wie in den Feldern des Blatts, Tab springt
weiter. Das Feld wächst mit dem Text und bricht am Seitenrand um. Hat es den Fokus, steht darüber eine kleine Leiste:
Griff zum Verschieben, Größe (Klein 16, Mittel 26, Groß 44 Seiteneinheiten; der Fließtext des Blatts hat 15) und
Löschen (zweimal tippen). Ein leer verlassenes Feld verschwindet. Farbe, Schrift, Fett und Kursiv kommen aus den
Einstellungen von Text; dort steht auch die Größe für neue Felder (die zuletzt gewählte). Mit den anderen Werkzeugen
steht der Text nur da, und Stift, Marker und Band gehen darüber. Felder werden wie die Tinte auf dem Gerät gesichert,
gehen mit ihrem PDF und mit „Neu beginnen“; sie sind kein Schritt für Rückgängig (wie das Tippen in den Feldern). Der
Bericht zählt Textfelder auf den Seiten und angelegte. Prüfpunkte 26 und 27.

**Labor Etappe 6 (21.12.2026): Bilder und Fotos (S6, Antwort 5 vom 14.12.: Schulbuchseiten und Fotos beschriften).**
Auftrag: „besser als GoodNotes und OneNote“. Neues Werkzeug Bild in der Leiste und im Menü Formen. Sein Fenster holt
ein Bild aus den Dateien, nimmt ein Foto auf (Kamera), legt ein Foto als neue Seite an und fügt, wo der Browser es kann,
aus der Zwischenablage ein. Ein Bild kommt auch mit Einfügen (wenn kein Textfeld den Fokus hat) und durch Ablegen auf der
Fläche. Bilder werden vor dem Sichern auf höchstens 2048 Pixel an der langen Kante verkleinert (JPEG 0,85, PNG für PNG
und GIF; `src/labor/unterricht/bildverkleinern.ts`), die Bytes liegen in der IndexedDB unter `bild:<datei>`, die Lage auf
der Seite im Stand (`src/labor/unterricht/bilder.ts`, höchstens 100 Bilder). Ein neues Bild steht mittig im sichtbaren
Teil der Seite, etwa 60 % der Seitenbreite, und ist gleich gewählt. Mit dem Werkzeug Bild: antippen wählt (Finger,
Pencil, Maus), Tipp daneben lässt los; ziehen verschiebt, eine Ecke vergrößert mit festem Seitenverhältnis, der Kreis
dreht (rastet auf 0°, 90°, 180°, 270° ein, wenn er bis 6° daneben steht), zwei Finger auf dem Bild drehen und
vergrößern. Darüber steht eine Leiste: Drehen (90°), Duplizieren, Löschen (zweimal tippen). Ein Bild bleibt immer
wenigstens teilweise auf der Seite. Mit den anderen Werkzeugen ist ein Bild nur Hintergrund, Stift, Marker und Band gehen
darüber. „Foto als neue Seite“ legt das Foto als eigene Seite hinter Blatt und PDFs an (Seitenbreite wie ein Blatt,
in den Miniaturen und im Labor wie ein PDF zu entfernen, mit Tinte, Eingaben, Textfeldern und Bildern der Seite); die
Ansicht springt hin. Bilder gehen mit ihrem PDF, ihrer Fotoseite und mit „Neu beginnen“; Bytes ohne Verweis räumt der
nächste Start weg, ein Bild ohne Bytes fällt beim Laden heraus. Sie sind wie die Textfelder kein Schritt für Rückgängig.
Der Bericht zählt Bilder auf den Seiten, eingefügte und Fotoseiten. Prüfpunkte 28 und 29.

**Labor Etappe 7 (21.12.2026): Lasso, Tafeln mit Vorlagen, Seiten duplizieren, Pfeile (Konkurrenzanalyse: „Nachziehen“).**
Neues Werkzeug Lasso in der Leiste. Mit Pencil, Maus (und dem Finger, wenn er schreibt) eine Schleife um Striche,
Textfelder und Bilder einer Seite ziehen; ein Strich zählt, wenn mehr als die Hälfte seiner Punkte drin liegt, ein Feld
oder Bild, wenn seine Mitte drin liegt (`src/labor/unterricht/lasso.ts`). Die Auswahl hat einen gestrichelten Rahmen:
ziehen verschiebt, die Ecke vergrößert und verkleinert (fest im Seitenverhältnis); die Striche gehen dabei im Bild mit,
ohne Neuzeichnen der Seite. Darüber eine Leiste: Farbe (die ganze Palette, färbt Striche und Textfelder), Kopieren,
Ausschneiden, Duplizieren, Löschen (zweimal tippen). Verschieben, Vergrößern, Farbe, Duplizieren und Löschen sind für
die Striche ein Schritt für Rückgängig (Aktion `aendern`). Kopiertes bleibt bis zum Neuladen in der Ablage; das Lasso
noch einmal antippen zeigt „Einfügen“ (oder ⌘V), es landet mittig im sichtbaren Teil der Seite. Tasten: ⌫ löscht,
⌘C, ⌘X, ⌘D, Esc lässt los. In den Seiten (Streifen und Übersicht): „Neue Tafel“ mit Vorlage (leer, kariert, liniert,
Koordinatensystem, zwei Spalten, Venn-Diagramm; als SVG unter der Tinte, `TafelVorlage`), „Duplizieren“ für Tafeln
und Fotoseiten (mit Tinte, Textfeldern und Bildern; Fotokopien teilen die Bytes) und „Entfernen“ (zweimal tippen) für
neue Tafeln und Fotoseiten. Pfeile: eine Linie mit einer Spitze wie ein V in einem Zug, gehalten, wird ein gerader Pfeil
(`formen.ts`, `pfeilVon`); Haken, L und V bleiben. Der Bericht zählt Auswahlen, Verschobenes, Eingefügtes und Tafeln.
Prüfpunkte 30 bis 32.

**Labor Etappe 8 (22.12.2026): Bildtools (Auftrag 21.12.: „paar Bildtools noch einbauen“).** Am gewählten Bild
eine neue Leiste: Zuschneiden, Drehen, Duplizieren, Mehr, Löschen. *Zuschneiden* ist nicht zerstörend
(`Bild.zuschnitt`, Anteile des ganzen Bildes): das ganze Bild abgedunkelt, der behaltene Teil hell in einem Rahmen mit
Drittellinien, acht Griffen (Ecken und Kanten) und Verschieben in der Mitte; Seitenverhältnisse Frei, Original, 1:1, 4:3,
3:4, 16:9; „Ganzes Bild“ holt alles zurück, auch später. Gedrehte und gespiegelte Bilder werden richtig geschnitten
(`zugeschnitten`, `sichtSchnitt`, `schnittZiehen` in `bilder.ts`). *Mehr*: Spiegeln, Kopfüber, Nach vorn, Nach hinten
(Reihenfolge der Bilder), Ersetzen (neues Bild an derselben Stelle, so breit wie das alte, Zuschnitt weg), Deckkraft
(10–100 %), Rahmen (Ohne, Linie, Schatten, Rund, Kreis). *Hilfslinien*: Beim Verschieben rastet ein Bild mit Rand oder
Mitte auf 7 Bildschirmpixel an Seitenmitte, Seitenrand und anderen Bildern ein; blaue Linien zeigen es (`einrasten`).
Die Miniaturen zeigen Bilder so wie die Seite (`bildDarstellung`). Die Leisten von Bild und Lasso liegen jetzt über der
Tinte (`Deckel.tsx`: eine zweite Ebene nach den Leinwänden, mit den Seiten verschoben). Der Bericht zählt die Bildtools.
Prüfpunkte 33 bis 35. Dokument-Scan mit Entzerren folgt als eigene Etappe.

**Labor Etappe 9 (25.12.2026): echte Blätter aus dem Baukasten.** „Blatt öffnen“ (Seitenleiste und Übersicht) zeigt die
Stunden mit Arbeitsblatt nach Modulen, das zuletzt bearbeitete zuerst, mit Suche; das Beispielblatt bleibt.
- *Nur lesen:* Das Labor liest Module und Stunden aus dem Speicher des Baukastens auf demselben Gerät (`blaetter.ts`)
  und schreibt dort nichts, außer den Zähler falscher Codes. Seiten für die Lehrkraft erscheinen nie. Gezeigt wird die
  Fassung „Alle Aufgaben“.
- *Je Blatt ein eigener Stand* (`stand:<Stunde>`, das Beispiel behält `stand`): Striche, Getipptes, Bilder, PDFs, Tafeln
  und Ansicht. Der Stift geht von Blatt zu Blatt mit. „Neu beginnen“ leert nur das offene Blatt.
- *Beschriebene Blätter stehen fest* (`fest:<Stunde>`): Tinte liegt an Stellen der Seite, ein später im Baukasten
  geändertes Blatt würde darunter verrutschen. Das Labor sagt, dass es eine neue Fassung gibt, und nimmt sie auf Wunsch;
  Getipptes bleibt dann an seiner Aufgabe. Ist die Stunde im Baukasten gelöscht, steht ein beschriebenes Blatt weiter in
  der Auswahl („Nicht mehr im Baukasten“), bis man es mit „Neu beginnen“ leert.
- *Code-Sperre:* Ist im Baukasten ein Code gesetzt, gilt er auch hier: beim Start mit einem eigenen Blatt, vor der Auswahl
  und wenn die App länger als 15 Minuten im Hintergrund war. Solange ein Blatt gezeigt wird, sperrt es sich nicht selbst.
- *Speicher auf dem iPad:* Jedes Symbol auf dem Home-Bildschirm hat einen eigenen Speicher, getrennt von Safari. Ein
  eigenes Symbol für das Labor sieht deshalb keine Stunden. Der Weg ist der Eintrag „Labor: Unterricht“ im Baukasten; in
  der installierten App öffnet er im selben Fenster, und die Auswahl hat dort „Zum Baukasten“.
- *Neue Eingabefelder:* Schreibzeilen (Knicktest, Umformen, Bildwörter, Satzpuzzle, Schreibrahmen, Musterbeispiel), leere
  Zellen der Satzbautabelle, Nummernkästchen beim Ordnen. Ankreuzen, Verbinden und Kreuzworträtsel bleiben beim Stift.
Prüfpunkte 36 bis 38. Offen: Fassung G, M oder E wählen; das Kopierte des Lassos geht nicht auf ein anderes Blatt mit.

**Besser als GoodNotes, OneNote und alle anderen (Auftrag 21.12.2026: „make it 100x better, it has to be way better
than GoodNotes, OneNote or any competitor, + the Baukasten“).** Eine Konkurrenzanalyse vom 21.12. (GoodNotes 6, Notability,
OneNote, Whiteboard, Explain Everything, Flexcil, MyScript Notes, Freeform, CollaNote; Worksheet Crafter, tutory, Canva,
fobizz, to-teach) ergab:
- *Nachziehen:* Bilder und Fotos (Etappe 6), Lasso und Seite duplizieren, leere Tafel mit Vorlagen, Beamer-Bild ohne Leiste,
  Zeitraffer, Lineal.
- *Schwächen der anderen, die wir schlagen:* Werkzeugwechsel zum Zeigen (bei uns zeigt der Finger), Präsentationsmodus
  bricht bei Split View, Datenverlust (getippter Text in GoodNotes Classroom), Abos und Abschaltungen (GoodNotes Classroom
  endete am 31.08.2026), A4 am Beamer unlesbar, Insellösungen (Worksheet Crafter braucht eine Extra-App, Canva kein
  Lösungsblatt), unzuverlässige KI-Korrektur.
- *Nur wir* (das Blatt kennt Aufgaben, Lücken, Lösungen und Fassungen): Lösung je Aufgabe oder Lücke aufdecken; getippte
  Antworten prüfen (tolerant); Spotlight mit Timer; Aufgaben Schritt für Schritt; Fassungen G, M und E umschalten, die
  Tinte bleibt an der Aufgabe; Klassenantworten an der Lücke; Kartenfrage aus jeder Auswahlaufgabe; Lösungswörter als
  Ziehkarten; Zeitraffer je Aufgabe; Hefteintrag per QR-Code an die Klasse; gestufte Hilfen; Notizen zurück in die Stunde.
- *Reihenfolge Labor:* Bilder (6), Lasso und Vorlagen (7), echte Blätter aus dem Baukasten mit festen Kennungen, Aufgaben-
  Werkzeuge (Lösung je Aufgabe, Spotlight, Schritt für Schritt, Hilfen), Klasse aktiv (Prüfen, Ziehkarten, Kartenfrage),
  Zeitraffer, Hefteintrag und Beamer-Empfänger.
- *Reihenfolge Baukasten:* feste Kennung je ausfüllbarer Stelle mit Vertragstest; Lösungen mit Alternativen, Toleranz,
  Hilfen und Minuten je Aufgabe; Knopf „Im Unterricht“ mit Ablauf aus Folien, Blatt und Tafel; gemeinsame Tafel-Vorlagen;
  Nachbereitung aus der Mitschrift; interaktive Folienart aus jedem Blatt.
- *Feste Kennungen (25.12.2026, erledigt):* Jede ausfüllbare Stelle trägt auf dem Blatt `data-slot` mit derselben
  Kennung wie in der digitalen Aufgabe (`taskSlots` in `src/share/grade.ts`): „g0“ ist die erste Lücke, „t0-1“ eine
  Tabellenzelle. Stehen zwei Lücken in einer Stelle, heißt die zweite „t0-1.1“. Der Vertragstest
  `src/sheet/kennungen.test.tsx` prüft jeden Aufgabentyp auf Schüler-, Lösungs- und Bearbeitungsansicht; ein neuer
  Aufgabentyp ohne Kennungen fällt dort durch. Das Labor speichert Getipptes unter diesen Kennungen, älterer Text zieht
  beim Öffnen der Seite um. Die Eingabefelder für Schreibzeilen, Satzbautabellen und Nummernkästchen kamen mit Etappe 9.

**Prüfliste im Labor** (nur, was noch zur Diskussion steht):

33. Bild wählen, ein Bild antippen und „Zuschneiden“: an den Ecken und Kanten ziehen, das Fenster verschieben, ein
    Seitenverhältnis antippen, „Fertig“. Später noch einmal „Zuschneiden“ und „Ganzes Bild“: Kommt alles zurück? Geht
    das so leicht wie in Fotos auf dem iPad?
34. Am Bild „Mehr“: Spiegeln, Kopfüber, Deckkraft, ein Rahmen, „Nach vorn“ und „Nach hinten“ bei zwei Bildern
    übereinander, „Ersetzen“ mit einem anderen Foto. Fehlt etwas, das du im Unterricht brauchst?
35. Ein Bild verschieben: Rastet es an der Seitenmitte, am Rand und an anderen Bildern ein (blaue Hilfslinien), ohne zu
    stören?
36. Den Baukasten auf dem iPad so öffnen wie sonst und in der Seitenleiste auf „Labor: Unterricht“ tippen, dann „Blatt
    öffnen“: Stehen deine Stunden in der Liste, und findest du mit der Suche schnell die richtige?
37. Eine eigene Stunde öffnen: Sieht das Blatt aus wie im Druck, mit Bildern und Lösungsseiten? Etwas schreiben und
    tippen, ein anderes Blatt öffnen und zurück: Ist alles wieder da?
38. Mit dem Textwerkzeug auf einem eigenen Blatt: Fehlt an einer Stelle, an der du im Unterricht etwas eintragen würdest,
    ein Feld?

**Punkte 24 bis 32** (am 21. und 22.12.2026 aus dem Labor genommen, „die alten Auswahlmöglichkeiten löschen“;
Rückmeldung dazu im Chat):

30. Lasso wählen und Striche, ein Textfeld und ein Bild einkreisen: im Rahmen ziehen, an der Ecke größer machen, Farbe
    wechseln, Duplizieren, zweimal Löschen; Rückgängig holt die Striche zurück. Dann Kopieren, auf eine andere Seite
    gehen, das Lasso noch einmal antippen und Einfügen. Geht das schneller als in GoodNotes?
31. Seiten öffnen, „Neue Tafel“ mit einer Vorlage anlegen und darauf schreiben, dann „Duplizieren“ und die Kopie
    zweimal „Entfernen“: Passen die Vorlagen am Beamer, fehlt eine?
32. Einen Pfeil in einem Zug zeichnen (die Linie, dann die Spitze wie ein V) und den Stift kurz halten: Wird er ein
    sauberer gerader Pfeil? Bleiben Haken und Buchstaben wie L und V, wie sie sind?

28. Bild wählen und ein Bild einfügen (aus Dateien, mit „Foto aufnehmen“ und aus der Zwischenablage): Antippen, ziehen,
    an der Ecke größer machen, am Kreis drehen und zweimal auf Löschen tippen. Fühlt sich das besser an als in GoodNotes?
29. Bild wählen, „Foto als neue Seite“ und mit der iPad-Kamera eine Schulbuchseite fotografieren: Kommt sie als eigene
    Seite, scharf genug, und kannst du mit dem Pencil darauf schreiben?

24. Kreise und Ellipsen wie an der Tafel zeichnen (schnell, über den Anfang hinaus, eiförmig, schräg) und halten:
    Werden sie sauber rund?
25. Rechteck, Quadrat und Dreieck zeichnen und halten, auch mit runden Ecken oder schräg: Werden die Ecken sauber?
    Rastet eine fast waagerechte Linie waagerecht ein?
26. Text wählen und eine freie Stelle antippen (Finger oder Pencil): Kommt ein Textfeld, in das man tippen oder mit dem
    Pencil schreiben kann? Verschwindet ein leeres wieder?
27. Im Textfeld oben: Griff ziehen, Größe wechseln (Groß fürs Unterrichtsgespräch, am Beamer von hinten lesbar?),
    zweimal Löschen. Passt das so?
**Prüfliste für S1, Punkte 1 bis 23** (am 21.12.2026 bestätigt, nicht mehr im Labor):

1. Fühlt sich die Verzögerung beim Schreiben an wie in GoodNotes?
2. Mit aufgelegter Hand schreiben: Wird nichts geblättert oder gezoomt?
3. Zoomen mit zwei Fingern: flüssig, und der Text danach scharf?
4. Aufgabe heranholen: von hinten im Raum lesbar?
5. Lücke antippen und mit der Bildschirmtastatur tippen: Bleibt die Lücke sichtbar? (Beide Arten unter „Tippen“.)
6. Mit dem Pencil im Textmodus in die Lücke schreiben: Wird daraus Text?
7. Im Stiftmodus über einer Lücke schreiben: Bleibt es Tinte?
8. Mit der Hardware-Tastatur tippen: Springen Tab und Enter weiter, und löst sie sonst keine Kürzel aus?
9. Vollbild in Safari und Home-Bildschirm-App: Bleibt alles sichtbar?
10. Zur Kamera wechseln und zurück: Sind die Striche noch da?
11. Am Beamer gespiegelt: Ist nichts Privates zu sehen?
12. Mit 300 Strichen auf der Seite: Läuft es noch flüssig?
13. Eigene PDF öffnen, beschreiben, auf das Dreifache zoomen: scharf und flüssig?
14. Über Apple TV am Beamer: Ist der Fließtext von hinten lesbar, quer und hochkant?
15. Leiste: Findest du Text, Laser und Abdeckband im Menü schnell genug? (Beide Arten unter „Werkzeuge“.)
16. Stift-Palette: Findest du die Farbe, die du brauchst (auch über „Eigene Farbe“)?
17. Glättung: Spürst du den Regler, und welcher Wert fühlt sich beim Schreiben am besten an?
18. Linie, Kreis und Rechteck zeichnen und am Ende den Stift kurz halten: Wird die Form gerade, rund und rechteckig?
19. Abdeckband über eine Lösung legen und antippen: Deckt es auf und beim nächsten Tipp wieder zu?
20. Stabilisierung auf etwa 50 %, beide Arten (Schnur, Nachlauf): Welche ist ruhiger, ohne zu stören?
21. Abdeckband: Fläche, Muster, Farbe, „Alle aufdecken“ und „Alle zudecken“. Fehlt etwas?
22. Leiste mit allen Werkzeugen: So gut, oder war ein geteilter Platz besser?
23. Einstellungen von Text, Laser und Radierer: Passen sie, fehlt etwas?

## Die übrigen Punkte

- **P1 Neue Bausteine** (Branch `claude/neue-bausteine`, Zwischenstand 4d273b0: 8 Blatt-Bausteine, 4 Folienarten): Rest
  fertig machen (aus dem Blatt einfügen, KI-Anleitung, Prüfungen, Bildschirmfotos, Roadmap), live in S0.
- **P2 Lernquest-Seite der Lehrkraft** (Branch `claude/lernquest-lehrkraft-neu`, Zwischenstand bed5cfd): neben den
  anderen Schritten fertig machen, weil sie andere Dateien betrifft. Zwei Anordnungen im Labor, die Lehrkraft wählt,
  Merge nach P1.
- **P3 Impeccable über alles:** je Schritt (P1, P2, S1, S5, S6) eine Kritik nach dem Playbook mit zwei getrennten Prüfern
  (Design-Review und Befunde im Browser), dann Feinschliff. Das Prüfprogramm des Skills (lädt eine Programmdatei) wurde
  von der Rechteprüfung blockiert; es läuft nur, wenn die Lehrkraft es ausdrücklich erlaubt.
- **P4 B3** ist S3. *Erledigt 18.12.2026, siehe B3 in plan-gemeinsam-2027.md; Test „Stunde mit Tafelbild geht ohne
  Tafelbild in den Raum“ in `src/sync/raum.test.ts`.*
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
| 16 Lücken gegenüber GoodNotes | Übernommen (Laser, Foto- und PDF-Seite, Wiederholen, Seite duplizieren). **Ergänzt:** große Schrift für das Unterrichtsgespräch kommt nicht erst mit den Vorlagen, sondern mit den schwebenden Textfeldern in S7. |
| 19 Labor als technischer Durchstich | Übernommen. **Ergänzt** um die feste Arbeitsweise der Lehrkraft: zwei Anordnungen und zwei Leisten live zum Umschalten. |
| 20 bis 22 (Code-Fakten, Begriffe, Spiegelung) | Übernommen. |
| Nicht in der Prüfung | Eine eigene Designrunde für die Unterrichtsleiste mit Varianten; Impeccable-Kritik in S5; Termine sind Ziele, die Kriterien sind Pflicht. |

## Fragen an die Lehrkraft (am 14.12. beantwortet, siehe „Antworten der Lehrkraft“)

1. Was ist im Januar wichtiger: das Blatt am Beamer mit dem Stift beschriften (S5) oder Lücken tippen (heute S7)? Reicht
   für Lösungen zuerst eine eigene Lösungsseite neben dem Blatt?
2. Wie kommt das Bild zum Beamer: Kabel am iPad, Apple TV/AirPlay oder Mac am Beamer? Welches iPad, welcher Pencil?
3. iPad: Baukasten im Safari-Tab oder als Home-Bildschirm-App? Mac: Safari oder Chrome?
4. Welche Fassung zeigt der Beamer meist: alle Aufgaben, G/M/E oder Gruppe B?
5. Wie oft werden Schulbuchseiten, PDFs oder Fotos beschriftet? Davon hängt ab, wie früh die fremden Seiten kommen (heute S6).
6. Sollen Tafelbilder für die Kolleg:innen unsichtbar sein (Empfehlung: ja)? Welcher Begriff: „Tafelbild“ oder
   „Mitschrift“?
7. Darf Playwright-WebKit installiert werden (lokal und im CI), damit Safari-Verhalten automatisch geprüft wird?
8. Gibt es in den Ferien 15 Minuten für den Labortest am iPad mit Pencil und Beamer?
