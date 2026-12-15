// Pictures for the Folien-Agent's slides: a slide that shows a picture and has none yet gets one, in the order of the
// plan (D3): the lesson's own pictures come from Claude by id; then a free picture from Openverse, else Wikimedia
// Commons, with its author and licence as source line; then, if the teacher wants, one made by the image model.
import { creditOf, downloadImage, searchImages, type FoundImage } from '../storage/imageSearch';
import { storeImageFile } from '../storage/images';
import type { Slide } from '../model/slides';
import { imageCredit } from './ImageAiPane';
import { defaultStyle, fileOfDataUrl, imagePrompt, runImages } from './images';

/** "search": free pictures from the internet; "make": those, else made by AI; "teacher": the teacher sets them in. */
export type PictureWay = 'search' | 'make' | 'teacher';

/** A slide whose picture is still missing: a layout that shows one, no picture yet, words to find it. */
export const wantsPicture = (s: Slide) => !s.image && !!(s.search.trim() || s.describe.trim()) && (s.layout === 'image' || s.layout === 'full' || s.layout === 'task' || s.layout === 'labels');

/** The hit to take: big enough for the wall, landscape for a picture over the whole slide. */
export function bestHit(found: FoundImage[], layout: Slide['layout']): FoundImage | null {
  const big = found.filter((f) => !f.width || f.width >= 640);
  const wide = layout === 'full' ? big.filter((f) => !f.width || !f.height || f.width >= f.height * 1.2) : big;
  return wide[0] ?? big[0] ?? found[0] ?? null;
}

async function search(s: Slide): Promise<{ image: string; source: string } | null> {
  const query = s.search.trim() || s.describe.trim();
  for (const where of ['openverse', 'commons'] as const) {
    try {
      const hit = bestHit((await searchImages(where, query, { kind: 'alle', free: false })).images, s.layout);
      if (hit) return { image: await storeImageFile(await downloadImage(hit)), source: creditOf(hit) };
    } catch {
      // Not found or not loaded there: the next collection.
    }
  }
  return null;
}

/** Sets in the missing pictures one after the other; what does not work becomes a note, nothing throws. */
export async function fillSlidePictures(slides: Slide[], way: PictureWay, grade: number, o: { signal?: AbortSignal; progress?(done: number, total: number): void } = {}): Promise<{ slides: Slide[]; notes: string[]; usd: number }> {
  const todo = way === 'teacher' ? [] : slides.filter(wantsPicture);
  const notes: string[] = [];
  let usd = 0;
  let done = 0;
  const out = [...slides];
  for (const s of todo) {
    if (o.signal?.aborted) break;
    o.progress?.(done, todo.length);
    const k = slides.indexOf(s);
    let got = await search(s);
    if (!got && way === 'make') {
      try {
        const made = await runImages(imagePrompt(s.describe.trim() || s.search.trim(), defaultStyle(grade)), s.layout === 'full' ? '16:9' : '4:3', 1, o.signal);
        const m = made?.[0];
        if (m) {
          got = { image: await storeImageFile(await fileOfDataUrl(m.url, 'ki-bild')), source: imageCredit(m.model) };
          usd += m.usd;
        }
      } catch (e) {
        notes.push(`Folie ${k + 1}: Das Bild ließ sich nicht erzeugen (${e instanceof Error ? e.message : String(e)}).`);
      }
    }
    if (got) out[k] = { ...s, ...got };
    else if (!notes.some((n) => n.startsWith(`Folie ${k + 1}:`))) notes.push(`Folie ${k + 1}: Kein freies Bild zu „${s.search.trim() || s.describe.trim()}“ gefunden; setz es selbst ein.`);
    done++;
  }
  o.progress?.(done, todo.length);
  return { slides: out, notes, usd };
}
