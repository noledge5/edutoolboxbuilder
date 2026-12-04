import { describe, expect, it } from 'vitest';
import { pruefeFrage, pruefePool } from './poolPruefung';
import { TESTPAKETE } from './testpakete';
import type { Uebung } from './types';

const art = (u: Uebung, lang: 'de' | 'en' = 'en', andere: Uebung[] = []) => pruefeFrage(u, { lang, andere }).map((b) => b.art);
const wahl = (extra: Partial<Extract<Uebung, { art: 'waehlen' }>> = {}): Uebung => ({ art: 'waehlen', id: 'w1', frage: 'Tippe die richtige Antwort an.', optionen: ['am', 'is', 'are'], richtig: [0], ...extra });

describe('pruefeFrage', () => {
  it('findet Verweise aufs Arbeitsblatt', () => {
    for (const f of ['Was siehst du im Bild?', 'Lies den Satz aus M3.', 'Löse Aufgabe 3.', 'Wie oben gezeigt: Was gilt?', 'Look at the picture and choose.', 'Find it in the text.']) {
      expect(art(wahl({ frage: f })), f).toContain('blatt');
    }
    expect(pruefeFrage(wahl({ tipp: 'Schau auf das Bild oben im Arbeitsblatt.' }), { lang: 'en', andere: [] })[0].schwere).toBe('fehler');
  });
  it('lässt normale Fragen durch', () => {
    expect(art(wahl({ frage: 'Welche Seite des Dreiecks heißt Hypotenuse?' }))).not.toContain('blatt');
    expect(art(wahl({ frage: 'Das Modul hat 10 Aufgaben.' }))).not.toContain('blatt');
  });

  it('findet doppelte Antworten nach Normalisierung', () => {
    expect(art(wahl({ optionen: ['is', 'Is.', 'are'], richtig: [2] }))).toContain('doppelt');
    expect(art({ art: 'paare', id: 'p', frage: 'Finde die Paare.', paare: [['a', '1'], ['A', '2'], ['c', '3']] })).toContain('doppelt');
    expect(art({ art: 'gruppen', id: 'g', frage: 'Sortiere.', gruppen: ['x', 'y'], karten: [['Eiche', 0], ['eiche', 1], ['Rose', 1]] })).toContain('doppelt');
    expect(art({ art: 'luecke', id: 'l', frage: 'Ergänze.', teile: ['I ', 'am', ' Tom.'], kacheln: ['am', 'is', 'Is'] })).toContain('doppelt');
  });
  it('meldet keine Doppelten bei verschiedenen Antworten', () => {
    expect(art(wahl())).not.toContain('doppelt');
    expect(art({ art: 'luecke', id: 'l', frage: 'Ergänze.', teile: ['The ', 'cat', ' and the ', 'cat', '.'], kacheln: ['cat', 'cat', 'dog'] })).not.toContain('doppelt');
  });

  it('findet einen Ablenker, der zugleich richtig ist', () => {
    expect(art({ art: 'luecke', id: 'l', frage: 'Ergänze.', teile: ['I ', 'am', ' Tom.'], kacheln: ['am', 'AM', 'is'] })).toContain('ablenker');
    expect(art(wahl({ optionen: ['am', 'is', 'am'], richtig: [0] }))).toContain('ablenker');
  });
  it('lässt echte Ablenker zu', () => {
    expect(art({ art: 'luecke', id: 'l', frage: 'Ergänze.', teile: ['I ', 'am', ' Tom.'], kacheln: ['am', 'is', 'are'] })).not.toContain('ablenker');
  });

  it('findet einen Tipp, der die Lösung verrät', () => {
    const b = pruefeFrage(wahl({ optionen: ['are', 'is', 'be'], tipp: 'Bei they nimmst du are.' }), { lang: 'en', andere: [] });
    expect(b.find((x) => x.art === 'tipp')?.schwere).toBe('hinweis');
    expect(art({ art: 'schreiben', id: 's', frage: 'Schreib den Plural.', aussage: 'a mouse', loesungen: ['mice'], tipp: 'Die Lösung ist mice.' })).toContain('tipp');
  });
  it('ignoriert kurze oder nur eingebettete Lösungswörter im Tipp', () => {
    expect(art(wahl({ tipp: 'Bei I nimmst du die Form mit a.' }))).not.toContain('tipp');
    expect(art(wahl({ optionen: ['are', 'is', 'be'], richtig: [0], tipp: 'Denk an share und care.' }))).not.toContain('tipp');
  });

  it('findet zu lange Texte und Antworten', () => {
    expect(art(wahl({ frage: 'x'.repeat(241) }))).toContain('lang');
    expect(art(wahl({ optionen: ['y'.repeat(121), 'b', 'c'] }))).toContain('lang');
  });
  it('lässt Texte bis zur Grenze durch', () => {
    expect(art(wahl({ frage: 'x'.repeat(240), optionen: ['y'.repeat(120), 'b', 'c'] }))).not.toContain('lang');
  });

  it('findet eine fast gleiche Frage im Pool, ohne die Frage selbst', () => {
    const u = wahl();
    expect(art(u, 'en', [u])).not.toContain('doppelteFrage');
    expect(art(u, 'en', [{ ...wahl({ frage: 'Ganz andere Frage?' }), id: 'w2' }, { ...u, frage: 'TIPPE die richtige Antwort an.  ', id: 'w3' }])).toContain('doppelteFrage');
    expect(art(u, 'en', [{ ...wahl({ optionen: ['was', 'were'], richtig: [1] }), id: 'w4' }])).not.toContain('doppelteFrage');
  });

  it('findet zu wenige Optionen und Paare', () => {
    expect(art(wahl({ optionen: ['am', 'is'] }))).toContain('wenig');
    expect(art(wahl({ optionen: ['am', 'is'], hoeren: 'I am Tom.' }))).not.toContain('wenig');
    expect(art({ art: 'paare', id: 'p', frage: 'Finde die Paare.', paare: [['a', '1'], ['b', '2']] })).toContain('wenig');
    expect(art({ art: 'paare', id: 'p', frage: 'Finde die Paare.', paare: [['a', '1'], ['b', '2'], ['c', '3']] })).not.toContain('wenig');
  });

  it('meldet eine englische Anweisung nur in deutschen Stunden', () => {
    expect(art(wahl({ frage: 'Choose the right word.' }), 'de')).toContain('sprache');
    expect(art(wahl({ frage: 'Choose the right word.' }), 'en')).not.toContain('sprache');
    expect(art(wahl({ frage: 'Wähle das richtige Wort.' }), 'de')).not.toContain('sprache');
  });
});

describe('pruefePool', () => {
  it('sammelt die Befunde je Frage', () => {
    const gut = wahl({ id: 'a' });
    const schlecht = wahl({ id: 'b', frage: 'Siehe Bild.', optionen: ['x', 'y', 'z'] });
    const m = pruefePool([gut, schlecht], 'en');
    expect([...m.keys()]).toEqual(['b']);
  });
});

describe('Testpakete', () => {
  it('haben keine Befunde mit Schwere „fehler“', () => {
    for (const p of TESTPAKETE) {
      for (const u of p.uebungen) {
        const fehler = pruefeFrage(u, { lang: p.lang, andere: p.uebungen }).filter((b) => b.schwere === 'fehler');
        expect(fehler, u.id).toEqual([]);
      }
    }
  });
});
