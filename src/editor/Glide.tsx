// Blocks glide to their new place when the order or a width changes, so the eye can follow what went where. Not while
// writing (a line more would make the whole sheet slide) and not under reduced motion.
import { Component, type ReactNode, type RefObject } from 'react';

const TIME = 200;
/** --ease-out of the app. */
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

interface Spot {
  el: HTMLElement;
  x: number;
  y: number;
  /** The page it stands on. */
  on: string;
  zoom: number;
}

/** Where every block stands on the desk, without a movement still running. */
function spots(desk: HTMLElement): Map<string, Spot> {
  const from = desk.getBoundingClientRect();
  const out = new Map<string, Spot>();
  for (const el of Array.from(desk.querySelectorAll<HTMLElement>('.page-frame [data-block-id]'))) {
    const page = el.closest<HTMLElement>('.page-scale');
    const body = el.offsetParent as HTMLElement | null;
    if (!page || !body) continue;
    const r = page.getBoundingClientRect();
    const zoom = r.width / 794 || 1;
    out.set(el.dataset.blockId!, {
      el,
      zoom,
      x: r.left - from.left + desk.scrollLeft + (body.offsetLeft + el.offsetLeft) * zoom,
      y: r.top - from.top + desk.scrollTop + (body.offsetTop + el.offsetTop) * zoom,
      on: body.dataset.pageBody ?? '',
    });
  }
  return out;
}

interface GlideProps {
  desk: RefObject<HTMLElement | null>;
  /** Changes with every new order or width of the blocks. */
  order: string;
  quiet: boolean;
  children: ReactNode;
}

/** A class: only there React tells before it changes the page, which is when the old places can still be measured. */
export class Glide extends Component<GlideProps> {
  getSnapshotBeforeUpdate(prev: GlideProps): Map<string, Spot> | null {
    const { desk, order, quiet } = this.props;
    if (prev.order === order || quiet || !desk.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    return spots(desk.current);
  }

  componentDidUpdate(_: GlideProps, _state: unknown, before: Map<string, Spot> | null) {
    const desk = this.props.desk.current;
    // The first blocks of an empty sheet just stand there.
    if (!before?.size || !desk) return;
    for (const [id, to] of spots(desk)) {
      const from = before.get(id);
      if (from?.on !== to.on) {
        // New here or from another page (which cuts off what stands outside it).
        to.el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: TIME, easing: EASE });
      } else if (Math.abs(from.x - to.x) + Math.abs(from.y - to.y) > 1) {
        to.el.animate([{ transform: `translate(${(from.x - to.x) / to.zoom}px, ${(from.y - to.y) / to.zoom}px)` }, { transform: 'none' }], { duration: TIME, easing: EASE });
      }
    }
  }

  render() {
    return this.props.children;
  }
}
