# Handoff – 18.12.2026 (B3 und B4 live, Labor-Bericht da, Zoom-Korrektur auf Branch)

## Ziel
Ab Februar 2027 planen drei Lehrkräfte Englisch 5 gemeinsam (`docs/plan-gemeinsam-2027.md`). Daneben „GoodNotes im
Baukasten“, Reihenfolge S0–S10 in `docs/plan-unterricht.md`.

## Stand
- Live: B3 Abgleich je Raum (#206), Link „Labor: Unterricht“ unter „Werkzeuge“ (#207), B4 KI-Schlüssel im
  gemeinsamen Curriculum plus Service Worker holt Seiten mit `no-cache` (#208). Schalter für „Gemeinsam planen“ in der
  Live-App weiter aus (`localStorage.gemeinsam = '1'`); Einschalten erst nach Zusage der Lehrkraft.
- Bericht der Lehrkraft aus dem Labor ist da (18.12., steht in `docs/plan-unterricht.md` auf dem Branch unten).
  Nein: Zoomen mit zwei Fingern, Aufgabe heranholen; Kamera-Punkt war missverstanden.
- Auf Branch `claude/labor-zoom` (f0e9ed3, gepusht, **nicht gemergt, kein PR**): Handballen-Grenze 80 → 120 px, Daumen
  bis 200 px zoomt als zweiter Finger oder kurz vor dem Finger mit (`schiedsrichter.ts`); Stift-Tipp auf Aufgabennummer
  holt heran (`Flaeche.tsx`, `wartet: !!nummer`); Bericht zählt übergangene Berührungen und Zoom-Gesten; Prüfliste
  klarer; `scripts/labor-unterricht-pruefen.mjs` mit echten Größen (63/160 px) und Stift-Tipp.
- Tests: vitest auf dem Branch 1293 grün, Typecheck grün. Labor-Prüfung: Chromium ohne Befund, WebKit brach beim
  Warten auf `.ul-wahl` ab (Zeile 319; noch nicht untersucht, evtl. Wackler).

## Nächste Schritte (je einer pro Session)
1. `claude/labor-zoom` fertig machen: WebKit-Abbruch klären (`BK`-frei: `node scripts/labor-unterricht-pruefen.mjs <ordner>`
   nach `npm run build:labor`, `caffeinate -dui`), PR, mergen; Lehrkraft bitten, Zoomen und Heranholen erneut zu prüfen
   („zoomen funkt noch nicht sauber“). Danach S1 Etappe 2.
2. Wünsche der Lehrkraft für die Leiste (18.12.), im Labor zum Ausprobieren: Glättung einstellbar, ganze Farbpalette,
   Stift halten macht Linie gerade, Kreis rund, Rechteck rechteckig; Textfelder (S7); Bilder einfügen/Foto, Formen (S9);
   Abdeckband zum Verdecken, Antippen nimmt es weg. Reihenfolge mit der Lehrkraft klären.
3. B3/B4 mit zwei Geräten echt ausprobieren, dann Schalter für den Probelauf (Frage an die Lehrkraft); danach B5.

## Wichtig zu wissen
- Labor live: https://noledge5.github.io/edutoolboxbuilder/labor/unterricht/
- Offen aus Reviews: Tafelbild löschen markiert die gemeinsame Stunde als geändert (B3); Verlassen und neu Beitreten
  setzt den Monatszähler des geteilten Schlüssels zurück, parallele Bilder überziehen die Grenze knapp (B4).
- Beitreten mit schon selbst angelegtem Curriculum ergibt doppelte Module. Verschobene Stunde ist privat (`forgetLeft`).
- Demo- und Rundgang-Server ist offline (`127.0.0.1:9`): keine echten Räume. Baukasten-Rundgang in WebKit hängt
  gelegentlich (dann `BK_ENGINE=webkit` neu).
- PRs und Merges darf Claude selbst machen (Freigabe 06.12.). Supabase schreiben nur nach „spiel ein“.
  `.hallmark/` und `supabase/.temp/` nie committen. Kein Prettier.
- Worktrees `.claude/worktrees/labor-link` und `labor-zoom` haben einen Symlink `node_modules` (nicht committen).
