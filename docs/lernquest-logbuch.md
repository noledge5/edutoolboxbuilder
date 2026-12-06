# Lernquest-Logbuch

Was an Lernquest gebaut wurde, Schritt für Schritt: was, warum, wie geprüft, PR und Sicherung. Neue Einträge oben.
Vor größeren Änderungen steht ein Git-Tag `backup/<datum>-<thema>` auf dem Stand von `main` davor; zurück geht es mit
`git checkout <tag>` (ansehen) oder einem Revert des PRs.

Prüfung bei jedem Schritt: `npx vitest run`, `npm run typecheck`, `npm run build`, `npm run rundgang` (bei laufendem
`npm run spieltest` oder `npm run demo` mit `LQ_URL`) auf Handy, kleinem Handy, iPad hoch und quer und am Beamer, und
Bildschirmfotos, die angesehen wurden.

## 06.12.2026 (mit dem Nutzer: „studiere Duolingos Funktionsmodell … schlage vor, was wir daraus noch ziehen können“)

### Labor-Wahl Paket 1 (PR folgt)
- **Wahl der Lehrkraft:** „Ich kann …“ als Belohnung, „Du gegen dich“ mit „Neuer Rekord“, Wochenziel zusagen, Lob
  fürs Üben, Hüte für den Fuchs. Alle fünf Regler sind entschieden und damit Standard für alle Kinder; die
  Lernziele im Regionskopf („Belohnung und Karte“) wurden nicht gewählt.

### Paket 1, Kinderseite: fünf Regler im Labor (#166)
- **Was:** Neues Labor-Element „Paket 1: Du gegen dich“ mit fünf Reglern, jeder zuerst „wie heute“: „Ich kann …“ als
  Belohnung nach Station und Wächter (und auf der Karte), die Karte „Du gegen dich“ mit „Neuer Rekord“, Wochenziel
  zusagen, Sätze vom Fuchs, die das Üben loben, Hüte für den Fuchs beim 1., 5., 10. und 25. Wochenziel. Ohne Server;
  Einzelheiten in `docs/lernquest.md` „Paket 1 der Duolingo-Studie: Kinderseite“.
- **Lernziele im Paket:** `Paket.kann` aus dem Kompetenzraster (höchstens 5); alte Pakete bekommen sie beim nächsten
  Freigeben.
- **Migration 20261213 eingespielt:** am 06.12.2026 live auf dem Server („spiel ein“), `lq_runden` und `lq_stufen`
  geprüft, Rechte unverändert.

### Labor-Wahl: Ring, sofort los (#165)
- **Wahl der Lehrkraft:** „Runden einer Station: Ring, sofort los“. Der Ring um das Stationssymbol ist jetzt Standard:
  Antippen startet gleich die nächste Runde (eine verblasste Station frischt auf), die Stationsseite gibt es nur noch
  hinter dem entschiedenen Regler. Die Fassung „Ring mit Sprechblase“ ist wieder entfernt.

### Höchstens 3 Runden je Station, Ring auf der Karte im Labor (#164, Migration 20261213)
- **Wunsch der Lehrkraft:** „ich mag auch nicht so dass es pro station auf der landkarte mehrere runden gibt. … es sollten
  maximal 3 runden sein wie bei duolingo, und eher so ein kreis auf dem gleichen symbol der sich füllt als ein extra
  untermenü mit stationen.“
- **Was:** Eine Station hat jetzt höchstens 3 Runden (vorher 3–5), eine Runde bis zu 10 Übungen (vorher 8), so passen
  die etwa 30 Fragen des KI-Pools hinein; „Wiederholen“ bleibt bei 8. Der Server zählt gleich (`lq_runden`,
  `lq_stufen`, Migration 20261213); verdiente Sterne bleiben (`sterneStationen`). Im Varianten-Labor der Regler
  „Runden einer Station“: wie heute die Stationsseite, „Ring, sofort los“ (ein Ring aus 3 Teilen um das Symbol füllt
  sich golden, Antippen startet die nächste Runde) oder „Ring mit Sprechblase“ (Antippen öffnet eine Blase an der
  Station: „Runde 2 von 3“, Sterne, „Los geht’s!“, „So geht’s“). Mit Ring stehen die Stationen etwas weiter auseinander,
  damit die Sterne über dem Ring Platz haben; ein neu geschaffter Teil des Rings zeichnet sich ein.
- **Geprüft:** Tests (Runden, Übungen je Runde), Typprüfung; die Karte in allen drei Fassungen auf dem Handy angesehen
  (Ring, Blase, Sterne, Beschriftungen ohne Überlappung).

### Extra-Pakete: eigenes Material (#163)
- **Wunsch der Lehrkraft:** „extra pakete müssen flexibel sein. da hab ich oft arbeitsblätter oder inhalte die nicht aus
  dem baukasten sind aber claude mit anleitung kann zu aufgabenpaket machen … ich will jetzt zum beispiel für geo was
  reinmachen.“
- **Was:** dritte Art „Eigenes Material“ (in jedem Fach, Region „Entdecker-Insel“, Welt Strand mit Leuchtturm). Jedes
  Extra-Paket kann jetzt Material (Text), eine Anleitung für Claude und Bilder haben; ein PDF wird zu Bildern seiner
  ersten 6 Seiten, höchstens 8 Bilder. Claude baut die Übungen nur aus dem Material, die Bilder gehen mit der Anfrage
  mit (über den Chat hängt die Lehrkraft sie an). Die Bilder stehen dem Fragenpool wie Bilder einer Stunde zur Verfügung,
  auch für „Punkte im Bild“ (Orte auf der Karte). „Bearbeiten“ ändert Thema, Material, Anleitung und Bilder später.
  Bilder gleichen sich zwischen den Geräten ab und kommen in die Sicherung. Keine Server-Änderung.
- **Geprüft:** neue Tests in `extra.test.ts` und `welten.test.tsx`; alle Tests, Typprüfung, `build`, `build:labor`;
  der Dialog im Browser (Anlegen mit PDF und Foto, Bearbeiten, Fragenpool, Chat, Punkte im Bild).

### Paket 1 der Duolingo-Studie, Lehrerseite: Wochenüberblick, Boss-Rückblick, Datenexport (#162)
- **Wunsch:** „mach sofort paket 1“ (Studie `docs/lernquest-duolingo.md`); dieser Teil ist alles für die Lehrkraft, ohne
  Server und ohne Änderung an der Kinder-App.
- **Was:** Karte „Wochenüberblick“ oben in jeder Klasse (Wochenziele mit Vorwoche, wer Hilfe braucht, wer seit 7 Tagen
  nicht da war, die 3 wackligsten Aufgaben). Am Beamer nach dem Bosskampf „Rückblick: die schwersten Fragen“: bis zu 3
  Fragen erst ohne Lösung, dann „Lösung zeigen“ mit „Im Kampf richtig: 40 %“, nur Klassenprozente, Enter/Leertaste
  weiter. In der Auswertung „Als Tabelle herunterladen“ (CSV für Excel, eine Zeile je Kind). Auswertung, Überblick und
  Export zählen mit einer Funktion (`klassenAuswertung`). Beschreibung: `docs/lernquest.md` „Paket 1 der
  Duolingo-Studie: Lehrerseite“.
