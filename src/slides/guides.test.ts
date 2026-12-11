import { describe, expect, it } from 'vitest';
import { RESIZE, snapRect } from './guides';

describe('Ausrichtungslinien wie in Keynote', () => {
  it('snaps the middle to the middle of the slide; the line runs over the whole slide', () => {
    const s = snapRect({ x: 851, y: 300, w: 200, h: 100 }, [], 12);
    expect(s).toEqual({ dx: 9, dy: 0, guides: [{ axis: 'x', at: 960, from: 0, to: 1080 }] });
  });

  it('lines up with the edge of another object; the line runs from one to the other', () => {
    const s = snapRect({ x: 305, y: 600, w: 150, h: 100 }, [{ x: 300, y: 200, w: 400, h: 100 }], 12);
    expect(s).toEqual({ dx: -5, dy: 0, guides: [{ axis: 'x', at: 300, from: 200, to: 700 }] });
  });

  it('the closest line wins', () => {
    // The margin of the slide (96) is 4 away, the other object's edge (98) only 2.
    const s = snapRect({ x: 100, y: 300, w: 120, h: 80 }, [{ x: 98, y: 100, w: 50, h: 50 }], 12);
    expect(s).toEqual({ dx: -2, dy: 0, guides: [{ axis: 'x', at: 98, from: 100, to: 380 }] });
  });

  it('stays where it is when nothing is near', () => {
    expect(snapRect({ x: 400, y: 300, w: 100, h: 100 }, [{ x: 1200, y: 700, w: 100, h: 100 }], 12)).toEqual({ dx: 0, dy: 0, guides: [] });
  });

  it('snaps to the edges of the slide, in both directions at once', () => {
    const s = snapRect({ x: 1817, y: 4, w: 100, h: 150 }, [], 12);
    expect(s.dx).toBe(3);
    expect(s.dy).toBe(-4);
    expect(s.guides).toEqual([
      { axis: 'x', at: 1920, from: 0, to: 1080 },
      { axis: 'y', at: 0, from: 0, to: 1920 },
    ]);
  });

  it('resizing snaps only the edges being pulled', () => {
    const r = { x: 597, y: 300, w: 98, h: 100 };
    const other = [{ x: 600, y: 100, w: 100, h: 50 }];
    expect(snapRect(r, other, 12).dx).toBe(3);
    expect(snapRect(r, other, 12, RESIZE).dx).toBe(5);
  });

  it('lined up in the middle as well as at the edges (same size): only the middle line', () => {
    const s = snapRect({ x: 300, y: 705, w: 500, h: 160 }, [{ x: 1300, y: 700, w: 500, h: 160 }], 12);
    expect(s).toEqual({ dx: 0, dy: -5, guides: [{ axis: 'y', at: 780, from: 300, to: 1800 }] });
  });

  it('shows a line for every object it lines up with', () => {
    const s = snapRect({ x: 302, y: 600, w: 200, h: 50 }, [{ x: 300, y: 100, w: 50, h: 50 }, { x: 450, y: 200, w: 50, h: 50 }], 12);
    expect(s).toEqual({
      dx: -2,
      dy: 0,
      guides: [
        { axis: 'x', at: 300, from: 100, to: 650 },
        { axis: 'x', at: 500, from: 200, to: 650 },
      ],
    });
  });
});
