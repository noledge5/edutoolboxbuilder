// The Advent calendar on the map (04.12.2026).
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Advent } from './Advent';

const zeig = (art: 'knopf' | 'band', tage: string[], tag: string) => renderToStaticMarkup(<Advent art={art} tage={tage} tag={tag} kind="7a/Mia" onRunde={() => {}} />);

it('shows a small door in the top bar in Advent only (the standard), with what waits', () => {
  // learned on 1 and 3: with „nachholen“ (the standard) door 2 comes back too; nothing unpacked yet
  const html = zeig('knopf', ['2026-12-01', '2026-12-03'], '2026-12-04');
  expect(html).toContain('Adventskalender, 3 von 24 offen. 3 Türchen warten auf dich!');
  expect(html).toContain('class="lq-advent-knopf wartet"');
  expect(zeig('knopf', [], '2026-12-04')).toContain('Spiel heute eine Runde');
  expect(zeig('knopf', ['2026-12-20'], '2026-12-25')).toBe('');
  expect(zeig('knopf', [], '2026-11-30')).toBe('');
});

it('leaves the band to the lab („advent-platz“ = band)', () => {
  expect(zeig('band', ['2026-12-01'], '2026-12-04')).toBe('');
});
