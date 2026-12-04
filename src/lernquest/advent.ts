// The Advent calendar of Lernquest (04.12.2026, in the Varianten-Labor until the user decides): 24 doors from 1 to 24
// December. A door opens with a learning day (any round that day – the server keeps the days in `tage`, so it works on
// every device, without a server change and without coins). Variant „nachholen“: each learning day also opens the oldest
// missed door before it. Behind every door one of the 24 companions, the rarest last.

export const ADVENT_TUEREN = 24;

/** The day of Advent (1–24) for a date „YYYY-MM-DD“, else null. */
export function adventTag(tag: string): number | null {
  const m = /^(\d{4})-12-(\d{2})$/.exec(tag);
  if (!m) return null;
  const n = Number(m[2]);
  return n >= 1 && n <= ADVENT_TUEREN ? n : null;
}

/** The doors that are open on `tag`: the days with learning up to today, and with `nachholen` for each of them the
 *  oldest missed door before it (processed day by day, so learning never opens a door in advance). */
export function offeneTueren(tage: string[], tag: string, nachholen: boolean): Set<number> {
  const heute = adventTag(tag);
  const offen = new Set<number>();
  if (heute === null) return offen;
  const jahr = tag.slice(0, 4);
  const lerntage = [...new Set(tage.filter((t) => t.startsWith(`${jahr}-12-`)).map(adventTag))].filter((n): n is number => n !== null && n <= heute).sort((a, b) => a - b);
  for (const d of lerntage) {
    offen.add(d);
    if (!nachholen) continue;
    for (let v = 1; v < d; v++)
      if (!offen.has(v) && !lerntage.includes(v)) {
        offen.add(v);
        break;
      }
  }
  return offen;
}

export type TuerZustand = 'offen' | 'heute' | 'verpasst' | 'zu';

/** How a door looks: open; today and still waiting for a round; missed (a past day without learning); not yet (future). */
export function tuerZustand(n: number, offen: Set<number>, tag: string): TuerZustand {
  const heute = adventTag(tag) ?? 0;
  if (offen.has(n)) return 'offen';
  if (n === heute) return 'heute';
  return n < heute ? 'verpasst' : 'zu';
}
