// Labor Unterricht: the checklist the teacher taps through on the iPad. Only what is new is asked: on 21.12.2026 the
// teacher confirmed items 1 to 23 of the plan ("alles klappt") and asked to put only new points up for discussion; each
// stage takes the items of the one before out (21.12.: "die alten Auswahlmöglichkeiten aus dem Labor löschen"). The
// numbers go on from the plan's (docs/plan-unterricht.md), so an answer to an old item never counts for a new one.

export type Antwort = 'ja' | 'nein' | 'teils';

export interface Punkt {
  /** Number in the plan (docs/plan-unterricht.md). */
  plan: number;
  text: string;
  /** What helps to try it, if anything. */
  hilfe?: 'teststriche' | 'pdf' | 'text' | 'band' | 'bild' | 'lasso' | 'seiten' | 'stift';
}

export const PRUEFLISTE: Punkt[] = [
  { plan: 30, text: 'Lasso wählen und Striche, ein Textfeld und ein Bild einkreisen: im Rahmen ziehen, an der Ecke größer machen, Farbe wechseln, Duplizieren, zweimal Löschen; Rückgängig holt die Striche zurück. Dann Kopieren, auf eine andere Seite gehen, das Lasso noch einmal antippen und Einfügen. Geht das schneller als in GoodNotes?', hilfe: 'lasso' },
  { plan: 31, text: 'Seiten öffnen, „Neue Tafel“ mit einer Vorlage (kariert, liniert, Koordinatensystem, zwei Spalten, Venn-Diagramm) anlegen und darauf schreiben, dann „Duplizieren“ und die Kopie zweimal „Entfernen“: Passen die Vorlagen am Beamer, fehlt eine?', hilfe: 'seiten' },
  { plan: 32, text: 'Einen Pfeil in einem Zug zeichnen (die Linie, dann die Spitze wie ein V) und den Stift kurz halten: Wird er ein sauberer gerader Pfeil? Bleiben Haken und Buchstaben wie L und V, wie sie sind?', hilfe: 'stift' },
];

export const ANTWORTEN: { v: Antwort; l: string }[] = [
  { v: 'ja', l: 'Ja' },
  { v: 'teils', l: 'Teils' },
  { v: 'nein', l: 'Nein' },
];

export interface Eintrag {
  antwort?: Antwort;
  notiz?: string;
}

/** Answers by plan number. */
export type Antworten = Record<number, Eintrag>;

/** Stored answers read back leniently: unknown items and answers are left out. */
export function antwortenLesen(raw: unknown): Antworten {
  const out: Antworten = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const p of PRUEFLISTE) {
    const e = (raw as Record<string, unknown>)[p.plan];
    if (!e || typeof e !== 'object') continue;
    const { antwort, notiz } = e as Record<string, unknown>;
    const eintrag: Eintrag = {};
    if (ANTWORTEN.some((a) => a.v === antwort)) eintrag.antwort = antwort as Antwort;
    if (typeof notiz === 'string' && notiz.trim()) eintrag.notiz = notiz.slice(0, 2000);
    if (eintrag.antwort || eintrag.notiz) out[p.plan] = eintrag;
  }
  return out;
}

export const beantwortet = (a: Antworten) => PRUEFLISTE.filter((p) => a[p.plan]?.antwort).length;
