import { describe, expect, it } from 'vitest';
import { TEILE } from '../teile';
import { ANGRIFFE, angriffVon, angriffZug } from './angriff';

describe('how the hero uses a tool', () => {
  it('knows every tool, and only tools', () => {
    const werkzeuge = TEILE.filter((t) => t.slot === 'werkzeug').map((t) => t.id);
    expect(Object.keys(ANGRIFFE).sort()).toEqual([...werkzeuge].sort());
  });
  it('has something to do without a tool or with an unknown one', () => {
    expect(angriffVon().geschoss).toBe('stern');
    expect(angriffVon('e0123456789')).toEqual(angriffVon(null));
    expect(angriffZug(angriffVon())).toBe('zauber');
    expect(angriffZug(angriffVon('hammer'))).toBe('schlag');
    expect(angriffZug(angriffVon('bogen'))).toBe('zauber');
  });
  it('shows its colour against its light one', () => {
    for (const [id, g] of Object.entries(ANGRIFFE)) expect(g.farbe, id).not.toBe(g.hell);
  });
});
