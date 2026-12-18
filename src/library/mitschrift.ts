// The Mitschrift (CONTEXT.md): what came into being in one lesson while presenting, one entry per session, saved
// after every stroke so a reload loses nothing („Weiter, wo du warst“). Private (ADR 0002): its own entry in the
// library and in the sync of the teacher's own devices, never in the lesson (S2 in docs/plan-unterricht.md: the old
// Tafelbilder hung at the lesson, `lesson.boards`; they are only read now), the shared room, a Stundenpaket or a plan
// file. The format holds text boxes, pictures and anchors already; the views for them come with S5, S7 and S9.
import { INK_COLORS, normalizeStrokes, PAPERS, type Board, type BoardPage, type Paper } from '../model/ink';
import { isSlideDesign, normalizeSlides, slideImages, type Slide, type SlideDesign } from '../model/slides';
import { uid } from '../model/ops';
import { isObj } from '../model/text';
import type { Anchor, Library, Mitschrift, MitschriftPage, MitschriftStroke, PageImage, TextBox } from './types';

/** A slide and a Tafel in page pixels (as the strokes on slides, src/model/ink.ts). */
const SLIDE_W = 1920;
const SLIDE_H = 1080;

/** The version of the format this Baukasten writes and reads. */
export const MITSCHRIFT_V = 1;

export const newMitschriftId = () => `ms-${uid()}`;

/** This device, so „Weiter, wo du warst?“ asks only where the Mitschrift was written (two devices writing into the
 *  same one would lose the strokes of one of them). Kept in localStorage, which a Home-Bildschirm-App keeps. */
export function thisDevice(): string {
  try {
    let id = localStorage.getItem('baukasten:geraet');
    if (!id) localStorage.setItem('baukasten:geraet', (id = uid()));
    return id;
  } catch {
    return '';
  }
}

/** „Mitschrift 17.12.2026“ */
export const mitschriftName = (at: number) => `Mitschrift ${new Date(at).toLocaleDateString('de-DE')}`;

const num = (x: unknown, fallback = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : fallback);
const str = (x: unknown) => (typeof x === 'string' ? x : '');

function readAnchor(raw: unknown): Anchor | undefined {
  if (!isObj(raw) || typeof raw.block !== 'string' || !raw.block) return undefined;
  return { block: raw.block, dx: num(raw.dx), dy: num(raw.dy) };
}

const withAnchor = <T extends object>(x: T, raw: Record<string, unknown>): T => {
  const anchor = readAnchor(raw.anchor);
  return anchor ? { ...x, anchor } : x;
};

function readStrokes(raw: unknown): MitschriftStroke[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r) => {
    const [s] = normalizeStrokes([r]);
    return s ? [isObj(r) ? withAnchor(s, r) : s] : [];
  });
}

const SIZES: TextBox['size'][] = ['normal', 'gross', 'sehr-gross'];

function readTexts(raw: unknown): TextBox[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObj).map((t) =>
    withAnchor(
      {
        id: str(t.id) || uid(),
        x: num(t.x),
        y: num(t.y),
        w: Math.max(1, num(t.w, 400)),
        text: str(t.text),
        size: SIZES.includes(t.size as TextBox['size']) ? (t.size as TextBox['size']) : 'normal',
        color: INK_COLORS.some((c) => c.v === t.color) ? (t.color as TextBox['color']) : 'dark',
      },
      t,
    ),
  );
}

function readImages(raw: unknown): PageImage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isObj)
    .filter((p) => typeof p.file === 'string' && p.file)
    .map((p) => withAnchor({ id: str(p.id) || uid(), file: p.file as string, x: num(p.x), y: num(p.y), w: Math.max(1, num(p.w, 1)), h: Math.max(1, num(p.h, 1)) }, p));
}

function readPages(raw: unknown): MitschriftPage[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObj).flatMap((p): MitschriftPage[] => {
    const kind = p.kind === 'folie' || p.kind === 'tafel' ? p.kind : null;
    // A page of a kind this Baukasten does not know yet (a newer format) stays out.
    if (!kind) return [];
    const slideId = str(p.slideId);
    if (kind === 'folie' && !slideId) return [];
    return [
      {
        id: str(p.id) || uid(),
        kind,
        slideId: kind === 'folie' ? slideId : '',
        after: kind === 'tafel' ? str(p.after) : '',
        paper: PAPERS.some((x) => x.v === p.paper) ? (p.paper as Paper) : 'white',
        w: Math.max(1, num(p.w, SLIDE_W)),
        h: Math.max(1, num(p.h, SLIDE_H)),
        strokes: readStrokes(p.strokes),
        texts: readTexts(p.texts),
        images: readImages(p.images),
      },
    ];
  });
}

