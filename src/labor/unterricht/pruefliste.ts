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
  hilfe?: 'teststriche' | 'pdf' | 'text' | 'band' | 'bild';
}

export const PRUEFLISTE: Punkt[] = [
  { plan: 28, text: 'Bild wählen und ein Bild einfügen (aus Dateien, mit „Foto aufnehmen“ und aus der Zwischenablage): Antippen, ziehen, an der Ecke größer machen, am Kreis drehen und zweimal auf Löschen tippen. Fühlt sich das besser an als in GoodNotes?', hilfe: 'bild' },
  { plan: 29, text: 'Bild wählen, „Foto als neue Seite“ und mit der iPad-Kamera eine Schulbuchseite fotografieren: Kommt sie als eigene Seite, scharf genug, und kannst du mit dem Pencil darauf schreiben?', hilfe: 'bild' },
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
