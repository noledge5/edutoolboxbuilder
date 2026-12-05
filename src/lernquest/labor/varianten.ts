// The Varianten-Labor of Lernquest (04.12.2026, like Lumit's, docs/lernquest.md „Varianten-Labor“): for single parts
// of the screen several versions lie side by side; in the lab build (npm run labor, …/labor/lernquest/ on Pages) and in
// development a panel switches them live, the choice stays on the device, „Wahl kopieren“ hands it back to Claude, and
// only the winner stays. Lernquest is a game: playful versions are welcome, „Bewegung reduzieren“ always wins.

export interface Fassung {
  id: string;
  name: string;
  text: string;
}
export interface Regler {
  /** Becomes `data-v-<id>` on <html>; read in components with useVariante('<id>', '<first option>'). */
  id: string;
  name: string;
  text?: string;
  /** The first one is always how it is today (the standard). */
  optionen: Fassung[];
}
export interface Element {
  id: string;
  name: string;
  /** Where to try it: a page next to the app (`aufgaben.html?format=paare`), or a hint in words. */
  probe?: { link?: string; text: string };
  regler: Regler[];
}

export const ELEMENTE: Element[] = [
  {
    id: 'held-seite',
    name: 'Held-Seite',
    probe: { text: 'Unten auf „Held“ tippen. Auf dem Handy ist die Seite heute über sechs Bildschirme lang.' },
    regler: [
      {
        id: 'held-aufbau',
        name: 'Aufbau',
        optionen: [
          { id: 'lang', name: 'Eine lange Seite', text: 'Wie heute: Truhen, Abzeichen, Wächter, dann Teile, Hautfarbe, Frisuren, Mund und ganz unten „Abmelden“ – untereinander.' },
          { id: 'reiter', name: 'Zwei Reiter', text: 'Unter dem Helden „Anziehen“ und „Schätze“. Alles zum Anziehen in einer Reihe Fächer (Haare, Gesicht, Hüte, Kleidung …), nichts versteckt sich rechts. „Abmelden“ steht im Menü oben.' },
          { id: 'umkleide', name: 'Umkleide', text: 'Wie „Zwei Reiter“, aber beim Anziehen bleibt der Held oben stehen – jede Wahl sieht man sofort an ihm.' },
        ],
      },
      {
        id: 'held-teile-zu',
        name: 'Noch nicht gefundene Teile',
        optionen: [
          { id: 'alle', name: 'Alle zeigen', text: 'Wie heute: jedes fehlende Teil als graue Kachel „Noch nicht gefunden“.' },
          { id: 'wenige', name: 'Drei zeigen', text: 'Erst die eigenen, dann drei graue als Vorgeschmack und „+12 Alle zeigen“.' },
          { id: 'zaehler', name: 'Nur zählen', text: 'Nur die eigenen, dazu eine Kachel „12 noch zu finden“, die in den Laden führt.' },
        ],
      },
    ],
  },
  {
    id: 'menue',
    name: 'Menü oben',
    probe: { text: 'Oben links aufs Heldenbild tippen (oder aufs Zahnrad).' },
    regler: [
      {
        id: 'menue-knopf',
        name: 'Wie man es findet',
        optionen: [
          { id: 'bild', name: 'Heldenbild', text: 'Wie heute: das Heldenbild oben links öffnet es – nichts zeigt, dass dort ein Menü ist.' },
          { id: 'zeichen', name: 'Bild mit Zahnrad', text: 'Am Heldenbild sitzt ein kleines Zahnrad.' },
          { id: 'zahnrad', name: 'Zahnrad rechts', text: 'Ein eigenes Zahnrad oben rechts; das Bild öffnet es weiter auch.' },
        ],
      },
      {
        id: 'menue-form',
        name: 'Was aufgeht',
        optionen: [
          { id: 'liste', name: 'Kleine Liste', text: 'Wie heute: Text mit zwei Häkchen und „Abmelden“ als Link unter der Leiste.' },
          { id: 'blatt', name: 'Blatt von unten', text: 'Ein Blatt mit deinem Helden und deiner Stufe, großen Schaltern für Töne und Bewegung und einem klaren Knopf „Abmelden“.' },
        ],
      },
    ],
  },
  {
    id: 'wechsel',
    name: 'Seiten wechseln',
    probe: { text: 'Unten zwischen Karte, Aufgaben, Held … wechseln; im Held den Laden öffnen und zurück.' },
    regler: [
      {
        id: 'seiten-wechsel',
        name: 'Übergang',
        text: 'Auf älteren iPads (vor iPadOS 18) wechselt die Seite immer sofort.',
        optionen: [
          { id: 'sofort', name: 'Sofort', text: 'Wie heute: die neue Seite steht sofort da.' },
          { id: 'blenden', name: 'Weich blenden', text: 'Die Seite blendet weich über und rutscht ein Stück hoch; der grüne Rahmen gleitet zum neuen Knopf.' },
          { id: 'schieben', name: 'Schieben', text: 'Die Seite schiebt sich zur Seite – nach rechts weiter, nach links zurück; der grüne Rahmen gleitet mit.' },
        ],
      },
    ],
  },
  {
    id: 'rueckmeldung',
    name: 'Nach „Prüfen“',
    probe: { link: 'aufgaben.html?format=luecke', text: 'In der Aufgaben-Werkstatt „Richtig lösen“ und „Falsch lösen“' },
    regler: [
      {
        id: 'rueckmeldung',
        name: 'Wie die Rückmeldung erscheint',
        optionen: [
          { id: 'gleiten', name: 'Gleitet hoch', text: 'Wie heute: die Leiste gleitet kurz von unten herein.' },
          { id: 'feder', name: 'Springt hoch', text: 'Die Leiste schnellt hoch und federt nach.' },
          { id: 'buehne', name: 'Große Bühne', text: 'Held oder Fuchs springen groß ins Bild, das Wort ploppt hinterher.' },
        ],
      },
      {
        id: 'richtig-funken',
        name: 'Extra bei „Richtig“',
        optionen: [
          { id: 'held', name: 'Held jubelt', text: 'Wie heute: der eigene Held jubelt in der Leiste.' },
          { id: 'sterne', name: 'Sterne fliegen', text: 'Dazu fliegen kleine Sterne aus dem Helden.' },
          { id: 'konfetti', name: 'Konfetti', text: 'Dazu ein kurzer Konfetti-Regen über die Seite.' },
        ],
      },
      {
        id: 'antworten-gleiten',
        name: 'Antworten über der Rückmeldung',
        text: 'Auf kleinen Handys deckt die Rückmeldung untere Antworten zu.',
        optionen: [
          { id: 'gleiten', name: 'Seite gleitet', text: 'Wie heute (seit 04.12.): die Seite gleitet, bis die Antworten über der Leiste stehen.' },
          { id: 'springen', name: 'Seite springt', text: 'Dasselbe ohne Gleiten, sofort.' },
          { id: 'aus', name: 'Nichts verschieben', text: 'Wie bis 03.12.: die Antworten bleiben, wo sie sind (man kann scrollen).' },
        ],
      },
    ],
  },
  {
    id: 'wochenvideo',
    name: 'Video beim Wochenziel',
    probe: { text: 'Unten in dieser Tafel „Video abspielen“ (mit dem Platzhalter oder deinem eigenen Video) – oder eine Runde spielen, wenn die Testdaten dem Wochenziel nahe sind.' },
    regler: [
      {
        id: 'wochen-video',
        name: 'Wo das Video läuft',
        optionen: [
          { id: 'vollbild', name: 'Ganz groß', text: 'Wie heute (neu seit 05.12.): über dem Ergebnis, mit „Weiter“; es schließt sich am Ende selbst.' },
          { id: 'karte', name: 'Im Ergebnis', text: 'Kleiner, oben zwischen den Belohnungen; bleibt am Ende stehen, „Nochmal ansehen“.' },
        ],
      },
      {
        id: 'video-auftritt',
        name: 'Wie es erscheint',
        optionen: [
          { id: 'plopp', name: 'Ploppt auf', text: 'Wie heute: das Bild springt mit Federn auf.' },
          { id: 'vorhang', name: 'Vorhang auf', text: 'Ein roter Vorhang geht zur Seite.' },
        ],
      },
    ],
  },
  {
    id: 'advent',
    name: 'Adventskalender',
    probe: { text: 'Auf der Karte, vom 1. bis 24. Dezember. Die Testdaten haben Lerntage am 1. und 3.; spiel eine Runde, dann geht das heutige Türchen auf.' },
    regler: [
      {
        id: 'advent-platz',
        name: 'Wo der Kalender sitzt',
        optionen: [
          { id: 'kopf', name: 'Türchen oben', text: 'Wie heute: ein kleines rotes Türchen in der oberen Leiste, immer zu sehen; es wackelt, wenn eins zum Auspacken wartet.' },
          { id: 'band', name: 'Band über der Truhe', text: 'Ein Band mit „3/24“ über der Truhe; auf dem Handy erst nach oben scrollen.' },
        ],
      },
      {
        id: 'advent-regel',
        name: 'Verpasste Türchen',
        optionen: [
          { id: 'nachholen', name: 'Nachholen', text: 'Wie heute (neu seit 04.12.): jeder Lerntag öffnet sein Türchen und dazu ein verpasstes – keiner verliert den Anschluss.' },
          { id: 'streng', name: 'Nur am Tag', text: 'Ein Türchen geht nur an seinem Tag auf; verpasste bleiben zu.' },
        ],
      },
      {
        id: 'advent-tueren',
        name: 'Türchen im Fenster',
        optionen: [
          { id: 'gemischt', name: 'Durcheinander', text: 'Wie heute: wie bei einem echten Kalender, man sucht die Zahl.' },
          { id: 'reihe', name: '1 bis 24', text: 'Der Reihe nach – das heutige findet man sofort.' },
        ],
      },
      {
        id: 'advent-band',
        name: 'Farbe des Bands',
        text: 'Nur bei „Band über der Truhe“.',
        optionen: [
          { id: 'nacht', name: 'Winternacht', text: 'Wie heute: dunkelblau mit Goldstern, wie der Nachthimmel.' },
          { id: 'rot', name: 'Weihnachtsrot', text: 'Rot mit Goldstern, wie Geschenkpapier.' },
          { id: 'gold', name: 'Gold', text: 'Golden mit dunkler Schrift, leuchtet am meisten.' },
        ],
      },
    ],
  },
];

