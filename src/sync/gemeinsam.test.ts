import { describe, expect, it } from 'vitest';
import { parseRoute } from '../library/router';
import { changedByMe, newLesson, seedLibrary } from '../library/model';
import { readLesson, readModule, readSettings } from '../library/read';
import { readGemeinsam, sharedOf } from './gemeinsam';
import { deriveKeys, newCode, readCode, sharedLink } from './keys';

describe('gemeinsames Curriculum', () => {
  it('a shared code is no pairing code and the other way round, and leads to another room', async () => {
    const shared = await newCode('gemeinsam');
    const own = await newCode();
    expect(await readCode(shared, 'gemeinsam')).toBe(shared);
    expect(await readCode(shared)).toBeNull();
    expect(await readCode(own, 'gemeinsam')).toBeNull();
    expect(await readCode(own)).toBe(own);
    const link = sharedLink(shared, 'Englisch', 5, 'https://x.test/baukasten/');
    expect(link).toBe(`https://x.test/baukasten/#/gemeinsam/${shared.replace(/-/g, '')}?fach=Englisch&klasse=5`);
    expect(await readCode(link, 'gemeinsam')).toBe(shared);
    // The same letters as a pairing code would still not open the private room.
    const [a, b] = await Promise.all([deriveKeys(shared, 'gemeinsam'), deriveKeys(shared)]);
    expect(a.room).not.toBe(b.room);
  });

  it('the link opens the year plan of the curriculum with the code', () => {
    expect(parseRoute('#/gemeinsam/ABCD1234?fach=Englisch&klasse=5')).toEqual({ view: 'plan', subject: 'Englisch', grade: 5, join: 'ABCD1234' });
    expect(parseRoute('#/gemeinsam/ABCD1234').view).toBe('overview');
  });

  it('keeps one membership per subject and grade, read leniently', () => {
    const list = readGemeinsam([{ subject: 'Englisch', grade: 5, code: 'X', since: 1 }, { subject: '', grade: 5, code: 'Y' }, { subject: 'Bio', grade: 'x', code: 'Z' }, null]);
    expect(list).toEqual([{ subject: 'Englisch', grade: 5, code: 'X', since: 1 }]);
    expect(sharedOf(list, 'Englisch', 5)?.code).toBe('X');
    expect(sharedOf(list, 'Englisch', 6)).toBeUndefined();
  });

  it('a change made here carries the name; reading keeps it', () => {
    const before = { id: 'l', changedBy: 'Anna', updatedAt: 100 };
    expect(changedByMe({ ...before, updatedAt: 200 }, before, 'Ben').changedBy).toBe('Ben');
    expect(changedByMe({ ...before }, before, 'Ben').changedBy).toBe('Anna');
    expect(changedByMe({ ...before, updatedAt: 200 }, before, undefined).changedBy).toBe('Anna');
    expect(changedByMe<{ id: string; changedBy?: string; updatedAt: number }>({ id: 'neu', updatedAt: 5 }, undefined, 'Ben').changedBy).toBe('Ben');
    const same = { ...before, changedBy: 'Ben', updatedAt: 300 };
    expect(changedByMe(same, before, 'Ben')).toBe(same);
    const lib = seedLibrary();
    const lesson = JSON.parse(JSON.stringify(newLesson(lib, lib.modules[0])));
    expect(readLesson({ ...lesson, changedBy: '  Frau   Weber ' })?.changedBy).toBe('Frau Weber');
    expect(readLesson(lesson)).not.toHaveProperty('changedBy');
    expect(readModule({ id: 'm', changedBy: 'Anna' })?.changedBy).toBe('Anna');
    expect(readSettings({ name: ' Anna ' }).name).toBe('Anna');
    expect(readSettings({ name: '' })).not.toHaveProperty('name');
  });
});
