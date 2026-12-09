// The files, links and tasks of a module's Materialpool (CONTEXT.md): reading them, what they are called and shown
// as, and the blocks a piece of material becomes in a lesson.
import { BLOCK_TYPES } from '../model/blockTypes';
import { normalizeDoc } from '../model/normalize';
import { blockImages, copyBlocks, createBlock, uid } from '../model/ops';
import type { Block } from '../model/types';
import { blockText, plainText } from './search';
import type { Material, MaterialKind, Module } from './types';

/** Largest file the pool takes: an audio track or a PDF of a few pages, not a whole textbook. */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

const KINDS: MaterialKind[] = ['bild', 'audio', 'pdf', 'link', 'aufgabe'];

export const KIND_LABELS: Record<MaterialKind, string> = { bild: 'Bild', audio: 'Audio', pdf: 'PDF', link: 'Link', aufgabe: 'Aufgabe' };

/** What a file is for the pool, from its type or (Safari leaves the type empty for some files) its ending. */
export function kindOfFile(f: { type: string; name: string }): 'bild' | 'audio' | 'pdf' | null {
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

/** Blocks as stored or in a file, with the defaults of their type; none when they cannot be read. */
function readBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw) || !raw.length) return [];
  try {
    return normalizeDoc({ pages: [{ blocks: raw }] }).pages[0].blocks;
  } catch {
    return [];
  }
}

/** The material of a stored module or a file: entries without a file, a link or blocks are left out. */
export function readMaterial(raw: unknown): Material[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r): Material[] => {
    if (!isObj(r) || !KINDS.includes(r.kind as MaterialKind)) return [];
    const kind = r.kind as MaterialKind;
    if (kind === 'aufgabe') {
      const blocks = readBlocks(r.blocks);
      if (!blocks.length) return [];
      return [{ id: str(r.id) || uid(), kind, name: str(r.name).trim() || taskName(blocks), file: '', url: '', type: '', size: 0, seconds: 0, at: nat(r.at), blocks, from: str(r.from) }];
    }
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
  const key = (x: Material) => (x.kind === 'link' ? `l:${x.url}` : x.kind === 'aufgabe' ? `a:${x.name}:${x.blocks?.length}` : `f:${x.name}:${x.size}`);
  const have = new Set(old.map(key));
  return [...old, ...add.filter((x) => !have.has(key(x)))];
}

/**
 * The sync takes the newer version of a module. What the other version got in its pool since the two devices last
 * agreed (`since`) is added to it, so a file put in on each device at the same time is not lost.
 */
export function unionMaterial(winner: Material[], other: Material[], since: number): Material[] {
  const have = new Set(winner.map((x) => x.id));
  const added = other.filter((x) => x.at > since && !have.has(x.id));
  return added.length ? [...winner, ...added] : winner;
}

/** The stored files of these modules' Materialpools, with the pictures of its tasks (kept on the device, synced and
 *  saved with the library). */
export const materialFiles = (modules: (Module | null | undefined)[]): string[] =>
  modules.flatMap((m) => (m?.material ?? []).flatMap((x) => [x.file, ...(x.blocks ?? []).flatMap(blockImages)]).filter(Boolean));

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

/** What a task is called in the pool: its Arbeitsauftrag („Match the clocks and the times.“), else the block's name
 *  with its first words („Wortspeicher: Maths, English, …“). */
export function taskName(blocks: Block[]): string {
  const cut = (t: string) => (t.length > 70 ? t.slice(0, 68).trimEnd() + ' …' : t);
  for (const b of blocks) {
    const t = plainText(String(b.props.prompt ?? '')).split('\n')[0].trim();
    if (t) return cut(t);
  }
  for (const b of blocks) {
    const t = blockText(b)[0];
    if (t) return cut(`${BLOCK_TYPES[b.type].label}: ${t.split('\n').map((s) => s.trim()).filter(Boolean).join(', ')}`);
  }
  return blocks.length === 1 ? BLOCK_TYPES[blocks[0].type].label : `${blocks.length} Bausteine`;
}

/** Blocks of a sheet as a task of the pool (copies, so the pool keeps them as they are now). */
export function taskMaterial(blocks: Block[], from: string): Material {
  return { id: uid(), kind: 'aufgabe', name: taskName(blocks), file: '', url: '', type: '', size: 0, seconds: 0, at: Date.now(), blocks: blocks.map((b) => ({ ...b, props: { ...b.props } })), from };
}

/** The line under the name: „Audio · 3:07 · 2,4 MB“, „Link · youtube.com“, „Lückentext · aus Stunde 2: …“. */
export function materialMeta(x: Material): string {
  if (x.kind === 'link') return `Link · ${linkHost(x.url)}`;
  if (x.kind === 'aufgabe') {
    const bs = x.blocks ?? [];
    return [bs.length === 1 ? BLOCK_TYPES[bs[0].type].label : `${bs.length} Bausteine`, x.from ? `aus ${x.from}` : ''].filter(Boolean).join(' · ');
  }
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
    case 'aufgabe':
      return null;
  }
}

/** The blocks material becomes in a lesson, fresh copies each time (a competence the module lacks is left out); none for a PDF. */
export function blocksFor(x: Material, competences?: string[]): Block[] | null {
  if (x.kind === 'aufgabe') return x.blocks?.length ? copyBlocks(x.blocks, competences) : null;
  const b = blockFor(x);
  return b ? [b] : null;
}

/** Where „In eine Stunde …“ puts material: the last page pupils get (not a page for the teacher). */
export function lastPupilPage(doc: { pages: { type: string }[] }): number {
  let p = doc.pages.length - 1;
  while (p > 0 && doc.pages[p].type === 'lehrkraft') p--;
  return Math.max(0, p);
}

/** The blocks at the end of the last page pupils get. */
export function withBlocks<D extends { pages: { type: string; blocks: Block[] }[] }>(doc: D, blocks: Block[]): D {
  const p = lastPupilPage(doc);
  return { ...doc, pages: doc.pages.map((pg, i) => (i === p ? { ...pg, blocks: [...pg.blocks, ...blocks] } : pg)) };
}
