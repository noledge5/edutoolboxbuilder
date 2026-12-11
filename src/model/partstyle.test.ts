import { describe, expect, it } from 'vitest';
import { createSlide, normalizeSlides, type Slide } from './slides';
import { canStyle, partCss, partStyleOf, removePart, setPartStyle, styleKey } from './partstyle';

const slide = (over: Partial<Slide> = {}): Slide => ({ ...createSlide('list'), id: 's1', title: 'Telling the time', text: 'Ask your partner.', items: 'What time is it? | half past eight\nWhen does school start? | at 7:55', ...over });

describe('Teile einer Folie gestalten (wie in Keynote)', () => {
  it('entries share one look: all questions, all answers', () => {
    expect(styleKey('title')).toBe('title');
    expect(styleKey('item:3')).toBe('items');
    expect(styleKey('answer:0')).toBe('answers');
  });

  it('keeps only what differs from the layout, within bounds', () => {
    let s = slide();
    s = { ...s, ...setPartStyle(s, 'item:1', { size: 130 }) };
    expect(s.styles).toEqual({ items: { dx: 0, dy: 0, size: 130, color: '', bold: false, align: '' } });
    expect(partStyleOf(s, 'item:0').size).toBe(130);
    s = { ...s, ...setPartStyle(s, 'title', { dx: 5000, dy: -40, size: 10, color: 'accent', bold: true }) };
    expect(s.styles?.title).toEqual({ dx: 1920, dy: -40, size: 40, color: 'accent', bold: true, align: '' });
    // Back to the layout's look: the entry goes.
    s = { ...s, ...setPartStyle(s, 'item:0', { size: 100 }) };
    expect(Object.keys(s.styles ?? {})).toEqual(['title']);
    s = { ...s, ...setPartStyle(s, 'title', null) };
    expect(s.styles).toBeUndefined();
  });

  it('draws the look as CSS for this slide only', () => {
    const s = { ...slide(), ...setPartStyle(slide(), 'title', { dx: 24, dy: -8, size: 150, color: 'red', bold: true, align: 'center' }) };
    const t = { ...s, ...setPartStyle(s, 'answer:1', { size: 80 }) };
    const css = partCss(t, '[data-sid="s1"]');
    expect(css).toContain('[data-sid="s1"] [data-part="title"] {');
    // Zoom scales the move as well, so it is divided by the zoom: the part moves 24 and 8 slide pixels.
    expect(css).toContain('translate: 16px -5.33px;');
    expect(css).toContain('zoom: 1.5;');
    expect(css).toContain('font-weight: 800;');
    expect(css).toContain('text-align: center;');
    // Headings inside a part set their own weight and colour: they get it too, but not the move or the size.
    expect(css).toContain('[data-sid="s1"] [data-part="title"] :is(h1, h2, h3, blockquote) { color: #c8362b; font-weight: 800; text-align: center; }');
    // Gap words stay in their sentence.
    expect(css).toContain('[data-sid="s1"] [data-part^="answer:"]:not(.sl-gap) { zoom: 0.8; }');
    // Pale fades the part, its colours stay.
    const pale = { ...slide(), ...setPartStyle(slide(), 'text', { color: 'muted' }) };
    expect(partCss(pale, 'X')).toBe('X [data-part="text"] { opacity: 0.55; }');
    expect(partCss(slide(), '[data-sid="s1"]')).toBe('');
  });

  it('a part taken away: its text, its entry or its picture goes', () => {
    const s = slide({ image: 'img-1', source: 'Jo, CC BY' });
    expect(removePart(s, 'title')).toEqual({ title: '' });
    expect(removePart(s, 'item:0')).toEqual({ items: 'When does school start? | at 7:55' });
    expect(removePart(s, 'answer:1')).toEqual({ items: 'What time is it? | half past eight\nWhen does school start?' });
    expect(removePart({ ...s, layout: 'image' }, 'image')).toEqual({ image: '', source: '' });
    expect(removePart(s, 'solution')).toBeNull();
    // Nothing to take away: an entry without a second part; the tick of a quiz is not taken silently.
    expect(removePart({ ...s, items: 'What time is it?' }, 'answer:0')).toBeNull();
    expect(removePart({ ...s, layout: 'quiz', items: 'at 8 | richtig\nat 9' }, 'answer:0')).toBeNull();
  });

  it('gap words, the solution and the cards of a sort keep the layout\'s look', () => {
    expect(canStyle(slide(), 'title')).toBe(true);
    expect(canStyle(slide(), 'answer:1')).toBe(true);
    expect(canStyle(slide(), 'gaps')).toBe(false);
    expect(canStyle(slide({ layout: 'task' }), 'answer:0')).toBe(false);
    expect(canStyle(slide({ layout: 'sort' }), 'item:0')).toBe(false);
    expect(canStyle(slide({ layout: 'sort' }), 'solution')).toBe(false);
  });

  it('is kept when the slides are read again (storage, sync, Stundenpaket)', () => {
    const s = { ...slide(), ...setPartStyle(slide(), 'title', { size: 120, color: 'muted' }) };
    const [back] = normalizeSlides([JSON.parse(JSON.stringify(s)), { ...s, id: 's2', styles: { title: { size: 'gross' }, nope: 3 } }]);
    expect(back.styles).toEqual({ title: { dx: 0, dy: 0, size: 120, color: 'muted', bold: false, align: '' } });
    expect(normalizeSlides([{ ...s, id: 's2', styles: { title: { size: 'gross' }, nope: 3 } }])[0].styles).toBeUndefined();
  });
});
