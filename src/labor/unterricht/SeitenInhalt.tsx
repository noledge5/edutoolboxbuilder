// Labor Unterricht: what a page shows. A sheet page exactly as printed (the app's SheetPage and BlockContent, read
// only), its solution page with the answers shown, the blank Tafel, a PDF page drawn by pdf.js (the whole page at a
// capped size and, when zoomed in further, a sharp picture of the part in view on top: iOS canvas limits), and a photo
// taken as a page (stage 6).
import { memo, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import { Eye } from 'lucide-react';
import { Icon } from '../../icons';
import { sheetNumbers } from '../../model/ops';
import type { Doc } from '../../model/types';
import { BlockContent } from '../../sheet/BlockContent';
import { SheetModeContext, type SheetMode } from '../../sheet/sheetMode';
import { SheetPage, taskNumbers, taskStart } from '../../sheet/SheetPage';
import type { Rechteck } from './geometrie';
import { freigeben, oeffnePdf, zeichnePdfSeite } from './pdf';
import { GRUND_FLAECHE, MAX_FLAECHE, renderMass, scharfGenug } from './pdfmass';
import { ladePdf } from './speicher';
import { useBildUrl, type BildQuelle } from './BildEbene';

const VERDECKT: SheetMode = { solutions: 'hidden', bw: false };
const GEZEIGT: SheetMode = { solutions: 'shown', bw: false };

/** A sheet page as printed (version "Alle Aufgaben"), scaled; the solution page with the answers. */
export const BlattInhalt = memo(function BlattInhalt({ doc, index, loesung, massstab }: { doc: Doc; index: number; loesung: boolean; massstab: number }) {
  const page = doc.pages[index];
  const nums = taskNumbers(page, taskStart(doc.pages, index));
  return (
    <SheetModeContext.Provider value={loesung ? GEZEIGT : VERDECKT}>
      <SheetPage doc={doc} page={page} index={index} number={sheetNumbers(doc)[index]} editing={false} style={{ transform: `scale(${massstab})` }}>
        {page.blocks.map((b, i) => (
          <div key={b.id} className="ul-block" style={{ gridColumn: `span ${b.span}` }} data-block={i} data-aufgabe={nums[i] ?? undefined}>
            <BlockContent block={b} taskNum={nums[i]} editing={false} />
          </div>
        ))}
      </SheetPage>
    </SheetModeContext.Provider>
  );
});

/** The cover over a solution page not yet shown: the beamer mirrors everything, so solutions wait for a tap. */
export function Verdeckt({ name, onAufdecken, klein = false }: { name: string; onAufdecken?: () => void; klein?: boolean }) {
  return (
    <div className={'ul-verdeckt' + (klein ? ' is-klein' : '')}>
      {!klein && (
        <>
          <p className="ul-verdeckt-text">{name} ist verdeckt.</p>
          <button type="button" className="ui-btn btn-secondary ul-verdeckt-knopf" onClick={onAufdecken}>
            <Icon icon={Eye} size={18} />
            Lösung aufdecken
          </button>
        </>
      )}
    </div>
  );
}

/** The documents of the opened PDFs: opened on first need (from memory or the device's storage), kept while used. */
export class PdfQuelle {
  private docs = new Map<string, Promise<PDFDocumentProxy>>();
  private frisch = new Map<string, ArrayBuffer>();
  private bilder = new Map<string, Promise<string>>();

  /** Bytes just opened: used until (and in case) they are stored. */
  merke(id: string, bytes: ArrayBuffer, doc?: PDFDocumentProxy) {
    this.frisch.set(id, bytes);
    if (doc) this.docs.set(id, Promise.resolve(doc));
  }

  /** The bytes are on the device now: they are read from there again if ever needed. */
  gespeichert(id: string) {
    this.frisch.delete(id);
  }

  doc(id: string): Promise<PDFDocumentProxy> {
    let d = this.docs.get(id);
    if (!d) {
      d = (async () => {
        const bytes = this.frisch.get(id) ?? (await ladePdf(id));
        if (!bytes) throw new Error('fehlt');
        return oeffnePdf(bytes);
      })();
      d.catch(() => this.docs.delete(id));
      this.docs.set(id, d);
    }
    return d;
  }

  async seite(id: string, nr: number): Promise<PDFPageProxy> {
    return (await this.doc(id)).getPage(nr);
  }

  /** Gives back what pdf.js holds for a page, without opening a PDF that is not open (or was taken away). */
  aufraeumen(id: string, nr: number) {
    void this.docs
      .get(id)
      ?.then((d) => d.getPage(nr))
      .then((page) => page.cleanup())
      .catch(() => {});
  }

  /** A small picture of a page for the thumbnails (JPEG, as an object URL). */
  miniatur(id: string, nr: number, breite: number): Promise<string> {
    const key = `${id}:${nr}:${breite}`;
    let b = this.bilder.get(key);
    if (!b) {
      b = (async () => {
        const page = await this.seite(id, nr);
        const v = page.getViewport({ scale: 1 });
        const m = renderMass(breite, (breite * v.height) / v.width, 2, 400_000);
        const c = document.createElement('canvas');
        c.width = m.breite;
        c.height = m.hoehe;
        await zeichnePdfSeite(page, c, breite, m.dichte).promise;
        const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.82));
        freigeben(c);
        // the small picture is kept; what pdf.js holds for the page is not needed for it any more
        page.cleanup();
        if (!blob) throw new Error('kein Bild');
        return URL.createObjectURL(blob);
      })();
      b.catch(() => this.bilder.delete(key));
      this.bilder.set(key, b);
    }
    return b;
  }

  entferne(id: string) {
    void this.docs.get(id)?.then((d) => d.loadingTask.destroy()).catch(() => {});
    this.docs.delete(id);
    this.frisch.delete(id);
    for (const [k, b] of this.bilder) if (k.startsWith(id + ':')) {
      void b.then((u) => URL.revokeObjectURL(u)).catch(() => {});
      this.bilder.delete(k);
    }
  }

  alleEntfernen() {
    for (const id of new Set([...this.docs.keys(), ...this.frisch.keys()])) this.entferne(id);
  }
}

