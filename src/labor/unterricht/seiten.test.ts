import { describe, expect, it } from 'vitest';
import { PAGE_H, PAGE_W } from '../../sheet/SheetPage';
import { alleSeiten, blattSeiten, demoDoc, fotoSeiten, pdfSeiten, TAFEL, tafelSeiten } from './seiten';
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

  it('legt Fotos als Seiten nach den PDFs an, so breit wie ein Blatt', () => {
    const f = { id: 'f1', name: 'image.jpg', b: 1536, h: 2048 };
    const s = fotoSeiten([f]);
    expect(s[0]).toMatchObject({ id: 'foto-f1', art: 'foto', b: PAGE_W, kurz: 'Foto', titel: 'image', foto: 'f1' });
    expect(s[0].h).toBeCloseTo((PAGE_W * 2048) / 1536, 1);
    const alle = alleSeiten(demoDoc(), [{ id: 'p1', name: 'a.pdf', groessen: [[595, 842]] }], [f]);
    expect(alle.slice(-3).map((x) => x.id)).toEqual(['tafel', 'pdf-p1-1', 'foto-f1']);
    // a duplicated photo page shows the same bytes
    expect(fotoSeiten([{ ...f, id: 'f2', datei: 'f1' }])[0]).toMatchObject({ id: 'foto-f2', foto: 'f1' });
  });

  it('legt weitere Tafeln mit Vorlage hinter die erste, vor die PDFs (Etappe 7)', () => {
    const t = tafelSeiten([{ id: 'a', vorlage: 'kariert' }, { id: 'b', vorlage: 'leer' }]);
    expect(t[0]).toMatchObject({ id: 'tafel-a', art: 'tafel', kurz: 'Tafel 2', titel: 'Kariert', vorlage: 'kariert', h: TAFEL.h });
    expect(t[1]).toMatchObject({ kurz: 'Tafel 3', titel: '' });
    const alle = alleSeiten(demoDoc(), [{ id: 'p1', name: 'a.pdf', groessen: [[595, 842]] }], [], [{ id: 'a', vorlage: 'venn' }]);
    expect(alle.slice(-3).map((x) => x.id)).toEqual(['tafel', 'tafel-a', 'pdf-p1-1']);
  });
});
