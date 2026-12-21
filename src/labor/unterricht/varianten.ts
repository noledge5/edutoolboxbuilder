// Labor Unterricht: the choices the teacher switches live (his way of working: variants side by side, his choice
// decides). Like the Lernquest lab (src/lernquest/labor/varianten.ts): the choice is `data-v-<regler>` on <html>, kept
// on this device, read in components with useVariante. Both options are new, so there is no "heute"; the first is the
// default.

export interface Fassung {
  id: string;
  name: string;
  text: string;
}
export interface Regler {
  id: string;
  name: string;
  optionen: Fassung[];
  /**
   * Decided by the teacher (date): no longer offered in the lab's panel, so only new points are up for discussion.
   * A choice kept on the device stays, and the report still names it.
   */
  entschieden?: string;
}

export const REGLER: Regler[] = [
  {
    id: 'anordnung',
    entschieden: '18.12.2026',
    name: 'Anordnung',
    optionen: [
      { id: 'reihe', name: 'Reihe', text: 'Alle Seiten untereinander zum Scrollen, Miniaturen am Rand auf Abruf. Wie GoodNotes.' },
      { id: 'buehne', name: 'Bühne', text: 'Eine Seite nach der anderen mit Weiter und Zurück, Übersicht auf Abruf. Wie Präsentieren.' },
    ],
  },
  {
    id: 'leiste',
    entschieden: '18.12.2026',
    name: 'Leiste',
    optionen: [
      { id: 'schwebend', name: 'Schwebend', text: 'Eine kleine Leiste oben über dem Blatt; das Blatt bekommt die ganze Breite.' },
      { id: 'seitenleiste', name: 'Seitenleiste', text: 'Eine schmale Spalte am linken Rand, mit Namen unter den Zeichen; weg von der Schreibhand.' },
    ],
  },
  {
    id: 'werkzeuge',
    entschieden: '21.12.2026',
    name: 'Werkzeuge',
    optionen: [
      { id: 'einzeln', name: 'Alle in der Leiste', text: 'Jedes Werkzeug hat seinen eigenen Knopf: Stift, Marker, Radierer, Text, Laser und Abdeckband. Die Leiste wird breiter.' },
      { id: 'zuletzt', name: 'Zuletzt benutzt', text: 'Text, Laser und Abdeckband teilen sich einen Platz: Er zeigt das zuletzt gewählte, noch einmal tippen öffnet die anderen.' },
      { id: 'mehr', name: 'Mehr-Knopf', text: 'Ein Knopf „Mehr“ öffnet Text, Laser und Abdeckband mit Namen; das gewählte steht dann auf dem Knopf.' },
    ],
  },
  {
    id: 'stabil',
    entschieden: '21.12.2026',
    name: 'Stabilisierung',
    optionen: [
      { id: 'schnur', name: 'Schnur', text: 'Die Linie hängt an einer unsichtbaren Schnur: Sie bewegt sich erst, wenn der Stift weiter weg ist. Kleines Zittern kommt nie an.' },
      { id: 'nachlauf', name: 'Nachlauf', text: 'Die Linie läuft dem Stift mit kurzer Verzögerung nach und mittelt dabei. Weicher, folgt aber jeder Bewegung.' },
    ],
  },
  {
    id: 'tippen',
    entschieden: '21.12.2026',
    name: 'Tippen',
    optionen: [
      { id: 'im-blatt', name: 'Im Blatt', text: 'Getippt wird direkt in der Lücke. Das Blatt rückt so, dass sie über der Tastatur bleibt.' },
      { id: 'leiste', name: 'Eingabeleiste', text: 'Über der Tastatur eine Leiste mit dem Feld, dem Text in groß und Vorige, Nächste, Fertig.' },
    ],
  },
];

export type Wahl = Record<string, string>;

export const WAHL_SCHLUESSEL = 'unterricht-labor:varianten';
export const EREIGNIS = 'ul-varianten';

export const STANDARD: Wahl = Object.fromEntries(REGLER.map((r) => [r.id, r.optionen[0].id]));

/** A choice as stored, completed: every switch has one of its options. */
export function bereinigt(x: unknown): Wahl {
  const out: Wahl = { ...STANDARD };
  if (!x || typeof x !== 'object') return out;
  for (const r of REGLER) {
    const v = (x as Record<string, unknown>)[r.id];
    if (typeof v === 'string' && r.optionen.some((o) => o.id === v)) out[r.id] = v;
  }
  return out;
}

/**
 * 21.12.2026: the teacher wants a wider bar. A choice of "Werkzeuge" from before (Zuletzt or Mehr) moves once to the
 * new default "Alle in der Leiste"; after that the choice is the teacher's again.
 */
const BREIT = 'unterricht-labor:leiste-breit';

export function ladeWahl(): Wahl {
  try {
    const roh: unknown = JSON.parse(localStorage.getItem(WAHL_SCHLUESSEL) ?? '{}');
    if (!localStorage.getItem(BREIT)) {
      localStorage.setItem(BREIT, '1');
      if (roh && typeof roh === 'object' && 'werkzeuge' in roh) {
        delete (roh as Record<string, unknown>).werkzeuge;
        localStorage.setItem(WAHL_SCHLUESSEL, JSON.stringify(roh));
      }
    }
    return bereinigt(roh);
  } catch {
    return { ...STANDARD };
  }
}

/** Puts the choice on <html> and tells the components. */
export function wendeAn(wahl: Wahl) {
  if (typeof document === 'undefined') return;
  for (const r of REGLER) document.documentElement.setAttribute(`data-v-${r.id}`, wahl[r.id] ?? r.optionen[0].id);
  window.dispatchEvent(new Event(EREIGNIS));
}

export function speichereWahl(wahl: Wahl) {
  const w = bereinigt(wahl);
  try {
    localStorage.setItem(WAHL_SCHLUESSEL, JSON.stringify(w));
  } catch {
    // private mode: the choice lasts until the page is closed
  }
  wendeAn(w);
}

/** "Anordnung Reihe, Leiste Schwebend" for the report. */
export const wahlText = (wahl: Wahl) =>
  REGLER.map((r) => `${r.name} ${(r.optionen.find((o) => o.id === wahl[r.id]) ?? r.optionen[0]).name}`).join(', ');