- **Warum:** Duolingo for Schools endet 2027, weil Lehrkräfte das Dashboard kaum nutzten: Eine Karte muss ohne Klick
  reichen. Der Rückblick folgt Schachs „Game Review“ (selbst noch einmal suchen, dann die Lösung); Feedback mit
  Information wirkt am stärksten. Den Export wünschten Lehrkräfte bei Schools für Notenliste und Elterngespräch.
- **Geprüft:** 4 neue Testdateien; `npm run typecheck`, `npx vitest run src/lernquest`, `npm run build`;
  `npm run rundgang` (6 Größen, am Beamer 16 : 9 und 4 : 3 mit Rückblick, Bilder angesehen, keine Befunde); die
  Lehrerkarten als Bild mit den echten Stilen bei 1180, 820 und 390 px. Nicht geprüft: echter Server, echtes Excel.

### Duolingo-Studie: Mechaniken, Pläne, Forschung, Vorschläge (PR folgt)
- **Wunsch:** Verbesserungen über die Oberfläche hinaus; Duolingos Modell, Mechaniken und Pläne gründlich recherchieren.
- **Was:** Vier Recherchen (Lern-Engine, Motivation, Strategie 2024–2026, Studienlage) mit Primärquellen (Aktionärsbriefe,
  Blog, Fachartikel), abgeglichen mit dem Bestand. Ergebnis in `docs/lernquest-duolingo.md` und als Seite
  (https://claude.ai/artifact/DwKwBdCiE3TkcTTDe8MHMh): 45 Mechaniken (15 hat Lernquest, 7 teilweise,
  17 Vorschläge, 6 bewusst nicht), fünf Hebel, Pakete in Reihenfolge. Nichts gebaut; Sichtbares
  kommt als Varianten ins Labor, Server-Teile erst nach Freigabe.

## 05.12.2026 (mit dem Nutzer: „go on with improvements“: Burg, Haare, Menüs)

### Labor zeigt nur Neues (PR folgt)
- **Wunsch:** „alle Entscheidungen ausblenden bei dem Labor, nur neue anzeigen“.
- **Was:** `Regler.entschieden` (Datum); `OFFEN` = noch nicht entschiedene. Panel, `bereinigt`, `wahlText` arbeiten nur mit
  `OFFEN`, `wendeAn` nimmt bei allen das Attribut weg (ein alter gespeicherter Wert wirkt nicht mehr). Alle 14 Regler
  vom 05.12.2026 als „wie heute“ entschieden. Ohne Neues sagt das Panel „Gerade gibt es nichts Neues …“ und zählt die
  ausgeblendeten; das Video-Werkzeug ist eingeklappt.

### Labor-Wahl eingebaut: Aufgaben-Umschalter ganze Breite, Münze bei den Tagesaufgaben (#159)
- **Was:** Wahl vom 05.12.2026 (abends) fest eingebaut, Element „Aufgaben-Seite“ mit beiden Reglern gelöscht, Zeilen in
  der Tabelle (docs/lernquest.md). Weiter offen: Knöpfe beim Ergebnis, Truhe bereit, kleine Überschriften u. a.

### Zweiter Feinschliff: Ergebnis auf kleinen Handys, Truhe bereit, Aufgaben; zwei Fehler behoben (#158)
- **Durchgang:** alle Bildschirme des Rundgangs auf Handy, kleinem Handy, iPad und quer angesehen.
- **Direkt behoben:** „Mein Haus“ nannte die Heldenstufe doppelt („…ab Heldenstufe 12.“ und „Dafür brauchst du
  Heldenstufe 12.“) – die erste Zeile nennt nur noch Haus und Preis. Überschriften `h3` („Mein Haus“, „Wir bauen …“)
  standen als einzige in Nunito statt Fredoka.
- **Neue Regler:** Ergebnis – auf 375×667 verdeckten die drei Knöpfe Erfahrung, Münzen und Woche ganz (unten fest,
  halb so hoch wie der Bildschirm); „nebeneinander“ spart eine Reihe, „kompakt“ macht dazu auf niedrigen Bildschirmen
  Held, Fuchs und Sterne kleiner. Truhe – „Nächste Truhe · Noch 3 Sterne“ neben „Öffnen“ sagte zwei Dinge;
  „Truhe bereit!“ nennt die wartende zuerst. Aufgaben – „Heute | Woche“ als einziger Umschalter schmal; „+15“ ohne Münze.
- **Geprüft:** Bilder auf allen Größen mit und ohne Wahl; alle Prüfungen; Rundgang auf 6 Größen.

### Labor-Wahl eingebaut: runder Zurück-Knopf, Klasse in zwei Reitern, bündige Karten, kurze Texte (#157)
- **Was:** Wahl des Lehrers vom 05.12.2026 fest eingebaut, Regler und verlorene Fassungen gelöscht (Tabelle in
  docs/lernquest.md): Zurück als runder Knopf (`ZurueckKnopf.tsx`, auch auf „So geht’s“, damit es überall gleich ist),
  Klassen-Seite „Dorf | Helden“, Held bei den Schätzen wie beim Anziehen, Karten bündig, kurze Erklärtexte.
- **Fall bedacht:** Klasse ohne Dorf – der Reiter „Dorf“ wäre leer; dann gibt es keine Reiter und die Helden stehen
  direkt unter der Klassen-Aufgabe (`dorfAn` aus dem geladenen Dorf). Ohne Verbindung genauso.
- **Geprüft:** Bilder Handy und quer (Klasse mit und ohne Dorf, Schätze, Laden), Spalten 92/92 px, Held springt beim
  Reiterwechsel nicht (74/74 px), Zurück führt zum Helden; alle Prüfungen; Rundgang auf 6 Größen.

### Feinschliff im Labor: Überschriften, bündige Karten, kurze Texte (#156)
- **Was:** Durchgang mit dem Skill `unslop` (Wunsch: „make it better“, „wirkt amateurhaft“). Befund: wenig Slop – die
  Marke ist echt (Fredoka, Grün/Gold, gezeichnete Figuren, 3D-Knöpfe) und bleibt, ebenso verspielte Federn und
  Ausrufezeichen (Spiel für Kinder, Nutzerwunsch). Gefunden und als Regler gebaut: Großbuchstaben-Überschriften mit
  Sperrung an sechs Stellen (Runde, Karte, Truhe, Ergebnis, Bosskampf, Seltenheit); Spalten der Karten bei den Schätzen
  nicht bündig (Text 154 px gegen 92 px, „Öffnen“ so schmal wie das Symbol); lange Erklärtexte (Wiederholen, Training,
  Laden, Truhen). Der Zurück-Regler (Laden, Gutscheine) gilt jetzt auch für die Station („← Zur Karte“).