/** A photo taken as a page: it fills the page (the page has its proportions). */
export function FotoInhalt({ quelle, datei }: { quelle: BildQuelle; datei: string }) {
  const url = useBildUrl(quelle, datei);
  return <div className="ul-foto">{url && <img src={url} alt="" draggable={false} decoding="async" />}</div>;
}

const abgebrochen = (e: unknown) => e instanceof Error && e.name === 'RenderingCancelledException';

/**
 * A PDF page at `breite` × `hoehe` CSS pixels. `detail`: the part in view (CSS pixels of the page) to draw sharp
 * when the whole-page picture is capped; null while the view moves.
 */
export function PdfInhalt({ quelle, pdfId, nr, breite, hoehe, dpr, detail }: { quelle: PdfQuelle; pdfId: string; nr: number; breite: number; hoehe: number; dpr: number; detail: Rechteck | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [dichte, setDichte] = useState(0);
  const [fehler, setFehler] = useState(false);

  // the whole page; the old picture stays (stretched) until the new one is ready, so nothing flashes white
  useEffect(() => {
    let aus = false;
    let task: RenderTask | null = null;
    const m = renderMass(breite, hoehe, dpr, GRUND_FLAECHE);
    const c = document.createElement('canvas');
    c.className = 'ul-pdf-grund';
    quelle
      .seite(pdfId, nr)
      .then((page) => {
        if (aus) return freigeben(c);
        c.width = m.breite;
        c.height = m.hoehe;
        task = zeichnePdfSeite(page, c, breite, m.dichte);
        return task.promise.then(() => {
          const b = box.current;
          if (aus || !b) return freigeben(c);
          const alt = b.querySelector<HTMLCanvasElement>('.ul-pdf-grund');
          b.insertBefore(c, b.firstChild);
          if (alt) {
            alt.remove();
            freigeben(alt);
          }
          setDichte(m.dichte);
          setFehler(false);
        });
      })
      .catch((e) => {
        freigeben(c);
        if (!aus && !abgebrochen(e)) setFehler(true);
      });
    return () => {
      aus = true;
      task?.cancel();
    };
  }, [quelle, pdfId, nr, breite, hoehe, dpr]);

  // the sharp picture of the part in view, only when the whole page is drawn below the screen's density
  const dx = detail?.x;
  const dy = detail?.y;
  const db = detail?.b;
  const dh = detail?.h;
  useEffect(() => {
    const b = box.current;
    const weg = () => b?.querySelectorAll<HTMLCanvasElement>('.ul-pdf-detail').forEach((c) => (c.remove(), freigeben(c)));
    if (dx === undefined || dy === undefined || !db || !dh || !dichte || scharfGenug(dichte, dpr)) {
      weg();
      return;
    }
    let aus = false;
    let task: RenderTask | null = null;
    const m = renderMass(db, dh, dpr, MAX_FLAECHE);
    const c = document.createElement('canvas');
    c.className = 'ul-pdf-detail';
    c.width = m.breite;
    c.height = m.hoehe;
    Object.assign(c.style, { left: `${(100 * dx) / breite}%`, top: `${(100 * dy) / hoehe}%`, width: `${(100 * db) / breite}%`, height: `${(100 * dh) / hoehe}%` });
    quelle
      .seite(pdfId, nr)
      .then((page) => {
        if (aus) return freigeben(c);
        task = zeichnePdfSeite(page, c, breite, m.dichte, { x: dx, y: dy, b: db, h: dh });
        return task.promise.then(() => {
          if (aus || !b) return freigeben(c);
          weg();
          b.appendChild(c);
        });
      })
      .catch(() => freigeben(c));
    return () => {
      aus = true;
      task?.cancel();
    };
  }, [quelle, pdfId, nr, breite, hoehe, dpr, dichte, dx, dy, db, dh]);

  // a page that leaves the view gives its memory back at once, in the canvases and in pdf.js (fonts, pictures)
  useEffect(() => {
    const b = box.current;
    return () => {
      b?.querySelectorAll('canvas').forEach((c) => freigeben(c));
      quelle.aufraeumen(pdfId, nr);
    };
  }, [quelle, pdfId, nr]);

  return (
    <div ref={box} className="ul-pdf" data-scharf={dichte ? String(scharfGenug(dichte, dpr)) : undefined}>
      {fehler && <p className="ul-pdf-fehler">Diese Seite lässt sich nicht zeigen.</p>}
    </div>
  );
}
