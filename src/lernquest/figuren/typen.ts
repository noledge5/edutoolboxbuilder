// The model of a drawn figure: a tree of named parts that turn around their pivot. A pose only lists angles and a
// face, an animation only lists keyframes per part, a worn item only names an anchor. No pose is a new drawing.
// bewegung.ts turns pose + animation + time into a Stellung; Figur.tsx draws it.
import type { ReactNode } from 'react';

export type Punkt = readonly [number, number];

/** What a part's drawing may depend on: the face of the pose (eyes, mouth, brows), closed eyes (blinking) and the
 *  time in seconds (for small loops inside a drawing, like a flame). */
export interface Stand {
  gesicht: string;
  augenZu: boolean;
  zeit: number;
}

export interface Teil {
  /** Unique within the figure; poses and animations refer to it. */
  id: string;
  /** Pivot in figure coordinates (rest pose). The part and its children turn around it. */
  drehpunkt: Punkt;
  /** Drawn in figure coordinates of the rest pose. */
  zeichnung: (s: Stand) => ReactNode;
  /** Children follow this part (upper arm → forearm), drawn after it. */
  kinder?: Teil[];
  /** Moves exactly like that other top-level part (give it the same pivot): a layer of it drawn elsewhere in the
   *  order, like the hero's back hair behind the body that still turns with the head (05.12.2026). Poses and moves
   *  never name such a part. */
  wie?: string;
  /** Places for items (`hut`, `hand-rechts`, …) in figure coordinates of the rest pose. They follow the part. */
  anker?: Record<string, Punkt>;
  /** The closed fingers, drawn over a thing held in this part's hand, so it is gripped and not stuck on (23.12.2026). */
  griff?: () => ReactNode;
  /** Scale for the items on an anchor (Held 4: hats 15 % larger on the wider block head). */
  ankerSkala?: Record<string, number>;
  /** Where and how large a particular item sits (overrides the anchor and its scale), e.g. hats by their width. */
  ankerLage?: (item: Item) => { p?: Punkt; s?: number } | undefined;
}

export interface Pose {
  name: string;
  gesicht: string;
  /** Degrees, clockwise, around the part's pivot (children add up). Missing = 0. */
  winkel?: Record<string, number>;
  /** Top-level parts drawn last (in front of the head), e.g. a paw at the chin. */
  vorne?: string[];
  /** Extra drawings of the figure shown in this pose (a heart, thought bubbles). */
  extras?: string[];
}

/** One track: values at equally spaced keyframes, from start to end. */
export interface Spur {
  /** Degrees, clockwise, around the part's pivot (added to the pose). */
  drehen?: number[];
  /** Offset in figure units. */
  schieben?: Punkt[];
  /** Scale x / y around the pivot (1 = as drawn), for squash and stretch. */
  strecken?: Punkt[];
  /** Lag behind the rest of the move, as a share of one run (0…0.5): overlap and follow-through, e.g. a forearm
   *  that trails the upper arm or a tail that swings after the body. A move with an end still starts and ends at rest
   *  (the late track catches up during the run); a loop is shifted and stays seamless. */
  versatz?: number;
}

/** How the values move between keyframes.
 *  - `weich` (default): one smooth curve through all keyframes. It slows down only where a value turns round (the top
 *    of a jump, the end of a wave) and at the start and end of a move; it does not stop at keyframes it passes through,
 *    and it never overshoots them.
 *  - `linear`: constant speed (shakes, hits).
 *  - `feder`: each segment overshoots a little and settles (rewards).
 *  - `rein`: speeds up into the next keyframe (falling, a hit landing). `raus`: starts fast and slows down. */
export type Kurve = 'weich' | 'linear' | 'feder' | 'rein' | 'raus';

export interface Animation {
  id: string;
  name: string;
  /** Seconds per run. */
  dauer: number;
  wiederholen: number | 'immer';
  /** Keyframe times from 0 to 1 (the same for every track); missing = equally spaced. */
  zeiten?: number[];
  kurve?: Kurve;
  /** Curve per segment (between keyframe i and i + 1), over `kurve`; for moves with `zeiten`. E.g. `rein` from the top
   *  of a jump to the landing, so the figure falls and hits the ground instead of floating down. */
  kurven?: (Kurve | null)[];
  /** Per part id, or `ganz` for the whole figure (turns and stretches around its `boden`). */
  spuren: Record<string, Spur>;
  /** Top-level parts drawn in front (of the head) while the move runs, added to the pose's `vorne`: an arm raised
   *  to wave would otherwise vanish behind the big head. */
  vorne?: string[];
  /** Faces during the move: [from time 0…1, face]; before the first entry the pose's face. */
  gesichter?: [number, string][];
}

export interface Figur {
  id: string;
  name: string;
  art: 'begleiter' | 'held' | 'boss';
  /** Width and height of the drawing; the origin is top left. */
  groesse: Punkt;
  /** Where the figure stands: shadow and the pivot of `ganz`. */
  boden: Punkt;
  /** Top-level parts in drawing order (back to front). */
  teile: Teil[];
  posen: Record<string, Pose>;
  /** Ids of the animations (animationen.ts) that fit this figure. */
  animationen: string[];
  /** Every face the drawings know (for the workshop's pose editor). */
  gesichter: string[];
  extras?: Record<string, (s: Stand) => ReactNode>;
}

/** Something a figure can wear or hold: drawn around (0, 0), which sits on the anchor `platz`. */
export interface Item {
  id: string;
  name: string;
  platz: string;
  /** 1 Gewöhnlich … 5 Legendär (src/lernquest/teile.ts). */
  seltenheit: 1 | 2 | 3 | 4 | 5;
  /** Behind the part that carries the anchor (a cape behind the body). */
  hinten?: boolean;
  /** Held things: nothing closes round them (a shield on the arm, a book lying on the hand). Else the fingers lie on top. */
  offen?: boolean;
  /** Only in the hand: turned or moved so it leaves the face free (its icon stays as drawn), as an SVG transform. */
  imGriff?: string;
  /** Headwear that covers the top of the head (cap, hat, helmet): on the hero the hair is cut at its brim (Held 4). */
  haube?: boolean;
  /** Worn on the forehead (a headband): on the hero it sits low like a hat's brim but cuts no hair. */
  stirn?: boolean;
  /** Hats: the width (item units) of the part that rests on the head – the band, the crown above a brim, a helmet's
   *  dome. The hero scales it to the width of its head (crowns to about 85 %), so brims and feathers may stick out
   *  (27.11.2026: by the whole drawing, many hats came out narrower than the head). */
  weite?: number;
  /** View box of the item alone (for the icon): x, y, width, height around the anchor. */
  rahmen: readonly [number, number, number, number];
  /** Draws differently over time (a flame, a sparkle): icons of it run a clock. */
  bewegt?: boolean;
  /** `zeit` in seconds, for an item that moves by itself; 0 when still. */
  zeichnung: (zeit: number) => ReactNode;
}
