// The sounds of the app, written down as scores for the instruments in klang.ts (rebuilt 24.12.2026; before, sine bells).
// One family: every note is from the scale of C, mostly C D E G A, so whatever overlaps still fits together and with the
// battle music (A minor, the same notes). Good things are wood and glass and go up, a wrong answer is low, soft wood and
// never harsh; things sound like what they are made of. Taps are the quietest: they are heard most.
import { meinPult, spiele, type Material, type Stimme } from './klang';
import { tonAn } from './speicher';

export type TonArt =
  // learning
  | 'waehlen' | 'legen' | 'zuruecklegen' | 'richtig' | 'falsch' | 'serie' | 'fertig' | 'blatt' | 'schritte' | 'landen'
  // rewards
  | 'stern' | 'muenze' | 'truhe' | 'aufstieg' | 'funkeln' | 'klopfen' | 'deckel' | 'licht'
  // things and places
  | 'tipp' | 'auf' | 'zu' | 'dumpf' | 'metall' | 'stoff' | 'hammer' | 'moebel' | 'bauen' | 'tuer' | 'laub' | 'tier' | 'wasser' | 'sticker'
  // fight
  | 'hieb' | 'zauber' | 'treffer' | 'wucht';

/** MIDI number to Hz; 60 is the middle C. */
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const [C4, G4, A4, C5, D5, E5, G5, A5, C6, D6, E6, G6, A6] = [60, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
/** voice(material, MIDI, start, length, loudness) */
const n = (k: Material, note: number, t: number, d: number, v: number): Stimme => ({ k, f: hz(note), t, d, v });
const luft = (f: number, bis: number, t: number, d: number, v: number, eng?: number): Stimme => ({ k: 'luft', f, bis, t, d, v, eng });
const bumm = (f: number, bis: number, t: number, d: number, v: number): Stimme => ({ k: 'koerper', f, bis, t, d, v });
const tropfen = (f: number, bis: number, t: number, d: number, v: number): Stimme => ({ k: 'tropfen', f, bis, t, d, v });
/** Several notes one after the other. */
const lauf = (k: Material, noten: number[], ab: number, takt: number, d: number, v: number) => noten.map((x, i) => n(k, x, ab + i * takt, d, v));

const PARTITUR: Record<TonArt, Stimme[]> = {
  waehlen: [n('holz', C5, 0, 0.12, 0.075)],
  legen: [n('holz', E5, 0, 0.1, 0.06), bumm(210, 130, 0, 0.07, 0.07)],
  zuruecklegen: [n('holz', A4, 0, 0.1, 0.055)],
  richtig: [n('holz', G5, 0, 0.26, 0.12), n('holz', C6, 0.085, 0.4, 0.13), n('glas', C6, 0.085, 0.6, 0.05)],
  falsch: [n('holz', 64, 0, 0.2, 0.1), n('holz', C4, 0.13, 0.34, 0.1)],
  serie: [n('holz', G5, 0, 0.22, 0.11), n('holz', C6, 0.075, 0.24, 0.12), n('holz', E6, 0.15, 0.4, 0.12), n('glas', G6, 0.225, 0.8, 0.06), luft(3000, 6500, 0.1, 0.4, 0.02)],
  fertig: [
    ...lauf('holz', [C5, E5, G5], 0, 0.1, 0.24, 0.11),
    bumm(131, 65, 0.3, 0.3, 0.14),
    ...[C5, G5].map((x) => n('flaeche', x, 0.3, 1.15, 0.05)),
    n('holz', C6, 0.3, 0.5, 0.13),
    ...[C6, E6, G6].map((x, i) => n('glas', x, 0.3 + i * 0.03, 1.1, 0.05)),
  ],
  blatt: [luft(2600, 1500, 0, 0.13, 0.03, 0.7)],
  // six light steps, as long as the hero runs from post to post
  schritte: [0, 0.16, 0.32, 0.48, 0.64, 0.8].flatMap((t, i) => [luft(i % 2 ? 950 : 760, 420, t, 0.05, 0.035), bumm(120, 80, t, 0.05, 0.05)]),
  landen: [bumm(150, 70, 0, 0.12, 0.1), luft(700, 260, 0, 0.14, 0.05)],

  stern: [...lauf('glas', [G5, C6, E6], 0, 0.055, 0.6, 0.07), n('holz', G5, 0, 0.18, 0.06), luft(4000, 7500, 0.08, 0.35, 0.018)],
  muenze: [n('glas', E6, 0, 0.12, 0.07), n('glas', A6, 0.06, 0.34, 0.07), { k: 'metall', f: hz(E6), t: 0, d: 0.08, v: 0.025 }],
  truhe: [
    ...[C4, G4, E5].map((x) => n('flaeche', x, 0, 1.45, 0.055)),
    bumm(131, 65, 0, 0.35, 0.13),
    ...lauf('glas', [C5, E5, G5, C6, E6, G6], 0.02, 0.065, 0.55, 0.065),
    n('holz', C6, 0.42, 0.5, 0.1),
    luft(2500, 7000, 0.1, 0.9, 0.022),
  ],
  aufstieg: [
    ...lauf('holz', [C5, D5, E5, G5, A5, C6], 0, 0.065, 0.2, 0.1),
    bumm(98, 98, 0, 0.12, 0.09),
    bumm(131, 65, 0.42, 0.4, 0.15),
    ...[C5, E5, G5].map((x) => n('flaeche', x, 0.42, 1.05, 0.055)),
    ...[C6, E6, G6].map((x, i) => n('glas', x, 0.42 + i * 0.07, 0.85, 0.06)),
  ],
  funkeln: [n('glas', D6, 0, 0.35, 0.035), n('glas', G6, 0.05, 0.4, 0.035), luft(4500, 8000, 0, 0.25, 0.015)],
  klopfen: [bumm(150, 78, 0, 0.13, 0.15), n('holz', C4, 0, 0.09, 0.09), luft(520, 260, 0, 0.09, 0.05)],
  // the lid: a creak, the latch, and the air that rushes out
  deckel: [luft(420, 980, 0, 0.16, 0.05, 9), bumm(170, 70, 0.05, 0.2, 0.15), n('holz', C4, 0.05, 0.12, 0.09), luft(500, 4200, 0.06, 0.5, 0.06)],
  licht: [n('glas', C5, 0, 0.6, 0.09), n('flaeche', C5, 0, 0.5, 0.05), n('holz', C5, 0, 0.2, 0.06)],

  tipp: [n('holz', G5, 0, 0.055, 0.045)],
  auf: [luft(480, 2300, 0, 0.3, 0.05), n('glas', G5, 0.12, 0.3, 0.025)],
  zu: [luft(1900, 460, 0, 0.28, 0.045)],
  dumpf: [bumm(140, 62, 0, 0.16, 0.14), luft(420, 180, 0, 0.12, 0.05)],
  metall: [{ k: 'metall', f: hz(D5), t: 0, d: 0.7, v: 0.09 }, bumm(180, 110, 0, 0.08, 0.06)],
  stoff: [luft(1700, 800, 0, 0.16, 0.05, 0.6), luft(1300, 2100, 0.11, 0.14, 0.03, 0.6)],
  hammer: [{ k: 'metall', f: hz(A4), t: 0, d: 0.6, v: 0.12 }, bumm(170, 80, 0, 0.12, 0.13), luft(5200, 3200, 0, 0.09, 0.05)],
  moebel: [bumm(165, 85, 0, 0.13, 0.13), n('holz', G4, 0, 0.12, 0.08), n('holz', C4, 0.085, 0.1, 0.05)],
  bauen: [...[0, 0.16, 0.32].flatMap((t, i) => [n('holz', C4 + i * 2, t, 0.09, 0.1), bumm(180, 95, t, 0.08, 0.11)]), ...lauf('glas', [G5, C6, E6], 0.52, 0.07, 0.6, 0.06), luft(900, 300, 0.48, 0.3, 0.03)],
  tuer: [luft(330, 640, 0, 0.2, 0.04, 10), bumm(125, 70, 0.2, 0.14, 0.13), n('holz', C4, 0.2, 0.08, 0.06)],
  laub: [luft(3400, 2400, 0, 0.14, 0.04, 0.6), luft(2700, 3900, 0.12, 0.17, 0.032, 0.6), luft(3300, 2500, 0.27, 0.12, 0.02, 0.6)],
  tier: [tropfen(1500, 2300, 0, 0.07, 0.05), tropfen(1700, 2500, 0.11, 0.08, 0.05)],
  wasser: [tropfen(330, 760, 0, 0.09, 0.09), tropfen(420, 1050, 0.1, 0.07, 0.06), luft(900, 1700, 0, 0.18, 0.02)],
  sticker: [tropfen(260, 620, 0, 0.07, 0.1), n('holz', C5, 0.05, 0.12, 0.06)],

  hieb: [luft(700, 2600, 0, 0.17, 0.07, 1.4)],
  zauber: [tropfen(440, 1320, 0, 0.26, 0.05), ...lauf('glas', [C6, E6], 0.04, 0.06, 0.3, 0.04), luft(900, 3400, 0, 0.3, 0.035)],
  treffer: [bumm(190, 58, 0, 0.18, 0.15), luft(2200, 500, 0, 0.13, 0.08), n('holz', G4, 0, 0.1, 0.07)],
  wucht: [bumm(112, 60, 0, 0.42, 0.15), luft(420, 130, 0, 0.36, 0.1), luft(1500, 600, 0.05, 0.3, 0.02)],
};

/** The voices of a sound. Pure, for the test and for measuring. */
export const partitur = (art: TonArt): Stimme[] => PARTITUR[art];

/** How many steps of the major scale a sound is lifted: a run of right answers climbs a little each time (at most five). */
const LEITER = [0, 2, 4, 5, 7, 9];
export const lift = (stufe: number) => 2 ** (LEITER[Math.max(0, Math.min(LEITER.length - 1, Math.floor(stufe)))] / 12);

/** Sounds that would tire the ear when each one is exactly the same: they differ a little, as a real thing does. */
const LEBT = new Set<TonArt>(['tipp', 'waehlen', 'legen', 'zuruecklegen', 'blatt', 'schritte', 'klopfen', 'hammer', 'laub', 'tier', 'treffer', 'hieb', 'dumpf', 'moebel', 'stoff']);
const zuletzt = new Map<TonArt, number>();

/** `stufe`: steps up the scale (see `lift`). */
export function ton(art: TonArt, stufe = 0) {
  if (!tonAn()) return;
  const p = meinPult();
  if (!p) return;
  const jetzt = p.c.currentTime;
  // The same sound twice at the same moment would only be louder.
  if (jetzt - (zuletzt.get(art) ?? -1) < 0.045) return;
  zuletzt.set(art, jetzt);
  const hoch = lift(stufe) * (LEBT.has(art) ? 1 + (Math.random() - 0.5) * 0.05 : 1);
  const laut = LEBT.has(art) ? 0.85 + Math.random() * 0.15 : 1;
  for (const s of PARTITUR[art]) spiele(p, { ...s, f: s.f * hoch, bis: s.bis && s.bis * hoch, v: s.v * laut }, jetzt + 0.005);
}

/** Syllables of a spoken line, as a murmur in the speaker's own pitch: how many and how high follows from the text.
 *  Never words, and short: the line itself is to be read. */
export function gemurmel(text: string, tief: number): Stimme[] {
  const woerter = text.split(/\s+/).filter(Boolean).slice(0, 6);
  const frage = text.trim().endsWith('?');
  return woerter.map((w, i) => {
    const schritt = [0, 2, -3, 4, -1, 2][(w.length + i) % 6] + (i === woerter.length - 1 ? (frage ? 5 : -2) : 0);
    const f = hz(tief + schritt);
    return { k: 'stimme', f, bis: f * (frage && i === woerter.length - 1 ? 1.25 : 0.92), t: i * 0.105, d: 0.09 + Math.min(4, w.length) * 0.008, v: 0.07 };
  });
}
export function sprechen(text: string, tief: number) {
  if (!tonAn()) return;
  const p = meinPult();
  if (p) for (const s of gemurmel(text, tief)) spiele(p, s, p.c.currentTime + 0.12);
}