- **Geprüft:** Spalten gemessen (bündig: 92/92 px); Bilder auf dem Handy; alle Prüfungen; Rundgang mit und ohne Wahl.

### Kopfzeile auf kleinen Handys, Karte ohne Ruck, Held bei den Schätzen (#155)
- **Was:** drei Fehler aus den Rundgang-Bildern behoben: (1) auf kleinen Handys (375 px) mit Adventstürchen lag das
  Stufen-Abzeichen über dem eigenen Gesicht – jetzt gibt der Erfahrungsbalken nach (bis 0 bei 320 px), die Leiste stößt
  nie an das Bild; (2) die Karte rollte bei jedem Besuch ein Stück (`scrollIntoView` mittig), die Karte „Nächste Truhe“
  war oben angeschnitten – jetzt beginnt die Karte oben und rollt nur zur Station, wenn die nicht ganz zu sehen ist, und
  nur im Inhalt; (3) mit leerer Seitenspalte (Labor „Nur bei Aufgaben“) läge die Karte am iPad quer in der schmalen
  Spalte – sie nimmt dann die ganze Breite. Neu im Labor: der Held im Reiter „Schätze“ groß mit Titel (heute, die Seite
  springt beim Umschalten: iPad hoch von 176 auf 300 px Höhe, 58 px tiefer) oder so klein wie beim Anziehen.
- **Geprüft:** Kopfzeile bei 320/360/375/390/430 px mit Offline-Zeichen und Türchen gemessen (Abstand zum Bild, Balken
  0/20/35/50/70 px); Held-Bühne in beiden Reitern gemessen; alle Prüfungen, Rundgang mit und ohne Wahl.

### Laden, Klassen-Seite und „Nächste Truhe“ im Labor (#154)
- **Was:** drei Stellen aus der Prüfung vom Morgen als Fassungen im Labor: Laden und Gutscheine mit rundem Zurück-Knopf
  (oder der Kopf bleibt beim Scrollen oben) und allen Bereichen sichtbar, in Reihenfolge und Namen wie in der Umkleide;
  Klassen-Seite mit den Helden als Köpfen oben oder mit Reitern „Dorf | Helden“; „Nächste Truhe“ nur bei Aufgaben (auf
  der Karte nur, wenn eine Truhe wartet) oder nur auf der Karte. Ohne Regler: die Kachel „noch zu finden“ öffnet den
  Laden im selben Bereich (vorher immer „Kopf“), „Zurück“ führt wieder in diesen Bereich der Umkleide. Das Labor bekommt
  eine ausgedachte Klasse mit Dorf, damit die Klassen-Seite dort etwas zeigt. Rest aus #153: ein Kommentar zum entfernten
  `onAbmelden` stand noch in `HeldProps`.
- **Warum:** im Laden lagen Werkzeug, Begleiter, Hintergrund und Frisur rechts außer Sicht, der Weg zurück war ein kleiner
  Textlink; auf der Klassen-Seite (2,2 Handy-Bildschirme) standen die Mitschüler erst unter dem ganzen Dorf; die Karte
  „Nächste Truhe“ stand auf Karte und Aufgaben doppelt.
- **Geprüft:** alle Prüfungen; Rundgang ohne Wahl und mit zwei Sätzen von Fassungen; Bilder auf dem Handy (Laden aus
  „Kleidung“, Zurück, Klasse mit nachgestelltem Server, Karte, Aufgaben).

### Entscheidungen aus dem Labor: Umkleide, Nur zählen, Zahnrad, Blatt, Schieben (PR folgt)
- **Was:** der Nutzer hat gewählt: Held-Seite „Umkleide“, fehlende Teile „Nur zählen“, Menü „Zahnrad rechts“ als „Blatt
  von unten“, Seitenwechsel „Schieben“. Fest eingebaut; die anderen Fassungen (lange Seite mit „Abmelden“ unten, graue
  Kacheln „Noch nicht gefunden“, kleine Liste, Zahnrad am Bild, Überblenden), ihre Regeln und die fünf Regler sind weg.
  Entscheidungstabelle in `lernquest.md`, „Abmelden“-Abschnitt dort nachgezogen.
- **Geprüft:** alle Prüfungen, Rundgang auf 6 Größen, Bilder auf Handy und iPad quer.

### Held-Seite, Menü und Seitenwechsel im Labor (#152)
- **Was:** Durchsicht aller Seiten auf dem Handy (Länge, was unter dem Rand liegt): die Held-Seite war 6,6 Bildschirme
  lang, die Teile begannen erst auf dem dritten, „Begleiter“ und „Hintergrund“ lagen rechts außer Sicht, „Abmelden“
  ganz unten; das Menü oben (Tipp aufs Heldenbild) war nicht als Menü zu erkennen, mit zwei Häkchen und einem Link.
  Neu im Labor, heute bleibt Standard: Held-Seite „Zwei Reiter“ (Anziehen | Schätze, alle Fächer in einer
  umbrechenden Reihe) und „Umkleide“ (dazu bleibt der Held beim Anziehen oben stehen); fehlende Teile „Drei zeigen“ und
  „Nur zählen“; Menü mit Zahnrad am Bild oder rechts und als Blatt von unten (Held, Stufe, große Schalter, roter
  „Abmelden“-Knopf); Seitenwechsel „Weich blenden“ und „Schieben“ (View Transitions, der grüne Rahmen gleitet mit).
- **Warum:** der Nutzer: „the menus are overly complicated and some things are hidden (scrolling in character view to
  abmelden …)“, „ui still feel a little amateurisch and not fluent“.
- **Gefunden beim Prüfen:** das Zahnrad rutschte in eine zweite Zeile (die Kopfleiste hat auf dem Handy zwei Spalten);
  beim Gleiten deckte der grüne Rahmen das Wort zu (das Bildpaar ist isoliert, die Mischung gehört an die Gruppe);
  mitten im Wechsel zeigte die Kopfleiste zwei Stände (auf der Karte steht das Advents-Türchen darin) → nur der Inhalt
  bewegt sich, die Leisten wechseln sofort; „Abmelden“ im Blatt war grün statt rot. Der neue Rundgang-Schritt „menue“
  fand im heutigen Menü Häkchen von 13 × 13 px → 40 px, die ganze Zeile tippbar (auch in der Fassung „wie heute“).
- **Geprüft:** Bilder jeder Fassung auf Handy und iPad quer, Fokus ins Blatt und zurück, Escape, Schalter wirken
  sofort; Rundgang neu auch mit Labor-Wahl (`LQ_VARIANTEN`) und mit Schritt „menue“.

