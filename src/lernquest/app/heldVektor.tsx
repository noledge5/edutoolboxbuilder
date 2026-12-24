// The hero in the app as the vector figure of the workshop (Stufe E, Teil 4): the saved `Avatar` (src/lernquest/teile.ts)
// becomes the hero's look (figuren/held.tsx), its hat, tool and companion become items, the background a scene behind.
// avatar.tsx uses these unless something worn exists only as an uploaded picture (a part made on the teacher page).
import { AUGEN_ARTEN, FigurBild, FRISUR_ARTEN, held, heldRaum, HINTERGRUENDE, ITEMS, KLEIDUNG } from '../figuren';
import type { Aussehen, Item } from '../figuren';
import { alleFrisuren, angelegt, frisurVon, haarfarbeVon, mundVon, SLOTS } from '../teile';
import type { Avatar, Teil } from '../teile';
import { STILL } from '../figuren/zeichnen';

/** The look of a saved avatar (old saves included: `figur`, missing places, unknown ids fall back). */
export function aussehenVon(a: Avatar): Aussehen {
  return { haut: a.haut, frisur: frisurVon(a), haarfarbe: haarfarbeVon(a), mund: mundVon(a), augen: angelegt(a, 'augen')?.id, kleidung: angelegt(a, 'kleidung')?.id, haube: !!ITEM.get(angelegt(a, 'kopf')?.id ?? '')?.haube };
}

const ITEM = new Map(ITEMS.map((i) => [i.id, i]));
/** Hat, tool and companion worn, as items. */
export function itemsVon(a: Avatar): Item[] {
  return (['kopf', 'werkzeug', 'begleiter'] as const).flatMap((s) => {
    const i = ITEM.get(angelegt(a, s)?.id ?? '');
    return i ? [i] : [];
  });
}

/** A part has a vector drawing (built-in, or an own part of the teacher that Claude has drawn by its id). */
export function hatVektor(t: Teil): boolean {
  return ITEM.has(t.id) || t.id in KLEIDUNG || AUGEN_ARTEN.includes(t.id) || HINTERGRUENDE.some((h) => h.id === t.id);
}

/** Something worn that only exists as an uploaded picture (an own part not drawn yet): then the hero is drawn the
 *  older way, with that picture. */
export function nurAlsBild(a: Avatar): boolean {
  if (SLOTS.some(({ slot }) => {
    const t = angelegt(a, slot);
    return t?.eigen && !hatVektor(t);
  }))
    return true;
  const f = alleFrisuren().find((x) => x.id === frisurVon(a));
  return !!f?.eigen && !FRISUR_ARTEN.includes(f.id);
}

/** Crops of the 240 × 240 hero picture. */
export const HELD_AUSSCHNITT = {
  ganz: '0 0 240 240',
  /** Head and shoulders, for small round pictures. */
  kopf: '50 6 140 140',
  /** The head alone, for choosing hair. */
  gesicht: '54 8 132 132',
  /** The lower face, for choosing a mouth. */
  mund: '88 106 64 52',
  augen: '70 56 100 76',
  kleidung: '70 126 100 104',
} as const;

/** How far the hero rises in a move (figure units), so a jump is not cut off at the top. */
const SPRUNG: Record<string, number> = { jubeln: 22, huepfen: 30, wirbel: 30, rennen: 14, stolpern: 16, recken: 14, schlag: 24, zauber: 20 };

/** A crop of the hero made bigger when something reaches out of it (27.11.2026: tall hats, high hair and jumps were cut
 *  off at the top, companions at the left): it grows evenly, the hero keeps standing where it stood and gets a little
 *  smaller. `links` counts only for crops that show the whole hero. `k` scales the old crop into the new one (for the
 *  background). */
export function mitPlatz(ausschnitt: string, { oben, links }: { oben: number | null; links?: number | null }): { vb: string; k: number; x: number; y: number; ox: number; oy: number } {
  const [ox, oy, w, h] = ausschnitt.split(' ').map(Number);
  const rand = 4;
  const mitte = ox + w / 2;
  const kOben = oben !== null && oben - rand < oy ? (oy + h - (oben - rand)) / h : 1;
  const kLinks = links != null && oy + h > 200 && links - rand < ox ? (mitte - (links - rand)) / (w / 2) : 1;
  const k = Math.max(1, kOben, kLinks);
  if (k === 1) return { vb: ausschnitt, k, x: ox, y: oy, ox, oy };
  const nw = w * k;
  const nh = h * k;
  const x = mitte - nw / 2;
  const y = oy + h - nh;
  return { vb: [x, y, nw, nh].map((n) => Math.round(n * 10) / 10).join(' '), k, x, y, ox, oy };
}

