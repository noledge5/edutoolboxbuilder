import { describe, expect, it } from 'vitest';
import { seedLibrary } from './model';
import type { Module } from './types';
import { addDays, BW_2026_27, dayText, freeWeeks, isoWeek, mondayOf, moveModule, planModules, planOverlaps, schoolWeekCount, schoolWeeks, schoolWeeksBetween } from './yearplan';

const mod = (number: number, weeks: number, start = ''): Module => ({ ...seedLibrary().modules[0], id: 'm' + number, number, weeks, start });

describe('year plan', () => {
  it('finds Mondays, calendar weeks and German dates', () => {
    expect(mondayOf('2026-09-17')).toBe('2026-09-14');
    expect(mondayOf('2026-09-14')).toBe('2026-09-14');
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
    expect(isoWeek('2026-09-14')).toBe(38);
    expect(isoWeek('2027-01-04')).toBe(1);
    expect(isoWeek('2026-12-28')).toBe(53);
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(dayText('2026-09-14')).toBe('14.09.');
    expect(dayText('2026-09-14', true)).toBe('14.09.2026');
  });

  it('marks holiday weeks of the school year 2026/27 in Baden-Württemberg', () => {
    const weeks = schoolWeeks(BW_2026_27);
    expect(weeks).toHaveLength(46);
    expect(weeks.filter((w) => w.holiday).map((w) => `${w.monday} ${w.holiday}`)).toEqual([
      '2026-10-26 Herbstferien',
      '2026-12-21 Weihnachtsferien',
      '2026-12-28 Weihnachtsferien',
      '2027-01-04 Weihnachtsferien',
      '2027-03-29 Osterferien',
      '2027-05-17 Pfingstferien',
      '2027-05-24 Pfingstferien',
    ]);
    expect(schoolWeekCount(weeks)).toBe(39);
    const week = (monday: string) => weeks.find((w) => w.monday === monday)!;
    expect(week('2027-03-22').days).toBe(4); // Karfreitag
    expect(week('2027-05-03').days).toBe(4); // Christi Himmelfahrt
    expect(week('2027-07-26').days).toBe(3); // last school day is a Wednesday
  });

  it('lays out modules one after another, skipping holidays', () => {
    const weeks = schoolWeeks(BW_2026_27);
    const plan = planModules([mod(2, 3), mod(1, 7), mod(3, 0), mod(4, 2, '2027-01-13')], weeks);
    const at = (i: number) => weeks[i].monday;
    expect(plan.map((p) => [p.module.number, at(p.first), at(p.last), p.short])).toEqual([
      // Seven school weeks from 14.09.: the autumn holidays (26.10.) are skipped.
      [1, '2026-09-14', '2026-11-02', false],
      [2, '2026-11-09', '2026-11-23', false],
      // Module 3 has no weeks planned. Module 4 starts on its own date, from the Wednesday's Monday.
      [4, '2027-01-11', '2027-01-18', false],
    ]);
  });

  it('says when a module does not fit before the summer', () => {
    const weeks = schoolWeeks(BW_2026_27);
    const plan = planModules([mod(1, 38), mod(2, 3)], weeks);
    expect(plan[0].short).toBe(false);
    expect(plan[1].short).toBe(true);
  });

  it('finds modules that run into each other and counts the weeks left over', () => {
    const weeks = schoolWeeks(BW_2026_27);
    const total = schoolWeekCount(weeks);
    const inOrder = planModules([mod(1, 4), mod(2, 3)], weeks);
    expect(planOverlaps(inOrder, weeks)).toEqual([]);
    expect(freeWeeks(inOrder, weeks)).toBe(total - 7);
    // Module 2 starts in the second week of module 1.
    const second = weeks[inOrder[0].first + 1].monday;
    const clash = planModules([mod(1, 4), mod(2, 3, second)], weeks);
    const found = planOverlaps(clash, weeks);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ a: 1, b: 2 });
    expect(found[0].kw).toMatch(/^KW \d+ bis \d+$/);
    // Shared weeks count once: fewer weeks are planned than the modules add up to.
    expect(freeWeeks(clash, weeks)).toBe(total - 4);
  });

  it('moves a module to another place and numbers the modules again', () => {
    const modules = [mod(1, 4), mod(2, 3), mod(3, 5), mod(4, 2)];
    const moved = moveModule(modules, 'm3', 0, 7);
    expect(moved.map((m) => [m.id, m.number])).toEqual([
      ['m3', 1],
      ['m1', 2],
      ['m2', 3],
      ['m4', 4],
    ]);
    // Module 4 keeps its place: it is the same object, so nothing needs saving.
    expect(moved[3]).toBe(modules[3]);
    expect(moved[0].updatedAt).toBe(7);
    // Down the list, and past the ends.
    expect(moveModule(modules, 'm1', 2).map((m) => m.id)).toEqual(['m2', 'm3', 'm1', 'm4']);
    expect(moveModule(modules, 'm2', 99).map((m) => m.id)).toEqual(['m1', 'm3', 'm4', 'm2']);
    expect(moveModule(modules, 'm2', -3).map((m) => m.id)).toEqual(['m2', 'm1', 'm3', 'm4']);
    // Staying put or an unknown module changes nothing.
    expect(moveModule(modules, 'm2', 1)).toBe(modules);
    expect(moveModule(modules, 'x', 0)).toBe(modules);
  });

  it('lets moved modules follow their predecessor and keeps the start of the others', () => {
    const weeks = schoolWeeks(BW_2026_27);
    const modules = [mod(1, 4, '2026-09-14'), mod(2, 3, '2026-10-12'), mod(3, 5, '2026-11-16'), mod(4, 2, '2027-01-11')];
    const moved = moveModule(modules, 'm3', 0);
    expect(moved.map((m) => m.start)).toEqual(['', '', '', '2027-01-11']);
    // In order and without overlaps: the new first module starts the year, the others follow it.
    const plan = planModules(moved, weeks);
    expect(plan.map((p) => p.module.id)).toEqual(['m3', 'm1', 'm2', 'm4']);
    expect(planOverlaps(plan, weeks)).toEqual([]);
    expect(weeks[plan[0].first].monday).toBe('2026-09-14');
  });

  it('numbers gaps and doubles away when a module moves', () => {
    const modules = [mod(1, 2), mod(3, 2), mod(3, 2), mod(7, 2)].map((m, i) => ({ ...m, id: 'x' + i }));
    expect(moveModule(modules, 'x3', 0).map((m) => m.number)).toEqual([1, 2, 3, 4]);
  });

  it('counts the school weeks up to where a bar is dragged, without holidays', () => {
    const weeks = schoolWeeks(BW_2026_27);
    const at = (monday: string) => weeks.findIndex((w) => w.monday === monday);
    expect(schoolWeeksBetween(weeks, 0, 0)).toBe(1);
    expect(schoolWeeksBetween(weeks, 0, at('2026-10-19'))).toBe(6);
    // The autumn holidays lie in between.
    expect(schoolWeeksBetween(weeks, 0, at('2026-11-02'))).toBe(7);
    // Dragged in front of its start: still one week.
    expect(schoolWeeksBetween(weeks, 5, 2)).toBe(1);
    expect(schoolWeeksBetween(weeks, 0, 999)).toBe(schoolWeekCount(weeks));
  });
});
