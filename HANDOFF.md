# Handoff – 06.12.2026 (Lernquest ruht, Paket 1 live; weiter mit dem Arbeitsblatt-Baukasten)

> **Lernquest ruht auf Wunsch der Lehrkraft (06.12.2026).** Nächste Arbeit: der Arbeitsblatt-Baukasten (testen,
> Fehler beheben, Prompts und KI-Anbindung verbessern, neues Aussehen per /hallmark).

## Ziel
Lernquest Duolingo-ähnlich ausbauen (Studie: `docs/lernquest-duolingo.md`, Pakete 1–4 von der Lehrkraft freigegeben).

## Stand
- Alles gemergt und live (Pages-Deploy grün): #162 Paket 1 Lehrerseite, #163 Extra-Pakete aus eigenem Material,
  #164/#165 höchstens 3 Runden je Station mit Ring ums Symbol, #166/#167 Paket 1 Kinderseite (Labor-Wahl 06.12.:
  „Ich kann …“ als Belohnung, Du gegen dich mit „Neuer Rekord“, Wochenziel zusagen, Lob fürs Üben, Hüte für den Fuchs).
- Server: Migration `20261213_lernquest_drei_runden.sql` am 06.12. live eingespielt („spiel ein“), geprüft.
- Tests grün: 992 (main, 06.12.), Typecheck, Build, Labor-Build, `npm run aufgaben`, `npm run rundgang`.

## Nächste Schritte Lernquest (je einer pro Session, neuer Branch von `main`)
1. **Paket 2 „die Runde lehrt besser“:** Altes in Runden mischen (Server nimmt bis 20 Aufgaben je Runde und rechnet in
   Prozent; noch prüfen, ob `lq_runde_melden` Leitner-Stände anderer Stationen speichert), Erklärung je falscher
   Antwort, „Frage melden“ (braucht neue Tabelle + RPC: Umfang vorher nennen, „spiel ein“ abwarten), Tagesaufgaben geordnet.
2. Pakete 3–4 (Studie), danach Plan Schritt 5 (Lehrerseiten mit Base UI/shadcn aus ~/lumit-ui, Lumit nicht ändern).
3. Älter offen: Vorlesen mit Google auf iPad/Handy prüfen; Mathe Brüche/Einheiten/Zahlenstrahl; Einschmelzen; Haus und
   Profil anderer besuchen; Anbauten aus Truhen; Clips der Lehrkraft fürs Wochenziel; Rückmeldung zur MiniMax-Seite.

## Wichtig zu wissen
- **Jede sichtbare Änderung der Kinder-App** kommt als Regler ins Varianten-Labor (`src/lernquest/labor/varianten.ts`,
  erste Option „Wie heute …“, `useVariante('<id>', '<erste>')`), die Lehrkraft wählt und schickt die Wahl als Text.
  Entschieden: gewählte Option zuerst mit „Wie heute (seit TT.MM.)“, `entschieden: 'TT.MM.JJJJ'`, Standard in
  `useVariante` anpassen. Labor: https://noledge5.github.io/edutoolboxbuilder/labor/lernquest/ („Testdaten neu“).
  Fehlerbehebungen direkt.
- Spieltest: `npm run spieltest` (Port 4174), `scripts/spieltest-daten.js` im Browser ausführen und neu laden;
  `scripts/spieltest-helfer.js` (`T.solve(true|false)`) spielt jede Übung; Labor-Regler per `data-v-<id>` am
  `<html>` plus Event `lq-varianten` (erst nach dem Laden setzen).
- Runden: `rundenZahl` 0/1/3, bis 10 Aufgaben je Runde, `WDH_RUNDE` 8; Server spiegelt das (`lq_runden`, `lq_stufen`).
- Paket 1 Kinderseite: `selbst.ts` (Logik), `app/Selbst.tsx`, Gerätespeicher in `app/speicher.ts`; Lernziele kommen als
  `Paket.kann` erst beim nächsten Freigeben in alte Pakete.
- Supabase (Projekt `txafdkaeotgekoxzgcxd`): Lesen `npx supabase db query --remote=… --read-only`; Schreiben nur nach
  ausdrücklichem „spiel ein“, erst Probelauf mit Rollback, danach per Abfrage prüfen. Migrationen stehen nicht in
  schema_migrations. `lq_runden`/`lq_stufen` ohne Ausführrecht für anon/authenticated.
- Figuren-Werkstatt: https://claude.ai/artifact/1GB4Cpk8e3yZRSPLkLXEok (Rückmeldungen per ArtifactData, Sammlung `pruefung`).
- Aufräumen nur nach Rückfrage: Worktrees `.claude/worktrees/agent-aa0df81c8ed565619` (claude/lehrkraft-paket1) und
  `agent-acb711a6bb2e7ca45` (claude/extra-material), beide gemergt; alte gemergte Branches (Liste in der vorigen HANDOFF).
