import { useEffect, useState, useSyncExternalStore } from 'react';
import { getImage, putImage } from './db';

const MAX_SIDE = 1600;

/** Scales large photos down so a handful of images does not fill the device's storage. */
async function shrink(file: Blob): Promise<Blob> {
  if (file.type === 'image/svg+xml') return file;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { naturalWidth: w, naturalHeight: h } = img;
    const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
    if (scale === 1 && file.size < 1_500_000) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    // Keep PNG for formats that may carry transparency (diagrams, screenshots); photos become JPEG.
    const type = /png|gif|webp/.test(file.type) ? 'image/png' : 'image/jpeg';
    const out = await new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.86));
    return out ?? file;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Stores an image file and returns its id for the block's `image` prop. */
export async function storeImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Das ist keine Bilddatei.');
  return putImage(await shrink(file));
}

/** Largest picture Claude takes as it is (the API allows 5 MB of base64, that is about 3.75 MB of file). */
const CLAUDE_MAX_BYTES = 3_500_000;
/** Long edge of a picture made anew for Claude (larger ones are scaled down by the API anyway). */
const CLAUDE_SIDE = 1568;

const base64Of = (blob: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] ?? '');
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });

/**
 * A stored picture as Claude takes it with a request (e.g. the material of a Lernquest Extra-Paket): JPEG or PNG as
 * base64 without the data: prefix; other kinds and very large files become a JPEG. null when it is not on this device.
 */
export async function imageForClaude(id: string): Promise<{ type: 'image/jpeg' | 'image/png'; data: string } | null> {
  const blob = await getImage(id).catch(() => undefined);
  if (!blob) return null;
  if ((blob.type === 'image/jpeg' || blob.type === 'image/png') && blob.size <= CLAUDE_MAX_BYTES) return { type: blob.type, data: await base64Of(blob) };
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, CLAUDE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d')!;
    // JPEG has no transparency: a white ground, as on paper.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.85));
    return jpeg ? { type: 'image/jpeg', data: await base64Of(jpeg) } : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const urlCache = new Map<string, string>();

/** Loads stored images ahead, so they are drawn at once (e.g. for an export). */
export async function preloadImages(ids: string[]): Promise<void> {
  await Promise.all(
    [...new Set(ids)]
      .filter((id) => id && !urlCache.has(id))
      .map(async (id) => {
        const blob = await getImage(id).catch(() => undefined);
        if (blob) urlCache.set(id, URL.createObjectURL(blob));
      }),
  );
}

/** Images that come as URLs (the student view gets them with the assignment): drawn without the device's storage. */
export function provideImages(urls: Record<string, string>) {
  for (const [id, url] of Object.entries(urls)) urlCache.set(id, url);
}

// Pictures that came later (from the other device): images shown as missing look again.
let arrivals = 0;
const arrivalListeners = new Set<() => void>();
export function imagesArrived() {
  arrivals++;
  for (const f of arrivalListeners) f();
}
const onArrival = (f: () => void) => {
  arrivalListeners.add(f);
  return () => void arrivalListeners.delete(f);
};

export type ImageState = { status: 'none' } | { status: 'loading' } | { status: 'missing' } | { status: 'ready'; url: string };

/** Object URL for a stored image id. */
export function useImageUrl(id: string): ImageState {
  const arrived = useSyncExternalStore(onArrival, () => arrivals);
  const [state, setState] = useState<ImageState>(() => {
    if (!id) return { status: 'none' };
    const url = urlCache.get(id);
    return url ? { status: 'ready', url } : { status: 'loading' };
  });
  useEffect(() => {
    if (!id) return setState({ status: 'none' });
    const cached = urlCache.get(id);
    if (cached) return setState({ status: 'ready', url: cached });
    let alive = true;
    setState({ status: 'loading' });
    getImage(id)
      .then((blob) => {
        if (!alive) return;
        if (!blob) return setState({ status: 'missing' });
        const url = URL.createObjectURL(blob);
        urlCache.set(id, url);
        setState({ status: 'ready', url });
      })
      .catch(() => alive && setState({ status: 'missing' }));
    return () => {
      alive = false;
    };
  }, [id, arrived]);
  return state;
}
