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
    id: 'feinschliff',
    name: 'Feinschliff',
    probe: { text: 'Titel: Runde („Station 1 · …“), Karte („Englisch · Region 1“), Truhe, Ergebnis. Karten: Held → Schätze. Texte: Wiederholen, Laden, Held → Schätze.' },
    regler: [
      {
        id: 'kleine-titel',
        name: 'Kleine Überschriften',
        optionen: [
          { id: 'gross', name: 'GROSS gesperrt', text: 'Wie heute: „STATION 1 · AT SCHOOL“, „ERFAHRUNG“, „DEINE TRUHE“ in Großbuchstaben mit Abstand.' },
          { id: 'normal', name: 'Normal geschrieben', text: '„Station 1 · At school“, „Erfahrung“ – liest sich leichter, besonders für Leseanfänger.' },
        ],
      },
      {
        id: 'karten-buendig',
        name: 'Karten bei den Schätzen',
        optionen: [
          { id: 'heute', name: 'Wie gewachsen', text: 'Wie heute: der Text der Truhen-Karte steht weiter rechts als der der Klassenpunkte, „Öffnen“ ist so schmal wie das Symbol.' },
          { id: 'buendig', name: 'Bündig', text: 'Symbol, Text und Knöpfe aller Karten an denselben Linien; „Öffnen“ und „Laden“ gleich breit.' },
        ],
      },
      {
        id: 'texte',
        name: 'Erklärtexte',
        optionen: [
          { id: 'lang', name: 'Ausführlich', text: 'Wie heute: z. B. „2 Aufgaben sind heute dran: Was du schon kannst, kommt seltener, was noch schwer ist, öfter.“' },
          { id: 'kurz', name: 'Kurz', text: 'Ein Satz statt drei: „2 Aufgaben sind heute dran.“ – bei Wiederholen, Training, Laden und Truhen.' },
        ],
      },
    ],
  },
  {
    id: 'held-schaetze',
    name: 'Held: Reiter „Schätze“',
    probe: { text: 'Held → zwischen „Anziehen“ und „Schätze“ hin und her tippen (am besten auch auf dem iPad).' },
    regler: [
      {
        id: 'schaetze-held',
        name: 'Der Held bei den Schätzen',
        optionen: [
          { id: 'gross', name: 'Groß mit Titel', text: 'Wie heute: der Titel „Dein Held“ kommt dazu und der Held wird groß – beim Umschalten springt die Seite, die Truhe rutscht nach unten.' },
          { id: 'gleich', name: 'Wie beim Anziehen', text: 'Der Held bleibt klein oben stehen wie beim Anziehen; nur darunter wechselt der Inhalt, Truhe und Klassenpunkte stehen gleich da.' },
        ],
      },
    ],
  },
  {
    id: 'laden',
    name: 'Laden, Gutscheine, Station',
    probe: { text: 'Held → bei „Kleidung“ die Kachel „noch zu finden“ (oder Schätze → „Laden“). Denselben Kopf haben „Gutscheine“ und die Seite einer Station (auf der Karte eine Station antippen).' },
    regler: [
      {
        id: 'laden-zurueck',
        name: 'Der Weg zurück',
        optionen: [
          { id: 'link', name: 'Textlink', text: 'Wie heute: „← Zum Helden“ oder „← Zur Karte“ als grüner Link über dem Titel.' },
          { id: 'knopf', name: 'Runder Knopf', text: 'Ein runder Pfeil-Knopf links neben dem Titel, beide in einer Zeile.' },
          { id: 'leiste', name: 'Bleibt oben', text: 'Knopf, Titel und Bereiche bleiben beim Scrollen oben stehen.' },
        ],
      },
      {
        id: 'laden-faecher',
        name: 'Bereiche im Laden',
        optionen: [
          { id: 'reihe', name: 'Eine Reihe', text: 'Wie heute: eine Reihe zum Wischen; auf dem Handy sind Werkzeug, Begleiter, Hintergrund und Frisur rechts verdeckt.' },
          { id: 'umbrechen', name: 'Alle sichtbar', text: 'Alle Bereiche in zwei Zeilen, mit Reihenfolge und Namen wie in der Umkleide (Haare, Augen, Hüte …).' },
        ],
      },
    ],
  },
  {
    id: 'klasse',
    name: 'Klassen-Seite',
    probe: { text: 'Reiter „Klasse“ (im Labor mit einer ausgedachten Klasse 5b und ihrem Dorf).' },
    regler: [
      {
        id: 'klasse-aufbau',
        name: 'Aufbau',
        optionen: [
          { id: 'lang', name: 'Eine lange Seite', text: 'Wie heute: Lerntage, Klassen-Aufgabe, Dorf – die Helden der Klasse ganz unten.' },
          { id: 'koepfe', name: 'Helden oben', text: 'Die Klasse als kleine Köpfe gleich unter den Lerntagen, dann Aufgabe und Dorf.' },
          { id: 'reiter', name: 'Zwei Reiter', text: 'Lerntage und Aufgabe oben, darunter „Dorf | Helden“ zum Umschalten.' },
        ],
      },
    ],
  },
  {
    id: 'truhe',
    name: 'Nächste Truhe',
    probe: { text: 'Karte und Aufgaben → Heute.' },
    regler: [
      {
        id: 'truhe-platz',
        name: 'Wo die Karte steht',
        optionen: [
          { id: 'beide', name: 'Karte und Aufgaben', text: 'Wie heute: oben auf der Karte und unter den Tagesaufgaben – zweimal dasselbe.' },
          { id: 'aufgaben', name: 'Nur bei Aufgaben', text: 'Unter den Tagesaufgaben; auf der Karte nur, wenn eine Truhe zum Öffnen wartet.' },
          { id: 'karte', name: 'Nur auf der Karte', text: 'Oben auf der Karte; „Heute“ zeigt nur die Tagesaufgaben.' },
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
