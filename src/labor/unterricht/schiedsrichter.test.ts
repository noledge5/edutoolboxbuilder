import { describe, expect, it } from 'vitest';
import { DAUMEN_GROESSE, HANDBALLEN_GROESSE, HANDBALLEN_MS, Schiedsrichter, ZURUECK_MS } from './schiedsrichter';

describe('Schiedsrichter: Stift, Finger und Handballen', () => {
  it('lässt den Stift schreiben und einen Finger scrollen', () => {
    const s = new Schiedsrichter();
    expect(s.runter({ id: 1, typ: 'pen', zeit: 0 }).rolle).toBe('stift');
    s.hoch(1, 100);
    expect(s.runter({ id: 2, typ: 'touch', zeit: 2000 }).rolle).toBe('geste');
    expect(s.runter({ id: 3, typ: 'touch', zeit: 2010 }).rolle).toBe('geste');
    expect(s.geste).toEqual([2, 3]);
  });

  it('ignoriert die Hand, solange der Stift unten ist, auch nachdem er hochgeht', () => {
    const s = new Schiedsrichter();
    s.runter({ id: 1, typ: 'pen', zeit: 0 });
    expect(s.runter({ id: 2, typ: 'touch', zeit: 50 }).rolle).toBe('aus');
    s.hoch(1, 400);
    expect(s.rolle(2)).toBe('aus');
    // a second finger beside the resting hand after the pen left still does not join it
    expect(s.runter({ id: 3, typ: 'touch', zeit: 400 + HANDBALLEN_MS - 1 }).rolle).toBe('aus');
  });

  it('ignoriert die Hand, die zwischen zwei Wörtern wieder aufsetzt', () => {
    const s = new Schiedsrichter();
    s.runter({ id: 1, typ: 'pen', zeit: 0 });
    s.hoch(1, 300);
    expect(s.runter({ id: 2, typ: 'touch', zeit: 300 + HANDBALLEN_MS - 50 }).rolle).toBe('aus');
    s.hoch(2, 900);
    expect(s.runter({ id: 3, typ: 'touch', zeit: 300 + HANDBALLEN_MS + 50 }).rolle).toBe('geste');
  });

  it('nimmt ein Scrollen der Hand zurück, wenn gleich danach der Stift kommt', () => {
    const s = new Schiedsrichter();
    expect(s.runter({ id: 7, typ: 'touch', zeit: 1000 }).rolle).toBe('geste');
    const u = s.runter({ id: 1, typ: 'pen', zeit: 1000 + ZURUECK_MS - 100 });
    expect(u).toEqual({ rolle: 'stift', beenden: [7], gesteZurueck: true });
    expect(s.rolle(7)).toBe('aus');
  });

  it('lässt ein altes Scrollen stehen, wenn der Stift viel später kommt', () => {
    const s = new Schiedsrichter();
    s.runter({ id: 7, typ: 'touch', zeit: 1000 });
    expect(s.runter({ id: 1, typ: 'pen', zeit: 1000 + ZURUECK_MS + 500 }).gesteZurueck).toBe(false);
  });

  it('erkennt einen Handballen an der Größe', () => {
    const s = new Schiedsrichter();
    expect(s.runter({ id: 2, typ: 'touch', zeit: 0, groesse: HANDBALLEN_GROESSE + 20 }).rolle).toBe('aus');
    expect(s.runter({ id: 3, typ: 'touch', zeit: 0, groesse: 20 }).rolle).toBe('geste');
  });

  it('nimmt keinen dritten Finger in die Geste', () => {
    const s = new Schiedsrichter();
    s.runter({ id: 1, typ: 'touch', zeit: 0 });
    s.runter({ id: 2, typ: 'touch', zeit: 0 });
    expect(s.runter({ id: 3, typ: 'touch', zeit: 0 }).rolle).toBe('aus');
  });

  it('mit dem Finger schreiben: ein Finger schreibt, ein zweiter macht daraus eine Geste', () => {
    const s = new Schiedsrichter();
    s.finger = true;
    expect(s.runter({ id: 1, typ: 'touch', zeit: 0 }).rolle).toBe('finger');
    const u = s.runter({ id: 2, typ: 'touch', zeit: 120 });
    expect(u).toEqual({ rolle: 'geste', fingerZurueck: 1 });
    expect(s.geste).toEqual([1, 2]);
  });

  it('mit dem Finger schreiben: ein später zweiter Finger lässt die Linie stehen', () => {
    const s = new Schiedsrichter();
    s.finger = true;
    s.runter({ id: 1, typ: 'touch', zeit: 0 });
    // the line stays as far as it got and ends there; both fingers now scroll and zoom
    expect(s.runter({ id: 2, typ: 'touch', zeit: 2000 })).toEqual({ rolle: 'geste', fingerEnde: 1 });
    expect(s.geste).toEqual([1, 2]);
  });

  it('nimmt einen Daumen oder flachen Finger nicht für den Handballen', () => {
    const s = new Schiedsrichter();
    expect(s.runter({ id: 1, typ: 'touch', zeit: 0, groesse: 56 }).rolle).toBe('geste');
    expect(s.runter({ id: 2, typ: 'touch', zeit: 0, groesse: 62 }).rolle).toBe('geste');
    expect(s.runter({ id: 3, typ: 'touch', zeit: 0, groesse: 140 }).rolle).toBe('aus');
  });

  it('der Stift beendet eine Fingerlinie', () => {
    const s = new Schiedsrichter();
    s.finger = true;
    s.runter({ id: 1, typ: 'touch', zeit: 0 });
    expect(s.runter({ id: 9, typ: 'pen', zeit: 50 })).toEqual({ rolle: 'stift', fingerZurueck: 1 });
  });

  it('lässt keine Maus neben dem Stift schreiben', () => {
    const s = new Schiedsrichter();
    s.runter({ id: 1, typ: 'pen', zeit: 0 });
    expect(s.runter({ id: 2, typ: 'mouse', zeit: 10 }).rolle).toBe('aus');
  });

  it('Bericht 18.12.: ein Finger mit 100 px blättert, ein Daumen mit 160 px zoomt mit', () => {
    const s = new Schiedsrichter();
    expect(s.runter({ id: 1, typ: 'touch', zeit: 0, groesse: 100 }).rolle).toBe('geste');
    expect(s.runter({ id: 2, typ: 'touch', zeit: 50, groesse: 160 }).rolle).toBe('geste');
    expect(s.geste).toEqual([1, 2]);
    // a palm stays a palm, also as the second touch
    expect(s.runter({ id: 3, typ: 'touch', zeit: 60, groesse: DAUMEN_GROESSE + 1 })).toEqual({ rolle: 'aus', gross: true });
  });

  it('erst der Daumen, gleich danach der Finger: beide zoomen', () => {
    const s = new Schiedsrichter();
    expect(s.runter({ id: 1, typ: 'touch', zeit: 0, groesse: 150 })).toEqual({ rolle: 'aus', gross: true });
    expect(s.runter({ id: 2, typ: 'touch', zeit: 80, groesse: 60 })).toEqual({ rolle: 'geste', mitGeste: 1 });
    expect(s.geste).toEqual([1, 2]);
  });

  it('ein großer Kontakt allein und ein Finger viel später: der große bleibt die Hand', () => {
    const s = new Schiedsrichter();
    s.runter({ id: 1, typ: 'touch', zeit: 0, groesse: 150 });
    expect(s.runter({ id: 2, typ: 'touch', zeit: 900, groesse: 60 })).toEqual({ rolle: 'geste' });
    expect(s.geste).toEqual([2]);
    expect(HANDBALLEN_GROESSE).toBeGreaterThanOrEqual(100);
  });
});
