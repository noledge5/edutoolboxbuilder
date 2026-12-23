// What a round shows for teaching: the old exercise is named as such, and mixed-in ones cost no heart (lehren.ts).
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { LEERER_STAND, type Uebung } from '../types';
import { Runde, type RundenUebung } from './Runde';

const u = (id: string): Uebung => ({ art: 'richtigfalsch', id, frage: 'Stimmt das?', aussage: id, richtig: true });
const spiel = (uebungen: RundenUebung[]) => renderToStaticMarkup(<Runde uebungen={uebungen} stunde="s" runde={1} stand={LEERER_STAND} herzen={3} titel="Station 1" onAbbruch={() => {}} onFertig={() => {}} />);

it('names an old exercise in a new round', () => {
  expect(spiel([{ u: u('a'), stunde: 'alt', alt: true }])).toContain('Kennst du das noch?');
  expect(spiel([{ u: u('a'), stunde: 's' }])).toContain('Station 1');
});
