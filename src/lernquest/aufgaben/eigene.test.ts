// Pasting exercises into the Aufgaben-Werkstatt (04.12.2026).
import { describe, expect, it } from 'vitest';
import { einlesen } from './eigene';

describe('pasted exercises', () => {
  it('reads Claude’s pool answer in the drafting format', () => {
    const r = einlesen(JSON.stringify({ uebungen: [{ art: 'richtigfalsch', frage: 'Stimmt das?', aussage: '12 = twelve', richtig: true }, { art: 'luecke', frage: 'Ergänze.', satz: 'There [are] two pens.', ablenker: ['is', 'am'] }] }), 'en');
    expect(r.fehler).toEqual([]);
    expect(r.neu.map((b) => [b.id, b.u.art])).toEqual([
      ['eigen-1', 'richtigfalsch'],
      ['eigen-2', 'luecke'],
    ]);
  });

  it('reads exercises in the app’s format and gives them free ids', () => {
    const r = einlesen(JSON.stringify([{ art: 'schreiben', id: 'x', frage: 'Rechne.', aussage: '7 · 12', loesungen: ['84'] }]), 'de', ['eigen-1']);
    expect(r.neu.map((b) => b.id)).toEqual(['eigen-2']);
    expect(r.neu[0].u).toMatchObject({ art: 'schreiben', loesungen: ['84'] });
  });

  it('says what it cannot read', () => {
    expect(einlesen('{kaputt', 'de').fehler[0]).toMatch(/^Kein gültiges JSON/);
    const r = einlesen(JSON.stringify([{ art: 'paare', frage: 'Paare', paare: [] }, { art: 'richtigfalsch', frage: 'Stimmt das?', aussage: 'A', richtig: false }]), 'de');
    expect(r.neu).toHaveLength(1);
    expect(r.fehler).toEqual(['Übung 1 (art „paare“) ist nicht lesbar: Felder fehlen oder passen nicht zum Format.']);
  });
});
