import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { istAnbau, MOEBEL, type Aussen } from '../moebel';
import { ANBAU_BILD, ANBAU_ORT, ANBAU_RAHMEN, DACH_BILD } from './anbauten';
import { HausEinzeln, HAUS_BILD, HAUS_HOEHE, hausHoehe } from './haeuser';

const haus = (stufe: number, aussen: Aussen) => renderToStaticMarkup(<HausEinzeln stufe={stufe} aussen={aussen} />);

describe('annexes and roof pieces', () => {
  it('every one of the catalogue has a drawing in its place and a frame', () => {
    const [an, dach] = [MOEBEL.filter((m) => m.platz === 'anbau'), MOEBEL.filter((m) => m.platz === 'dach')];
    expect(Object.keys(ANBAU_BILD).sort()).toEqual(an.map((m) => m.id).sort());
    expect(Object.keys(DACH_BILD).sort()).toEqual(dach.map((m) => m.id).sort());
    expect(Object.keys(ANBAU_RAHMEN).sort()).toEqual(MOEBEL.filter(istAnbau).map((m) => m.id).sort());
    // Something to win in every rarity, for both places.
    for (const l of [an, dach]) expect(new Set(l.map((m) => m.seltenheit)).size).toBe(5);
  });

  it('stand on every house from the hut on, never on the tent', () => {
    expect(ANBAU_ORT).toHaveLength(HAUS_BILD.length);
    for (let st = 0; st < HAUS_BILD.length; st++) {
      const leer = haus(st, [null, null, null, null]);
      expect(haus(st, [null, null, 'm-windmuehle', null]) === leer, String(st)).toBe(st === 0);
      expect(haus(st, [null, null, null, 'm-ballon']) === leer, String(st)).toBe(st === 0);
    }
  });

  it('a tall piece lifts the name sign above it', () => {
    for (let st = 0; st < HAUS_HOEHE.length; st++) expect(hausHoehe(st)).toBe(HAUS_HOEHE[st]);
    expect(hausHoehe(1, [null, null, null, 'm-ballon'])).toBeGreaterThan(HAUS_HOEHE[1] + 30);
    expect(hausHoehe(4, [null, null, 'm-schuppen', null])).toBe(HAUS_HOEHE[4]);
    expect(hausHoehe(0, [null, null, null, 'm-ballon'])).toBe(HAUS_HOEHE[0]);
  });
});
