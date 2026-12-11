// Pictures of a Figurenbogen (CONTEXT.md): the realistic portrait of a Figur, and her views made with the portrait as
// reference, so she looks the same in every picture (Lehrkraft 11.12.2026). Made by the image model at OpenRouter
// with this device's key, stored like the pictures of a worksheet.
import { bildName, portraitAspect, portraitPrompt, sheetPrompt, type FigurBild } from '../library/figuren';
import type { Figur } from '../library/types';
import { getImage } from '../storage/db';
import { storeImageFile } from '../storage/images';
import { fileOfDataUrl, runImages, type ImageRunOptions } from './images';

const dataUrlOf = (blob: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });

/** A stored picture as a data URL for the image model; null when it is not on this device (yet). */
export async function referenceOf(id: string): Promise<string | null> {
  if (!id) return null;
  const blob = await getImage(id).catch(() => undefined);
  return blob ? dataUrlOf(blob) : null;
}

/**
 * Makes the portrait or the views of a Figur and stores it: the id of the stored picture and what it cost. null: no
 * key on this device, or the teacher did not want to go over the month's limit (`opts`: a batch asks her once).
 * Throws a German message.
 */
export async function makeFigurBild(f: Figur, which: FigurBild, signal?: AbortSignal, opts?: ImageRunOptions): Promise<{ id: string; usd: number } | null> {
  const inputs: string[] = [];
  if (which === 'sheet') {
    const ref = await referenceOf(f.portrait);
    const first = bildName('portrait', f.art);
    if (!ref) throw new Error(`Erst das ${first}: Die Ansichten entstehen mit dem ${first} als Vorlage.`);
    inputs.push(ref);
  }
  const made = await runImages(which === 'portrait' ? portraitPrompt(f) : sheetPrompt(f), which === 'portrait' ? portraitAspect(f) : '16:9', 1, signal, inputs, opts);
  const m = made?.[0];
  if (!m) return null;
  return { id: await storeImageFile(await fileOfDataUrl(m.url, `figur-${which}`)), usd: m.usd };
}
