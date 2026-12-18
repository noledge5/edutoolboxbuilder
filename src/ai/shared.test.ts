import { describe, expect, it } from 'vitest';
import { asSettings, providerOf, readSharedKey, sameKey, takeShared, usableShared, type SharedKeyHere } from './shared';
import { goOverLimit, withSpent } from './settings';

const key = { provider: 'anthropic' as const, key: 'sk-ant-x', limit: 5, by: 'Frau Kuhl', from: 'mac', updatedAt: 100 };
const T = new Date('2027-02-10T10:00:00').getTime();

describe('KI-Schlüssel im gemeinsamen Curriculum', () => {
  it('reads leniently and knows the provider', () => {
    expect(readSharedKey({ ...key, limit: 0, by: '  Anna ' })).toMatchObject({ limit: 10, by: 'Anna' });
    expect(readSharedKey({ ...key, updatedAt: 0 })).toBeNull();
    expect(readSharedKey({ key: 3 })).toBeNull();
    expect(providerOf(' sk-or-v1-abc')).toBe('openrouter');
    expect(providerOf('sk-ant-abc')).toBe('anthropic');
  });

  it('the newer entry wins, a lock too; what was spent this month stays', () => {
    const here: SharedKeyHere[] = [{ subject: 'Englisch', grade: 5, shared: key, month: '2027-02', spent: 2, log: [] }];
    const newer = takeShared(here, 'Englisch', 5, { ...key, limit: 7, updatedAt: 200 }, T);
    expect(newer[0].shared.limit).toBe(7);
    expect(newer[0].spent).toBe(2);
    const locked = takeShared(newer, 'Englisch', 5, { ...key, key: '', updatedAt: 300 }, T);
    expect(locked[0].shared.key).toBe('');
    expect(takeShared(locked, 'Englisch', 5, { ...key, updatedAt: 250 }, T)).toBe(locked);
    expect(usableShared(locked, () => true, 'ipad')).toBeNull();
  });

  it('is used only in a curriculum this device is in, never on the device that shared it', () => {
    const list: SharedKeyHere[] = [{ subject: 'Englisch', grade: 5, shared: key, month: '2027-02', spent: 0, log: [] }];
    expect(usableShared(list, (s, g) => s === 'Englisch' && g === 5, 'ipad')).toBe(list[0]);
    expect(usableShared(list, () => false, 'ipad')).toBeNull();
    expect(usableShared(list, () => true, 'mac')).toBeNull();
  });

  it('prefers a key below its limit, and counts a cost with the key the request ran with', () => {
    const full: SharedKeyHere = { subject: 'Englisch', grade: 5, shared: key, month: '2027-02', spent: 5, log: [] };
    const free: SharedKeyHere = { subject: 'Englisch', grade: 6, shared: key, month: '2027-02', spent: 1, log: [] };
    expect(usableShared([full, free], () => true, 'ipad')).toBe(free);
    expect(usableShared([full], () => true, 'ipad')).toBe(full);
    const a = asSettings(full);
    const b = asSettings(free);
    const own = { ...a, shared: undefined };
    expect(sameKey(a, a)).toBe(true);
    expect(sameKey(b, a)).toBe(false);
    expect(sameKey(own, a)).toBe(false);
    expect(sameKey(a, own)).toBe(false);
    expect(sameKey(own, own)).toBe(true);
    expect(sameKey(null, own)).toBe(false);
  });

  it('its limit is a hard one: at the limit it says so and does not go on', () => {
    const s = asSettings({ subject: 'Englisch', grade: 5, shared: key, month: '2027-02', spent: 0, log: [] });
    expect(s.shared).toEqual({ subject: 'Englisch', grade: 5, by: 'Frau Kuhl' });
    expect(s.imageKey).toBe('');
    const used = withSpent(s, 'Stunde prüfen', 'claude-opus-5-5', 5.2, T);
    expect(used.shared).toEqual(s.shared);
    const told: string[] = [];
    expect(goOverLimit(used, () => true, (t) => told.push(t))).toBe(false);
    expect(told[0]).toContain('Frau Kuhl');
    // The own key: the teacher decides.
    expect(goOverLimit({ ...used, shared: undefined }, () => true, () => {})).toBe(true);
  });
});
