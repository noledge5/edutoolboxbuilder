// What the hero does with something new on him (24.12.2026): which place changed, the move, and when the new look shows. Clothes,
// hats, eyes and hair change in the middle of a turn, while only the edge of the hero is to be seen; a tool lands in the
// hand and shows what it can do; a companion and a background arrive and he is glad.
import { frisurVon, haarfarbeVon, mundVon, standardTeil, type Avatar, type Slot } from '../teile';
import { angriffVon, angriffZug } from './angriff';

export type Wechsel = Slot | 'frisur' | 'haarfarbe' | 'mund' | 'haut';

const PLAETZE: Slot[] = ['kopf', 'kleidung', 'augen', 'werkzeug', 'begleiter', 'hintergrund'];
const teil = (a: Avatar, s: Slot) => a[s] ?? standardTeil(s)?.id ?? '';

/** The place in which two looks differ (`zuerst` if that one does, else the first in the order a child sees it), or none. */
export function wechsel(alt: Avatar, neu: Avatar, zuerst?: Wechsel): Wechsel | null {
  if (zuerst === 'frisur' && frisurVon(alt) !== frisurVon(neu)) return zuerst;
  const platz = PLAETZE.find((s) => s === zuerst);
  if (platz && teil(alt, platz) !== teil(neu, platz)) return platz;
  for (const s of PLAETZE) if (teil(alt, s) !== teil(neu, s)) return s;
  if (frisurVon(alt) !== frisurVon(neu)) return 'frisur';
  if (haarfarbeVon(alt) !== haarfarbeVon(neu)) return 'haarfarbe';
  if (mundVon(alt) !== mundVon(neu)) return 'mund';
  if ((alt.haut ?? 0) !== (neu.haut ?? 0)) return 'haut';
  return null;
}

/** How long a picture flies from its tile to the hero, in ms. */
export const FLUG = 300;
/** Middle of the turn `wirbel` (0.95 s), when the hero is seen from the edge. */
const HALB_GEDREHT = 385;

export interface Zug {
  /** The move (figuren/animationen.ts) and when it starts, in ms. */
  bewegung: string;
  ab: number;
  /** When the new look shows, in ms. */
  zeigen: number;
  /** Sparks when it does. */
  funken: boolean;
}

export function zugFuer(was: Wechsel, neu: Avatar): Zug {
  const id = was in neu ? String(neu[was as keyof Avatar] ?? '') : 'x';
  // Taken off: just gone, with a nod.
  if ((was === 'kopf' || was === 'werkzeug' || was === 'begleiter') && !id) return { bewegung: 'nicken', ab: 0, zeigen: 0, funken: false };
  switch (was) {
    case 'werkzeug':
      return { bewegung: angriffZug(angriffVon(id)), ab: FLUG, zeigen: FLUG - 20, funken: true };
    case 'begleiter':
    case 'hintergrund':
      return { bewegung: 'jubeln', ab: FLUG - 40, zeigen: FLUG - 20, funken: true };
    case 'haut':
    case 'haarfarbe':
    case 'mund':
      return { bewegung: was === 'mund' ? 'nicken' : 'wippen', ab: 0, zeigen: 0, funken: false };
    default:
      return { bewegung: 'wirbel', ab: 0, zeigen: HALB_GEDREHT, funken: true };
  }
}
