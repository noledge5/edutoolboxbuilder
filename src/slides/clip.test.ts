import { describe, expect, it } from 'vitest';
import { createElement, createSlide } from '../model/slides';
import { clipOf, placeCopies, readClip } from './clip';

const text = createElement('text', { text: 'Hello **world**', x: 100, y: 120, w: 600, h: 200 });
const pic = createElement('image', { image: 'img-1', text: 'Big Ben', source: 'Jo, CC BY', x: 1300, y: 500, w: 600, h: 400 });

describe('Kopieren und Einfügen von Elementen', () => {
  it('goes through the clipboard as data and as plain text', () => {
    const c = clipOf([text, pic]);
    expect(c.text).toBe('Hello world\n\nBig Ben');
    const back = readClip(c.json);
    expect(back.map((e) => [e.kind, e.text, e.image, e.x, e.y])).toEqual([
      ['text', 'Hello **world**', '', 100, 120],
      ['image', 'Big Ben', 'img-1', 1300, 500],
    ]);
  });

  it('reads nothing from foreign or broken data', () => {
    expect(readClip('nonsense')).toEqual([]);
    expect(readClip(JSON.stringify({ format: 'something-else', elements: [text] }))).toEqual([]);
    expect(readClip(JSON.stringify({ format: 'baukasten-folienelemente', elements: 'x' }))).toEqual([]);
  });

  it('pastes on another slide at the same place, with new ids', () => {
    const target = createSlide('blank');
    const out = placeCopies(target, [text]);
    expect(out[0].id).not.toBe(text.id);
    expect([out[0].x, out[0].y]).toEqual([100, 120]);
  });

  it('pastes on the same slide a little to the side, each time further; without room to the left or up', () => {
    const slide = { ...createSlide('blank'), elements: [text, pic] };
    const once = placeCopies(slide, [text, pic]);
    expect(once.map((e) => [e.x, e.y])).toEqual([
      [140, 160],
      [1260, 540],
    ]);
    const twice = placeCopies({ ...slide, elements: [...slide.elements, ...once] }, [text, pic]);
    expect(twice.map((e) => [e.x, e.y])).toEqual([
      [180, 200],
      [1220, 580],
    ]);
    // A picture filling the slide cannot move: the copy lies on it.
    const full = createElement('image', { x: 0, y: 0, w: 1920, h: 1080 });
    expect(placeCopies({ ...slide, elements: [full] }, [full]).map((e) => [e.x, e.y])).toEqual([[0, 0]]);
  });
});
