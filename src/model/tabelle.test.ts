import { describe, expect, it } from 'vitest';
import { stripSolutions, taskSlots } from '../share/grade';
import { answersOf } from './selbstkontrolle';
import { createBlock } from './ops';
import { tableCells } from './tabelle';

const klima = createBlock('table', { cols: 'Monat\nTemperatur\nNiederschlag', rows: 'Januar\nJuli', solution: '2 °C | [[78 mm]]\n19 °C | 54 mm', fill: 'werte' });

describe('tableCells', () => {
  it('takes what stands in the cells as the solution', () => {
    const b = createBlock('table', { cols: 'Zeit\nWert', rows: '0\n3', solution: '20' });
    expect(tableCells(b.props)).toEqual([[{ given: '', open: true, solution: '20' }], [{ given: '', open: true, solution: '' }]]);
  });

  it('prints the values, except for cells with a gap', () => {
    const [[t, n]] = tableCells(klima.props);
    expect(t).toEqual({ given: '2 °C', open: false, solution: '' });
    expect(n).toEqual({ given: '[[78 mm]]', open: true, solution: '78 mm' });
  });

  it('asks only for the gaps on a device and in the Selbstkontrolle', () => {
    expect(taskSlots(klima).map((s) => [s.key, s.expected])).toEqual([['t0-1', '78 mm']]);
    expect(answersOf(klima, 'de').answers).toEqual(['78 mm']);
  });

  it('keeps the values in the copy for a test, but not the solutions', () => {
    expect(stripSolutions(klima).props.solution).toBe('2 °C | [[]]\n19 °C | 54 mm');
  });
});
