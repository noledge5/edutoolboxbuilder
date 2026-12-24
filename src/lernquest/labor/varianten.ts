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
  /** The teacher kept today's version on this day („Alles andere wie heute“): hidden in the panel and without effect, so
   *  the lab shows only what is new (his wish, 05.12.2026). Winners are built in and their switch deleted as before. */
  entschieden?: string;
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
    id: 'laden',
    name: 'Laden',
    probe: { text: 'Held → bei „Kleidung“ die Kachel „noch zu finden“ (oder Schätze → „Laden“).' },
    regler: [
      {
        id: 'laden-faecher',
        entschieden: '05.12.2026',
        name: 'Bereiche im Laden',
        optionen: [
          { id: 'reihe', name: 'Eine Reihe', text: 'Wie heute: eine Reihe zum Wischen; auf dem Handy sind Werkzeug, Begleiter, Hintergrund und Frisur rechts verdeckt.' },
          { id: 'umbrechen', name: 'Alle sichtbar', text: 'Alle Bereiche in zwei Zeilen, mit Reihenfolge und Namen wie in der Umkleide (Haare, Augen, Hüte …).' },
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
        entschieden: '05.12.2026',
        name: 'Wie die Rückmeldung erscheint',
        optionen: [
          { id: 'gleiten', name: 'Gleitet hoch', text: 'Wie heute: die Leiste gleitet kurz von unten herein.' },
          { id: 'feder', name: 'Springt hoch', text: 'Die Leiste schnellt hoch und federt nach.' },
          { id: 'buehne', name: 'Große Bühne', text: 'Held oder Fuchs springen groß ins Bild, das Wort ploppt hinterher.' },
        ],
      },
      {
        id: 'richtig-funken',
        entschieden: '05.12.2026',
        name: 'Extra bei „Richtig“',
        optionen: [
          { id: 'held', name: 'Held jubelt', text: 'Wie heute: der eigene Held jubelt in der Leiste.' },
          { id: 'sterne', name: 'Sterne fliegen', text: 'Dazu fliegen kleine Sterne aus dem Helden.' },
          { id: 'konfetti', name: 'Konfetti', text: 'Dazu ein kurzer Konfetti-Regen über die Seite.' },
        ],
      },
      {
        id: 'antworten-gleiten',
        entschieden: '05.12.2026',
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
        entschieden: '05.12.2026',
        name: 'Wo das Video läuft',
        optionen: [
          { id: 'vollbild', name: 'Ganz groß', text: 'Wie heute (neu seit 05.12.): über dem Ergebnis, mit „Weiter“; es schließt sich am Ende selbst.' },
          { id: 'karte', name: 'Im Ergebnis', text: 'Kleiner, oben zwischen den Belohnungen; bleibt am Ende stehen, „Nochmal ansehen“.' },
        ],
      },
      {
        id: 'video-auftritt',
        entschieden: '05.12.2026',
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
    probe: { text: 'Das Türchen oben in der Leiste der Karte, vom 1. bis 24. Dezember. Die Testdaten haben Lerntage am 1. und 3.; spiel eine Runde, dann geht das heutige Türchen auf.' },
    regler: [
      {
        id: 'advent-regel',
        entschieden: '05.12.2026',
        name: 'Verpasste Türchen',
        optionen: [
          { id: 'nachholen', name: 'Nachholen', text: 'Wie heute (neu seit 04.12.): jeder Lerntag öffnet sein Türchen und dazu ein verpasstes – keiner verliert den Anschluss.' },
          { id: 'streng', name: 'Nur am Tag', text: 'Ein Türchen geht nur an seinem Tag auf; verpasste bleiben zu.' },
        ],
      },
      {
        id: 'advent-tueren',
        entschieden: '05.12.2026',
        name: 'Türchen im Fenster',
        optionen: [
          { id: 'gemischt', name: 'Durcheinander', text: 'Wie heute: wie bei einem echten Kalender, man sucht die Zahl.' },
          { id: 'reihe', name: '1 bis 24', text: 'Der Reihe nach – das heutige findet man sofort.' },
        ],
      },
    ],
  },
  {
    id: 'paket1',
    name: 'Paket 1: Du gegen dich',
    probe: {
      text: 'Erst „Testdaten neu“. Dann die Karte (Geographie, Region „Unser Planet Erde“), Aufgaben → Woche, und eine Runde „Himmelsrichtungen“ spielen: Rückmeldung, Ergebnis, Wochenziel. Die Testdaten haben zwei Lerntage diese Woche, so erreicht eine Runde das Wochenziel.',
    },
    regler: [
      {
        id: 'fuchs-saetze',
        entschieden: '06.12.2026',
        name: 'Was der Fuchs sagt',
        optionen: [
          { id: 'wachstum', name: 'Lob fürs Üben', text: 'Wie heute (seit 06.12.): Abwechselnde Sätze nach jeder Antwort und nach der Runde ein Satz vom Fuchs, der das Üben lobt. Kein Satz zweimal in 14 Tagen.' },
          { id: 'wie-heute', name: 'Wie bis 05.12.', text: 'Wie bis 05.12.: „Richtig!“ und „Nicht ganz.“, nach der Runde kein Satz vom Fuchs.' },
        ],
      },
      {
        id: 'wochen-meilenstein',
        entschieden: '06.12.2026',
        name: 'Meilensteine beim Wochenziel',
        optionen: [
          { id: 'hut', name: 'Hüte für den Fuchs', text: 'Wie heute (seit 06.12.): Beim 1., 5., 10. und 25. Wochenziel bekommt der Fuchs einen Hut, den er ab dann überall trägt. Unter Aufgaben → Woche die Reihe der Hüte.' },
          { id: 'aus', name: 'Aus', text: 'Wie bis 05.12.: Jedes Wochenziel ist gleich.' },
        ],
      },
    ],
  },
];

export const REGLER: Regler[] = ELEMENTE.flatMap((e) => e.regler);
/** The switches still to try: the panel shows only these, and only these change the app. */
export const OFFEN: Regler[] = REGLER.filter((r) => !r.entschieden);

/** Only the deviations from today: regler id → option id. */
export type Wahl = Record<string, string>;

export const WAHL_SCHLUESSEL = 'lernquest:varianten';
/** Shows the lab panel in automated browsers too (it stays away from tests otherwise). */
export const LABOR_ZEIGEN = 'lernquest:labor';

/** A choice as stored, cleaned: unknown regler and options and the standard itself are left out. */
export function bereinigt(x: unknown, regler: Regler[] = OFFEN): Wahl {
  const out: Wahl = {};
  if (!x || typeof x !== 'object') return out;
  for (const r of regler) {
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
  // all of them, so a decided switch also loses a value stored before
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
export function wahlText(wahl: Wahl, tag = new Date().toLocaleDateString('de-DE'), regler: Regler[] = OFFEN): string {
  const zeilen = regler.filter((r) => wahl[r.id]).map((r) => {
    const o = r.optionen.find((x) => x.id === wahl[r.id])!;
    return `- ${r.name}: ${o.name} (${r.id}=${o.id})`;
  });
  return [`Lernquest-Varianten (Labor, ${tag}):`, ...(zeilen.length ? zeilen : ['- nichts geändert']), 'Alles andere wie heute.'].join('\n');
}