/** The whole hero on its background. `lebendig`: blinks and breathes (one clock per picture, so only where it is the
 *  main thing). `animation`: a move (figuren/animationen.ts); a living hero goes back to breathing after it. */
export function HeldBild({ avatar, ausschnitt = HELD_AUSSCHNITT.ganz, className, lebendig = false, ohneHintergrund = false, pose, animation, blick }: { avatar: Avatar; ausschnitt?: string; className?: string; lebendig?: boolean; ohneHintergrund?: boolean; pose?: string; animation?: string; blick?: readonly [number, number] }) {
  const bg = ohneHintergrund ? undefined : HINTERGRUENDE.find((h) => h.id === angelegt(avatar, 'hintergrund')?.id);
  const items = itemsVon(avatar);
  const aussehen = aussehenVon(avatar);
  const raum = heldRaum(aussehen.frisur, items);
  const r = mitPlatz(ausschnitt, { oben: raum.oben - (SPRUNG[animation ?? ''] ?? 0), links: raum.links });
  return (
    <svg className={className} viewBox={r.vb} aria-hidden focusable="false" data-held="vektor">
      {bg && (r.k === 1 ? bg.zeichnung(0) : <g transform={`translate(${r.x} ${r.y}) scale(${r.k}) translate(${-r.ox} ${-r.oy})`}>{bg.zeichnung(0)}</g>)}
      <FigurBild figur={held(aussehen)} items={items} breite={240} lebendig={lebendig} pose={pose} animation={animation ?? (lebendig ? 'atmen' : undefined)} danach={lebendig ? 'atmen' : undefined} blick={blick} />
    </svg>
  );
}

/** The hero as a figure on a stage (24.12.2026): nothing of it is cut off, so capes, swords and jumps reach out of its box,
 *  and it has no background of its own. `danach`: what it does after the move (default breathing). */
export function HeldFigur({ avatar, className, pose, animation, danach = 'atmen', blick, spiegeln, breite = 240, ohneTier = false }: { avatar: Avatar; className?: string; pose?: string; animation?: string; danach?: string; blick?: readonly [number, number]; spiegeln?: boolean; breite?: number; ohneTier?: boolean }) {
  return (
    <FigurBild
      figur={held(aussehenVon(avatar))}
      items={ohneTier ? itemsVon(avatar).filter((i) => i.platz !== 'begleiter') : itemsVon(avatar)}
      breite={breite}
      className={className}
      pose={pose}
      animation={animation ?? danach}
      danach={danach}
      blick={blick}
      spiegeln={spiegeln}
    />
  );
}

/** The head with the chosen hair and mouth (no items, no background; without the hat the hair is whole again). */
export function HeldKopfBild({ avatar, nah }: { avatar: Avatar; nah?: boolean }) {
  return (
    <svg viewBox={nah ? HELD_AUSSCHNITT.mund : HELD_AUSSCHNITT.gesicht} aria-hidden focusable="false" data-held="vektor">
      <FigurBild figur={held(aussehenVon({ ...avatar, kopf: '' }))} breite={240} lebendig={false} />
    </svg>
  );
}

/** One part alone for the grid, the shop and the chest: an item in its own frame, eyes and clothes on the hero. */
export function HeldTeilBild({ teil, avatar = {}, className }: { teil: Teil; avatar?: Avatar; className?: string }) {
  const item = ITEM.get(teil.id);
  if (item) {
    const [x, y, w, h] = item.rahmen;
    const s = Math.max(w, h) * 1.08;
    return (
      <svg className={className} viewBox={`${x + w / 2 - s / 2} ${y + h / 2 - s / 2} ${s} ${s}`} aria-hidden focusable="false" data-held="vektor">
        {item.zeichnung(STILL)}
      </svg>
    );
  }
  if (teil.slot === 'hintergrund') {
    const bg = HINTERGRUENDE.find((b) => b.id === teil.id);
    return (
      <svg className={className} viewBox="0 0 240 240" aria-hidden focusable="false" data-held="vektor">
        {bg?.zeichnung(0)}
      </svg>
    );
  }
  const a = { ...avatar, [teil.slot]: teil.id };
  return (
    <svg className={className} viewBox={teil.slot === 'augen' ? HELD_AUSSCHNITT.augen : HELD_AUSSCHNITT.kleidung} aria-hidden focusable="false" data-held="vektor">
      <FigurBild figur={held(aussehenVon(a))} breite={240} lebendig={false} />
    </svg>
  );
}
