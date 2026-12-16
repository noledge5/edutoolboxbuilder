import { describe, expect, it } from 'vitest';
import { PAGE_H, PAGE_W } from '../../sheet/SheetPage';
import { alleSeiten, blattSeiten, demoDoc, pdfSeiten, TAFEL } from './seiten';
import type { Doc } from '../../model/types';

describe('Seiten des Labors', () => {
  it('zeigt die Blätter der Demo-Stunde, je mit Lösungsseite, dann die Tafel', () => {
    const doc = demoDoc();
    const s = alleSeiten(doc, []);
    expect(s.map((x) => x.id)).toEqual(['blatt-0', 'loesung-0', 'blatt-1', 'loesung-1', 'tafel']);
    expect(s[0]).toMatchObject({ art: 'blatt', kurz: 'Blatt 1', titel: 'Versuchsprotokoll: Wärme einfangen', b: PAGE_W, h: PAGE_H });
    expect(s[3]).toMatchObject({ art: 'loesung', kurz: 'Lösung 2', blatt: 1 });
    expect(s.at(-1)).toBe(TAFEL);
    // the module's look and code, as printed
    expect(doc.sheet?.subject).toBe('Geographie');
    expect(doc.code).toBe('K9 · M1 · S2');
  });

  it('lässt Lehrkraft-Seiten weg (der Beamer zeigt alles)', () => {
    const doc = demoDoc();
    const mitLehrkraft: Doc = { ...doc, pages: [{ ...doc.pages[0], type: 'lehrkraft', title: 'Stundenverlauf' }, ...doc.pages] };
    const s = blattSeiten(mitLehrkraft);
    expect(s.some((x) => x.titel === 'Stundenverlauf')).toBe(false);
    expect(s.map((x) => x.blatt)).toEqual([1, 1, 2, 2]);
  });

  it('macht jede PDF-Seite so breit wie ein Blatt', () => {
    const s = pdfSeiten({ id: 'p1', name: 'Atlas Seite 12.PDF', groessen: [[595.28, 841.89], [841.89, 595.28]] });
    expect(s.map((x) => x.id)).toEqual(['pdf-p1-1', 'pdf-p1-2']);
    expect(s[0]).toMatchObject({ b: PAGE_W, kurz: 'Atlas Seite 12', titel: 'Seite 1 von 2', pdf: { id: 'p1', seite: 1 } });
    expect(s[0].h).toBeCloseTo(1122.9, 0);
    expect(s[1].h).toBeCloseTo(561.4, 0);
  });
});
