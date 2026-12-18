# Handoff – 18.12.2026 (B3 Abgleich je Raum, B4 KI-Schlüssel im Curriculum, Labor verlinkt)

## Ziel
Ab Februar 2027 planen drei Lehrkräfte Englisch 5 gemeinsam (`docs/plan-gemeinsam-2027.md`). Daneben „GoodNotes im
Baukasten“, Reihenfolge S0–S10 in `docs/plan-unterricht.md`.

## Stand
- Live: S2 Mitschrift privat (#205), Präsentieren-Funde (#204), B3 Abgleich je Raum (#206), „Labor: Unterricht“ in
  der Seitenleiste unter „Werkzeuge“ (#207).
- Neu: B4 KI-Schlüssel im gemeinsamen Curriculum (`src/ai/shared.ts`, `SharedKeyCard.tsx`, `useAi.ts`): teilen mit
  Grenze je Lehrkraft und Monat, sperren; Eintrag `k` im Raum, nur auf dem Gerät gespeichert. Siehe B4 im Plan.
- B3: Abgleich je Raum. Je gemeinsamem Curriculum ein eigener `AutoSync` mit Raum
  (`src/sync/raum.ts`, `engine.ts`, Effekt in `App.tsx`), Stand und „Jetzt abgleichen“ im Dialog „Gemeinsam planen“.
  In den Raum: Module (Wortfelder, Materialpool), ihre Stunden ohne Tafelbilder, Figuren, Lernquest-Pakete, Dateien,
  Löschungen dieses Curriculums. Privat: Nachbereitung, Meine Fassung, Mitschriften, Tafelbilder, Aufträge,
  Einstellungen, Lernquest-Klassen. Löschungen werden jetzt je Id abgeglichen (`d:<id>` in der Basis, `agreed` in
  `merge.ts`), auch im Abgleich der eigenen Geräte.
- Tests: vitest 1290 grün (neu `raum.test.ts`, `raum.engine.test.ts` mit nachgestelltem Server), Typecheck, Build;
  Rundgang Chromium + WebKit ohne Fund (prüft jetzt den Stand im Dialog und „Schlüssel teilen“). Mit B4: 1296 Tests.

## Nächste Schritte (je einer pro Session)
1. Bericht der Lehrkraft aus dem iPad-Labor abwarten, danach S1 Etappe 2 (Tippen, Scribble, Hardware-Tastatur,
   Prüfpunkte 5–8).
2. B3 echt ausprobieren: zwei Browser (oder Mac + iPad) mit `localStorage.gemeinsam = '1'`, einer macht den Code, der
   andere tritt bei; Stunde ändern, löschen, Tafelbild bleibt privat; Schlüssel teilen, auf dem zweiten Gerät „Stunde
   prüfen“, sperren. Danach den Schalter für den Probelauf einschalten (Frage an die Lehrkraft), dann B5
   (Lernquest für die Kolleg:innen) oder S4 (Präsentieren entflechten).
3. Nebenbei: Rundgang-Schritte für die Review-Korrekturen von S2 (`endSession(true)`, leer „behalten“ löscht,
   „Weiter“ nur auf demselben Gerät).

## Wichtig zu wissen
- Beitreten mit schon selbst angelegtem Curriculum ergibt doppelte Module (andere Ids). Wer beitritt, fängt leer an;
  die unberührte Beispielstunde fällt beim ersten Abgleich weg (nicht, wenn ihre Stunden bearbeitet wurden).
- Eine Stunde, die aus dem Curriculum verschoben wird, ist ab da privat (`forgetLeft`); der Raum behält die alte.
- Offen aus dem Review B4: Verlassen und neu Beitreten setzt den Monatszähler des geteilten Schlüssels zurück; parallele
  Bilder (Figuren, 3 zugleich) können die Grenze um ein paar Bilder überziehen. Lernquest erzeugt beim Freigeben
  Fragen von selbst, auf dem Gerät einer Kollegin also mit dem geteilten Schlüssel.
- Offen aus dem Review B3: Ein altes Tafelbild löschen ändert `updatedAt` und „geändert von“ der gemeinsamen Stunde.
- Der Demo- und Rundgang-Server ist `127.0.0.1:9` (offline): Der Rundgang legt keine echten Räume an.
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
  `.hallmark/` und `supabase/.temp/` nie committen. Kein Prettier. Begriffe in `CONTEXT.md` („Raum“ nicht in der UI).
- WebKit auf dem Mac nur bei wachem Bildschirm (`caffeinate -dui`).
- Pausiert: `claude/lernquest-lehrkraft-neu` (P2). `claude/mappe-labor` (leer) kann weg, sobald die Lehrkraft zustimmt.
