// Labor Unterricht: the checklist the teacher taps through on the iPad (docs/plan-unterricht.md, „Prüfliste für S1“).
// Stage 2 brought items 5 to 8 (typing), stage 3 items 15 to 19 (the bar's menus, the pen, tape); the list follows the
// plan's numbers.

export type Antwort = 'ja' | 'nein' | 'teils';

export interface Punkt {
  /** Number in the plan (docs/plan-unterricht.md). */
  plan: number;
  text: string;
  /** What helps to try it, if anything. */
  hilfe?: 'teststriche' | 'pdf' | 'text' | 'band';
}

export const PRUEFLISTE: Punkt[] = [
  { plan: 1, text: 'Fühlt sich die Verzögerung beim Schreiben an wie in GoodNotes?' },
  { plan: 2, text: 'Mit aufgelegter Hand schreiben: Wird nichts geblättert oder gezoomt?' },
  { plan: 3, text: 'Zoomen mit zwei Fingern: flüssig, und der Text danach scharf?' },
  { plan: 4, text: 'Aufgabe heranholen (mit Finger oder Stift auf die Aufgabennummer tippen, noch mal tippen geht zurück): von hinten im Raum lesbar?' },
  { plan: 5, text: 'Text wählen, eine Lücke oder Zelle antippen und mit der Bildschirmtastatur tippen: Bleibt sie sichtbar? Unter „Tippen“ beide Arten ausprobieren.', hilfe: 'text' },
  { plan: 6, text: 'Text wählen und mit dem Pencil in eine Lücke schreiben: Wird daraus getippter Text (Scribble)?', hilfe: 'text' },
  { plan: 7, text: 'Stift wählen und über eine Lücke schreiben: Bleibt es Tinte, ohne dass Text entsteht?' },
  { plan: 8, text: 'Mit einer Hardware-Tastatur tippen: Springen Tab und Enter zum nächsten Feld, und löst sonst nichts etwas aus (⌘Z nimmt nur Getipptes zurück)?', hilfe: 'text' },
  { plan: 9, text: 'Home-Bildschirm-App: Bleibt alles sichtbar und bedienbar?' },
  { plan: 10, text: 'Das Labor verlassen (zur Kamera-App wechseln, ein Foto machen) und zurückkommen: Sind die Striche noch da?' },
  { plan: 11, text: 'Am Beamer gespiegelt: Ist nichts Privates zu sehen?' },
  { plan: 12, text: 'Mit 300 Strichen auf der Seite: Läuft es noch flüssig?', hilfe: 'teststriche' },
  { plan: 13, text: 'Ein eigenes PDF öffnen, beschreiben, auf das Dreifache zoomen: scharf und flüssig?', hilfe: 'pdf' },
  { plan: 14, text: 'Über Apple TV am Beamer: Ist der Fließtext von hinten lesbar, quer und hochkant?' },
  { plan: 15, text: 'Leiste: Findest du Text, Laser und Abdeckband im Menü schnell genug? Unter „Werkzeuge“ beide Arten ausprobieren.' },
  { plan: 16, text: 'Stift noch einmal antippen: Findest du in der Palette die Farbe, die du brauchst (oder über „Eigene Farbe“)?' },
  { plan: 17, text: 'Glättung: den Regler hin und her schieben und schreiben. Spürst du den Unterschied, und welcher Wert fühlt sich am besten an? (Bitte in die Notiz)' },
  { plan: 18, text: 'Eine Linie, einen Kreis und ein Rechteck zeichnen und am Ende den Stift kurz halten: Wird die Form gerade, rund und rechteckig?' },
  { plan: 19, text: 'Abdeckband über eine Lösung legen und mit dem Finger antippen: Deckt es auf und beim nächsten Tipp wieder zu?', hilfe: 'band' },
  { plan: 20, text: 'Stabilisierung: auf etwa 50 % stellen und eine Wellenlinie ziehen, unter „Stabilisierung“ beide Arten. Welche ist ruhiger, ohne zu stören? (Bitte in die Notiz)' },
  { plan: 21, text: 'Abdeckband im Menü: eine Fläche legen, ein Muster und eine Farbe wählen, dann „Alle aufdecken“ und „Alle zudecken“. Fehlt dir etwas?', hilfe: 'band' },
  { plan: 22, text: 'Leiste: Jetzt hat jedes Werkzeug seinen Knopf. Ist sie so gut, oder war ein Platz für Text, Laser und Band besser (unter „Werkzeuge“ vergleichen)?' },
  { plan: 23, text: 'Text, Laser und Radierer noch einmal antippen: Passen die Einstellungen (Schrift, Spotlight, nur Marker radieren, Seite leeren)? Fehlt etwas?' },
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
