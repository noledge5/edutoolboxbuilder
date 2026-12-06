// Wochenüberblick for the teacher (Paket 1 der Duolingo-Studie, 06.12.2026): one card at the top of a class that is
// read without a click. Duolingo for Schools ends in 2027 because teachers hardly used its dashboard; so this shows only
// four things: weekly goals, who needs help, what wobbles, who has been away. Counted like the evaluation
// (`klassenAuswertung`), never twice. Pure, so it is tested without a browser.
import { schwerer, type RegionAuswertung, type SchwereAufgabe } from './auswertung';
import { heute, tagPlus, woche, WOCHENZIEL } from './rules';

/** Days without Lernquest after which a child counts as away. */
export const WEG_TAGE = 7;
/** Exercises the overview shows. */
export const WACKELT_ZAHL = 3;

/** A child as the overview needs it (`KindInfo` of the server). */
export interface UeberblickKind {
  id: string;
  name: string;
  tage: string[];
  /** Last time the child was in Lernquest (ISO); null: never. */
  zuletzt: string | null;
}

export interface Wochenueberblick {
  kinder: number;
  /** Children with the weekly goal this week and last week. */
  ziel: number;
  zielLetzteWoche: number;
  /** Children who need help in at least one competence („Brauchen Hilfe“ in the evaluation), and where. */
  hilfe: { name: string; wo: string[] }[];
  /** The exercises the class answered wrong most often last time, over all regions (`schwersteAufgaben`). */
  wackelt: SchwereAufgabe[];
  /** Children not in Lernquest for `WEG_TAGE` days or more; `nie`: never logged in. */
  weg: { name: string; nie: boolean }[];
}

export function wochenUeberblick(kinder: UeberblickKind[], regionen: RegionAuswertung[], jetzt = new Date()): Wochenueberblick {
  const tag = heute(jetzt);
  const vorher = tagPlus(tag, -7);
  const grenze = jetzt.getTime() - WEG_TAGE * 86_400_000;
  return {
    kinder: kinder.length,
    ziel: kinder.filter((k) => woche(k.tage, tag).diese >= WOCHENZIEL).length,
    zielLetzteWoche: kinder.filter((k) => woche(k.tage, vorher).diese >= WOCHENZIEL).length,
    hilfe: kinder.flatMap((k) => {
      const wo = [...new Set(regionen.flatMap((r) => r.zeilen.filter((z) => z.kinder[k.id]?.hilfe).map((z) => z.name)))];
      return wo.length ? [{ name: k.name, wo }] : [];
    }),
    wackelt: regionen
      .flatMap((r) => r.schwer)
      .sort(schwerer)
      .slice(0, WACKELT_ZAHL),
    weg: kinder.flatMap<{ name: string; nie: boolean }>((k) => (!k.zuletzt ? [{ name: k.name, nie: true }] : Date.parse(k.zuletzt) <= grenze ? [{ name: k.name, nie: false }] : [])),
  };
}
