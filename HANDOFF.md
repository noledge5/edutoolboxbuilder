# Handoff – 18.12.2026 (Präsentieren-Funde live, S2 Mitschrift fertig auf Branch, noch nicht gemergt)

## Ziel
Ab Februar 2027 planen drei Lehrkräfte Englisch 5 gemeinsam (`docs/plan-gemeinsam-2027.md`). Daneben „GoodNotes im
Baukasten“, Reihenfolge S0–S10 in `docs/plan-unterricht.md`.

## Stand
- Live: drei Funde aus dem Präsentieren-Rundgang behoben, jetzt echte Prüfungen (#204, gemergt 17.12.).
- Erledigt, **nicht gemergt**: S2 Mitschrift privat (Branch `claude/mitschrift-privat`, f90f37b, kein PR).
  Modell `src/library/mitschrift.ts`, Speicher `mitschrift:`, Abgleich `u:`, Sicherung, Bilderlisten, Waisen;
  Präsentieren sichert laufend (400 ms, sofort bei visibilitychange/pagehide), „Mitschrift behalten?“, „Weiter, wo du
  warst?“, Liste „Mitschriften“; alte `lesson.boards` nur noch zeigen, drucken, löschen.
- Tests: vitest 1277 grün, Typecheck, Build grün. Rundgang auf dem Stand vor den letzten Review-Korrekturen zweimal
  ohne Fund (ein Lauf unter Last mit WebKit-Klick-Zeitüberschreitungen, nicht im neuen Code).

## Nächste Schritte (je einer pro Session)
1. S2 abschließen: `npm run rundgang:baukasten` auf f90f37b (Bildschirm wach, nichts nebenher), dann PR und Merge.
   Nach den Review-Korrekturen ungeprüft: Laden einer anderen Mitschrift aus der Stiftleiste beendet die laufende und
   beginnt eine neue (`endSession(true)` in `SlidesView.tsx`); leer „behalten“ löscht; „Weiter“ nur auf demselben
   Gerät (`thisDevice()`, localStorage `baukasten:geraet`). Am besten je einen Rundgang-Schritt dazu.
2. Bericht der Lehrkraft aus dem iPad-Labor abwarten (…/labor/unterricht/), danach S1 Etappe 2 (Tippen, Scribble,
   Hardware-Tastatur, Prüfpunkte 5–8).
3. S3 Gemeinsam planen B3 (Abgleich je Raum): Privat-Liste bekommt `u:` (Mitschrift) dazu; Test „Stunde mit Tafelbild
   geht ohne Tafelbild in den Raum“ (alte `lesson.boards` beim Senden in den Raum weglassen!).

## Wichtig zu wissen
- S2-Kriterium „Abgleich gegen einen Test-Server“ ist nur mit einem nachgestellten Server (Map) in
  `src/library/mitschrift.test.ts` geprüft, nicht gegen eine echte Supabase.
- Mitschrift-Format `v: 1`; `readMitschrift` lässt neuere Versionen weg, `replaceWhole` würde sie dann löschen.
- Eine Mitschrift zeigt die Folien aus ihrem Schnappschuss (`snapshot.slides`), nicht die heutigen.
- Rundgang: WebKit auf dem Mac nur bei wachem Bildschirm (`caffeinate -dui`), ohne andere Last; Figurenrunde und
  Materialpool wackeln gelegentlich.
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
  `.hallmark/` und `supabase/.temp/` nie committen. Kein Prettier. Begriffe in `CONTEXT.md` (neu: Mitschrift, Tafel).
- Pausiert: `claude/lernquest-lehrkraft-neu` (P2). `claude/mappe-labor` (leer) kann weg, sobald die Lehrkraft zustimmt.
