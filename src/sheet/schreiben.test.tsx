// What the class reads on the sheet can be written right there. A new list field needs an `Editable` with its line
// ("items#0", see inlineEdit.tsx) or a line below that says why it is only in the panel.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES } from '../model/blockTypes';
import { createBlock } from '../model/ops';
import type { BlockType } from '../model/types';
import { BlockContent } from './BlockContent';
import { InlineEditContext } from './inlineEdit';
import { SheetModeContext } from './sheetMode';

/** Not printed as such, or worked out from the other fields. */
const PANEL_ONLY = new Set([
  'chart.values', 'match.solution', 'errors.fixes', 'plan.rows', 'hook.answer', 'hook.describe', 'recall.items', 'example.yours',
  'control.extra', 'vocab.picwords', 'listening.transcript', 'gradescale.thresholds',
]);
/** Their pictures come from the browser's storage. */
const NEEDS_BROWSER = new Set(['image', 'profile']);

const html = (type: BlockType, writing: boolean) =>
  renderToStaticMarkup(
    <InlineEditContext value={writing ? { target: null, change() {}, done() {} } : null}>
      <SheetModeContext value={{ solutions: writing ? 'ghost' : 'hidden', bw: false }}>
        <BlockContent block={{ ...createBlock(type), id: 'b' }} taskNum={1} editing={writing} />
      </SheetModeContext>
    </InlineEditContext>,
  );

const types = (Object.keys(BLOCK_TYPES) as BlockType[]).filter((t) => !NEEDS_BROWSER.has(t));

describe('writing on the page', () => {
  it('offers every longer text and list of a block', () => {
    const missing = types.flatMap((type) => {
      const page = html(type, true);
      return BLOCK_TYPES[type].fields
        .filter((f) => f.kind === 'area' && !['tip', 'help'].includes(f.key) && !page.includes(`data-edit="b:${f.key}`))
        .map((f) => `${type}.${f.key}`);
    });
    expect(missing.filter((m) => !PANEL_ONLY.has(m))).toEqual([]);
  });

  it('leaves no trace on the printed sheet', () => {
    for (const type of types) expect(html(type, false), type).not.toMatch(/data-(edit|hint|tick|answer)/);
  });

  it('gives every circle to tick its answer', () => {
    expect(html('mc', true).match(/data-tick="b:options#\d"/g)).toHaveLength(3);
    expect(html('truefalse', true).match(/data-tick="b:items#\d" data-answer="(T|F|NG)"/g)).toHaveLength(12);
  });
});
