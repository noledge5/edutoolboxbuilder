// Quality check for the questions Claude writes for a lesson's KI-Fragenpool: what a teacher should see at once (a pointer to
// the worksheet the children do not see, doubled answers, a distractor that is right, a tip that gives the answer away …).
// Pure, so it is tested without a browser. What readUebung already refuses (empty groups, broken gaps, too many options)
// is not checked again here.
import { normalize } from '../share/normalize';
import { kurzText, ablenkerVon } from './fragenpool';
import { beschriftet, ohneZeichen, strichVon } from './formate';
import type { Uebung } from './types';

export interface Befund {
  /** Short key of the check ('blatt', 'doppelt', 'ablenker', 'tipp', 'lang', 'doppelteFrage', 'wenig', 'sprache'). */
  art: string;
  /** A short German sentence for the teacher. */
  text: string;
  schwere: 'fehler' | 'hinweis';
}

export const TEXT_LANG = 240;
export const OPTION_LANG = 120;

/** Pointers to the worksheet the children do not see in the app. */
const BLATT: [RegExp, string][] = [
  [/\b(im|auf dem|am) (bild|foto)\b/i, '„im Bild“'],
  [/\b(im|auf dem|aus dem) (text|arbeitsblatt|blatt)\b/i, '„im Text“/„im Arbeitsblatt“'],
  [/\bsiehe\b/i, '„siehe“'],
  [/\bM[1-9]\b/, '„M1“'],
  [/\bAufgabe \d+\b/i, '„Aufgabe 3“'],
  [/\b(wie|siehe|von|nach|der|die|das|im|am|auf) (oben|unten)\b|\b(oben|unten) (stehende|genannte|abgebildete|gezeigte|im|auf|steht|stehen)\b|\b(obige|obigen|obiger|untere|unteren)\b/i, '„oben“/„unten“'],
  [/\blook at the (picture|image|photo|text|worksheet)\b/i, '„look at the picture“'],
  [/\bin the (text|picture|image|photo)\b/i, '„in the text“'],
];

const ENGLISCH_START = /^(choose|fill in|match|write|put|sort|listen|complete|find|tap|select|click|read|circle|tick|which|what|how)\b/i;

/** Every text a child can read in an exercise (not the picture keys). */
function alleTexte(u: Uebung): string[] {
  const t: (string | undefined)[] = [u.frage, u.tipp, u.erklaerung, ...(u.denkfehler ?? []).map((d) => d.satz)];
  switch (u.art) {
    case 'waehlen':
      t.push(u.aussage, u.hoeren, ...u.optionen);
      break;
    case 'richtigfalsch':
      t.push(u.aussage);
      break;
    case 'paare':
      t.push(...u.paare.flat());
      break;
    case 'luecke':
      t.push(...u.teile, ...u.kacheln);
      break;
    case 'reihenfolge':
      t.push(u.hinweis, u.loesung, ...u.kacheln);
      break;
    case 'gruppen':
      t.push(...u.gruppen, ...u.karten.map(([k]) => k));
      break;
    case 'bild':
      t.push(u.wort);
      break;
    case 'punkt':
      t.push(...u.punkte.map(([, , n]) => n));
      break;
    case 'markieren':
      t.push(u.woerter.join(' '));
      break;
    case 'schreiben':
    case 'zahlenstrahl':
    case 'buchstaben':
      t.push(u.aussage);
      break;
  }
  return t.filter((x): x is string => !!x);
}

/** The running texts (not the short answers). */
function langeTexte(u: Uebung): string[] {
  const t: (string | undefined)[] = [u.frage, u.tipp, u.erklaerung, ...(u.denkfehler ?? []).map((d) => d.satz)];
  if ('aussage' in u) t.push(u.aussage);
  if (u.art === 'waehlen') t.push(u.hoeren);
  if (u.art === 'reihenfolge') t.push(u.hinweis, u.loesung);
  return t.filter((x): x is string => !!x);
}

/** The short answers (options, tiles, cards, pair sides) a child taps. */
function antwortTexte(u: Uebung): string[] {
  switch (u.art) {
    case 'waehlen':
      return u.optionen;
    case 'paare':
      return u.paare.flat();
    case 'luecke':
    case 'reihenfolge':
      return u.kacheln;
    case 'gruppen':
      return u.karten.map(([k]) => k);
    default:
      return [];
  }
}

/** The solution words a tip must not give away. */
function loesungsWoerter(u: Uebung): string[] {
  switch (u.art) {
    case 'waehlen':
      return u.richtig.map((i) => u.optionen[i]);
    case 'luecke':
      return u.teile.filter((_, i) => i % 2 === 1);
    case 'schreiben':
      return u.loesungen;
    case 'buchstaben':
      return [u.wort];
    case 'markieren':
      return u.richtig.map((i) => ohneZeichen(u.woerter[i]));
    case 'reihenfolge':
      return [u.loesung];
    case 'bild':
      return [];
    default:
      return [];
  }
}

const duplicates = (xs: string[]): string[] => {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const x of xs) {
    const n = normalize(x);
    if (seen.has(n)) dup.add(x);
    seen.add(n);
  }
  return [...dup];
};

const imTipp = (tipp: string, wort: string): boolean => {
  const w = normalize(wort);
  if (w.length < 3) return false;
  const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, 'u').test(normalize(tipp));
};

