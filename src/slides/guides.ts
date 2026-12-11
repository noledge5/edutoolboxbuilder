// Ausrichtungslinien (smart guides) as in Keynote: while something is moved or resized, its edges and middle snap
// to the slide's edges, middle and margins and to the edges and middles of the other things on the slide; the lines
// show what it lines up with. All in slide pixels (1920 × 1080).
const SLIDE_W = 1920;
const SLIDE_H = 1080;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A line to draw: vertical at `at` (axis x) from y `from` to `to`, or horizontal (axis y). */
export interface Guide {
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
}

/** Which lines of the moved thing snap: 0 its start (left, top), 1 its middle, 2 its end (right, bottom). */
export interface Edges {
  x: number[];
  y: number[];
}
export const MOVE: Edges = { x: [0, 1, 2], y: [0, 1, 2] };
/** Pulling the corner at the bottom right. */
export const RESIZE: Edges = { x: [2], y: [2] };

/** Edges, middle and the margins of the layouts (where their text starts). */
const SLIDE_LINES = { x: [0, 96, SLIDE_W / 2, SLIDE_W - 96, SLIDE_W], y: [0, 56, SLIDE_H / 2, SLIDE_H - 48, SLIDE_H] };

const lines = (r: Rect, axis: 'x' | 'y') => (axis === 'x' ? [r.x, r.x + r.w / 2, r.x + r.w] : [r.y, r.y + r.h / 2, r.y + r.h]);
/** Where a thing lies along the other axis (the length of its guide). */
const span = (r: Rect, axis: 'x' | 'y'): [number, number] => (axis === 'x' ? [r.y, r.y + r.h] : [r.x, r.x + r.w]);

/** How far `r` moves to line up (within `tol`) and the lines that show it. */
export function snapRect(r: Rect, others: Rect[], tol: number, edges: Edges = MOVE): { dx: number; dy: number; guides: Guide[] } {
  const out = { dx: 0, dy: 0, guides: [] as Guide[] };
  for (const axis of ['x', 'y'] as const) {
    const whole: [number, number] = [0, axis === 'x' ? SLIDE_H : SLIDE_W];
    const targets = [
      ...SLIDE_LINES[axis].map((at) => ({ at, span: whole, slide: true })),
      ...others.flatMap((o) => lines(o, axis).map((at) => ({ at, span: span(o, axis), slide: false }))),
    ];
    const mine = lines(r, axis).filter((_, k) => edges[axis].includes(k));
    let best: number | null = null;
    for (const m of mine) for (const t of targets) if (Math.abs(t.at - m) < tol && (best === null || Math.abs(t.at - m) < Math.abs(best))) best = t.at - m;
    if (best === null) continue;
    const d = Math.round(best);
    const own = span(r, axis);
    const found = new Map<number, Guide>();
    // Lined up with its middle: that line alone (things of the same size would show three); else its edges.
    const all = lines(r, axis);
    const hits = (m: number) => targets.some((t) => Math.abs(t.at - (m + d)) < 1);
    const shown = edges[axis].includes(1) && hits(all[1]) ? [all[1]] : mine.filter(hits);
    for (const m of shown)
      for (const t of targets) {
        if (Math.abs(t.at - (m + d)) >= 1) continue;
        const from = t.slide ? t.span[0] : Math.min(own[0], t.span[0]);
        const to = t.slide ? t.span[1] : Math.max(own[1], t.span[1]);
        const g = found.get(t.at);
        found.set(t.at, g ? { ...g, from: Math.min(g.from, from), to: Math.max(g.to, to) } : { axis, at: t.at, from, to });
      }
    if (axis === 'x') out.dx = d;
    else out.dy = d;
    out.guides.push(...[...found.values()].sort((a, b) => a.at - b.at));
  }
  return out;
}
