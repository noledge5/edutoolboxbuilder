import { memo } from 'react';
import { sheetNumbers } from '../model/ops';
import type { Doc } from '../model/types';
import { BlockContent } from './BlockContent';
import { PAGE_H, PAGE_W, SheetPage, taskNumbers, taskStart } from './SheetPage';

/** A page as on the sheet, scaled down (read-only). */
export const PagePreview = memo(function PagePreview({ doc, p, scale }: { doc: Doc; p: number; scale: number }) {
  const page = doc.pages[p];
  const nums = taskNumbers(page, taskStart(doc.pages, p));
  return (
    <div className="ai-page" style={{ width: PAGE_W * scale, height: PAGE_H * scale }}>
      <SheetPage doc={doc} page={page} index={p} number={sheetNumbers(doc)[p]} editing={false} style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        {page.blocks.map((b, i) => (
          <div key={b.id} className="ed-block" style={{ gridColumn: `span ${b.span}` }}>
            <BlockContent block={b} taskNum={nums[i]} editing={false} />
          </div>
        ))}
      </SheetPage>
    </div>
  );
});