/** What a teacher should look at before releasing a question. */
export function pruefeFrage(u: Uebung, kontext: { lang: 'de' | 'en'; andere: Uebung[] }): Befund[] {
  const out: Befund[] = [];
  const add = (art: string, text: string, schwere: Befund['schwere']) => out.push({ art, text, schwere });

  // The worksheet the children cannot see.
  const texte = alleTexte(u);
  const verweise = BLATT.filter(([re]) => texte.some((t) => re.test(t))).map(([, name]) => name);
  if (verweise.length) add('blatt', `Verweist auf das Arbeitsblatt (${verweise.join(', ')}) – die Kinder sehen es nicht.`, 'fehler');

  // Doubled answers and distractors that are also right.
  if (u.art === 'waehlen') {
    const richtig = new Set(u.richtig.map((i) => normalize(u.optionen[i])));
    const falsch = u.optionen.filter((o, i) => !u.richtig.includes(i) && richtig.has(normalize(o)));
    if (falsch.length) add('ablenker', `Eine falsche Option ist zugleich richtig: „${falsch[0]}“.`, 'fehler');
    const rest = u.optionen.filter((o) => !falsch.some((f) => normalize(f) === normalize(o)));
    const dup = duplicates(rest);
    if (dup.length) add('doppelt', `Doppelte Antwort: „${dup[0]}“.`, 'fehler');
  } else if (u.art === 'luecke') {
    const woerter = new Set(u.teile.filter((_, i) => i % 2 === 1).map(normalize));
    const ablenker = ablenkerVon(u);
    const gleich = ablenker.filter((a) => woerter.has(normalize(a)));
    if (gleich.length) add('ablenker', `Ein Ablenker ist zugleich richtig: „${gleich[0]}“.`, 'fehler');
    const dup = duplicates(ablenker.filter((a) => !woerter.has(normalize(a))));
    if (dup.length) add('doppelt', `Doppelte Antwort: „${dup[0]}“.`, 'fehler');
  } else if (u.art === 'paare') {
    const dup = [...duplicates(u.paare.map(([a]) => a)), ...duplicates(u.paare.map(([, b]) => b))];
    if (dup.length) add('doppelt', `Doppelte Antwort: „${dup[0]}“.`, 'fehler');
  } else if (u.art === 'gruppen') {
    const dup = duplicates(u.karten.map(([k]) => k));
    if (dup.length) add('doppelt', `Doppelte Karte: „${dup[0]}“.`, 'fehler');
  } else if (u.art === 'bild') {
    const dup = duplicates(u.bilder);
    if (dup.length) add('doppelt', 'Zwei Bilder sind gleich.', 'fehler');
  }

  // A tip that gives the solution away.
  if (u.tipp) {
    const verraten = loesungsWoerter(u).find((w) => imTipp(u.tipp!, w));
    if (verraten) add('tipp', `Der Tipp verrät die Lösung („${verraten}“).`, 'hinweis');
  }

  // Too long for a phone.
  const lang = langeTexte(u).filter((t) => t.length > TEXT_LANG);
  const langAntwort = antwortTexte(u).filter((t) => t.length > OPTION_LANG);
  if (lang.length || langAntwort.length) add('lang', `Zu lang für ein Handy (Texte über ${TEXT_LANG}, Antworten über ${OPTION_LANG} Zeichen).`, 'hinweis');

  // Almost the same question is already in the pool.
  const kurz = normalize(kurzText(u));
  if (kontext.andere.some((o) => o.id !== u.id && normalize(kurzText(o)) === kurz)) add('doppelteFrage', 'Fast dieselbe Frage steht schon im Pool.', 'hinweis');

  // Too little to choose from (readUebung already refuses fewer than two).
  if (u.art === 'waehlen' && u.optionen.length === 2 && !u.hoeren) add('wenig', 'Nur zwei Optionen – die Kinder raten zu leicht.', 'hinweis');
  if (u.art === 'paare' && u.paare.length < 3) add('wenig', 'Weniger als drei Paare – zu leicht zu raten.', 'hinweis');

  if (u.art === 'markieren') {
    // The same word twice, only one of them right: the child cannot know which one is meant.
    const doppelt = u.richtig.find((i) => u.woerter.some((w, k) => !u.richtig.includes(k) && normalize(ohneZeichen(w)) === normalize(ohneZeichen(u.woerter[i]))));
    if (doppelt !== undefined) add('ablenker', `„${ohneZeichen(u.woerter[doppelt])}“ steht noch einmal im Satz, zählt dort aber nicht.`, 'hinweis');
    if (u.richtig.length === u.woerter.length) add('wenig', 'Alle Wörter sind richtig – es gibt nichts zu entscheiden.', 'fehler');
  }
  if (u.art === 'zahlenstrahl' && beschriftet(u).includes(strichVon(u, u.richtig) ?? -1)) add('wenig', 'Die Lösung steht schon als Zahl am Strahl.', 'hinweis');

  // The instructions are German (poolSystem).
  if (kontext.lang === 'de' && ENGLISCH_START.test(u.frage.trim())) add('sprache', 'Die Anweisung ist auf Englisch, sie soll deutsch sein.', 'hinweis');

  return out;
}

/** Findings for every question of a pool, by id (questions without findings are left out). */
export function pruefePool(pool: Uebung[], lang: 'de' | 'en'): Map<string, Befund[]> {
  const out = new Map<string, Befund[]>();
  for (const u of pool) {
    const b = pruefeFrage(u, { lang, andere: pool });
    if (b.length) out.set(u.id, b);
  }
  return out;
}
