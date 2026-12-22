// A boss as a picture, and the clock for „Das dauert länger als sonst“. On its own, so the map can show the boss's band
// without loading the whole boss fight and the projector (Boss.tsx comes when a fight runs, 22.12.2026).
import { useEffect, useRef, useState } from 'react';
import { BOSSE } from '../boss';
import { GOLEM, RAETSELDRACHE, TINTENKRAKE, type Figur } from '../figuren';
import { FigurBild } from '../figuren/Figur';

/** After this long without an answer the page offers „Nochmal“ (design rules, „Lädt“). */
export const LANGSAM_MS = 10_000;

/** True when `busy` has lasted 10 s. */
export function useLangsam(busy: boolean): boolean {
  const [langsam, setLangsam] = useState(false);
  useEffect(() => {
    setLangsam(false);
    if (!busy) return;
    const t = window.setTimeout(() => setLangsam(true), LANGSAM_MS);
    return () => window.clearTimeout(t);
  }, [busy]);
  return langsam;
}

/** The boss's last move and a count that starts it again: hit when its life points drop, attack when the class loses a
 *  heart (the class got less than half right; 27.11.2026, shown on the projector). */
function useZug(lp: number | undefined, herzen: number | undefined): { art: 'treffer' | 'angriff' | null; n: number } {
  const vorher = useRef({ lp, herzen });
  const [zug, setZug] = useState<{ art: 'treffer' | 'angriff' | null; n: number }>({ art: null, n: 0 });
  useEffect(() => {
    const v = vorher.current;
    if (herzen !== undefined && v.herzen !== undefined && herzen < v.herzen) setZug((z) => ({ art: 'angriff', n: z.n + 1 }));
    else if (lp !== undefined && v.lp !== undefined && lp < v.lp) setZug((z) => ({ art: 'treffer', n: z.n + 1 }));
    vorher.current = { lp, herzen };
  }, [lp, herzen]);
  return zug;
}

/** The bosses as moving figures (figuren/), in the order of BOSSE, and what each does while it waits. */
const BOSS_FIGUR: { figur: Figur; ruhe: string }[] = [
  { figur: GOLEM, ruhe: 'stampfen' },
  { figur: TINTENKRAKE, ruhe: 'schweben' },
  { figur: RAETSELDRACHE, ruhe: 'flattern' },
];

/** A boss. From 100 px on it moves: it idles, flinches when `lp` drops (a hit) and falls when beaten. */
export function BossBild({ boss, size = 320, gefallen = false, lp, herzen }: { boss: number; size?: number; gefallen?: boolean; lp?: number; herzen?: number }) {
  const zug = useZug(lp, herzen);
  const bewegt = size >= 100;
  const { figur, ruhe } = BOSS_FIGUR[boss] ?? BOSS_FIGUR[0];
  return (
    <FigurBild
      key={zug.n}
      figur={figur}
      titel={BOSSE[boss]?.name ?? 'Boss'}
      className={`lq-boss-bild ${gefallen ? 'gefallen' : ''}`}
      breite={size}
      lebendig={bewegt}
      pose={gefallen ? 'besiegt' : 'lauern'}
      animation={!bewegt ? undefined : gefallen ? 'treffer' : (zug.art ?? ruhe)}
      danach={bewegt && !gefallen ? ruhe : undefined}
    />
  );
}
