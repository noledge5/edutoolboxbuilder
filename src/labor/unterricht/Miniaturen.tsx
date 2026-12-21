// Labor Unterricht: small pictures of the pages, with their ink. In the row they stand in a strip at the edge (like
// GoodNotes), on the stage in an overview over the page; a tap goes to the page. Photo pages show their photo, and the
// pictures on a page show too (stage 6). Solution pages not yet shown stay covered here too: the beamer shows the strip
// as well.
import { memo, useEffect, useRef, useState } from 'react';
import { EyeOff, FileUp, X } from 'lucide-react';
import { Icon } from '../../icons';
import type { Doc } from '../../model/types';
import { BlattInhalt, type PdfQuelle } from './SeitenInhalt';
import type { Bild, Bilder } from './bilder';
import { useKleinesBild, type BildQuelle } from './BildEbene';
import type { Seite } from './seiten';
import type { Strich } from './tinte';
import { zeichneMiniatur } from './zeichnen';

/** A picture in a small page, where it lies: its small copy, never the full picture. */
function MiniBild({ bild, m, quelle }: { bild: Bild; m: number; quelle: BildQuelle }) {
  const url = useKleinesBild(quelle, bild.datei);
  if (!url) return null;
  return <img className="ul-mini-bild" src={url} alt="" draggable={false} style={{ left: bild.x * m, top: bild.y * m, width: bild.b * m, height: bild.h * m, transform: bild.drehung ? `rotate(${bild.drehung}deg)` : undefined }} />;
}

function MiniFoto({ datei, quelle }: { datei: string; quelle: BildQuelle }) {
  const url = useKleinesBild(quelle, datei);
  return url ? <img src={url} alt="" draggable={false} /> : null;
}

