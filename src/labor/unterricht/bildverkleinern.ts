// Labor Unterricht, stage 6: a picture made small enough before it is kept: at most MAX_KANTE pixels on its longer
// side (a photo from the iPad's camera has 4032), as JPEG for photos and as PNG for PNG and GIF (they may be
// transparent). A small JPEG or PNG is kept as it is, so a screenshot stays crisp. The decoding honours the photo's
// orientation (EXIF).

export const MAX_KANTE = 2048;
/** JPEG quality. */
const GUETE = 0.85;
/** A JPEG or PNG within the size and below this many bytes is kept as it is. */
const KLEIN_GENUG = 3_000_000;

/** The size after scaling (pixels): the longer side at most `max`, never larger than before. */
export function verkleinertMass(b: number, h: number, max = MAX_KANTE): { b: number; h: number } {
  const f = Math.min(1, max / Math.max(b, h, 1));
  return { b: Math.max(1, Math.round(b * f)), h: Math.max(1, Math.round(h * f)) };
}

/** The type it is kept in: PNG for PNG and GIF (transparency), JPEG for everything else. */
export const zielTyp = (typ: string) => (/^image\/(png|gif|apng)$/i.test(typ) ? 'image/png' : 'image/jpeg');

/** Whether a file is a picture (by its type, or by its name when the type is missing). */
export const istBild = (f: { type?: string; name?: string }) => (f.type ? f.type.startsWith('image/') : /\.(png|jpe?g|gif|webp|heic|heif|bmp|avif)$/i.test(f.name ?? ''));

/** A HEIC or HEIF photo (by type or name): only Safari reads it. */
export const heic = (f: { type?: string; name?: string }) => /hei[cf]/i.test(f.type ?? '') || /\.hei[cf]$/i.test(f.name ?? '');

interface Quelle {
  bild: CanvasImageSource;
  b: number;
  h: number;
  /** Already decoded at the smaller size: the file itself is too large to keep. */
  verkleinert?: boolean;
  los(): void;
}

/** The size as shown (turned as EXIF says), read by an <img> without decoding all pixels; null when it cannot. */
async function masse(datei: Blob): Promise<{ b: number; h: number } | null> {
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image();
    await new Promise<void>((ok, nein) => {
      img.onload = () => ok();
      img.onerror = () => nein(new Error('nicht lesbar'));
      img.src = url;
    });
    return img.naturalWidth && img.naturalHeight ? { b: img.naturalWidth, h: img.naturalHeight } : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Decoded, as createImageBitmap does it; where that fails (an older Safari), through an <img>. A large photo (a 48 MP
 * one from the camera) is decoded straight at the size it is kept in, so its full pixels never sit in memory; a browser
 * that ignores the resize options, or applies them before the EXIF turn, gives a picture of another size, and that one
 * is decoded whole as before.
 */
async function dekodieren(datei: Blob): Promise<Quelle> {
  if (typeof createImageBitmap === 'function') {
    const gross = datei.size > 1_500_000 ? await masse(datei) : null;
    if (gross && Math.max(gross.b, gross.h) > MAX_KANTE) {
      const m = verkleinertMass(gross.b, gross.h);
      try {
        const bm = await createImageBitmap(datei, { imageOrientation: 'from-image', resizeWidth: m.b, resizeHeight: m.h, resizeQuality: 'high' });
        if (Math.abs(bm.width - m.b) <= 1 && Math.abs(bm.height - m.h) <= 1) return { bild: bm, b: bm.width, h: bm.height, verkleinert: true, los: () => bm.close() };
        bm.close();
      } catch {
        // decoded whole below
      }
    }
    try {
      const bm = await createImageBitmap(datei, { imageOrientation: 'from-image' });
      return { bild: bm, b: bm.width, h: bm.height, los: () => bm.close() };
    } catch {
      // the <img> below may still read it
    }
  }
  const url = URL.createObjectURL(datei);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Bild nicht lesbar');
  }
  return { bild: img, b: img.naturalWidth, h: img.naturalHeight, los: () => URL.revokeObjectURL(url) };
}

/** The picture as it is kept: bytes and size in pixels. Throws when it cannot be read. */
export async function bildVerkleinern(datei: Blob): Promise<{ blob: Blob; b: number; h: number }> {
  const q = await dekodieren(datei);
  try {
    if (!q.b || !q.h) throw new Error('Bild ohne Größe');
    const m = verkleinertMass(q.b, q.h);
    const typ = zielTyp(datei.type);
    if (!q.verkleinert && m.b === q.b && m.h === q.h && datei.size < KLEIN_GENUG && (datei.type === 'image/jpeg' || datei.type === 'image/png')) return { blob: datei, b: q.b, h: q.h };
    const c = document.createElement('canvas');
    c.width = m.b;
    c.height = m.h;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('kein Canvas');
    if (typ === 'image/jpeg') {
      // a transparent source (WebP) would turn black in a JPEG
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, m.b, m.h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(q.bild, 0, 0, m.b, m.h);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, typ, typ === 'image/jpeg' ? GUETE : undefined));
    // the canvas gives its memory back at once (iOS counts it until it is collected)
    c.width = 0;
    c.height = 0;
    if (!blob) throw new Error('kein Bild');
    return { blob, b: m.b, h: m.h };
  } finally {
    q.los();
  }
}