### Burg und Haare richtig übereinander (#151)
- **Was:** Burg: der Wehrgang der hinteren Mauern lag als ein Ring über dem Bergfried (nach ihm gezeichnet) → hintere
  Hälfte vor dem Bergfried, vordere danach; gilt für Burg, Boss-Burg, Eisburg und Feuerfestung. Held: das Haar hinter
  dem Kopf war Teil der Kopfzeichnung und lag so über Schultern und Armen (lange Haare, Bob, Regenbogen, Zöpfe) →
  eigene Ebene `haar` hinter Körper und Armen, ein Umhang als Ebene `umhang` ganz hinten. Neu im Gerüst:
  `Teil.wie` (bewegt sich wie ein anderer Teil), damit das Haar mit dem Kopf nickt.
- **Warum:** der Nutzer: „backwall peaks through front“, „hair is in front of the characters neck“.
- **Geprüft:** große Bilder aller 19 Frisuren mit vier Kleidungen, aller 11 Kleidungen mit sechs Frisuren, Halspartie
  aller Kleidungen, Jubel-Pose; Kartenvorschau aller Welten; alle Prüfungen.

## 05.12.2026 (mit dem Nutzer: „ok go on“)

### Video beim Wochenziel (PR folgt, aus dem Plan: Videos des Nutzers für Wochenziele)
- **Was:** Platz für die MiniMax-Clips des Nutzers: Ordner `src/lernquest/clips/`, die n-te geschaffte Woche zeigt
  Clip n (Folgen). Läuft über dem Ergebnis, mit Ton wenn erlaubt, ruhig ohne Selbststart. Im Labor zwei Regler, ein
  Platzhalter-Clip und „Eigenes Video wählen“ mit Prüfung (Format, Länge, Größe) auf dem eigenen Gerät.
- **Warum:** der Nutzer will kurze Videosequenzen für Wochenziele selbst machen; so kann er sie vorher auf iPad und
  Handy prüfen, und jede neue Datei braucht keinen Code.
- **Gefunden beim Prüfen:** die erste Aufnahme füllte nur ein Viertel des Bilds (Aufnahme mit Pixeldichte 2) und der
  Held hatte sein Bildchen dahinter → neu in voller Größe ohne Hintergrund. Die Testdaten hätten heute mit den
  Advent-Tagen schon 3 Lerntage gehabt (Ziel nicht mehr „erreichbar“) → nur bis 2 Tage auffüllen.
- **Geprüft:** Browser (Labor-Knopf, eigenes Video, echte Runde bis zum Wochenziel, „Im Ergebnis“ mit Vorhang,
  „Bewegung reduzieren“), alle Prüfungen und beide Bauten; im App-Bau keine Videodatei.

## 04.12.2026 (mit dem Nutzer: „lets go“ für den Plan; Lernquest darf verspielt sein)

### Erste Entscheidungen aus dem Varianten-Labor (#149)
- **Was:** der Nutzer hat im Labor gewählt: Antippen „Hüpfen“, Paare „Nur Farbe“. Beides fest in `lernquest.css`,
  Regler, Regeln und das Element „Antworten antippen“ aus dem Labor entfernt; Entscheidungstabelle in `lernquest.md`.
- **Gefunden beim Prüfen:** ohne den `:root[data-v…]`-Vorsatz verlor die Regel gegen den Haken für „gewählt“
  (`.lq-option.an:not(.ok):not(.nein)`, spezifischer) → diesen Zustand ausdrücklich mit ausgeblendet. Eine alte
  Wahl auf dem Gerät (z. B. „Quetschen“) wirkt nicht mehr, offene Wahlen schon.
- **Geprüft:** Browser (gewählte Antwort und Lückenkachel hüpfen, Paare gewählt und gelöst ohne Haken, alte Wahl ohne
  Wirkung), alle Prüfungen und beide Bauten.

### Adventskalender (#148, Schritt 4 des Plans)
- **Was:** 24 Türchen vom 1. bis 24.12., jedes geht mit einem Lerntag auf, dahinter ein Begleiter (der seltenste am 24.).
  Standard: kleines Türchen oben in der Leiste, Regel „nachholen“. Varianten im Labor (Platz, Regel, Anordnung, Farbe).
- **Warum:** Dezember ist da; ein täglicher Grund zum Lernen ohne Druck (nachholen statt Serie verlieren), ohne Münzen
  und ohne Serveränderung (Lerntage gibt es schon).
- **Gefunden beim Prüfen:** als Band über der Truhe lag der Kalender auf dem Handy außer Sicht (die Karte scrollt zur
  aktuellen Station) → Türchen in der Leiste als Standard. Das Wort „Öffnen“ im Namen des Türchens machte den Knopf
  „Öffnen“ der Truhe mehrdeutig (Rundgang klickte das Türchen) → „warten auf dich“.
- **Geprüft:** Regeln und Anzeige mit Tests, Browser (Handy, kleines Handy, iPad quer; Aufschwingen, gemerkt,
  „Jetzt eine Runde spielen“ startet die Runde, Labor-Schalter), alle Prüfungen und beide Bauten.

### „Als Kind spielen“ im Fragenpool (#147, Schritt 3 des Plans)
- **Was:** „Spielen“ je Pool-Frage und „Station probespielen“ öffnen die echte Runde in Handy-/iPad-Größe; die Station
  Runde für Runde wie bei den Kindern. Neue Seite `lernquest/vorschau.html`, Fenster `teacher/AlsKind.tsx`.
