// Labor Unterricht: the checklist the teacher taps through on the iPad (docs/plan-unterricht.md, „Prüfliste für S1“).
// Items 5 to 8 of the plan are about typing and come with stage 2; the list shows 1 to 10, the report keeps the plan's numbers.

export type Antwort = 'ja' | 'nein' | 'teils';

export interface Punkt {
  /** Number in the plan (docs/plan-unterricht.md). */
  plan: number;
  text: string;
  /** What helps to try it, if anything. */
  hilfe?: 'teststriche' | 'pdf';
}

export const PRUEFLISTE: Punkt[] = [
  { plan: 1, text: 'Fühlt sich die Verzögerung beim Schreiben an wie in GoodNotes?' },
  { plan: 2, text: 'Mit aufgelegter Hand schreiben: Wird nichts geblättert oder gezoomt?' },
  { plan: 3, text: 'Zoomen mit zwei Fingern: flüssig, und der Text danach scharf?' },
  { plan: 4, text: 'Aufgabe heranholen (mit Finger oder Stift auf die Aufgabennummer tippen, noch mal tippen geht zurück): von hinten im Raum lesbar?' },
  { plan: 9, text: 'Home-Bildschirm-App: Bleibt alles sichtbar und bedienbar?' },
  { plan: 10, text: 'Das Labor verlassen (zur Kamera-App wechseln, ein Foto machen) und zurückkommen: Sind die Striche noch da?' },
  { plan: 11, text: 'Am Beamer gespiegelt: Ist nichts Privates zu sehen?' },
  { plan: 12, text: 'Mit 300 Strichen auf der Seite: Läuft es noch flüssig?', hilfe: 'teststriche' },
  { plan: 13, text: 'Ein eigenes PDF öffnen, beschreiben, auf das Dreifache zoomen: scharf und flüssig?', hilfe: 'pdf' },
  { plan: 14, text: 'Über Apple TV am Beamer: Ist der Fließtext von hinten lesbar, quer und hochkant?' },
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
