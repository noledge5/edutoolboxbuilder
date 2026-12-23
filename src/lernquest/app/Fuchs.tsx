// The fox who guides the children through Lernquest (Stufe E). Drawn by the figure system (src/lernquest/figuren/);
// this file only keeps the app's short names for it.
import { createContext, useContext, type ReactNode } from 'react';
import { FigurBild, FUCHS, ITEMS } from '../figuren';
import { FUCHS_ZUEGE, Kitzeln } from './Kitzeln';

/** The hat the fox wears for the weekly goals reached (Varianten-Labor 06.12.2026, `WOCHEN_MEILENSTEINE` in selbst.ts):
 *  an item id of figuren/items-kopf.tsx, or null. Set once for the whole app (KinderApp). */
export const FuchsHut = createContext<string | null>(null);

export type FuchsPose = 'stehen' | 'winken' | 'jubeln' | 'denken' | 'troesten';

/** What the fox does first in each pose, and then for ever (moves: src/lernquest/figuren/animationen.ts). */
const BEWEGUNG: Record<FuchsPose, { zuerst?: string; danach: string }> = {
  stehen: { danach: 'atmen' },
  winken: { zuerst: 'winken', danach: 'wedeln' },
  jubeln: { zuerst: 'jubeln', danach: 'wedeln' },
  denken: { danach: 'atmen' },
  troesten: { zuerst: 'seufzen', danach: 'atmen' },
};

/** The fox in a pose, moving by itself; a new pose starts its move again. */
export function Fuchs({
  pose = 'stehen',
  groesse = 160,
  animation,
  className,
  titel,
  hut,
}: {
  pose?: FuchsPose;
  groesse?: number;
  animation?: string;
  className?: string;
  titel?: string;
  /** A hat for this picture only (else the app's `FuchsHut`). */
  hut?: string | null;
}) {
  const kontext = useContext(FuchsHut);
  const id = hut === undefined ? kontext : hut;
  return (
    <FigurBild
      figur={FUCHS}
      items={id ? ITEMS.filter((i) => i.id === id) : []}
      pose={pose}
      key={pose}
      animation={animation ?? BEWEGUNG[pose].zuerst ?? BEWEGUNG[pose].danach}
      danach={BEWEGUNG[pose].danach}
      breite={groesse}
      className={`lq-fuchs${className ? ` ${className}` : ''}`}
      titel={titel}
    />
  );
}

/** The fox says something: the fox on the left, a speech bubble with the text on the right. */
export function FuchsSagt({ pose = 'stehen', children }: { pose?: FuchsPose; children: ReactNode }) {
  return (
    <div className="lq-fuchs-sagt">
      <Kitzeln zuege={FUCHS_ZUEGE}>{(zug, nr) => <Fuchs key={nr} pose={pose} groesse={92} animation={zug} />}</Kitzeln>
      <div className="lq-sprech">{children}</div>
    </div>
  );
}
