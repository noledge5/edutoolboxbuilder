# Handoff – 24.12.2026 (Baukasten Pakete 1–4 mit Tempo und Lernquest live)

## Ziel
Der Baukasten soll beim Bauen schneller und beim Lernen wirksamer werden („100x besser“), vor allem für Englisch,
Geographie und Informatik. Daneben: Labor „Unterricht“ (GoodNotes im Baukasten, `docs/plan-unterricht.md`) und ab
Februar 2027 gemeinsames Planen zu dritt in Englisch 5 (`docs/plan-gemeinsam-2027.md`).

## Stand
- **Baukasten live (#222, 24.12.):** Weißt du noch?, Lösungsbeispiel, Selbstkontrolle, Lern-Check, Gemischte Übung ·
  Schreiben und Ziehen auf dem Blatt, „+“ und „/“, Gerüste je Fach, Seiten als kleine Bilder · Einfügen aus Word, Excel
  und Internet, „Daraus machen“, Wertetabellen, Formatierleiste. Gründe: `docs/roadmap.md`, `docs/design/arbeitsblatt-prinzipien.md` §8.
- **Tempo live (#223, 24.12.):** Auswählen halb so lang, Tippen ein Drittel bis die Hälfte kürzer (gebremster Rechner,
  8 Seiten); jede Schrift lädt nur einmal; bei lahmem Netz öffnet nach 1,5 s die Fassung vom Gerät. Der allererste
  Besuch ist kaum schneller (rund 2 s bei 3 Mbit/s). Auf der echten Seite geprüft: Öffnen, Tippen, Rückgängig, ohne Netz.
- **Lernquest live (#219–#221):** Tagesweg, Dorf im Vollbild als Reiter „Klasse“, Besuchen, Innenräume, Schmiede,
  Auszeichnungen, neue Szenen und Klänge. Migrationen `20261214…` und `20261215…` sind eingespielt.
- **Labor „Unterricht“:** Etappen 1–7 live. **Etappe 8 (Bildtools) liegt fertig in PR #218**, CI grün, ohne Konflikte
  (geprüft 24.12.), noch nicht gemergt. Prüfliste dort: Punkte 33–35.
- Tests: vitest 1705 grün, Typecheck, Build, Rundgang (Mac, iPad quer und hoch) ohne Funde. CI auf `main` für #223 grün.

## Nächste Schritte (je einer pro Session)
1. Baukasten weiter verbessern (Wunsch 24.12. „und dann weiter“). Nur mit Ja der Lehrkraft, weil Blätter neu umbrechen:
   Schriftgröße, linker Rand, Zeilenlänge, Schreiblinien (`arbeitsblatt-prinzipien.md` §7).
2. PR #218 mergen, wenn die Lehrkraft es will. Danach Sticker und GIFs (Lasso-Auswahl als Sticker).
3. Echte Blätter mit festen Kennungen ins Labor, dann Aufgaben-Werkzeuge (Lösung je Aufgabe, Spotlight, Schritt für
   Schritt), Klasse aktiv, Zeitraffer, Beamer-Empfänger („Besser als GoodNotes“ im Plan).
4. Gemeinsam planen: B3/B4 mit zwei Geräten ausprobieren, dann den Schalter klären (`localStorage.gemeinsam`), dann B5.
5. Lernquest: Mathe-Aufgaben kommen bald (angekündigt); Test auf echten Kindergeräten steht aus.

## Wichtig zu wissen
- Editor: Seiten und Bausteine bekommen nur Angaben, die sie selbst betreffen (`memo`), Funktionen über `useSteady`
  (`src/ui/useSteady.ts`). Wer dort `doc` oder eine neue Funktion durchreicht, macht das Tippen wieder langsam.
- `public/sw.js`: CRLF behalten; beim Ablegen immer erst die Dateien, dann die Seite (sonst startet sie ohne Netz leer).
- Mergen nach `main` heißt veröffentlichen. Freigabe vom 06.12. für PRs und Merges; am 24.12. wurde trotzdem jedes Mal
  gefragt. Supabase schreiben nur nach „spiel ein“. `.hallmark/`, `supabase/.temp/` nie committen. Kein Prettier.
- Nie echt geprüft: iPad mit neuem Baukasten, echte Word- und Excel-Dateien. Safari nur in der CI.
- `anleitung-fuer-claude.md` hat eine Grenze von 40 000 Zeichen und ist fast voll: Neues nur, wenn anderes gekürzt wird.
- „Daraus machen“ (`src/model/daraus.ts`) arbeitet nach Regeln ohne KI. DOM-Code nur im Rundgang prüfbar (vitest: node).
- Labor: jede Etappe nur neue Prüfpunkte, alte raus. Getipptes hängt an „<Baustein-Stelle>:<n>“ (Demo-Ids wechseln).
  Die Fläche darf nie selbst scrollen. `--ul-getippt` nie direkt auf `.ul-app`. Nach `npm run build` erst
  `npm run build:labor`; `TEIL=3 node scripts/labor-unterricht-pruefen.mjs` prüft nur die Leiste.
- Offen aus Reviews: Tafelbild löschen markiert die gemeinsame Stunde als geändert (B3); neu Beitreten setzt den
  Monatszähler zurück, parallele Bilder überziehen die Grenze knapp (B4).
- Auf dem Mac: gemergte Worktrees `labor-*` können weg; WebKit nur bei wachem Bildschirm (`caffeinate -dui`).
