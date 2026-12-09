// Files of a module's Materialpool (audio, PDF, pictures), in the same store as the pictures of the worksheets: kept,
// synced between the devices and saved with the library like them.
import { baseName, kindOfFile, MAX_FILE_BYTES, sizeLabel } from '../library/material';
import type { Material } from '../library/types';
import { uid } from '../model/ops';
import { getImage, putImage } from './db';
import { storeImageFile } from './images';

/** Types for files Safari hands over without one (an audio element needs it to play the file). */
const TYPES: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  flac: 'audio/flac',
  pdf: 'application/pdf',
};

/** Length of an audio file in seconds, 0 when the browser cannot tell. */
function audioSeconds(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const a = new Audio();
    const done = (s: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(s) && s > 0 ? Math.round(s) : 0);
    };
    a.preload = 'metadata';
    a.onloadedmetadata = () => done(a.duration);
    a.onerror = () => done(0);
    setTimeout(() => done(0), 4000);
    a.src = url;
  });
}

/** Stores a file for the Materialpool (pictures scaled down like on a worksheet) and describes it. Throws a German message. */
export async function storeMaterialFile(f: File): Promise<Material> {
  const kind = kindOfFile(f);
  if (!kind) throw new Error(`„${f.name}“ ist kein Bild, keine Audiodatei und kein PDF.`);
  if (f.size > MAX_FILE_BYTES) throw new Error(`„${f.name}“ ist ${sizeLabel(f.size)} groß; in den Materialpool passen Dateien bis ${sizeLabel(MAX_FILE_BYTES)}.`);
  const ending = /\.([a-z0-9]+)$/i.exec(f.name)?.[1]?.toLowerCase() ?? '';
  const type = f.type || TYPES[ending] || '';
  const blob = type && type !== f.type ? new Blob([f], { type }) : f;
  const file = kind === 'bild' ? await storeImageFile(f) : await putImage(blob);
  const size = kind === 'bild' ? ((await getImage(file))?.size ?? f.size) : f.size;
  const seconds = kind === 'audio' ? await audioSeconds(blob) : 0;
  return { id: uid(), kind, name: baseName(f.name), file, url: '', type, size, seconds, at: Date.now() };
}

/** A link for the Materialpool; null when it is no web address. */
export function linkMaterial(url: string, name: string): Material | null {
  let u = url.trim();
  if (u && !/^[a-z]+:\/\//i.test(u)) u = 'https://' + u;
  try {
    const parsed = new URL(u);
    if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname.includes('.')) return null;
  } catch {
    return null;
  }
  return { id: uid(), kind: 'link', name: name.trim() || new URL(u).host.replace(/^www\./, ''), file: '', url: u, type: '', size: 0, seconds: 0, at: Date.now() };
}
