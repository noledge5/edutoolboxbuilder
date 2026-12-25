// Labor Unterricht: small pictures of the pages, with their ink. In the row they stand in a strip at the edge (like
// GoodNotes), on the stage in an overview over the page; a tap goes to the page. Photo pages show their photo, and the
// pictures on a page show too (stage 6). Solution pages not yet shown stay covered here too: the beamer shows the strip
// as well.
import { memo, useEffect, useRef, useState } from 'react';
import { CopyPlus, EyeOff, FileText, FileUp, Plus, Trash2, X } from 'lucide-react';
import { Icon } from '../../icons';
import type { Doc } from '../../model/types';
import { BlattInhalt, TafelVorlage, type PdfQuelle } from './SeitenInhalt';
import type { Bild, Bilder } from './bilder';
import { bildDarstellung, useKleinesBild, type BildQuelle } from './BildEbene';
import { VORLAGEN, type Seite, type Vorlage } from './seiten';
import type { Strich } from './tinte';
import { zeichneMiniatur } from './zeichnen';

/** A picture in a small page, where it lies: its small copy, never the full picture. */
function MiniBild({ bild, m, quelle }: { bild: Bild; m: number; quelle: BildQuelle }) {
  const url = useKleinesBild(quelle, bild.datei);
  if (!url) return null;
  const d = bildDarstellung(bild, m);
  return (
    <div className={'ul-mini-bild' + d.klasse} style={{ ...d.box, left: bild.x * m, top: bild.y * m, width: bild.b * m, height: bild.h * m, transform: bild.drehung ? `rotate(${bild.drehung}deg)` : undefined }}>
      <div className="ul-bild-inhalt" style={d.inhalt}>
        <img src={url} alt="" draggable={false} style={d.bild} />
      </div>
    </div>
  );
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
      {da && seite.art === 'tafel' && seite.vorlage && <TafelVorlage vorlage={seite.vorlage} b={seite.b} h={seite.h} />}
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
  /** Stage 9: another worksheet, from the Baukasten. */
  onBlatt(): void;
  onPdf(): void;
  /** Stage 7: a new board with a template; a board or photo page copied; one added taken away. */
  onTafel?(v: Vorlage): void;
  onDoppel?(id: string): void;
  onWeg?(id: string): void;
}

/** "Neue Tafel" with its templates, and for the board or photo page in view: duplicate, remove (two taps). */
function SeitenAktionen({ p }: { p: Props }) {
  const [vorlagen, setVorlagen] = useState(false);
  const [weg, setWeg] = useState(false);
  useEffect(() => setWeg(false), [p.aktuell]);
  useEffect(() => {
    if (!weg) return;
    const t = setTimeout(() => setWeg(false), 3000);
    return () => clearTimeout(t);
  }, [weg]);
  if (!p.onTafel) return null;
  const s = p.seiten.find((x) => x.id === p.aktuell);
  const doppelbar = !!s && (s.art === 'tafel' || s.art === 'foto');
  const entfernbar = !!s && (s.id.startsWith('tafel-') || s.art === 'foto');
  return (
    <div className="ul-seiten-aktionen">
      <button type="button" className="ui-btn btn-secondary ul-pdf-knopf" aria-expanded={vorlagen} onClick={() => setVorlagen((o) => !o)}>
        <Icon icon={Plus} size={18} />
        Neue Tafel
      </button>
      {vorlagen && (
        <div className="ul-vorlagen" role="group" aria-label="Vorlage der neuen Tafel">
          {VORLAGEN.map((v) => (
            <button key={v.v} type="button" className="ul-vorlage" data-vorlage={v.v} onClick={() => { setVorlagen(false); p.onTafel?.(v.v); }}>
              <span className="ul-vorlage-bild-box">
                <TafelVorlage vorlage={v.v} b={794} h={560} />
              </span>
              {v.l}
            </button>
          ))}
        </div>
      )}
      {doppelbar && (
        <button type="button" className="ui-btn btn-secondary ul-pdf-knopf ul-seite-doppel" onClick={() => p.onDoppel?.(s!.id)} aria-label={`${s!.kurz} duplizieren`}>
          <Icon icon={CopyPlus} size={18} />
          Duplizieren
        </button>
      )}
      {entfernbar && (
        <button type="button" className={'ui-btn btn-secondary ul-pdf-knopf ul-seite-weg' + (weg ? ' is-sicher' : '')} onClick={() => (weg ? (setWeg(false), p.onWeg?.(s!.id)) : setWeg(true))} aria-label={weg ? `${s!.kurz} wirklich entfernen?` : `${s!.kurz} entfernen`}>
          <Icon icon={Trash2} size={18} />
          {weg ? 'Wirklich?' : 'Entfernen'}
        </button>
      )}
    </div>
  );
}

function OeffnenKnoepfe({ p }: { p: Props }) {
  return (
    <>
      <button type="button" className="ui-btn btn-secondary ul-pdf-knopf ul-blatt-knopf" onClick={p.onBlatt}>
        <Icon icon={FileText} size={18} />
        Blatt öffnen
      </button>
      <button type="button" className="ui-btn btn-secondary ul-pdf-knopf" onClick={p.onPdf}>
        <Icon icon={FileUp} size={18} />
        PDF öffnen
      </button>
    </>
  );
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
        <SeitenAktionen p={p} />
        <OeffnenKnoepfe p={p} />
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
        <OeffnenKnoepfe p={p} />
        <button type="button" className="ul-rund" aria-label="Übersicht schließen" title="Schließen" onClick={p.onZu}>
          <Icon icon={X} size={22} />
        </button>
      </header>
      <SeitenAktionen p={p} />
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
