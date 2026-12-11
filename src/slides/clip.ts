// Copying free elements (text fields, pictures, videos …) to another place, slide or lesson: through the system
// clipboard as data of their own plus plain text, so a copied text field can also be pasted into a worksheet.
import { normalizeSlides, type Slide, type SlideElement } from '../model/slides';
import { uid } from '../model/ops';

/** The clipboard type of copied elements (another tab of the Baukasten reads it too). */
export const CLIP_TYPE = 'application/x-baukasten-folienelemente';
const FORMAT = 'baukasten-folienelemente';

/** What goes into the clipboard: the elements as data, their texts as plain text (without ** and {{ }}). */
export function clipOf(els: SlideElement[]): { json: string; text: string } {
  const text = els
    .map((e) => e.text.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\{\{(.+?)\}\}/g, '$1').trim())
    .filter(Boolean)
    .join('\n\n');
  return { json: JSON.stringify({ format: FORMAT, elements: els }), text };
}

/** The elements copied last in this window: pasting works also where the browser keeps none of its own data. */
export const lastCopy: { current: { json: string; text: string } | null } = { current: null };

/** The elements in copied data, checked like elements read from a file; none for other data. */
export function readClip(json: string): SlideElement[] {
  try {
    const raw = JSON.parse(json) as unknown;
    if (!raw || typeof raw !== 'object' || (raw as { format?: unknown }).format !== FORMAT) return [];
    const elements = (raw as { elements?: unknown }).elements;
    if (!Array.isArray(elements)) return [];
    return normalizeSlides([{ layout: 'blank', elements }])[0]?.elements ?? [];
  } catch {
    return [];
  }
}

/** Copies to paste on `target`: new ids; where a copy would lie exactly on an element of the slide (pasted on the
 *  same slide), all copies move a little to the side, each time a bit further: right and down, else (no room) left
 *  and up. They stay on the slide. */
export function placeCopies(target: Slide, els: SlideElement[]): SlideElement[] {
  const taken = new Set(target.elements.map((e) => `${e.x},${e.y}`));
  const shift = (p: number, size: number, max: number, k: number) => (p + k * 40 + size <= max ? p + k * 40 : Math.max(0, Math.min(max - size, p - k * 40)));
  const at = (e: SlideElement, k: number) => ({ x: shift(e.x, e.w, 1920, k), y: shift(e.y, e.h, 1080, k) });
  let k = 0;
  while (k < 12 && els.some((e) => taken.has(`${at(e, k).x},${at(e, k).y}`))) k++;
  return els.map((e) => ({ ...structuredClone(e), ...at(e, k), id: uid() }));
}