/** A Mitschrift as stored, synced or in a backup; null when broken or of a newer format than this Baukasten knows. */
export function readMitschrift(raw: unknown): Mitschrift | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id || typeof raw.lessonId !== 'string' || !raw.lessonId) return null;
  const v = num(raw.v, MITSCHRIFT_V);
  if (v > MITSCHRIFT_V) return null;
  try {
    const snap = isObj(raw.snapshot) ? raw.snapshot : {};
    return {
      id: raw.id,
      lessonId: raw.lessonId,
      name: str(raw.name),
      v: MITSCHRIFT_V,
      startedAt: num(raw.startedAt),
      endedAt: num(raw.endedAt),
      at: str(raw.at),
      device: str(raw.device),
      snapshot: { slides: normalizeSlides(snap.slides), slideDesign: isSlideDesign(snap.slideDesign) ? snap.slideDesign : 'organisch', mine: snap.mine === true },
      pages: readPages(raw.pages),
      updatedAt: num(raw.updatedAt),
    };
  } catch {
    return null;
  }
}

export const readMitschriften = (raw: unknown): Mitschrift[] => (Array.isArray(raw) ? raw.map(readMitschrift).filter((m): m is Mitschrift => m !== null) : []);

/** A new Mitschrift of a lesson, with the slides as they are shown now (`mine`: from Meine Fassung), written on
 *  `device`. */
export function startMitschrift(lessonId: string, slides: Slide[], slideDesign: SlideDesign, mine: boolean, device: string, now = Date.now()): Mitschrift {
  return { id: newMitschriftId(), lessonId, name: mitschriftName(now), v: MITSCHRIFT_V, startedAt: now, endedAt: 0, at: '', device, snapshot: { slides: structuredClone(slides), slideDesign, mine }, pages: [], updatedAt: now };
}

const folieId = (slideId: string) => `f-${slideId}`;

/** What is written now (as the presenter holds it) into the Mitschrift; text boxes and pictures of a page stay. */
export function withInk(m: Mitschrift, board: Board, at: string, now = Date.now()): Mitschrift {
  const before = new Map(m.pages.map((p) => [p.id, p]));
  const pages: MitschriftPage[] = board.pages.map((b) => {
    const id = b.slideId ? folieId(b.slideId) : b.id;
    const old = before.get(id);
    return { id, kind: b.slideId ? 'folie' : 'tafel', slideId: b.slideId, after: b.slideId ? '' : b.after, paper: b.paper, w: SLIDE_W, h: SLIDE_H, strokes: b.strokes, texts: old?.texts ?? [], images: old?.images ?? [] };
  });
  // Pages with text boxes or pictures but no strokes any more stay too.
  for (const p of m.pages) if (!pages.some((x) => x.id === p.id) && (p.texts.length || p.images.length)) pages.push({ ...p, strokes: [] });
  return { ...m, pages, at, updatedAt: now };
}

/** The Mitschrift as the presenter, the list and the print take a Tafelbild. */
export function boardOf(m: Mitschrift): Board {
  const pages: BoardPage[] = m.pages.map((p) => ({ id: p.kind === 'folie' ? folieId(p.slideId) : p.id, slideId: p.kind === 'folie' ? p.slideId : '', after: p.after, paper: p.paper, strokes: p.strokes.map(({ anchor: _, ...s }) => s) }));
  return { id: m.id, name: m.name, at: m.endedAt || m.updatedAt, pages };
}

/** Whether anything is in it: strokes, a Tafel, a text box or a picture. */
export const hasContent = (m: Mitschrift) => m.pages.some((p) => p.kind === 'tafel' || p.strokes.length > 0 || p.texts.length > 0 || p.images.length > 0);

/** The Mitschriften of a lesson, newest first. */
export const mitschriftenOf = (lib: Library, lessonId: string): Mitschrift[] =>
  (lib.mitschriften ?? []).filter((m) => m.lessonId === lessonId).sort((a, b) => (b.endedAt || b.updatedAt) - (a.endedAt || a.updatedAt));

/** The Mitschrift of a lesson that was not ended on this device (presenting broke off), the newest; null if there is
 *  none. One not ended on another device may still be written there: it shows in the list („nicht beendet“). */
export const runningOf = (list: Mitschrift[], lessonId: string, device: string): Mitschrift | null =>
  list.filter((m) => m.lessonId === lessonId && !m.endedAt && m.device === device && hasContent(m)).sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;

/** Puts a Mitschrift into the library's list. */
export function withMitschrift(list: Mitschrift[], m: Mitschrift): Mitschrift[] {
  return list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [...list, m];
}

/** The slides of the lesson are no longer those the Mitschrift was written on. */
export const slidesChanged = (m: Mitschrift, slides: Slide[], design: SlideDesign) => m.snapshot.slideDesign !== design || JSON.stringify(m.snapshot.slides) !== JSON.stringify(slides);

/** Mitschriften whose lesson is gone for good: neither in the library nor in the trash (`kept`: ids of lessons there). */
export const orphanMitschriften = (lib: Library, kept: string[]): string[] => {
  const there = new Set([...lib.lessons.map((l) => l.id), ...kept]);
  return (lib.mitschriften ?? []).filter((m) => !there.has(m.lessonId)).map((m) => m.id);
};

/** The stored files Mitschriften use: pictures of the slides they were written on, pictures put on pages. */
export function mitschriftFiles(list: Mitschrift[]): string[] {
  const ids = new Set<string>();
  for (const m of list) {
    for (const id of slideImages(m.snapshot.slides)) ids.add(id);
    for (const p of m.pages) for (const i of p.images) ids.add(i.file);
  }
  return [...ids];
}
