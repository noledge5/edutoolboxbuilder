// What the class reads on the sheet can be written right there. A new list field needs an `Editable` with its line
// ("items#0", see inlineEdit.tsx) or a line below that says why it is only in the panel.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES } from '../model/blockTypes';
import { createBlock } from '../model/ops';
import { marksOf } from '../model/auszeichnen';
import { readTarget } from '../editor/target';
import { setPart, str } from '../model/text';
import type { Block, BlockType } from '../model/types';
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

const html = (type: BlockType, writing: boolean, block: Block = createBlock(type)) =>
  renderToStaticMarkup(
    <InlineEditContext value={writing ? { target: null, change() {}, done() {} } : null}>
      <SheetModeContext value={{ solutions: writing ? 'ghost' : 'hidden', bw: false }}>
        <BlockContent block={{ ...block, id: 'b' }} taskNum={1} editing={writing} />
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

  it('prints bold, marked and gap words wherever the bar offers them', () => {
    const seen = new Set<string>();
    for (const type of types) {
      const b = createBlock(type, type === 'table' ? { fill: 'werte', solution: '1 | 2' } : undefined);
      for (const [, name] of html(type, true, b).matchAll(/data-edit="([^"]+)"/g)) {
        const t = readTarget(name)!;
        const what = `${type}:${t.key}.${t.cell}`;
        if (seen.has(what)) continue;
        seen.add(what);
        const page = (v: string) => html(type, true, { ...b, props: { ...b.props, [t.key]: t.mark ? setPart(str(b.props[t.key]), t.line!, v, t.cell, t.mark === '!') : v } });
        const marks = marksOf(b, t.key, t.cell);
        if (marks.includes('bold')) expect(page('aa **QQ** bb'), what).toContain('<strong>QQ</strong>');
        if (marks.includes('mark')) expect(page('aa {{QQ}} bb'), what).toContain('<mark class="ws-mark">QQ</mark>');
        if (marks.includes('gap')) expect(page('[[QQ]]'), what).toMatch(/class="ws-blank[^>]*>QQ</);
      }
    }
  });

  it('leaves no trace on the printed sheet', () => {
    for (const type of types) expect(html(type, false), type).not.toMatch(/data-(edit|hint|tick|answer)/);
  });

  it('gives every circle to tick its answer', () => {
    expect(html('mc', true).match(/data-tick="b:options#\d"/g)).toHaveLength(3);
    expect(html('truefalse', true).match(/data-tick="b:items#\d" data-answer="(T|F|NG)"/g)).toHaveLength(12);
  });
});
