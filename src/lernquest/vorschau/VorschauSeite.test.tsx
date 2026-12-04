// The preview page of „Als Kind spielen“ (04.12.2026).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PAKET_FORMAT, type Paket } from '../types';
import { VorschauSeite } from './VorschauSeite';

const rf = (id: string, aussage: string) => ({ art: 'richtigfalsch' as const, id, frage: 'Stimmt das?', aussage, richtig: true, tipp: 'Lies genau.' });
const paket = (uebungen: Paket['uebungen']): Paket => ({ format: PAKET_FORMAT, v: 1, stunde: 'l1', nummer: 3, titel: 'Numbers', modul: { id: 'm1', nummer: 1, titel: 'M', icon: '' }, fach: 'Englisch', lang: 'en', uebungen });

describe('preview page', () => {
  it('waits for a package', () => {
    expect(renderToStaticMarkup(<VorschauSeite />)).toContain('wartet auf eine Aufgabe');
  });
  it('plays one question', () => {
    const html = renderToStaticMarkup(<VorschauSeite start={{ paket: paket([rf('a', '12 = twelve')]), modus: 'frage' }} />);
    expect(html).toContain('Vorschau · Numbers');
    expect(html).toContain('12 = twelve');
  });
  it('plays a station round by round, the first with the tips open', () => {
    const viele = Array.from({ length: 12 }, (_, i) => rf(`r${i}`, `Aussage ${i}`));
    const html = renderToStaticMarkup(<VorschauSeite start={{ paket: paket(viele), modus: 'station' }} />);
    expect(html).toContain('Station 3 · Numbers');
    expect(html).toContain('Aussage 0');
    expect(html).toContain('Lies genau.');
  });
  it('says why there is nothing to play', () => {
    expect(renderToStaticMarkup(<VorschauSeite start={{ paket: paket([]), modus: 'station' }} />)).toContain('Gib zuerst Fragen frei');
    expect(renderToStaticMarkup(<VorschauSeite start={{ paket: paket([]), modus: 'frage' }} />)).toContain('braucht ein Bild');
  });
});
