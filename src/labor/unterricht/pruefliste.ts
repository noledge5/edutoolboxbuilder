// Labor Unterricht: the checklist the teacher taps through on the iPad. Only what is new is asked: on 21.12.2026 the
// teacher confirmed items 1 to 23 of the plan ("alles klappt") and asked to put only new points up for discussion; each
// stage takes the items of the one before out (21.12.: "die alten Auswahlmöglichkeiten aus dem Labor löschen"). The
// numbers go on from the plan's; 33 to 35 stay beside stage 9 because they came out the same day and are not answered yet (docs/plan-unterricht.md), so an answer to an old item never counts for a new one.

export type Antwort = 'ja' | 'nein' | 'teils';

export interface Punkt {
  /** Number in the plan (docs/plan-unterricht.md). */
  plan: number;
  text: string;
  /** What helps to try it, if anything. */
  hilfe?: 'teststriche' | 'pdf' | 'text' | 'band' | 'bild' | 'lasso' | 'seiten' | 'stift' | 'blatt';
}

export const PRUEFLISTE: Punkt[] = [
  { plan: 33, text: 'Bild wählen, ein Bild antippen und „Zuschneiden“: an den Ecken und Kanten ziehen, das Fenster verschieben, ein Seitenverhältnis (1:1, 4:3, 16:9) antippen, „Fertig“. Später noch einmal „Zuschneiden“ und „Ganzes Bild“: Kommt alles zurück? Geht das so leicht wie in Fotos auf dem iPad?', hilfe: 'bild' },
  { plan: 34, text: 'Am Bild „Mehr“: Spiegeln, Kopfüber, Deckkraft, ein Rahmen (Linie, Schatten, Rund, Kreis), „Nach vorn“ und „Nach hinten“ bei zwei Bildern übereinander, „Ersetzen“ mit einem anderen Foto. Fehlt etwas, das du im Unterricht brauchst?', hilfe: 'bild' },
  { plan: 35, text: 'Ein Bild verschieben: Rastet es an der Seitenmitte, am Rand und an anderen Bildern ein (blaue Hilfslinien), ohne zu stören?', hilfe: 'bild' },
  { plan: 36, text: 'Den Baukasten auf dem iPad so öffnen, wie du es sonst tust, und in der Seitenleiste auf „Labor: Unterricht“ tippen. Dann hier „Blatt öffnen“: Stehen deine Stunden in der Liste, und findest du mit der Suche schnell die richtige?', hilfe: 'blatt' },
  { plan: 37, text: 'Eine eigene Stunde öffnen: Sieht das Blatt aus wie im Druck, mit Bildern und Lösungsseiten? Etwas schreiben und tippen, ein anderes Blatt öffnen und zurück: Ist alles wieder da?', hilfe: 'blatt' },
  { plan: 38, text: 'Mit dem Textwerkzeug auf einem eigenen Blatt: Fehlt an einer Stelle, an der du im Unterricht etwas eintragen würdest, ein Feld?', hilfe: 'text' },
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
