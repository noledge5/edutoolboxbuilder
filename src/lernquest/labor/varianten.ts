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
    id: 'antworten',
    name: 'Antworten antippen',
    probe: { link: 'aufgaben.html?format=waehlen', text: 'In der Aufgaben-Werkstatt antippen' },
    regler: [
      {
        id: 'antwort-druck',
        name: 'Gefühl beim Antippen',
        optionen: [
          { id: 'einsinken', name: 'Einsinken', text: 'Wie heute: der Knopf sinkt ein, die Wahl wird grün umrandet.' },
          { id: 'huepfen', name: 'Hüpfen', text: 'Der Knopf gibt nach und hüpft mit Federn hoch, wenn er gewählt ist; Kacheln springen in die Lücke.' },
          { id: 'quetschen', name: 'Quetschen', text: 'Gummi-Gefühl: der Knopf wird breit und flach gedrückt und schnellt zurück.' },
        ],
      },
      {
        id: 'paare-haken',
        name: 'Haken bei „Paare finden“',
        text: 'Wo der Haken auf einem gefundenen Paar sitzt.',
        optionen: [
          { id: 'ecke', name: 'Sticker auf der Ecke', text: 'Wie heute (seit 04.12.): halb außerhalb des Knopfs, verdeckt keine Wörter.' },
          { id: 'im-knopf', name: 'Im Knopf', text: 'Wie bis 03.12.: oben rechts im Knopf, kann lange Wörter verdecken.' },
          { id: 'farbe', name: 'Nur Farbe', text: 'Kein Haken, das Paar wird nur grün.' },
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
