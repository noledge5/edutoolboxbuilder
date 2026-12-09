import { describe, expect, it, vi } from 'vitest';
import { createSlide } from '../model/slides';
import type { FoundImage } from '../storage/imageSearch';

vi.mock('../storage/imageSearch', async (orig) => ({
  ...(await orig<typeof import('../storage/imageSearch')>()),
  searchImages: vi.fn(async (where: string, q: string) => ({ images: q === 'nothing' || where === 'commons' ? [] : [hit({ id: q })], next: null })),
  downloadImage: vi.fn(async () => new File(['x'], 'a.jpg', { type: 'image/jpeg' })),
}));
vi.mock('../storage/images', () => ({ storeImageFile: vi.fn(async () => 'stored-1') }));
vi.mock('./images', async (orig) => ({ ...(await orig<typeof import('./images')>()), runImages: vi.fn(async () => [{ url: 'data:image/png;base64,AA', model: 'google/gemini-3.1-flash-image', usd: 0.04 }]), fileOfDataUrl: vi.fn(async () => new File(['x'], 'k.jpg', { type: 'image/jpeg' })) }));

const hit = (o: Partial<FoundImage>): FoundImage => ({ source: 'openverse', id: 'x', title: 't', thumb: '', full: '', width: 1200, height: 800, creator: 'Jo', license: 'CC BY 2.0', page: '', provider: 'Flickr', attribution: true, ...o });

describe('Bilder für die Folien des Agenten', async () => {
  const { bestHit, fillSlidePictures, wantsPicture } = await import('./slidePictures');

  it('wants a picture only where a layout shows one and words say what', () => {
    expect(wantsPicture({ ...createSlide('full'), search: 'school yard' })).toBe(true);
    expect(wantsPicture({ ...createSlide('full'), search: 'school yard', image: 'img-1' })).toBe(false);
    expect(wantsPicture({ ...createSlide('full') })).toBe(false);
    expect(wantsPicture({ ...createSlide('big'), search: 'school' })).toBe(false);
  });

  it('takes a big enough hit, landscape for the whole slide', () => {
    const tall = hit({ id: 'tall', width: 800, height: 1200 });
    const small = hit({ id: 'small', width: 300, height: 200 });
    const wide = hit({ id: 'wide', width: 1600, height: 900 });
    expect(bestHit([small, tall, wide], 'full')?.id).toBe('wide');
    expect(bestHit([small, tall, wide], 'image')?.id).toBe('tall');
    expect(bestHit([small], 'full')?.id).toBe('small');
    expect(bestHit([], 'full')).toBeNull();
  });

  it('sets in free pictures with their source, makes one only when wanted, else leaves a note', async () => {
    const slides = [{ ...createSlide('full'), search: 'school yard' }, { ...createSlide('image'), search: 'nothing', describe: 'a pencil case' }, createSlide('exit')];
    const found = await fillSlidePictures(slides, 'search', 6);
    expect(found.slides[0]).toMatchObject({ image: 'stored-1', source: 'Jo, CC BY 2.0, Flickr' });
    expect(found.slides[1].image).toBe('');
    expect(found.notes).toEqual(['Folie 2: Kein freies Bild zu „nothing“ gefunden; setz es selbst ein.']);
    const made = await fillSlidePictures(slides, 'make', 6);
    expect(made.slides[1]).toMatchObject({ image: 'stored-1', source: expect.stringMatching(/^KI-Bild/) });
    expect(made.usd).toBeCloseTo(0.04);
    expect((await fillSlidePictures(slides, 'teacher', 6)).slides).toEqual(slides);
  });
});
