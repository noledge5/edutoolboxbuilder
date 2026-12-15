import { describe, expect, it } from 'vitest';
import { axisLabels, chartRows, climateAxis, climateStats, columnsPerTable, formatNum, parseNum, rainOfScale, rainOnScale, ticksOf, twoLines, unreadable, valueAxis } from './chart';

const FREIBURG = 'J | 2,1 | 58\nF | 3,3 | 56\nM | 7,1 | 62\nA | 10,5 | 70\nM | 14,8 | 96\nJ | 18,0 | 105\nJ | 20,1 | 93\nA | 19,6 | 92\nS | 15,9 | 72\nO | 11,2 | 72\nN | 6,0 | 70\nD | 3,0 | 71';

describe('parseNum', () => {
  it('reads German and English decimals, minus signs and thousands with a space', () => {
    expect(parseNum('2,1')).toBe(2.1);
    expect(parseNum('2.1')).toBe(2.1);
    expect(parseNum('-0,5')).toBe(-0.5);
    expect(parseNum('−3')).toBe(-3);
    expect(parseNum('1 200')).toBe(1200);
    expect(parseNum('')).toBeNull();
    expect(parseNum('viel')).toBeNull();
    // As typed in German: thousands with a point, the dash of Word as minus, a unit after the number.
    expect(parseNum('1.200')).toBe(1200);
    expect(parseNum('1.200.000')).toBe(1200000);
    expect(parseNum('1.234,5')).toBe(1234.5);
    expect(parseNum('1.25')).toBe(1.25);
    expect(parseNum('–5,2')).toBe(-5.2);
    expect(parseNum('58 mm')).toBe(58);
    expect(parseNum('2,1°C')).toBe(2.1);
    expect(parseNum('mm 58')).toBeNull();
  });
  it('names the lines it cannot read', () => {
    expect(unreadable('Jan | 2,1 | 58\nFeb | zwei | 40\nMär\nApr | | 50')).toEqual(['Feb | zwei | 40', 'Mär']);
  });
});

describe('Klimadiagramm', () => {
  const rows = chartRows(FREIBURG);
  it('reads the months', () => {
    expect(rows).toHaveLength(12);
    expect(rows[5]).toEqual({ label: 'J', values: [18, 105] });
  });
  it('gives the yearly mean and sum', () => {
    expect(climateStats(rows)).toEqual({ mean: 11, sum: 917 });
  });
  it('scales precipitation as Walter and Lieth: 10 °C = 20 mm, above 100 mm 10 °C = 200 mm', () => {
    expect(rainOnScale(60)).toBe(30);
    expect(rainOnScale(300)).toBe(60);
    expect(rainOfScale(rainOnScale(250))).toBe(250);
    expect(rainOnScale(150, false)).toBe(75);
  });
  it('makes the axis from the coldest month to the higher of warmth and rain', () => {
    expect(climateAxis(rows)).toEqual({ lo: 0, hi: 60, tempHi: 30, compress: false });
    expect(climateAxis(chartRows('J | -12 | 20\nJ | 16 | 60'))).toEqual({ lo: -20, hi: 30, tempHi: 20, compress: false });
    // A monsoon month: above 100 mm the scale is compressed.
    expect(climateAxis(chartRows('J | 27 | 20\nJ | 28 | 700'))).toEqual({ lo: 0, hi: 80, tempHi: 30, compress: true });
  });
});

describe('Säulen und Linie', () => {
  it('rounds the axis to a nice step from 0', () => {
    expect(valueAxis([3.2, 7.9, 5])).toEqual({ lo: 0, hi: 8, step: 2 });
    expect(valueAxis([120, 830])).toEqual({ lo: 0, hi: 1000, step: 200 });
    expect(valueAxis([-4, 9])).toEqual({ lo: -5, hi: 10, step: 5 });
    expect(valueAxis([])).toEqual({ lo: 0, hi: 1, step: 1 });
  });
  it('lists the ticks', () => {
    expect(ticksOf(0, 1, 0.2)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  });
  it('prints decimal commas on German sheets', () => {
    expect(formatNum(10.96)).toBe('11');
    expect(formatNum(-2.25, 'de')).toBe('−2,3');
    expect(formatNum(2.25, 'en')).toBe('2.3');
    expect(formatNum(11, 'de', 1, true)).toBe('11,0');
  });
});

describe('labels under the axis', () => {
  it('stay level when they fit', () => {
    const l = axisLabels(['Jan', 'Feb', 'Mär'], 30, 10);
    expect(l).toMatchObject({ angle: 0, every: 1, lines: [['Jan'], ['Feb'], ['Mär']] });
  });
  it('break long names in two lines at a hyphen or space', () => {
    expect(twoLines('Baden-Württemberg')).toEqual(['Baden-', 'Württemberg']);
    expect(twoLines('Neue Welt')).toEqual(['Neue', 'Welt']);
    expect(twoLines('Mecklenburg')).toEqual(['Mecklenburg']);
    const l = axisLabels(['Nord-Süd', 'Ost-West'], 40, 10);
    expect(l).toMatchObject({ angle: 0, lines: [['Nord-', 'Süd'], ['Ost-', 'West']] });
    expect(l.height).toBeGreaterThan(axisLabels(['a'], 40, 10).height);
  });
  it('slant labels that do not fit in two lines, and write every n-th on a crowded axis', () => {
    const long = axisLabels(['Mecklenburg-Vorpommern', 'Schleswig-Holstein'], 40, 10);
    expect(long.angle).toBe(45);
    expect(long.every).toBe(1);
    expect(long.lines).toEqual([['Mecklenburg-Vorpommern'], ['Schleswig-Holstein']]);
    const years = axisLabels(Array.from({ length: 20 }, (_, i) => String(2001 + i)), 12, 9);
    expect(years.angle).toBe(45);
    expect(years.every).toBe(2);
    // Very long labels are cut on the axis (the value table and the editor keep them whole).
    expect(axisLabels(['Eine sehr lange Beschriftung ohne Ende in Sicht'], 30, 10).lines[0][0]).toHaveLength(24);
  });
  it('splits a value table that is too wide', () => {
    expect(columnsPerTable(['Jan', '12', '-2,5'], 300, 10)).toBe(14);
    expect(columnsPerTable(['Mecklenburg-Vorpommern'], 200, 10)).toBe(1);
    expect(columnsPerTable(['Mecklenburg-Vorpommern'], 260, 10)).toBe(2);
    // Never none, even when one column is wider than the room.
    expect(columnsPerTable(['Mecklenburg-Vorpommern'], 60, 10)).toBe(1);
    expect(columnsPerTable([], 100, 10)).toBe(7);
  });
});
