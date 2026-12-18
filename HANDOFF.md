# Handoff – 18.12.2026 (Präsentieren-Funde und S2 Mitschrift live)

## Ziel
Ab Februar 2027 planen drei Lehrkräfte Englisch 5 gemeinsam (`docs/plan-gemeinsam-2027.md`). Daneben „GoodNotes im
Baukasten“, Reihenfolge S0–S10 in `docs/plan-unterricht.md`.

## Stand
- Live: drei Funde aus dem Präsentieren-Rundgang behoben, jetzt echte Prüfungen (#204, gemergt 17.12.).
- Live: S2 Mitschrift privat (#205, gemergt 18.12.).
  Modell `src/library/mitschrift.ts`, Speicher `mitschrift:`, Abgleich `u:`, Sicherung, Bilderlisten, Waisen;
  Präsentieren sichert laufend (400 ms, sofort bei visibilitychange/pagehide), „Mitschrift behalten?“, „Weiter, wo du
  warst?“, Liste „Mitschriften“; alte `lesson.boards` nur noch zeigen, drucken, löschen.
- Tests auf main: vitest 1277 grün, Typecheck, Build, CI grün; Rundgang (Chromium + WebKit) ohne Fund.

## Nächste Schritte (je einer pro Session)
1. Bericht der Lehrkraft aus dem iPad-Labor abwarten (…/labor/unterricht/), danach S1 Etappe 2 (Tippen, Scribble,
   Hardware-Tastatur, Prüfpunkte 5–8).
2. S3 Gemeinsam planen B3 (Abgleich je Raum): Privat-Liste bekommt `u:` (Mitschrift) dazu; Test „Stunde mit Tafelbild
   geht ohne Tafelbild in den Raum“ (alte `lesson.boards` beim Senden in den Raum weglassen!).

3. Nebenbei: Rundgang-Schritte für die Review-Korrekturen von S2 (Laden einer anderen Mitschrift beginnt eine neue,
   `endSession(true)` in `SlidesView.tsx`; leer „behalten“ löscht; „Weiter“ nur auf demselben Gerät, `thisDevice()`).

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