const Miniatur = memo(function Miniatur({ seite, doc, breite, striche, bilder, zu, quelle, bildQuelle, wurzel }: { seite: Seite; doc: Doc; breite: number; striche: Strich[] | undefined; bilder: Bild[] | undefined; zu: boolean; quelle: PdfQuelle; bildQuelle: BildQuelle; wurzel: HTMLElement | null }) {
  const m = breite / seite.b;
  const hoehe = Math.round(seite.h * m);
  const box = useRef<HTMLDivElement>(null);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const [da, setDa] = useState(false);
  const [bild, setBild] = useState<string | null>(null);

  // drawn only once it scrolls into the strip
  useEffect(() => {
    const el = box.current;
    if (!el || da) return;
    if (typeof IntersectionObserver === 'undefined') return setDa(true);
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setDa(true), { root: wurzel, rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [da, wurzel]);

  useEffect(() => {
    if (!da || seite.art !== 'pdf' || !seite.pdf) return;
    let aus = false;
    quelle
      .miniatur(seite.pdf.id, seite.pdf.seite, breite)
      .then((u) => !aus && setBild(u))
      .catch(() => {});
    return () => {
      aus = true;
    };
  }, [da, seite, breite, quelle]);

  useEffect(() => {
    const c = leinwand.current;
    if (!c || !da) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(breite * dpr);
    c.height = Math.round(hoehe * dpr);
    const ctx = c.getContext('2d');
    if (ctx) zeichneMiniatur(ctx, zu ? [] : (striche ?? []), m, dpr);
  }, [da, striche, zu, breite, hoehe, m]);

  return (
    <div ref={box} className={`ul-mini is-${seite.art}`} style={{ width: breite, height: hoehe }}>
      {da && !zu && (seite.art === 'blatt' || seite.art === 'loesung') && (
        <div className="ul-mini-blatt" inert>
          <BlattInhalt doc={doc} index={seite.blatt!} loesung={seite.art === 'loesung'} massstab={m} />
        </div>
      )}
      {da && seite.art === 'pdf' && bild && <img src={bild} alt="" draggable={false} />}
      {da && seite.art === 'foto' && seite.foto && <MiniFoto datei={seite.foto} quelle={bildQuelle} />}
      {da && !zu && bilder?.map((b) => <MiniBild key={b.id} bild={b} m={m} quelle={bildQuelle} />)}
      {zu && (
        <div className="ul-mini-zu">
          <Icon icon={EyeOff} size={18} />
        </div>
      )}
      <canvas ref={leinwand} aria-hidden="true" />
    </div>
  );
});

interface Props {
  seiten: Seite[];
  doc: Doc;
  tinte: Record<string, Strich[]>;
  bilder: Bilder;
  bildQuelle: BildQuelle;
  aufgedeckt: Set<string>;
  aktuell: string;
  quelle: PdfQuelle;
  onWahl(id: string): void;
  onPdf(): void;
}

const name = (s: Seite) => (s.art === 'pdf' ? s.titel.replace(/ von \d+$/, '') : s.kurz);

/** The strip at the edge (Reihe). */
export function Streifen(p: Props) {
  const liste = useRef<HTMLDivElement>(null);
  const [wurzel, setWurzel] = useState<HTMLElement | null>(null);
  useEffect(() => setWurzel(liste.current), []);
  // the current page stays in view in the strip
  useEffect(() => {
    const el = liste.current?.querySelector<HTMLElement>(`[data-mini="${CSS.escape(p.aktuell)}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [p.aktuell]);
  let pdfVorher = '';
  return (
    <nav className="ul-streifen" aria-label="Seiten">
      <div ref={liste} className="ul-streifen-liste">
        {p.seiten.map((s) => {
          const gruppe = s.art === 'pdf' && s.pdf && s.pdf.id !== pdfVorher ? s.kurz : null;
          if (s.pdf) pdfVorher = s.pdf.id;
          return (
            <div key={s.id} className="ul-streifen-eintrag">
              {gruppe && <p className="ul-streifen-gruppe">{gruppe}</p>}
              <button type="button" className={'ul-mini-knopf' + (s.id === p.aktuell ? ' is-an' : '')} aria-current={s.id === p.aktuell ? 'page' : undefined} data-mini={s.id} onClick={() => p.onWahl(s.id)}>
                <Miniatur seite={s} doc={p.doc} breite={116} striche={p.tinte[s.id]} bilder={p.bilder[s.id]} zu={s.art === 'loesung' && !p.aufgedeckt.has(s.id)} quelle={p.quelle} bildQuelle={p.bildQuelle} wurzel={wurzel} />
                <span className="ul-mini-name">{name(s)}</span>
              </button>
            </div>
          );
        })}
      </div>
      <div className="ul-streifen-fuss">
        <button type="button" className="ui-btn btn-secondary ul-pdf-knopf" onClick={p.onPdf}>
          <Icon icon={FileUp} size={18} />
          PDF öffnen
        </button>
      </div>
    </nav>
  );
}

/** The overview over the page (Bühne). */
export function Uebersicht(p: Props & { onZu(): void }) {
  const liste = useRef<HTMLDivElement>(null);
  const [wurzel, setWurzel] = useState<HTMLElement | null>(null);
  useEffect(() => setWurzel(liste.current), []);
  useEffect(() => {
    liste.current?.querySelector<HTMLElement>(`[data-mini="${CSS.escape(p.aktuell)}"]`)?.scrollIntoView({ block: 'nearest' });
    // only when it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="ul-uebersicht" aria-label="Übersicht">
      <header className="ul-uebersicht-kopf">
        <h2>Übersicht</h2>
        <button type="button" className="ui-btn btn-secondary ul-pdf-knopf" onClick={p.onPdf}>
          <Icon icon={FileUp} size={18} />
          PDF öffnen
        </button>
        <button type="button" className="ul-rund" aria-label="Übersicht schließen" title="Schließen" onClick={p.onZu}>
          <Icon icon={X} size={22} />
        </button>
      </header>
      <div ref={liste} className="ul-uebersicht-gitter">
        {p.seiten.map((s) => (
          <button key={s.id} type="button" className={'ul-mini-knopf' + (s.id === p.aktuell ? ' is-an' : '')} aria-current={s.id === p.aktuell ? 'page' : undefined} data-mini={s.id} onClick={() => p.onWahl(s.id)}>
            <Miniatur seite={s} doc={p.doc} breite={168} striche={p.tinte[s.id]} bilder={p.bilder[s.id]} zu={s.art === 'loesung' && !p.aufgedeckt.has(s.id)} quelle={p.quelle} bildQuelle={p.bildQuelle} wurzel={wurzel} />
            <span className="ul-mini-name">
              {s.art === 'pdf' ? (
                <>
                  <b>{s.kurz}</b> {name(s)}
                </>
              ) : (
                s.kurz
              )}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
