// The menu for putting a block in at one place of the sheet: opened by a plus between two blocks or the key "/". It
// finds by name while typing, arrow keys choose, Enter puts in; with a mouse or finger a press does.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { BLOCK_ICONS, Icon } from '../icons';
import { BLOCK_ORDER, BLOCK_TYPES, GROUPS } from '../model/blockTypes';
import { clipLabel, clipText, type Clip } from '../model/clips';
import type { BlockType, Lang } from '../model/types';
import { findBlockTypes } from './blockSearch';

export interface Anchor {
  left: number;
  top: number;
  bottom: number;
}

interface InsertMenuProps {
  anchor: Anchor;
  lang: Lang;
  favorites?: { label: string; types: BlockType[] };
  /** The newest entry of the Ablage. */
  clip?: Clip;
  onAdd(type: BlockType): void;
  onPaste(id: string): void;
  onClose(): void;
}

type Entry = { key: string; label: string; note?: string; type: BlockType; clip?: string };

const WIDTH = 320;
const HEIGHT = 400;

export function InsertMenu({ anchor, lang, favorites, clip, onAdd, onPaste, onClose }: InsertMenuProps) {
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  const groups = useMemo(() => {
    const foreign = (g: { label: string; lang?: boolean }) => Number(!!g.lang && lang !== 'en');
    const entry = (type: BlockType, where: string): Entry => ({ key: where + type, label: BLOCK_TYPES[type].label, type });
    if (query.trim()) return [{ label: '', entries: findBlockTypes(query).map((t) => entry(t, 's')) }];
    return [
      ...(clip ? [{ label: 'Aus der Ablage', entries: [{ key: 'clip', label: clipLabel(clip), note: clipText(clip), type: clip.blocks[0].type, clip: clip.id }] }] : []),
      ...(favorites?.types.length ? [{ label: favorites.label, entries: favorites.types.map((t) => entry(t, 'f')) }] : []),
      // Blocks for a foreign language come last on a German sheet.
      ...GROUPS.map((g, k) => ({ g, k }))
        .sort((a, b) => foreign(a.g) - foreign(b.g))
        .map(({ g, k }) => ({ label: g.label, entries: BLOCK_ORDER.filter((t) => BLOCK_TYPES[t].group === k).map((t) => entry(t, 'g')) })),
    ];
  }, [query, clip, favorites, lang]);
  const all = groups.flatMap((g) => g.entries);
  const current = all[Math.min(at, all.length - 1)];

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // A touch screen shows the list first; its keyboard would cover it.
    if (window.matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true });
    const down = (e: PointerEvent) => !box.current?.contains(e.target as Node) && onClose();
    document.addEventListener('pointerdown', down, true);
    // The page moves on under it: the menu would point nowhere.
    const wheel = (e: Event) => !box.current?.contains(e.target as Node) && onClose();
    document.addEventListener('wheel', wheel, { capture: true, passive: true });
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('wheel', wheel, true);
      window.removeEventListener('resize', onClose);
      if (before?.isConnected && document.activeElement === document.body) before.focus({ preventScroll: true });
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- opened once, closed by unmounting

  useLayoutEffect(() => {
    box.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [at, query]);

  const take = (e: Entry | undefined) => {
    if (!e) return;
    if (e.clip) onPaste(e.clip);
    else onAdd(e.type);
  };

  const left = Math.max(12, Math.min(anchor.left, window.innerWidth - WIDTH - 12));
  const height = Math.min(HEIGHT, window.innerHeight - 24);
  const below = anchor.bottom + 8 + height <= window.innerHeight - 12;
  const top = below ? anchor.bottom + 8 : Math.max(12, Math.min(anchor.top - 8 - height, window.innerHeight - 12 - height));

  return (
    <div ref={box} className="ins" data-noprint="1" style={{ left, top, width: WIDTH, maxHeight: height }} onClick={(e) => e.stopPropagation()}>
      <label className="ins-search">
        <Icon icon={Search} size={16} />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-controls={id}
          aria-activedescendant={current && `${id}-${current.key}`}
          aria-label="Baustein suchen"
          placeholder="Was soll hier stehen?"
          value={query}
          onChange={(e) => {
            // "/" opened the menu; a second one is no search word.
            setQuery(e.target.value.replace(/^\//, ''));
            setAt(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setAt((k) => (Math.min(k, all.length - 1) + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % Math.max(1, all.length));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              take(current);
            } else if (e.key === 'Escape' || e.key === 'Tab') {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }
          }}
        />
      </label>
      <div className="ins-list" id={id} role="listbox" aria-label="Bausteine">
        {groups.map((g) => (
          <div key={g.label || 'found'} role="group" aria-label={g.label || 'Gefunden'}>
            {g.label && <div className="ins-label">{g.label}</div>}
            {g.entries.map((e) => (
              <div key={e.key} id={`${id}-${e.key}`} role="option" aria-selected={e === current} className="ins-item" onPointerMove={() => e !== current && setAt(all.indexOf(e))} onClick={() => take(e)}>
                <Icon icon={BLOCK_ICONS[e.type]} size={18} />
                <span>
                  {e.label}
                  {e.note && <small>{e.note}</small>}
                </span>
              </div>
            ))}
          </div>
        ))}
        {!all.length && <p className="ins-none">Kein Baustein zu „{query.trim()}“.</p>}
      </div>
    </div>
  );
}
