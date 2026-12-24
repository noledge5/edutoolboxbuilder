// Every piece of furniture has a drawing, in the room and on its card, in the colours of the style (23.12.2026).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MOEBEL } from '../moebel';
import { hatBild, MoebelBild } from './moebel';
import { P } from './stil';

const farben = new Set(JSON.stringify(P).toLowerCase().match(/#[0-9a-f]{6}|#[0-9a-f]{3}/g));

describe('furniture', () => {
  it('is all drawn', () => {
    expect(MOEBEL.filter((m) => !hatBild(m.id)).map((m) => m.id)).toEqual([]);
  });
  it('shows something on its card and uses no colours of its own', () => {
    const fremd = new Set<string>();
    for (const m of MOEBEL) {
      const html = renderToStaticMarkup(<MoebelBild id={m.id} />);
      expect(html.match(/<(path|circle|ellipse|rect|polygon)/g)?.length ?? 0, m.id).toBeGreaterThan(1);
      expect(html, m.id).not.toMatch(/NaN|undefined|gradient|filter/i);
      for (const f of html.toLowerCase().match(/#[0-9a-f]{6}|#[0-9a-f]{3}(?![0-9a-f])/g) ?? []) if (!farben.has(f)) fremd.add(`${m.id} ${f}`);
    }
    expect([...fremd]).toEqual([]);
  });
});
