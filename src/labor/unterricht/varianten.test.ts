import { afterEach, describe, expect, it, vi } from 'vitest';
import { ladeWahl, WAHL_SCHLUESSEL } from './varianten';

/** A localStorage of its own (the tests run in node). */
function speicher(start: Record<string, string>) {
  const m = new Map(Object.entries(start));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  });
  return m;
}

afterEach(() => vi.unstubAllGlobals());

describe('Wahl laden', () => {
  it('stellt „Werkzeuge“ von vor dem 21.12. einmal auf „Alle in der Leiste“, danach gilt die Wahl der Lehrkraft', () => {
    const m = speicher({ [WAHL_SCHLUESSEL]: JSON.stringify({ werkzeuge: 'zuletzt', leiste: 'seitenleiste' }) });
    expect(ladeWahl()).toMatchObject({ werkzeuge: 'einzeln', leiste: 'seitenleiste' });
    m.set(WAHL_SCHLUESSEL, JSON.stringify({ werkzeuge: 'mehr', leiste: 'seitenleiste' }));
    expect(ladeWahl()).toMatchObject({ werkzeuge: 'mehr', leiste: 'seitenleiste' });
  });

  it('ein neues Gerät bekommt den Standard', () => {
    speicher({});
    expect(ladeWahl().werkzeuge).toBe('einzeln');
  });
});
