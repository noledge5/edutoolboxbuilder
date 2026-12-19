# Handoff – 19.12.2026 (Labor-Zoom live, Lehrkraft prüft erneut)

## Ziel
Ab Februar 2027 planen drei Lehrkräfte Englisch 5 gemeinsam (`docs/plan-gemeinsam-2027.md`). Daneben „GoodNotes im
Baukasten“, Reihenfolge S0–S10 in `docs/plan-unterricht.md`.

## Stand
- Live: B3 Abgleich je Raum (#206), Link „Labor: Unterricht“ unter „Werkzeuge“ (#207), B4 KI-Schlüssel im
  gemeinsamen Curriculum plus Service Worker holt Seiten mit `no-cache` (#208). Schalter für „Gemeinsam planen“ in der
  Live-App weiter aus (`localStorage.gemeinsam = '1'`); Einschalten erst nach Zusage der Lehrkraft.
- Live seit 19.12.: Labor-Zoom (#209): Handballen-Grenze 120 px, Daumen bis 200 px zoomt mit (`schiedsrichter.ts`),
  Stift-Tipp auf Aufgabennummer holt heran (`Flaeche.tsx`), Bericht zählt übergangene Berührungen und Zoom-Gesten.
  Lehrkraft-Bericht vom 18.12. steht in `docs/plan-unterricht.md`.
- Tests: vitest 1299 grün, Typecheck grün, CI grün; Labor-Prüfung Chromium + WebKit ohne Befund (WebKit-Abbruch
  bei `.ul-wahl` vom 18.12. war ein Wackler, trat nicht wieder auf).

## Nächste Schritte (je einer pro Session)
1. Lehrkraft prüft Zoomen und Heranholen erneut im Labor (Bitte am 19.12. gestellt). Bericht abwarten; passt es,
   S1 Etappe 2 (Tippen, Scribble, Hardware-Tastatur, Prüfpunkte 5–8), sonst nachbessern.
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