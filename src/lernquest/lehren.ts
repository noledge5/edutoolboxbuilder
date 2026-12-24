// How a round teaches (23.12.2026): old exercises mixed into new rounds, what a wrong answer was mixed up with, and help
// for the third try. Research behind it: docs/lernquest-duolingo.md (mixed practice, feedback with information).
// Pure, so it is tested without a browser.
import { zumLegen } from './formate';
import { ABSTAND, faellig, gleich, tagNummer, type Antwort } from './rules';
import type { Stand, Uebung } from './types';

// — Mixing in what the child knows —

/** Old exercises in a station's second and third round. The first round introduces and stays on its own subject. */
export const EINSTREUEN = 2;

/**
 * Cards of earlier stations (`karten`: their keys) to mix into round `runde`: what is due first, then what half its gap
 * is over for – a card met too early would show nothing about remembering (`karteNach`).
 */
export function zumEinstreuen(leitner: Stand['leitner'], karten: string[], tag: string, runde: number): string[] {
  if (runde < 1) return [];
  const jetzt = tagNummer(tag);
  const da = new Set(karten);
  const dran = faellig(leitner, jetzt, da);
  const vorbei = ([box, due]: [number, number]) => (jetzt - due + ABSTAND[box]) / ABSTAND[box];
  const bald = karten.filter((k) => leitner[k] && leitner[k][1] > jetzt && vorbei(leitner[k]) >= 0.5).sort((a, b) => vorbei(leitner[b]) - vorbei(leitner[a]) || (a < b ? -1 : 1));
  return [...dran, ...bald].slice(0, EINSTREUEN);
}

/** The first one after the second exercise, the next at the end: there it also keeps a mistake in the last exercise from
 *  coming back right away. */
export function eingestreut<T>(eigene: T[], alte: T[]): T[] {
  if (!alte.length) return eigene;
  const mitte = Math.min(2, eigene.length);
  return [...eigene.slice(0, mitte), alte[0], ...eigene.slice(mitte), ...alte.slice(1)];
}

// — What was it mixed up with? —

/** The wrong answer in words: what the child picked or typed. Null where a single text does not say it. */
export function falscheAntwort(u: Uebung, a: Antwort | null): string | null {
  if (!a) return null;
  if (u.art === 'waehlen' && a.art === 'waehlen') {
    const falsch = a.gewaehlt.filter((i) => !u.richtig.includes(i));
    return falsch.length === 1 ? (u.optionen[falsch[0]] ?? null) : null;
  }
  if (u.art === 'bild' && a.art === 'bild') return a.gewaehlt === u.richtig ? null : (u.bilder[a.gewaehlt] ?? null);
  if (u.art === 'schreiben' && a.art === 'schreiben') return u.loesungen.some((l) => gleich(l, a.text)) ? null : a.text.trim() || null;
  if (u.art === 'buchstaben' && a.art === 'buchstaben') return gleich(u.wort, a.text) ? null : a.text || null;
  if (u.art === 'luecke' && a.art === 'luecke') {
    const falsch = a.gelegt.filter((w, i) => !gleich(w, u.teile[2 * i + 1] ?? ''));
    return falsch.length === 1 ? falsch[0] : null;
  }
  return null;
}

/** A question short enough to stand in a sentence under the answer. */
const KURZ = 70;
const istBild = (x: string) => !/[\p{L}\p{N}]/u.test(x);

/**
 * What the wrong answer really is: the sentence written for it (`denkfehler`), else what the other exercises of the
 * station know about it („dog“ gehört zu „Hund“). Null when nobody knows – then the general explanation has to do.
 */
export function verwechslung(u: Uebung, a: Antwort | null, andere: Uebung[]): string | null {
  const falsch = falscheAntwort(u, a);
  if (!falsch) return null;
  const eigen = u.denkfehler?.find((d) => gleich(d.antwort, falsch));
  if (eigen) return eigen.satz;
  if (u.art === 'luecke' || falsch.startsWith('img:')) return null;
  const sagt = (partner: string) => (istBild(falsch) ? `Das Bild zeigt „${partner}“.` : istBild(partner) ? null : `„${falsch}“ gehört zu „${partner}“.`);
  for (const v of andere) {
    if (v.id === u.id) continue;
    if (v.art === 'bild' && !v.bilder[v.richtig]?.startsWith('img:')) {
      if (v.bilder[v.richtig] === falsch) return sagt(v.wort);
    }
    if (v.art === 'paare') {
      // Only a word with one partner: „groß“ for both big and large explains nothing.
      const partner = v.paare.flatMap(([l, r]) => (gleich(l, falsch) ? [r] : gleich(r, falsch) ? [l] : []));
      if (partner.length === 1 && partner[0].length <= KURZ) return sagt(partner[0]);
    }
    if (v.art === 'schreiben' || v.art === 'buchstaben') {
      const loesungen = v.art === 'schreiben' ? v.loesungen : [v.wort];
      if (v.aussage && v.aussage.length <= KURZ && loesungen.some((l) => gleich(l, falsch))) return sagt(v.aussage);
    }
  }
  return null;
}

// — Help for the third try —

/**
 * The same exercise with a hand to hold, for a child that missed it twice: only the right answer and the one it mixed it
 * up with, no tiles too many, letters to lay instead of an empty field. The same object where there is nothing to help.
 */
export function mitStuetze(u: Uebung, a: Antwort | null): Uebung {
  switch (u.art) {
    case 'waehlen': {
      if (u.richtig.length !== 1 || u.optionen.length < 3) return u;
      const gewaehlt = a?.art === 'waehlen' ? a.gewaehlt.find((i) => i !== u.richtig[0] && i < u.optionen.length) : undefined;
      const falsch = gewaehlt ?? u.optionen.findIndex((_, i) => i !== u.richtig[0]);
      const bleibt = [u.richtig[0], falsch].sort((x, y) => x - y);
      return { ...u, optionen: bleibt.map((i) => u.optionen[i]), richtig: [bleibt.indexOf(u.richtig[0])] };
    }
    case 'bild': {
      if (u.bilder.length < 3) return u;
      const falsch = a?.art === 'bild' && a.gewaehlt !== u.richtig && a.gewaehlt < u.bilder.length ? a.gewaehlt : u.bilder.findIndex((_, i) => i !== u.richtig);
      const bleibt = [u.richtig, falsch].sort((x, y) => x - y);
      return { ...u, bilder: bleibt.map((i) => u.bilder[i]), richtig: bleibt.indexOf(u.richtig) };
    }
    case 'luecke': {
      const loesung = u.teile.filter((_, i) => i % 2 === 1);
      // One gap with one tile left would give it away: there one wrong tile stays.
      if (loesung.length > 1) return u.kacheln.length > loesung.length ? { ...u, kacheln: loesung } : u;
      if (u.kacheln.length < 3) return u;
      const falsch = (a?.art === 'luecke' && a.gelegt.find((w) => !gleich(w, loesung[0]))) || u.kacheln.find((w) => !gleich(w, loesung[0]));
      return falsch ? { ...u, kacheln: [loesung[0], falsch] } : u;
    }
    case 'schreiben':
      return zumLegen(u);
    case 'buchstaben':
      return u.extra ? { ...u, extra: '' } : u;
    default:
      return u;
  }
}
