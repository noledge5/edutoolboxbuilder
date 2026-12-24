import { describe, expect, it } from 'vitest';
import { gapAt, gapsOf, rowsOf, spanFor, type BlockBox } from './layout';

const box = (i: number, top: number, height: number, left = 0, width = 600): BlockBox => ({ id: 'b' + i, i, left, top, width, height });

describe('places to insert on a page', () => {
  // A full block, two side by side (the second one higher), a full one.
  const boxes = [box(0, 100, 40), box(1, 160, 60, 0, 290), box(2, 160, 90, 310, 290), box(3, 270, 30)];

  it('takes blocks side by side as one row', () => {
    expect(rowsOf(boxes)).toEqual([
      { first: 0, top: 100, bottom: 140 },
      { first: 1, top: 160, bottom: 250 },
      { first: 3, top: 270, bottom: 300 },
    ]);
  });

  it('never splits a row', () => {
    expect(gapsOf(boxes)).toEqual([
      { i: 0, y: 92 },
      { i: 1, y: 150 },
      { i: 3, y: 260 },
      { i: 4, y: 308 },
    ]);
    expect(gapsOf([])).toEqual([]);
  });

  it('finds the nearest one within reach', () => {
    const gaps = gapsOf(boxes);
    expect(gapAt(gaps, 157, 10)).toEqual({ i: 1, y: 150 });
    expect(gapAt(gaps, 200, 10)).toBeNull();
  });
});

describe('the width under the handle', () => {
  it('snaps to the widths a block can have', () => {
    expect([0.05, 0.36, 0.47, 0.6, 0.9, 1.4].map(spanFor)).toEqual([4, 4, 6, 8, 12, 12]);
  });
});