- **Warum:** die Vorschau im Pool war eine Liste; ob eine Frage auf dem Tablet gut spielbar ist, sah man erst bei den
  Kindern. Zusammen mit der Qualitätsprüfung (#145) ist Prüfen vor dem Freigeben jetzt Spielen statt Lesen.
- **Geprüft:** Tests (Seite, Pool-Knöpfe), Browser (Fenster, Handy/iPad, Escape schließt nur die Vorschau, Station mit
  offenem Tipp, fremde Herkunft wird ignoriert), alle Prüfungen und beide Bauten.

### Varianten-Labor mit Adresse (#146)
- **Was:** Lernquest bekommt Lumits Varianten-Labor: Lasche „Varianten“, Tafel mit Fassungen, Wahl gilt sofort und in
  allen Werkstatt-Rahmen, „Wahl kopieren“ für den Chat. Öffentliche Vorschau mit ausgedachten Daten unter
  `…/labor/lernquest/` (eigener Bau `npm run build:labor`, in CI und Deploy), lokal `npm run labor`.
- **Warum:** Wunsch des Nutzers: bei jeder sichtbaren Änderung selbst umschalten und entscheiden (Regel im Gedächtnis).
- **Erste fünf Regler**, darunter die beiden sichtbaren Änderungen von #144 (Haken-Sticker, Gleiten) mit ihrer alten
  Fassung zum Vergleich, dazu verspielte Fassungen fürs Antippen, die Rückmeldung und „Richtig“.
- **Geprüft:** Lab-Bau im Browser (Daten, Tafel, Wahl, Kopie, Rahmen, Sterne), App-Bau ohne Labor-Code, Tests,
  Aufgaben-Prüfung, Rundgang.

### Qualitätsprüfung der Pool-Fragen (#145)
- **Was:** Claudes Fragen werden vor dem Freigeben geprüft: Verweis aufs Blatt, doppelte Antworten, richtiger Ablenker
  (rot); Tipp verrät die Lösung, zu lang, Dublette, zu wenig Auswahl, englische Anweisung (gelb). Im Fragenpool und in der
  Werkstatt; der Vollständigkeits-Test verlangt, dass die Beispiel-Aufgaben ohne roten Befund sind.
- **Wie:** gebaut von einem Helfer-Agenten (günstigeres Modell, eigene Arbeitskopie) parallel zur Werkstatt, von mir
  durchgesehen; Farben auf die Tokens der Lehrerseite umgestellt, Anzeige-Test im Fragenpool ergänzt.

### Aufgaben-Werkstatt, Prüfung aller Formate (#144)
- **Was:** `lernquest/aufgaben.html` (Werkstatt, nur Entwicklung), `npm run aufgaben` (jede Beispiel-Aufgabe richtig und
  falsch auf drei Größen gespielt und geprüft), Vollständigkeits-Test je Format, Skill `aufgabenformat`; die
  Bildschirm-Prüfung des Rundgangs liegt jetzt gemeinsam in `scripts/seitenpruefung.mjs`.
- **Warum:** Wunsch nach einem besseren Ablauf für neue Aufgaben; nur 10 Stationen sind live – neue Formate und Fragen
  sind der Engpass. Ein Format steckte in rund zehn Dateien, ohne Liste, was dazugehört.
- **Funde der ersten Prüfung, behoben:** Rückmeldung verdeckte auf dem kleinen Handy die Antworten (jetzt gleitet die
  Seite); Haken verdeckte lange Wörter bei Paaren (jetzt Sticker auf der Ecke); der Spieltest-Helfer wählte bei eigenen
  Bildern das falsche Bild; der Rundgang zählte unsichtbare Platzhalter-Kacheln als verdeckt.
- **Nebenbei:** eine Qualitätsprüfung für Claudes Pool-Fragen baut ein Helfer-Agent parallel (eigener PR).

## 28.11.2026, nachts und morgens (eigenständig; ab dem Solo-Boss nach erneutem Lesen des Handoffs)

Freigabe am Morgen: „yes and yes … i admit everything till usage limit is reached“ – Werkstatt veröffentlichen und die
Server-Vorschläge (Truhe für den Wächter, mehr Teile, Training ohne Belohnung).

### Pool-Fragen mit Kompetenz (PR folgt)
- **Was:** Claude nennt beim Schreiben des Fragenpools zu jeder Übung die Kompetenz (Name der Zeile im Raster). Die App
  ordnet den Namen der Zeile zu (`kompetenzId`, verzeihend bei Groß/klein, Leerzeichen, „(diese Stunde)“ und
  mitkopierten Niveaus), speichert die Id am Pool-Eintrag (`PoolEintrag.kompetenz`, bleibt beim Lesen und Abgleich
  erhalten) und zeigt sie in der Fragenliste der Lehrkraft. „Fortschritt je Kompetenz“ zählt eine so markierte Frage
  nur für ihre Kompetenz; ältere Pools ohne Angabe weiter über die Stunde (#138).
- **Warum:** genauer als „jede Kompetenz der Stunde“; die Lehrkraft sieht beim Prüfen, was eine Frage übt.
- **Wie:** Auftrag in `poolSystem`, `poolAusAntwort` liefert `kompetenzen`, `neueEintraege`; beide Stellen, die Pools
  anlegen (Fragenpool und automatische Fragen nach dem Freischalten); Tests `poolKompetenz.test.ts`.
  Sicherung `backup/2026-11-28-vor-pool-kompetenz`.

### Fuchs zeigt aufs Training (#142)
- **Was:** sind die Stationen geschafft, nichts fällig und der Wächter besiegt, und fallen dem Kind mindestens drei
  Aufgaben noch schwer (Kasten 1–2), sagt der Fuchs „Deine Stationen sind geschafft. 8 Aufgaben fallen dir noch schwer –
  im Training übst du sie, so oft du willst.“ mit „Zum Training“ (startet die Trainingsrunde). Gilt auch, solange neue
  Stationen noch gesperrt sind.
- **Warum:** das Training (#130) liegt unter „Wiederholen“ und wird leicht übersehen; genau dann, wenn sonst nichts zu
  tun ist, hilft es am meisten.
- **Wie:** `fuchsHinweis(…, schwer)` mit `aktion: 'training'` (karte.ts), Knopf in der Sprechblase; Test in
  `lernquest.test.ts`; Browser.

### Rundgang mit Haus-Fenster; Lehre aus #140 (#141)
- **Was:** der Rundgang (`npm run rundgang`) öffnet jetzt auch „Mein Haus“ über das eigene Haus im Dorf und prüft das
  Fenster auf allen Größen (seitliches Verschieben, abgeschnittene Texte, kleine Knöpfe).
- **Lehre aus #140:** ein Testfall hatte einen Typfehler; meine eigene Prüfung las nur die letzte Zeile der
  Typprüfung und ließ ihn durch, erst die CI hielt den Merge an. Seitdem zählen bei mir nur die Exit-Codes von
  Typprüfung, Tests, Build und Rundgang.

### Barrierefreiheit: Lücken mit Namen, Orte auf dem Bild per Tastatur (#140)
- **Geprüft:** eigene Prüfung im Browser (ohne Zusatzpaket – axe-core zu laden wurde abgelehnt) auf Karte, Aufgaben,
  Wiederholen, Held, Klasse mit Dorf, Haus-Fenster, Ergebnis und den Formaten Bild, Wählen, Reihenfolge, Lücke,
  Richtig/Falsch, Paare: Knöpfe ohne Namen, Bilder ohne alt, Felder ohne Beschriftung, doppelte Ids, nicht erreichbare
  Klick-Flächen.
- **Gefunden und behoben:** die leere Lücke war ein Knopf ohne Namen („Lücke 1, leer“ / „Lücke 1: are“); die Zeile
  „Dein Satz“ hatte einen Namen ohne Rolle (jetzt `role="group"`); **„Orte auf dem Bild“ ging gar nicht mit der
  Tastatur** (Bild nicht fokussierbar): jetzt Pfeiltasten bewegen einen Ring (Umschalt: feiner), Enter oder Leertaste
  tippt – im Browser ganz per Tastatur gelöst.
- **Wie:** `Uebungen.tsx`, CSS `.lq-zeiger`; Test `app/barrierefrei.test.tsx`.

### Dorf: Fuchs meldet „Dein Haus kann wachsen!“, Abzeichen an „Klasse“ (#139)
- **Was:** reicht es für die nächste Hausstufe (Münzen und Heldenstufe), sagt der Fuchs auf der Karte einmal je Stufe
  „Dein Haus kann wachsen! Du hast genug Münzen für eine Hütte (300 Münzen)“ mit „Zum Haus“ (öffnet „Mein Haus“).
  Ist im Dorf ein Platz frei, trägt „Klasse“ unten eine goldene 1.
- **Warum:** Fortsetzung des Wunsches vom 28.11.; nur einmal je Stufe, damit der Fuchs nicht ständig vom Lernen wegzieht.
- **Wie:** `ausbauHinweis`, `HAUS_MIT_ARTIKEL` (dorf.ts), `ladeHausHinweis`/`merkeHausHinweis` je Kind (speicher.ts,
  beim Abmelden gelöscht), `hausStart` an `DorfBox`; Test in `app/dorfhaus.test.tsx`; Browser: Hinweis, Fenster,
  nach Neuladen nicht wieder.

### Lehrerseite: „Fortschritt je Kompetenz“ wieder mit Daten (#138)
- **Fehler:** die Ansicht ordnete die Karten der Kinder über die Aufgaben der Arbeitsblätter den Kompetenzen zu. Seit dem
  19.11. bekommen die Kinder nur freigegebene Pool-Fragen (Ids `pool-…`, ohne eigene Kompetenz) – die Ansicht blieb
  für sie leer („–“).
- **Behoben:** eine Pool-Frage zählt für die Kompetenzen, die das Raster bei ihrer Stunde nennt (Feld „Stunde(n)“, leer:
  die Stunden, deren Aufgaben die Kompetenz verknüpfen – wie `competenceLessons`). Eine Stunde mit freigegebenen
  Pool-Fragen zählt genau diese (was die Kinder bekommen), eine ohne Pool wie bisher die Aufgaben des Blatts.
- **Wie:** `kartenJeKompetenz(lessons, m)` in `auswertung.ts`, `inStunden` aus `fragenpool.ts`; zwei Tests in
  `lernquest.test.ts`; Hinweistext auf der Lehrerseite. Sicherung `backup/2026-11-28-vor-kompetenz-pool`.
- **Später möglich:** Claude könnte jeder Pool-Frage ihre Kompetenz mitgeben (genauer als über die Stunde).

### Dorf: eigenes Haus antippen, Einladung vom Fuchs (#137, Wunsch des Nutzers 28.11.)
- **Was:** auf der Dorfkarte ist das eigene Haus (mit „Du“) ein Knopf: Antippen (oder Enter) öffnet „Mein Haus“ als
  Fenster von unten – Ausbau, Preis, „Haus gestalten“; ohne Zelt gleich das Zelt-Quiz. Unter der Karte „Tippe auf dein
  Haus …“. Auf der Karte sagt der Fuchs, wenn im Dorf ein Platz frei ist: „Du kannst jetzt ins Dorf ziehen!“ mit
  „Zum Zelt-Quiz“ – der Knopf führt zur Klasse und öffnet das Quiz; steht das Zelt, sagt der Fuchs wieder das Übliche.
- **Fund dabei:** die Seiten-Animation der Reiter (#113) lief mit `both` und hielt jede Seite als Rahmen für feste
  Elemente fest – Fenster und Konfetti in einer Reiter-Seite saßen in der Seite statt auf dem Bildschirm. Jetzt
  `backwards` (sieht gleich aus), und das Haus-Fenster hängt zusätzlich direkt am `body`.
- **Wie:** `zeltLeer` (dorf.ts), `onIch` an `DorfKarte` (Karte dann `role="group"` mit einem Knopf), Fenster in
  `Dorf.tsx`, `zeltStart` an `MeinHaus`; Test `app/dorfhaus.test.tsx`; Browser: Einladung, Quiz, Haus-Fenster,
  Escape, Enter, keine seitliche Verschiebung.

### Lehrerseite: „Diese Aufgaben fallen der Klasse schwer“ (#136)
- **Was:** unter „Fortschritt je Kompetenz“ je Region bis zu fünf Aufgaben, die die meisten Kinder zuletzt falsch
  beantwortet haben (mindestens 3 geübt, 2 und 40 % falsch), mit Lösung in einer Zeile und „2 von 3“; Namen im Tooltip.
- **Warum:** genau diese Aufgaben lohnen eine kurze Wiederholung im Unterricht; die Kompetenz-Ansicht zeigt nur Anteile.
- **Wie:** `schwersteAufgaben`, `aufgabeKurz` in `auswertung.ts` (aus den Karteikästen, ohne Server); Tests
  `schwer.test.ts`, `teacher/auswertungSchwer.test.tsx`.
- **Geprüft und behoben (siehe oben):** „Fortschritt je Kompetenz“ blieb bei Pool-Fragen leer.

### Besiegte Wächter auf jedem Gerät, Regal auf der Held-Seite (#135, Migration 20261212)
- **Was:** der Spielstand vom Server nennt die besiegten Wächter (`lq_stand_json` mit `waechter`); Karte und Fuchs-Hinweis
  zählen sie (oder den Bestwert auf dem Gerät, `waechterBesiegt`). Auf der Held-Seite ein Regal „Besiegte Wächter
  1 von 2“: je Region ein Platz, besiegte golden mit Regionsnamen, die anderen grau („wartet noch“). Truhen-Hinweis
  nennt jetzt auch den Wächter.
- **Warum:** der Sieg stand nur auf dem Gerät und war nach dem Abmelden oder auf dem Tablet der Schule weg; und ein
  Regal macht das Beherrschen ganzer Regionen sichtbar wie eine Sammlung.
- **Wie geprüft:** PGlite (39 Migrationen, 5 Fälle, Rechte unverändert), `waechterregal.test.tsx`; Browser ohne
  gespeicherten Meilenstein: Knoten „Besiegt“, Regal 1 von 2, keine seitliche Verschiebung (Handy, iPad quer). Live:
  Fassung vorher verglichen, Probelauf mit Rollback, eingespielt.

### Der Moment, in dem der Wächter fällt (#134)
- **Was:** beim letzten Treffer leuchtet die Wächter-Leiste einmal golden auf, „Besiegt!“ ploppt, nach dem
  „Richtig“-Klang läuten die Glocken des Aufstiegs (nur mit Ton an; „Bewegung reduzieren“ ohne Animation).
- **Warum:** der Sieg über den Wächter ist das Ziel einer ganzen Region – er soll sich wie einer anfühlen.
- **Geprüft:** im Browser genau beim 8. Treffer fotografiert; Tests, Rundgang.

### Lehrerseite: Spalte „Wächter“ (#132, Migration 20261211)
- **Was:** in der Klassenliste je Kind „2 von 5“ besiegte Wächter, die Regionen im Tooltip.
- **Warum:** ein besiegter Wächter heißt: ganze Region zu 80 % beim ersten Versuch – ein echtes Lernsignal für die
  Lehrkraft (bisher nur auf dem Gerät des Kindes sichtbar).
- **Wie geprüft:** PGlite (alle 38 Migrationen, 6 Fälle: Liste, leer, kaputte Daten, übrige Felder unverändert,
  Schlüssel), `waechterRegionen.test.ts`; live: Probelauf mit Rollback, eingespielt, per Abfrage geprüft.
- **Nicht gebaut:** mehr Haarfarben – eigene Frisuren der Lehrkraft haben genau fünf gespeicherte Farb-Ebenen
  (`haare-<frisur>-0…4`); neue Farben bräuchten neue Ebenen auf der Lehrerseite und im Bildspeicher. Vorschlag.

### Teile „Burg und Wächter“ (#131, Migration 20261210)
- **Was:** Rechenrahmen, Zinnenhelm, Burgschlüssel, Kleiner Wächter (Begleiter, wippt), Burgkrone (Gold, Wimpel weht).
- **Warum:** mehr Beute, die zum neuen Ziel jeder Region passt (der Wächter) und zu Mathe; Hüte und Begleiter hatten nur
  zwei legendäre Teile, Werkzeuge wenige ungewöhnliche.
- **Wie geprüft:** Seltenheits-, Hut- und Katalog-Tests; Vorschau als Bild und am Helden (zwei Werkzeuge danach
  weiter vom Gesicht weg gedreht, der Schlüssel dunkler, damit er auf Weiß liest); die Wächter-Figur trägt keinen Hut
  mehr (sie hatte die Hut-Vorschau übernommen). Live: Probelauf mit Rollback, eingespielt, Zeilen geprüft.
  Sicherung `backup/2026-11-28-vor-burg-teile`.

### Training ohne Belohnung (#130, Migration 20261209)
- **Was:** Karte „Training“ unter „Wiederholen“: bis zu 8 der schwersten Karten (Kasten 1 und 2), so oft das Kind will;
  Ergebnis „Gut geübt!“ ohne Kacheln. Server `lq_training_melden` zählt nur die Lernzeit.
- **Warum:** schwache Kinder brauchen mehr Übung als 16 Karten am Tag – ohne das Sammeln wieder zu öffnen (17.11.) und
  ohne die Abstände des Wiederholens zu zerstören: darum keine Belohnung und kein Kasten-Wechsel, aber Lernzeit und
  Tageslimit wie bei jeder Runde.
- **Geprüft:** PGlite (11 Fälle), Tests, Browser mit nachgestelltem Server; live: Probelauf mit Rollback, eingespielt,
  per RPC geprüft. Sicherung `backup/2026-11-28-vor-training`.

### Truhe vom Wächter (#129, Migration 20261208)
- **Was:** der erste Sieg über den Wächter einer Region bringt eine Truhe. Neue Server-Funktion `lq_waechter_melden`
  (prüft 80 %, Region mit mindestens zwei Stationen in der Klasse, jede mit Stern beim Kind, noch nicht besiegt; merkt
  `daten.waechter`). Die App fragt nach der Runde über die Warteschlange und zeigt „Truhe vom Wächter!“.
- **Warum:** ein Ziel am Ende jeder Region, das sich lohnt, ohne neues Sammeln (nur der erste Sieg zählt).
- **Wie geprüft:** alle 35 Migrationen auf leerem PGlite (Supabase-Ersatz: Rollen, pgcrypto-Funktionen, cron, auth),
  17 Fälle für die neue Funktion (Sieg, Niederlage, zweiter Sieg, Station ohne Stern, festgehaltener Stern, andere
  Klasse, eine Station, falsche Werte, fremde Sitzung; `lq_runde_melden` läuft weiter); Tests für den Aufruf in
  `rundeMelden.test.ts`; im Browser mit nachgestelltem Server: Runde genau einmal gemeldet, Truhe erst nach „wieder
  online“, Warteschlange danach leer. Auf dem Server: Probelauf mit Rollback, dann eingespielt und per RPC geprüft.
- **Werkstatt:** neu veröffentlicht unter https://claude.ai/artifact/1GB4Cpk8e3yZRSPLkLXEok (#128); die alte Adresse war
  für Claude nicht mehr erreichbar.

### Solo-Boss: der Wächter der Region (PR folgt, Plan Schritt 6, Handoff Schritt 4)
- **Was:** Der Meilenstein ist ein Kampf gegen den Wächter der Region: ein kleiner lebender Turm (Zinnen als Kopf,
  das Tor als Mund mit Fallgitter, wenn er angreift) in den Farben der acht Welten. Leiste über der Aufgabe mit
  Lebenspunkten; Treffer bei richtiger Antwort, Angriff bei einem Fehler; Ergebnis mit Wächter statt Fuchs; Knoten auf
  der Karte mit dem Wächter.
- **Warum:** Wunsch der Lehrkraft vom 20.11.; ein Ziel am Ende jeder Region, das man spürt – die gleichen zehn Fragen
  wie vorher, aber als Kampf. Die offenen Fragen aus dem Plan sind mit der Freigabe vom 27.11. entschieden und in
  `docs/lernquest.md` und `docs/roadmap.md` begründet.
- **Wie:** `figuren/waechter.tsx` (eine Zeichnung, Farben je Welt, Teile wie beim Golem, damit die Boss-Bewegungen
  passen), `app/Waechter.tsx`, `waechterLeben` und `MEILENSTEIN_GUT` in `karte.ts`, Prop `gegner` an der Runde.
- **Geprüft:** Tests (neu: `figuren/waechter.test.tsx`, `app/waechterkampf.test.tsx`), Runde im Browser gewonnen und
  verloren; jede Aufgabe auf 375 × 667 und 360 × 640 vermessen – zuerst lag die unterste Antwort unter dem Fuß, darum
  ist die Leiste auf kurzen Bildschirmen schmaler. Nebenbei: „Das nimmst du mit“ hatte doppelte Schlüssel, wenn zwei
  Stationen gleiche Aufgaben-Ids haben (behoben).
- **Sicherung:** `backup/2026-11-28-vor-solo-boss`.

### Ergebnis: erst das Verdiente, dann die Feier (#126)
- **Was:** Reihenfolge im Ergebnis neu: Haken, beste Serie, gleich danach die Kacheln (Erfahrung, Münzen, Woche) mit
  dem Stern-Hinweis; dann Hinweise zur Runde, Heldenstufe, Abzeichen, „Das nimmst du mit“, Tagesaufgabe, Wochenziel,
  Truhe. Mehrere neue Abzeichen stehen in **einem** Band mit Medaillen in einer Reihe („4 neue Abzeichen!“).
- **Warum:** auf dem Handy war das Ergebnis bei vielen Ereignissen 1661 px hoch (Bildschirm 844), die Kacheln standen
  ganz unten; jedes Abzeichen hatte ein eigenes Band. Jetzt 1449 px, die Kacheln auf dem ersten Bildschirm, und sie
  zählen hoch, während das Kind hinsieht.
- **Wie:** nur verschoben (39 Zeilen) in `LernquestApp.tsx`; `AbzeichenNeu` mit Gruppen-Band, CSS `.lq-abzeichen-mehr`;
  Test in `app/abzeichentext.test.tsx`. Geprüft mit einer Runde, die alles auf einmal bringt (Aufstieg, vier Abzeichen,
  Tagesaufgabe, Wochenziel, Truhe).

### Einzahl bei eins, überall (#125)
- **Was:** alle Texte der Kinder-App mit einer Zahl vor einem Wort durchgesehen; wo eine 1 möglich ist, steht jetzt die
  Einzahl: „Noch 1 Münze sammeln“ (Laden), „Dir fehlt noch eine Münze“ (Haus), „noch 1 Münze spenden“ und „Deine
  Münze zählt 1“ (Dorf), „von 1 Runde“ und „1 Aufgabe aus allen Stationen“ (Probetest), Wiederholen-Knoten für
  Vorleser, Klassen-Aufgabe.
- **Warum:** nach dem Fund bei den Abzeichen (#124) die gleiche Art Fehler überall suchen statt warten, bis ein Kind ihn
  sieht. Schon richtig waren: Wiederholen-Hinweise, Abmelden, Truhen, Event-Banner, Helfer im Dorf.
- **Wie:** `mitZahl(n, einzahl, mehrzahl)` in rules.ts (Test in `zahlen.test.ts`); Dorf und Haus nur je eine Textzeile,
  damit der Umbau des Dorfs (andere Sitzung) nicht berührt wird.
- **Korrektur:** den Solo-Boss hatte ich hier zuerst verworfen, weil `docs/lernquest.md` sagt „Der Bosskampf hängt nicht
  am Meilenstein“. Das war falsch: er ist Wunsch der Lehrkraft (20.11., `docs/plan-lernquest-fragen.md` Schritt 6) und
  nächster Schritt im Handoff; der Klassen-Boss am Beamer bleibt davon unberührt. Er kommt als eigener Schritt.

## 27.11.2026, abends (eigenständig, mit Erlaubnis für PRs und Merges)

### Abzeichen „Eroberer“ und richtiges Deutsch (#124)
- **Was:** achtes Abzeichen „Eroberer“ für geschaffte Regionen (1, 3, 6) mit eigener Burg als Symbol
  (`SymbolBurg`); eine Region zählt erst, wenn alle Stunden des Moduls einen Stern haben, auch noch nicht offene.
  Dazu die Texte der Abzeichen in richtigem Deutsch: Dativ nach „von“ („5 von 10 Lerntagen“, „6 von 15 Teilen“),
  Einzahl bei eins („0 von 1 Region“), „Silber für 40 Aufgaben, die sitzen“; und „einmal danebengetippt“ statt „1-mal“.
- **Warum:** Wunsch der Lehrkraft („Abzeichen z. B. für geschaffte Regionen“); und weil eine Kinder-App, die falsch
  dekliniert, nicht mit Liebe gemacht wirkt – der Fehler stand seit #121 auf der Held-Seite.
- **Wie:** `regionenGeschafft` in rules.ts, Texte je Abzeichen in `app/Abzeichen.tsx`; Tests: `abzeichen.test.ts`,
  `app/abzeichentext.test.tsx`, `runde.test.ts`.

### Zahlen in Antworten (#123, Mathe-Wunsch vom 25.11.)
- **Was:** gleicher Wert zählt (3,5 = 3.5 = 3,50; 1 000 = 1000; −4 = -4), „1.000“ bleibt mehrdeutig und zählt nicht;
  Zahlentastatur, wenn alle Lösungen Zahlen sind; eine falsche Zahl heißt nie „fast richtig“.
- **Warum:** der Plan verlangte zu prüfen, ob die Formate Rechnen tragen; ein Kind, das 3.5 statt 3,5 tippt, hat
  richtig gerechnet. Die Lücken- und Reihenfolge-Marken bleiben bewusst beim reinen Textvergleich (gleich), damit
  Anzeige und Bewertung nicht auseinanderlaufen.
- **Wie:** `zahlAus`, `gleicheAntwort`, `nurZahlen` in rules.ts, Tests in `zahlen.test.ts`; Prüfung und offene Fragen
  (Brüche, Einheiten, Rechenweg, Kopfrechnen, Zahlenstrahl) in `docs/lernquest.md`.

### Combo-Flamme in der Runde (#122)
- **Was:** ab zwei richtigen Antworten in Folge steht neben den Herzen eine kleine Flamme mit der Zahl; sie ploppt bei
  jeder weiteren richtigen Antwort.
- **Warum:** der rote Faden zwischen den Serien-Momenten (3, 5, 10 …): Konzentration wird sichtbar belohnt.
- **Wie:** `SymbolFlamme` in `figuren/symbole.tsx` (Palette, ohne Umriss), `.lq-combo` in der Runde.
- **Geprüft:** Runde im Browser (Flamme bei 3); Rundgang; Tests.
- **Damals nicht gebaut:** ein Trainingsplatz für schwache Karten (er hätte das Sammeln wieder geöffnet). Am 28.11. als
  Training ohne Belohnung gebaut (siehe oben).

### Abzeichen (#121)
- **Was:** sieben Abzeichen mit Bronze, Silber und Gold – Fleißig (Lerntage), Gedächtnis (Aufgaben, die sitzen),
  Sternensammler, Fehlerfrei (perfekte Runden), Entdecker (Stationen mit Stern), Sammler (Teile), Aufsteiger
  (Heldenstufe). Auf der Held-Seite mit Medaille und Weg zur nächsten Stufe; nach einer Runde ein Band „Neues Abzeichen“.
- **Warum:** Spielbarkeit wie bei Duolingo, aber für Lernverhalten (Tage, Sitzen, Fehlerfreiheit), nicht fürs Sammeln
  von Münzen. Nur aus dem Spielstand gezählt, kein Server.
- **Wie:** `ABZEICHEN`, `abzeichenWerte`, `abzeichenStufe`, `neueAbzeichen` in `rules.ts` (Tests:
  `abzeichen.test.ts`), `app/Abzeichen.tsx`, Farben `--lq-bronze`, `--lq-silber`.
- **Geprüft:** Held-Seite am Handy und iPad quer, perfekte Runde mit neuem Abzeichen im Browser; Rundgang.
- **Sicherung:** `backup/2026-11-27-vor-abzeichen`.

### #105–#118 (siehe auch „Feinschliff am Abend“ in `docs/lernquest.md`)
- #105 Held nirgends abgeschnitten, Anprobe im Laden · #106 Fehlgriffe erklärt, Tastatur · #107 „Das sitzt schon“ ·
  #108 Karte: Sterne ploppen, Held hüpft · #109 vier neue Münder · #110 Aufgaben gleiten herein, beste Serie ·
  #111 falsche Antwort wackelt, Herz zerbricht · #112 „Das nimmst du mit“, Knöpfe unten · #113 Reiter blenden ein ·
  #114 Tippfehler benannt · #115 Aufstieg zur Heldenstufe · #116 Klang für den Aufstieg · #118 Fuchs im Willkommen.
- Fund und Lehre: #110 schob die Seite auf einem kleinen Handy kurz seitlich; behoben vor dem Merge. Der Rundgang
  wird seitdem nie mehr durch `tail` geleitet, damit sein Exit-Code zählt.
