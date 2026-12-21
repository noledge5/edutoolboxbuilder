// Labor Unterricht: the checklist the teacher taps through on the iPad. Only what is new is asked: on 21.12.2026 the
// teacher confirmed items 1 to 23 of the plan ("alles klappt") and asked to put only new points up for discussion. The
// numbers go on from the plan's (docs/plan-unterricht.md), so an answer to an old item never counts for a new one.

export type Antwort = 'ja' | 'nein' | 'teils';

export interface Punkt {
  /** Number in the plan (docs/plan-unterricht.md). */
  plan: number;
  text: string;
  /** What helps to try it, if anything. */
  hilfe?: 'teststriche' | 'pdf' | 'text' | 'band';
}

export const PRUEFLISTE: Punkt[] = [
  { plan: 24, text: 'Kreise und Ellipsen so zeichnen wie an der Tafel (schnell, über den Anfang hinaus, etwas eiförmig, auch schräg) und am Ende den Stift kurz halten: Werden sie sauber rund?' },
  { plan: 25, text: 'Rechteck, Quadrat und Dreieck zeichnen und halten, auch mit runden Ecken oder schräg: Werden die Ecken sauber? Und rastet eine fast waagerechte Linie waagerecht ein?' },
  { plan: 26, text: 'Text wählen und eine freie Stelle antippen (Finger oder Pencil): Kommt dort ein Textfeld, in das du tippen oder mit dem Pencil schreiben kannst? Ein leeres Feld verschwindet wieder.', hilfe: 'text' },
  { plan: 27, text: 'Im Textfeld oben: am Griff ziehen, die Größe wechseln (Groß fürs Unterrichtsgespräch, am Beamer von hinten lesbar?) und zweimal auf Löschen tippen. Passt das so?', hilfe: 'text' },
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
