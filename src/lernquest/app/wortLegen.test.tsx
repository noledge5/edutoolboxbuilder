// A word the child has never met is laid with letter tiles before it is typed (formate.ts, 23.12.2026).
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { LEERER_STAND, type Stand, type Uebung } from '../types';
import { Runde } from './Runde';

const wort: Uebung = { art: 'schreiben', id: 'w', frage: 'Schreib das Wort.', aussage: 'das Buch', loesungen: ['book'] };
const spiel = (leitner: Stand['leitner'], wieder = true) =>
  renderToStaticMarkup(<Runde uebungen={[{ u: wort, stunde: 's' }]} stunde="s" runde={0} stand={{ ...LEERER_STAND, leitner }} herzen={3} titel="t" wieder={wieder} onAbbruch={() => {}} onFertig={() => {}} />);

it('a new word is laid with letters, a known one and one in a test is typed', () => {
  expect(spiel({})).toContain('lq-wortfeld');
  expect(spiel({ 's/w': [1, 0] })).toContain('lq-eingabe');
  expect(spiel({}, false)).toContain('lq-eingabe');
});
