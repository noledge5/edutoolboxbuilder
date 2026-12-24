// The village smithy (23.12.2026, wished for since 25.11.2026): two things of one rarity become one random thing of the next
// rarity. Legendary things are left out. Drawn and checked by the server (`lq_schmieden` in
// supabase/migrations/20261214_lernquest_dorf_zwei.sql); these rules only decide what the smithy offers.
import { istAnbau, MOEBEL, moebel, type Moebel } from './moebel';
import { alleFrisuren, alleTeile, angelegt, ausGeschichte, frisurTeil, frisurVon, type Teil } from './teile';
import type { Stand } from './types';

/** A thing in the smithy: a hero part, a hair or a piece of furniture. */
export type Ware = { art: 'teil'; teil: Teil } | { art: 'moebel'; moebel: Moebel };
export const wareId = (w: Ware) => (w.art === 'teil' ? w.teil.id : w.moebel.id);
export const wareName = (w: Ware) => (w.art === 'teil' ? w.teil.name : w.moebel.name);
export const wareSelten = (w: Ware) => (w.art === 'teil' ? w.teil.seltenheit : w.moebel.seltenheit);

function alleWaren(): Ware[] {
  return [
    ...alleTeile().map((teil): Ware => ({ art: 'teil', teil })),
    ...alleFrisuren().map((f): Ware => ({ art: 'teil', teil: frisurTeil(f) })),
    ...MOEBEL.map((x): Ware => ({ art: 'moebel', moebel: x })),
  ];
}
export const ware = (id: string): Ware | undefined => {
  const x = moebel(id);
  return x ? { art: 'moebel', moebel: x } : alleWaren().find((w) => wareId(w) === id);
};

/** What is in use and therefore safe from the fire: worn, standing in the room or in front of the house. */
export function benutzt(stand: Pick<Stand, 'avatar'>, raum: readonly string[]): Set<string> {
  const worn = (['kopf', 'augen', 'kleidung', 'werkzeug', 'begleiter', 'hintergrund'] as const).flatMap((s) => angelegt(stand.avatar, s)?.id ?? []);
  return new Set([...worn, `frisur-${frisurVon(stand.avatar)}`, ...raum]);
}

/** What the child can put on the anvil: owned, not a start or story thing, not legendary, not in use. */
export function schmiedbar(stand: Pick<Stand, 'avatar' | 'inventar' | 'moebel'>, raum: readonly string[]): Ware[] {
  const inUse = benutzt(stand, raum);
  const besitz = new Set([...stand.inventar, ...(stand.moebel ?? [])]);
  return alleWaren().filter((w) => {
    const id = wareId(w);
    if (!besitz.has(id) || inUse.has(id) || wareSelten(w) >= 4) return false;
    return w.art === 'moebel' ? !w.moebel.start && !w.moebel.quest : !w.teil.start && !ausGeschichte(w.teil);
  });
}

/** How many new things of the next rarity are still out there; 0: the smithy cannot forge this rarity any more. */
export function schmiedeZiele(stand: Pick<Stand, 'inventar' | 'moebel' | 'anbauten'>, seltenheit: number): number {
  const besitz = new Set([...stand.inventar, ...(stand.moebel ?? [])]);
  return alleWaren().filter((w) => {
    if (wareSelten(w) !== seltenheit + 1 || besitz.has(wareId(w))) return false;
    return w.art === 'moebel' ? !w.moebel.start && !w.moebel.quest && (!istAnbau(w.moebel) || !!stand.anbauten) : !w.teil.start && !w.teil.aus && !w.teil.nurLaden;
  }).length;
}
