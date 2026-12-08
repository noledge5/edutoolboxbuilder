# ADR 0002: Gemeinsames Curriculum ohne Konten

*ADR = Architecture Decision Record: eine kurze Notiz, die eine Entscheidung und ihren Grund festhält.*

- **Datum:** 08.12.2026
- **Status:** angenommen (Lehrkraft: teilen, alle drei bearbeiten, Meine Fassung, ihr Schlüssel für alle);
  die technische Umsetzung ist vorgeschlagen und wird mit Schritt B des Plans geprüft
- **Plan:** [docs/plan-gemeinsam-2027.md](../plan-gemeinsam-2027.md), Begriffe in [CONTEXT.md](../../CONTEXT.md)

Bisher gab es nur eine Lehrkraft, kein Konto und einen Abgleich, der über den Kopplungscode alles oder nichts teilt.
Ab dem Halbjahr (Februar 2027) planen drei Lehrkräfte Englisch 5 gemeinsam. Wir entscheiden: Jedes **gemeinsame
Curriculum** (Fach + Stufe) ist ein eigener, Ende-zu-Ende-verschlüsselter Abgleich-Raum, dem man mit einem
Einladungscode (oder QR) beitritt, ohne Konto. Alle Mitglieder bearbeiten gleichberechtigt; je Modul und Stunde
gewinnt die neueste Änderung, die andere bleibt als frühere Fassung, und jede Änderung trägt den Namen, den die
Lehrkraft auf ihrem Gerät eingetragen hat. Privat (nur im eigenen Raum) bleiben **Meine Fassung**, **Nachbereitung**,
Klassenprofile, digitale Aufträge mit ihren Schlüsseln und die Lernquest-Klassen. Der KI-Schlüssel der Lehrkraft reist
auf ihren Wunsch verschlüsselt im gemeinsamen Curriculum mit (Empfehlung: ein eigener Schlüssel nur dafür, mit eigener
Ausgabengrenze, damit sie ihn sperren kann, ohne den eigenen zu verlieren).

## Considered Options

- **Echte Konten (Supabase Auth):** sauberer beim Entfernen einzelner Personen, aber Anmeldung auf Schul-iPads,
  Passwörter, mehr Datenschutz-Aufwand und bis Februar nicht sicher fertig. Zurückgestellt, nicht verworfen.
- **Dateien austauschen (Stundenpaket):** gibt es schon, aber jede Kopie bekommt neue Ids und läuft auseinander;
  Lernquest-Stationen hängen an den Ids.
- **Eine pflegt, die anderen lesen:** einfacher, von der Lehrkraft abgelehnt; alle drei sollen bearbeiten.

## Consequences

- Wer den Code hat, sieht und ändert alles im gemeinsamen Curriculum. Jemanden entfernen heißt: neuer Code, neuer
  Schlüssel für den Raum, und den KI-Schlüssel sperren.
- „Neueste gewinnt“ kann gleichzeitige Arbeit an derselben Stunde überschreiben; die frühere Fassung fängt das auf.
- Die Ids von Modulen und Stunden bleiben in allen Räumen gleich, sonst brechen Lernquest-Stationen.
