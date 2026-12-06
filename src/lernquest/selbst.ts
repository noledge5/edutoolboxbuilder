// Paket 1 der Duolingo-Studie (06.12.2026, docs/lernquest-duolingo.md): progress against oneself instead of a ranking,
// the fox's sentences (praise for effort, no sentence twice within two weeks), the weekly promise, the milestones of the
// weekly goal and the „Ich kann …“ of a region. Pure, tested in selbst.test.ts; what needs memory lives on the device
// (app/speicher.ts), per child.
import { ABSTAND, heute, rundenGeschafft, rundenZahl, tagNummer, tagPlus, wochenStart, WOCHENZIEL } from './rules';
import type { Paket, Stand } from './types';

// — Progress against oneself (Hermes u. a. 2019: feedback on one's own improvement helps weaker children) —

/** Cards that came to sit this week: moved into box 4 (seen again only after two weeks) by an answer since Monday. */
export function neuSitzend(leitner: Stand['leitner'], tag = heute(), gueltig?: ReadonlySet<string>): number {
  const montag = tagNummer(wochenStart(tag));
  let n = 0;
  for (const [k, [box, due]] of Object.entries(leitner)) {
    if (gueltig && !gueltig.has(k)) continue;
    if (box === 4 && due - ABSTAND[4] >= montag) n++;
  }
  return n;
}

export interface SelbstVergleich {
  /** Learning days this week and last week. */
  diese: number;
  letzte: number;
  /** Most learning days in one week so far. */
  besteWoche: number;
  /** Weeks with the weekly goal reached, all of them (nothing ever shrinks). */
  wochenziele: number;
  /** Cards that came to sit this week. */
  neuSitzt: number;
}

export function selbstVergleich(tage: string[], leitner: Stand['leitner'], tag = heute(), gueltig?: ReadonlySet<string>): SelbstVergleich {
  const pro = new Map<string, number>();
  for (const t of new Set(tage)) pro.set(wochenStart(t), (pro.get(wochenStart(t)) ?? 0) + 1);
  const start = wochenStart(tag);
  return {
    diese: pro.get(start) ?? 0,
    letzte: pro.get(tagPlus(start, -7)) ?? 0,
    besteWoche: Math.max(0, ...pro.values()),
    wochenziele: [...pro.values()].filter((n) => n >= WOCHENZIEL).length,
    neuSitzt: neuSitzend(leitner, tag, gueltig),
  };
}

/** Mondays of the weeks with the weekly goal reached, from the learning days. */
export function zielWochen(tage: string[]): string[] {
  const pro = new Map<string, number>();
  for (const t of new Set(tage)) pro.set(wochenStart(t), (pro.get(wochenStart(t)) ?? 0) + 1);
  return [...pro].filter(([, n]) => n >= WOCHENZIEL).map(([w]) => w).sort();
}

/** All weeks with the goal reached: those kept on the device and those in the learning days. The server keeps only the
 *  last 70 learning days, so the weeks before live on in the device's record (and never shrink). */
export const wochenzieleGesamt = (gemerkt: readonly string[] | undefined, tage: string[]): string[] => [...new Set([...(gemerkt ?? []), ...zielWochen(tage)])].sort();

/** Records only this child's device knows (the server does not keep them): longest run of right answers in a round,
 *  most cards that came to sit in one week, and the weeks with the goal reached. */
export interface Rekorde {
  serie: number;
  sitztWoche: number;
  wochen?: string[];
}
export const KEINE_REKORDE: Rekorde = { serie: 0, sitztWoche: 0 };

export function rekordeNach(alt: Rekorde | null | undefined, jetzt: { serie?: number; neuSitzt?: number; tage?: string[] }): Rekorde {
  const a = alt ?? KEINE_REKORDE;
  return {
    serie: Math.max(a.serie, jetzt.serie ?? 0),
    sitztWoche: Math.max(a.sitztWoche, jetzt.neuSitzt ?? 0),
    wochen: wochenzieleGesamt(a.wochen, jetzt.tage ?? []),
  };
}

/** What beat the old records (only from 3 on, and not on the very first round, when everything would be one). */
export function neueRekorde(alt: Rekorde | null | undefined, jetzt: { serie: number; neuSitzt: number }): { serie?: number; sitzt?: number } {
  if (!alt) return {};
  return {
    ...(jetzt.serie >= 3 && jetzt.serie > alt.serie ? { serie: jetzt.serie } : {}),
    ...(jetzt.neuSitzt >= 3 && jetzt.neuSitzt > alt.sitztWoche ? { sitzt: jetzt.neuSitzt } : {}),
  };
}

// — The weekly promise („Commit to my goal“ beat „Continue“ at Duolingo; chosen goals worked) —

/** What a child can promise: the goal (3) or more. Rewards stay at the goal; more is the child's own extra. */
export const ZUSAGE_TAGE = [WOCHENZIEL, WOCHENZIEL + 1, WOCHENZIEL + 2] as const;

export interface Zusage {
  woche: string;
  tage: number;
}

/** This week's promise, or null (none yet, or one from another week). */
export const zusageDieseWoche = (z: Zusage | null | undefined, tag = heute()): number | null =>
  z && z.woche === wochenStart(tag) && ZUSAGE_TAGE.includes(z.tage as (typeof ZUSAGE_TAGE)[number]) ? z.tage : null;

// — Milestones of the weekly goal (Duolingo's phoenix: +1.7 % of new learners still there after 7 days) —

