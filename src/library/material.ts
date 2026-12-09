// The files and links of a module's Materialpool (CONTEXT.md): reading them, what they are called and shown as, and
// the block a piece of material becomes in a lesson.
import { createBlock } from '../model/ops';
import type { Block } from '../model/types';
import type { Material, MaterialKind, Module } from './types';

/** Largest file the pool takes: an audio track or a PDF of a few pages, not a whole textbook. */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

const KINDS: MaterialKind[] = ['bild', 'audio', 'pdf', 'link'];

export const KIND_LABELS: Record<MaterialKind, string> = { bild: 'Bild', audio: 'Audio', pdf: 'PDF', link: 'Link' };

/** What a file is for the pool, from its type or (Safari leaves the type empty for some files) its ending. */
export function kindOfFile(f: { type: string; name: string }): Exclude<MaterialKind, 'link'> | null {
  const ending = /\.([a-z0-9]+)$/i.exec(f.name)?.[1]?.toLowerCase() ?? '';
  if (f.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'heic'].includes(ending)) return 'bild';
  if (f.type.startsWith('audio/') || ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'oga', 'opus', 'flac'].includes(ending)) return 'audio';
  if (f.type === 'application/pdf' || ending === 'pdf') return 'pdf';
  return null;
}

/** A file's name without its ending, as the pool shows it. */
export const baseName = (name: string) => name.replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[_]+/g, ' ').trim() || name;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown) => (typeof x === 'string' ? x : '');
const nat = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0);

/** The material of a stored module or a file: entries without a file or a link are left out. */
export function readMaterial(raw: unknown): Material[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r): Material[] => {
    if (!isObj(r) || !KINDS.includes(r.kind as MaterialKind)) return [];
    const kind = r.kind as MaterialKind;
    const file = kind === 'link' ? '' : str(r.file);
    const url = str(r.url).trim();
    if (kind === 'link' ? !/^https?:\/\/\S+/.test(url) : !file) return [];
    return [
      {
        id: str(r.id) || Math.random().toString(36).slice(2, 10),
        kind,
        name: str(r.name).trim() || (kind === 'link' ? linkHost(url) : KIND_LABELS[kind]),
        file,
        url,
        type: str(r.type),
        size: nat(r.size),
        seconds: nat(r.seconds),
        at: nat(r.at),
      },
    ];
  });
}

export const materialOf = (m: Module): Material[] => m.material ?? [];

/** Material adds up (a Stundenpaket into an existing module): what is there stays, other files and links come at the end. */
export function mergeMaterial(old: Material[], add: Material[]): Material[] {
  const key = (x: Material) => (x.kind === 'link' ? `l:${x.url}` : `f:${x.name}:${x.size}`);
  const have = new Set(old.map(key));
  return [...old, ...add.filter((x) => !have.has(key(x)))];
}

/** The stored files of these modules' Materialpools (kept on the device, synced and saved with the library). */
export const materialFiles = (modules: (Module | null | undefined)[]): string[] => modules.flatMap((m) => (m?.material ?? []).map((x) => x.file).filter(Boolean));

/** The audio files of the pool, for choosing one in „Hörverstehen“ or on a slide. */
export const audioChoices = (material: Material[]) => material.filter((x) => x.kind === 'audio').map((x) => ({ id: x.file, name: x.name }));

export function linkHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** „2,4 MB“, „340 KB“. */
export function sizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** „3:07“. */
export function timeLabel(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The line under the name: „Audio · 3:07 · 2,4 MB“, „Link · youtube.com“. */
export function materialMeta(x: Material): string {
  if (x.kind === 'link') return `Link · ${linkHost(x.url)}`;
  return [KIND_LABELS[x.kind], x.seconds ? timeLabel(x.seconds) : '', x.size ? sizeLabel(x.size) : ''].filter(Boolean).join(' · ');
}

/** The block a piece of material becomes in a lesson: a picture, a listening task with the audio, a QR code; a PDF none. */
export function blockFor(x: Material): Block | null {
  switch (x.kind) {
    case 'bild':
      return createBlock('image', { image: x.file, caption: x.name, source: '' });
    case 'audio':
      return createBlock('listening', { audio: x.file, track: x.name, url: '' });
    case 'link':
      return createBlock('qr', { url: x.url, caption: x.name });
    case 'pdf':
      return null;
  }
}

/** Where „In eine Stunde …“ puts a block: at the end of the last page pupils get (not a page for the teacher). */
export function withBlock<D extends { pages: { type: string; blocks: Block[] }[] }>(doc: D, block: Block): D {
  const pages = doc.pages.map((pg) => ({ ...pg, blocks: [...pg.blocks] }));
  let p = pages.length - 1;
  while (p > 0 && pages[p].type === 'lehrkraft') p--;
  pages[Math.max(0, p)].blocks.push(block);
  return { ...doc, pages };
}
