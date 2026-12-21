// Labor Unterricht: the pages to write on. The worksheet of the demo lesson („Der Treibhauseffekt“, Geographie 9,
// src/demo/demoLibrary.ts) as printed in the version "Alle Aufgaben", after each sheet page its solution page with ink of
// its own, a blank Tafel, then the pages of every PDF the teacher opened, then the photos taken as pages (stage 6, in
// place of the document camera). Teacher pages are never shown: the beamer mirrors everything.
import { demoLibrary } from '../../demo/demoLibrary';
import { docForLesson } from '../../library/model';
import { sheetNumbers } from '../../model/ops';
import type { Doc } from '../../model/types';
import { PLAIN_VARIANT, variantDoc } from '../../model/variants';
import { PAGE_H, PAGE_W } from '../../sheet/SheetPage';

export type SeitenArt = 'blatt' | 'loesung' | 'tafel' | 'pdf' | 'foto';

export interface Seite {
  id: string;
  art: SeitenArt;
  /** Size in world units; every page is as wide as an A4 sheet on screen. */
  b: number;
  h: number;
  /** Short name ("Blatt 1", "Lösung 1", "Tafel", the PDF's name) and what follows it. */
  kurz: string;
  titel: string;
  /** Sheet and solution pages: index of the page in the document. */
  blatt?: number;
  /** PDF pages: which file and which page (from 1). */
  pdf?: { id: string; seite: number };
  /** Photo pages: the photo (its bytes are kept under its id). */
  foto?: string;
}

export interface OffenesPdf {
  id: string;
  name: string;
  /** Size of each page in PDF points (width, height). */
  groessen: [number, number][];
}

/** A photo taken as a page (stage 6): its size in pixels as kept. */
export interface OffenesFoto {
  id: string;
  name: string;
  b: number;
  h: number;
}

/** The blank board: as wide as a sheet, as tall as fits the iPad's screen in landscape. */
export const TAFEL_HOEHE = 560;

export const DEMO_STUNDE = 'demo-geo9-m1-s2';

/** The demo lesson's worksheet as printed: the module's look and code, version "Alle Aufgaben". */
export function demoDoc(): Doc {
  const lib = demoLibrary();
  const lesson = lib.lessons.find((l) => l.id === DEMO_STUNDE)!;
  const m = lib.modules.find((x) => x.id === lesson.moduleId)!;
  return variantDoc(docForLesson(m, lesson), PLAIN_VARIANT);
}

/** Sheet pages and their solution pages, in order; teacher pages left out. */
export function blattSeiten(doc: Doc): Seite[] {
  const nummern = sheetNumbers(doc);
  const out: Seite[] = [];
  doc.pages.forEach((p, i) => {
    if (p.type === 'lehrkraft') return;
    const n = nummern[i] ?? i + 1;
    out.push({ id: `blatt-${i}`, art: 'blatt', b: PAGE_W, h: PAGE_H, kurz: `Blatt ${n}`, titel: p.title, blatt: i });
    out.push({ id: `loesung-${i}`, art: 'loesung', b: PAGE_W, h: PAGE_H, kurz: `Lösung ${n}`, titel: p.title, blatt: i });
  });
  return out;
}

export const TAFEL: Seite = { id: 'tafel', art: 'tafel', b: PAGE_W, h: TAFEL_HOEHE, kurz: 'Tafel', titel: '' };

/** The pages of an opened PDF, each scaled to the width of a sheet. */
export function pdfSeiten(pdf: OffenesPdf): Seite[] {
  const name = pdf.name.replace(/\.pdf$/i, '') || 'PDF';
  return pdf.groessen.map(([w, h], i) => ({
    id: `pdf-${pdf.id}-${i + 1}`,
    art: 'pdf',
    b: PAGE_W,
    h: Math.round((PAGE_W * h) / Math.max(1, w) * 100) / 100,
    kurz: name,
    titel: `Seite ${i + 1} von ${pdf.groessen.length}`,
    pdf: { id: pdf.id, seite: i + 1 },
  }));
}

/** The photo pages, each as wide as a sheet, as tall as the photo is at that width. */
export function fotoSeiten(fotos: OffenesFoto[]): Seite[] {
  return fotos.map((f) => ({
    id: `foto-${f.id}`,
    art: 'foto',
    b: PAGE_W,
    h: Math.round(((PAGE_W * f.h) / Math.max(1, f.b)) * 100) / 100,
    kurz: 'Foto',
    titel: f.name.replace(/\.[a-z0-9]{2,5}$/i, ''),
    foto: f.id,
  }));
}

export const alleSeiten = (doc: Doc, pdfs: OffenesPdf[], fotos: OffenesFoto[] = []): Seite[] => [...blattSeiten(doc), TAFEL, ...pdfs.flatMap(pdfSeiten), ...fotoSeiten(fotos)];
