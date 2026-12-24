// ⌘V on the sheet, a picture file let go over it, and the button „Kopiertes einfügen“: what was copied in another app
// becomes blocks (paste.ts); blocks of the Baukasten come from the Ablage.
import { useEffect, useRef, type RefObject } from 'react';
import { BLOCK_TYPES } from '../model/blockTypes';
import type { Clip } from '../model/clips';
import * as ops from '../model/ops';
import type { Block, Doc, DropTarget, Selection } from '../model/types';
import { blockText } from '../library/search';
import { storeImageFile } from '../storage/images';
import { errorText } from '../ui/errorText';
import { dropTargetAt } from './drop';
import { blocksOf, copiedOf, readClipboard, type Copied } from './paste';

interface PasteOptions {
  latest: RefObject<{ doc: Doc; sel: Selection; clips: Clip[]; editing: boolean }>;
  commit(next: Doc, opts?: { select?: Selection }): void;
  /** Puts in the newest entry of the Ablage. */
  pasteClip(target?: DropTarget): void;
  say(text: string): void;
  setDrop(t: DropTarget | null): void;
  /** Puts a picture into an image block that has none yet. */
  setImage(id: string, file: File): void;
}

const same = (a: string, b: string) => a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();

const clipboardText = (blocks: Block[]) => blocks.flatMap(blockText).join('\n\n');

const typing = (el: Element | null) => !!el && (/^(?:INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || (el as HTMLElement).isContentEditable);

/** „Überschrift, Textblock und 2 × Offene Frage“ */
function named(blocks: Block[]): string {
  const count = new Map<string, number>();
  for (const b of blocks) count.set(BLOCK_TYPES[b.type].label, (count.get(BLOCK_TYPES[b.type].label) ?? 0) + 1);
  const list = [...count].map(([l, n]) => (n > 1 ? `${n} × ${l}` : l));
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} und ${list.at(-1)}` : list[0];
}

export function usePaste(options: PasteOptions) {
  const now = useRef(options);
  now.current = options;
  /** The browser did not take the text of the blocks copied last: until another app was used, ⌘V means them. */
  const clipFirst = useRef(false);

  const put = (blocks: Block[], target?: DropTarget) => {
    const { doc, sel } = now.current.latest.current;
    const at = ops.insertionPoint(doc, sel);
    now.current.commit(target ? ops.dropBlocks(doc, blocks, target) : ops.insertBlocks(doc, at.p, at.i, blocks), { select: ops.selectionOf(blocks.map((b) => b.id)) });
  };

  const putImages = async (files: File[], target?: DropTarget) => {
    const { doc, sel } = now.current.latest.current;
    const chosen = !target && files.length === 1 && sel?.kind === 'block' ? ops.getBlock(doc, sel.id) : null;
    if (chosen?.type === 'image' && !chosen.props.image) return now.current.setImage(chosen.id, files[0]);
    try {
      const ids = await Promise.all(files.map(storeImageFile));
      put(ids.map((image) => ops.createBlock('image', { image, caption: '' })), target);
      now.current.say(`${ids.length === 1 ? 'Das Bild steht' : `${ids.length} Bilder stehen`} jetzt auf dem Blatt. Denk an die Quelle.`);
    } catch (e) {
      window.alert('Das Bild konnte nicht gespeichert werden: ' + errorText(e));
    }
  };

  const putCopied = (c: Copied, target?: DropTarget) => {
    const { clips, doc } = now.current.latest.current;
    if (c.image) return void putImages([c.image], target);
    // The text of the blocks copied last, or nothing at all: that is the Ablage.
    if (clips[0] && (clipFirst.current || !c.text.trim() || same(c.text, clipboardText(clips[0].blocks)))) return now.current.pasteClip(target);
    const blocks = blocksOf(c, doc.lang);
    if (!blocks.length) return now.current.say('In der Zwischenablage ist nichts, was aufs Blatt passt.');
    put(blocks, target);
    const pictures = /<(?:img|v:imagedata)\b/i.test(c.html) ? ' Bilder kopierst du einzeln.' : '';
    now.current.say(`Eingefügt: ${named(blocks)}.${pictures} Rückgängig nimmt alles zurück.`);
  };

  useEffect(() => {
    const ready = () => now.current.latest.current.editing && !typing(document.activeElement) && !document.querySelector('.dialog');
    let came = false;
    const onPaste = (e: ClipboardEvent) => {
      came = true;
      if (!e.clipboardData || !ready()) return;
      e.preventDefault();
      putCopied(copiedOf(e.clipboardData));
    };
    // Safari pastes outside a text field only where the page says it wants to.
    const onBefore = (e: Event) => ready() && e.preventDefault();
    // A browser that says nothing of ⌘V outside a text field: the Ablage still works.
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'v' || e.shiftKey || e.altKey || !ready()) return;
      came = false;
      setTimeout(() => !came && now.current.latest.current.clips[0] && now.current.pasteClip(), 150);
    };
    const onBlur = () => (clipFirst.current = false);
    /** Where picture files over the desk would go. */
    const place = (e: DragEvent): DropTarget | null => {
      const files = Array.from(e.dataTransfer?.items ?? []).filter((x) => x.kind === 'file');
      if (!files.length || !files.every((x) => x.type.startsWith('image/')) || !now.current.latest.current.editing) return null;
      return dropTargetAt(e.clientX, e.clientY, now.current.latest.current.doc, { kind: 'new', type: 'image' });
    };
    const onOver = (e: DragEvent) => now.current.setDrop(e.defaultPrevented ? null : place(e));
    const onLeave = (e: DragEvent) => !e.relatedTarget && now.current.setDrop(null);
    const onDrop = (e: DragEvent) => {
      const target = e.defaultPrevented ? null : place(e);
      now.current.setDrop(null);
      if (!target) return;
      e.preventDefault();
      void putImages(Array.from(e.dataTransfer!.files), target);
    };
    window.addEventListener('beforepaste', onBefore);
    window.addEventListener('paste', onPaste);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('beforepaste', onBefore);
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- everything it uses is read from `now`

  /** Blocks went into the Ablage: their text also into the clipboard, for other apps and to know them again. */
  const copy = (blocks: Block[]) => {
    const text = clipboardText(blocks);
    clipFirst.current = !text || !navigator.clipboard;
    if (text) navigator.clipboard?.writeText(text).catch(() => (clipFirst.current = true));
  };

  /** The button: reads the clipboard itself. */
  const fromClipboard = async (target?: DropTarget) => {
    try {
      putCopied(await readClipboard(), target);
    } catch {
      now.current.say('Der Browser gibt die Zwischenablage nicht frei. Mit ⌘V geht es immer.');
    }
  };

  return { copy, fromClipboard };
}
