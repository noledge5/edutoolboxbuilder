// Labor Unterricht: PDFs the teacher opens (pdf.js, loaded only when a PDF is opened). Works under the page's CSP:
// the worker is a file of the build (script-src 'self'), WebAssembly for scanned pages (JBIG2, JPEG 2000) and colour
// profiles comes from files of the build through BinaryDataFactory (wasm-unsafe-eval is allowed), nothing is evaluated.
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import jbig2 from 'pdfjs-dist/wasm/jbig2.wasm?url';
import openjpeg from 'pdfjs-dist/wasm/openjpeg.wasm?url';
import qcms from 'pdfjs-dist/wasm/qcms_bg.wasm?url';

const WASM: Record<string, string> = { 'jbig2.wasm': jbig2, 'openjpeg.wasm': openjpeg, 'qcms_bg.wasm': qcms };

/** Hands pdf.js its WebAssembly files from the build (their names carry a hash, so they cannot be found by folder). */
class LaborDaten {
  async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const url = kind === 'wasmUrl' ? WASM[filename] : undefined;
    if (!url) throw new Error(`${filename} gibt es im Labor nicht.`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${filename}: ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }
}

let lib: Promise<typeof import('pdfjs-dist/legacy/build/pdf.mjs')> | null = null;

/** pdf.js, loaded once. The legacy build, as in the app (src/storage/pdf.ts): also for iPads a few versions behind. */
function pdfjs() {
  lib ??= (async () => {
    const l = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const { default: worker } = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
    l.GlobalWorkerOptions.workerSrc = worker;
    return l;
  })();
  lib.catch(() => (lib = null));
  return lib;
}

export class PdfFehler extends Error {}

/** Opens a PDF from its bytes (a copy goes to the worker; the bytes stay usable for saving). */
export async function oeffnePdf(bytes: ArrayBuffer): Promise<PDFDocumentProxy> {
  let l;
  try {
    l = await pdfjs();
  } catch {
    throw new PdfFehler('Das PDF-Programm ließ sich nicht laden. Bist du online? Dann bitte die Seite neu laden.');
  }
  const task = l.getDocument({
    data: new Uint8Array(bytes.slice(0)),
    // pdf.js 6 has no code path that evaluates code any more; set anyway, so an older pdf.js could not turn it on
    ...({ isEvalSupported: false } as object),
    wasmUrl: 'pdfjs/',
    useWorkerFetch: false,
    BinaryDataFactory: LaborDaten,
    enableXfa: false,
  });
  try {
    return await task.promise;
  } catch (e) {
    void task.destroy();
    const name = e instanceof Error ? e.name : '';
    if (name === 'PasswordException') throw new PdfFehler('Dieses PDF ist mit einem Passwort geschützt. Speichere es ohne Passwort und öffne es dann noch einmal.');
    throw new PdfFehler('Diese Datei lässt sich nicht als PDF lesen. Vielleicht ist sie beschädigt oder gar kein PDF.');
  }
}

/** The size of every page in PDF points (rotation taken into account). */
export async function seitenGroessen(doc: PDFDocumentProxy): Promise<[number, number][]> {
  const out: [number, number][] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const v = page.getViewport({ scale: 1 });
    out.push([v.width, v.height]);
  }
  return out;
}

/**
 * Draws a page into a canvas: the whole page at `breite` CSS pixels × `dichte`, or only the part `aus` (CSS pixels
 * of the page at that width). Returns the running task, so a newer drawing can cancel it.
 */
export function zeichnePdfSeite(page: PDFPageProxy, canvas: HTMLCanvasElement, breite: number, dichte: number, aus?: { x: number; y: number; b: number; h: number }): RenderTask {
  const basis = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: (breite / basis.width) * dichte });
  const ctx = canvas.getContext('2d', { alpha: false })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return page.render({
    canvas,
    canvasContext: ctx,
    viewport,
    transform: aus ? [1, 0, 0, 1, -aus.x * dichte, -aus.y * dichte] : undefined,
  });
}

/** Frees a canvas at once (iOS keeps its memory otherwise until it is collected). */
export function freigeben(c: HTMLCanvasElement | null) {
  if (!c) return;
  c.width = 0;
  c.height = 0;
}