/** On the 1st, 5th, 10th and 25th weekly goal the fox gets a hat for good (items-kopf.tsx). */
export const WOCHEN_MEILENSTEINE = [
  { n: 1, hut: 'wollmuetze', name: 'Wollmütze', akk: 'die Wollmütze' },
  { n: 5, hut: 'entdeckerhut', name: 'Entdeckerhut', akk: 'den Entdeckerhut' },
  { n: 10, hut: 'kapitaensmuetze', name: 'Kapitänsmütze', akk: 'die Kapitänsmütze' },
  { n: 25, hut: 'phoenixkrone', name: 'Phönixkrone', akk: 'die Phönixkrone' },
] as const;
export type WochenMeilenstein = (typeof WOCHEN_MEILENSTEINE)[number];

/** The highest milestone reached with `geschafft` weekly goals, or null. */
export const meilensteinErreicht = (geschafft: number): WochenMeilenstein | null =>
  [...WOCHEN_MEILENSTEINE].reverse().find((m) => geschafft >= m.n) ?? null;

/** The milestone reached exactly now (the weekly goal just reached was this one), or null. */
export const meilensteinNeu = (geschafft: number): WochenMeilenstein | null => WOCHEN_MEILENSTEINE.find((m) => m.n === geschafft) ?? null;

// — The fox's sentences: praise for effort and strategy, never for being clever (Mueller und Dweck 1998) —

/** Per answer in a round: varied, never the same twice in a row. */
export const SATZ_RICHTIG = ['Richtig!', 'Genau!', 'Gut hingeschaut!', 'Gut gemerkt!', 'Sauber gelöst!', 'Stimmt!'] as const;
export const SATZ_FALSCH = ['Nicht ganz.', 'Noch nicht.', 'Fehler gehören zum Lernen.', 'Schau dir die Lösung genau an.'] as const;

/** After a round, by how it went: the fox's sentence under the result (each at most once in two weeks). */
export const SATZ_ERGEBNIS = {
  perfekt: [
    'Konzentriert bis zur letzten Aufgabe.',
    'Kein Fehler – du warst ganz bei der Sache.',
    'Jede Aufgabe beim ersten Mal. Dein Üben zahlt sich aus.',
    'So sieht gutes Üben aus.',
  ],
  gut: ['Du bist drangeblieben. Das zahlt sich aus.', 'Mit jeder Runde sitzt mehr.', 'Schritt für Schritt wird es sicherer.', 'Was noch wackelt, kommt beim Wiederholen wieder.'],
  schwach: [
    'Schwierige Runden bringen dich am weitesten.',
    'Fehler zeigen dir, was du als Nächstes übst.',
    'Beim zweiten Versuch sitzt schon mehr.',
    'Dranbleiben lohnt sich.',
  ],
  wiederholt: ['Wiederholen hält es im Kopf.', 'Kurz wiederholt, lange gemerkt.', 'Genau so bleibt es lange im Gedächtnis.'],
  training: ['Üben, was schwerfällt: der beste Weg.', 'Training macht dich sicherer.', 'Wer übt, was schwer ist, lernt am meisten.'],
  sieg: ['Du hast die ganze Region geübt, und es hat geklappt.', 'Geübt, gekämpft, gewonnen.', 'Das war Ausdauer.'],
  nochNicht: ['Der Wächter ist zäh. Mit Üben schaffst du ihn.', 'Noch nicht – aber du weißt jetzt, was du übst.', 'Übe die Stationen der Region, dann klappt es.'],
} as const;
export type ErgebnisArt = keyof typeof SATZ_ERGEBNIS;

/** Days a sentence after a round rests before it may come again (Duolingo: 15 days half-life for its reminders). */
export const SATZ_PAUSE = 14;

/**
 * A sentence of `pool` not seen within `SATZ_PAUSE` days (`gesehen`: sentence → day number last shown); when all were
 * seen, the one seen longest ago. `zufall` in [0, 1).
 */
export function waehleSatz(pool: readonly string[], gesehen: Record<string, number>, heuteNr: number, zufall = Math.random()): string {
  const frei = pool.filter((s) => (gesehen[s] ?? -Infinity) <= heuteNr - SATZ_PAUSE);
  const auswahl = frei.length ? frei : [...pool].sort((a, b) => (gesehen[a] ?? -Infinity) - (gesehen[b] ?? -Infinity)).slice(0, 1);
  return auswahl[Math.min(auswahl.length - 1, Math.floor(zufall * auswahl.length))];
}

/** The next sentence for an answer: any of the pool but the last one. */
export function naechsterSatz(pool: readonly string[], letzter: string | null, zufall = Math.random()): string {
  const auswahl = pool.filter((s) => s !== letzter);
  return auswahl[Math.min(auswahl.length - 1, Math.floor(zufall * auswahl.length))];
}

// — „Ich kann …“: the competences of the lessons, as the teacher wrote them in the module's grid —

/** The region's „Ich kann …“ with a tick where every station working on it has all its rounds done. */
export function kannListe(pakete: readonly Paket[], modulId: string, bestwerte: Stand['bestwerte']): { text: string; ok: boolean }[] {
  const hier = pakete.filter((p) => p.modul.id === modulId);
  const fertig = (p: Paket) => {
    const n = rundenZahl(p.uebungen.length);
    return n > 0 && rundenGeschafft(bestwerte[p.stunde], n) >= n;
  };
  return kannDerRegion(hier, modulId).map((text) => ({ text, ok: hier.filter((p) => p.kann?.includes(text)).every(fertig) }));
}

/** What the children learn in a region (module): the competences of its stations, each once, in order. */
export function kannDerRegion(pakete: readonly Paket[], modulId: string): string[] {
  const out: string[] = [];
  for (const p of [...pakete].filter((x) => x.modul.id === modulId).sort((a, b) => a.nummer - b.nummer)) for (const k of p.kann ?? []) if (!out.includes(k)) out.push(k);
  return out;
}
