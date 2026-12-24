import { useRef, type ReactNode } from 'react';
import type { Doc } from '../model/types';
import { SheetHeadContext, SheetPagesContext, type SheetHead } from './lang';

const same = (a: object, b: object) => {
  const [x, y] = [Object.entries(a), Object.entries(b)];
  return x.length === y.length && x.every(([k, v]) => Object.is(v, (b as Record<string, unknown>)[k]));
};

/** What the pages of a document share: the same object until something in it changes, so blocks stay as they are while others are written in. */
export function useHeadOf(doc: Doc): SheetHead {
  const { pages: _, ...now } = doc;
  const kept = useRef<SheetHead>(now);
  if (!same(kept.current, now)) kept.current = now;
  return kept.current;
}

/** The document its blocks belong to. */
export function SheetProvider({ doc, children }: { doc: Doc; children: ReactNode }) {
  return (
    <SheetHeadContext value={useHeadOf(doc)}>
      <SheetPagesContext value={doc.pages}>{children}</SheetPagesContext>
    </SheetHeadContext>
  );
}