export const REGLER: Regler[] = ELEMENTE.flatMap((e) => e.regler);

/** Only the deviations from today: regler id → option id. */
export type Wahl = Record<string, string>;

export const WAHL_SCHLUESSEL = 'lernquest:varianten';
/** Shows the lab panel in automated browsers too (it stays away from tests otherwise). */
export const LABOR_ZEIGEN = 'lernquest:labor';

/** A choice as stored, cleaned: unknown regler and options and the standard itself are left out. */
export function bereinigt(x: unknown): Wahl {
  const out: Wahl = {};
  if (!x || typeof x !== 'object') return out;
  for (const r of REGLER) {
    const v = (x as Record<string, unknown>)[r.id];
    if (typeof v === 'string' && v !== r.optionen[0].id && r.optionen.some((o) => o.id === v)) out[r.id] = v;
  }
  return out;
}

export function ladeWahl(): Wahl {
  try {
    return bereinigt(JSON.parse(localStorage.getItem(WAHL_SCHLUESSEL) ?? '{}'));
  } catch {
    return {};
  }
}

/** Puts the choice on <html> (data-v-<regler>) and tells the components (event „lq-varianten“). */
export function wendeAn(wahl: Wahl) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  for (const r of REGLER) {
    if (wahl[r.id]) html.setAttribute(`data-v-${r.id}`, wahl[r.id]);
    else html.removeAttribute(`data-v-${r.id}`);
  }
  window.dispatchEvent(new Event('lq-varianten'));
}

export function speichereWahl(wahl: Wahl) {
  const w = bereinigt(wahl);
  try {
    localStorage.setItem(WAHL_SCHLUESSEL, JSON.stringify(w));
  } catch {
    // private mode: the choice lives until the page is closed
  }
  wendeAn(w);
}

/** The choice as text for the chat: names for people, ids for Claude. */
export function wahlText(wahl: Wahl, tag = new Date().toLocaleDateString('de-DE')): string {
  const zeilen = REGLER.filter((r) => wahl[r.id]).map((r) => {
    const o = r.optionen.find((x) => x.id === wahl[r.id])!;
    return `- ${r.name}: ${o.name} (${r.id}=${o.id})`;
  });
  return [`Lernquest-Varianten (Labor, ${tag}):`, ...(zeilen.length ? zeilen : ['- nichts geändert']), 'Alles andere wie heute.'].join('\n');
}
