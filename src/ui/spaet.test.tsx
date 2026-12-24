import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { spaet, vorladen } from './spaet';

const Hallo = ({ name }: { name: string }) => <b>Hallo {name}</b>;

describe('spaet', () => {
  it('holt einen Teil nur einmal', async () => {
    let n = 0;
    const Teil = spaet(async () => {
      n++;
      return Hallo;
    });
    await Promise.all([Teil.laden(), Teil.laden()]);
    await Teil.laden();
    expect(n).toBe(1);
  });

  it('zeigt einen schon geholten Teil sofort, ohne Warten', async () => {
    const Teil = spaet(async () => Hallo, <i>Lädt</i>);
    await Teil.laden();
    expect(renderToString(<Teil name="Eda" />)).toContain('<b>Hallo ');
    expect(renderToString(<Teil name="Eda" />)).not.toContain('Lädt');
  });

  it('fragt nach einem Fehler das Netz noch einmal', async () => {
    let n = 0;
    const Teil = spaet(async () => {
      if (++n === 1) throw new Error('offline');
      return Hallo;
    });
    await expect(Teil.laden()).rejects.toThrow('offline');
    await Teil.laden();
    expect(n).toBe(2);
  });
});

describe('vorladen', () => {
  const warten = () => new Promise((r) => setTimeout(r, 900));

  it('holt die Teile der Reihe nach', async () => {
    const da: string[] = [];
    vorladen(['a', 'b', 'c'].map((x) => ({ laden: async () => da.push(x) })));
    await warten();
    expect(da).toEqual(['a', 'b', 'c']);
  });

  it('hört auf, wenn es gestoppt wird', async () => {
    const da: string[] = [];
    vorladen([{ laden: async () => da.push('a') }])();
    await warten();
    expect(da).toEqual([]);
  });
});
