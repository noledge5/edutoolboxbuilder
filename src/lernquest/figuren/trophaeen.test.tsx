import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { readTrophaeen } from '../app/HausInnen';
import { begehbar, laufweg, type Ding } from '../moebel';
import { ABZEICHEN } from '../rules';
import { isoStift } from './iso';
import { Trophaeenwand } from './trophaeen';

const s = isoStift(0, 0);
const wand = (stufen: Parameters<typeof Trophaeenwand>[0]['stufen'], alle = false) => renderToStaticMarkup(<Trophaeenwand s={s} n={4} stufen={stufen} alle={alle} />);

describe('trophy wall', () => {
  it('hangs up what is earned; the own room also shows the free hooks', () => {
    expect(wand({})).toBe('');
    expect(wand({ fleiss: 2, sterne: 0 }).match(/data-abzeichen/g)).toHaveLength(1);
    expect(wand({ fleiss: 2 }, true).match(/data-abzeichen/g)).toHaveLength(ABZEICHEN.length);
  });

  it('takes only known badges with a real tier from the server', () => {
    expect(readTrophaeen({ fleiss: 3, sterne: 0, perfekt: 4, sammler: '2', fremd: 1 })).toEqual({ fleiss: 3 });
    for (const x of [null, undefined, 'x', 3]) expect(readTrophaeen(x)).toEqual({});
  });
});

describe('walking through the room', () => {
  // A wall of three beds with a way round at the end.
  const dinge: Ding[] = [['m-tisch', 0, 1], ['m-hocker', 1, 1], ['m-bett', 2, 0]];
  it('goes round the furniture, step by step', () => {
    const weg = laufweg(dinge, 4, [0, 0], [0, 3]);
    let vorher: [number, number] = [0, 0];
    for (const p of weg) {
      expect(begehbar(dinge, p[0], p[1], 4)).toBe(true);
      expect(Math.abs(p[0] - vorher[0]) + Math.abs(p[1] - vorher[1])).toBe(1);
      vorher = p;
    }
  });
  it('comes as near as it can and stays when there is no way', () => {
    expect(laufweg([], 4, [0, 0], [2, 0])).toEqual([[1, 0], [2, 0]]);
    expect(laufweg([['m-hocker', 2, 0]], 4, [0, 0], [2, 0]).at(-1)).toEqual([1, 0]);
    expect(laufweg([], 4, [1, 1], [1, 1])).toEqual([]);
  });
});
