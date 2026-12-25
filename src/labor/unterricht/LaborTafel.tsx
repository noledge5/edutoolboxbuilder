// Labor Unterricht: the lab's own panel, behind a small button: the switches still open (decided ones leave it), finger
// writing, the body-text readout, 300 test strokes, the checklist with a note per item, the report to copy, the opened
// PDFs and photo pages, and "Neu beginnen". It slides in
// from the right and leaves the page visible, so a switch shows its effect at once.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Check, Copy, FileText, FileUp, Image as BildIcon, Trash2, Type, X } from 'lucide-react';
import { Klebeband } from './Leiste';
import { Icon } from '../../icons';
import { fliesstext, fliesstextText } from './messung';
import { ANTWORTEN, PRUEFLISTE, beantwortet, type Antworten } from './pruefliste';
import type { OffenesFoto, OffenesPdf } from './seiten';
import { REGLER, speichereWahl, type Wahl } from './varianten';
import { useVariante } from './useVariante';

/** The camera's zoom, for the readout, without rendering the app on every frame. */
export class ZoomQuelle {
  private z = 1;
  private hoerer = new Set<() => void>();
  setze(z: number) {
    if (Math.abs(z - this.z) < 1e-4) return;
    this.z = z;
    this.hoerer.forEach((h) => h());
  }
  wert = () => this.z;
  abonnieren = (h: () => void) => {
    this.hoerer.add(h);
    return () => this.hoerer.delete(h);
  };
}

/** Screen height in the current orientation (CSS pixels), as the beamer shows it. */
export function bildschirmHoehe() {
  const quer = matchMedia('(orientation: landscape)').matches;
  const a = screen.width;
  const b = screen.height;
  return quer ? Math.min(a, b) : Math.max(a, b);
}

function Fliesstext({ zoom }: { zoom: ZoomQuelle }) {
  const z = useSyncExternalStore(zoom.abonnieren, zoom.wert);
  const [h, setH] = useState(bildschirmHoehe);
  useEffect(() => {
    const neu = () => setH(bildschirmHoehe());
    window.addEventListener('resize', neu);
    return () => window.removeEventListener('resize', neu);
  }, []);
  const f = fliesstext(z, h);
  return (
    <p className={'ul-fliesstext' + (f.ok ? ' is-ok' : '')} data-fliesstext={Math.round(f.px)} aria-live="polite">
      {fliesstextText(f)}
    </p>
  );
}

interface Props {
  offen: boolean;
  onZu(): void;
  zoom: ZoomQuelle;
  finger: boolean;
  onFinger(an: boolean): void;
  antworten: Antworten;
  onAntworten(a: Antworten): void;
  onTeststriche(): void;
  onPdf(): void;
  /** Choosing a worksheet from the Baukasten (stage 9). */
  onBlatt(): void;
  /** Takes up a tool from the menu (text, tape, picture) and closes the lab. */
  onWerkzeug(v: 'text' | 'band' | 'bild'): void;
  pdfs: OffenesPdf[];
  onPdfWeg(id: string): void;
  /** Photos taken as pages (stage 6), taken away like a PDF. */
  fotos: OffenesFoto[];
  onFotoWeg(id: string): void;
  bericht(): Promise<string>;
  onNeu(): void;
  stand: string;
}

export function LaborTafel(p: Props) {
  const anordnung = useVariante('anordnung');
  const leiste = useVariante('leiste');
  const tippen = useVariante('tippen');
  const werkzeuge = useVariante('werkzeuge');
  const stabil = useVariante('stabil');
  const wahl: Wahl = { anordnung, leiste, werkzeuge, stabil, tippen };
  const [kopiert, setKopiert] = useState<'ja' | 'nein' | null>(null);
  const [text, setText] = useState('');
  const [neuFragen, setNeuFragen] = useState(false);
  const [pdfFragen, setPdfFragen] = useState<string | null>(null);
  const feld = useRef<HTMLTextAreaElement>(null);
  const tafel = useRef<HTMLElement>(null);
  const zu = useRef<HTMLButtonElement>(null);
  const vorher = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!p.offen) {
      setNeuFragen(false);
      setPdfFragen(null);
      setKopiert(null);
      // the focus goes back to where the lab was opened from, if it was in the lab
      const f = document.activeElement;
      if (vorher.current?.isConnected && (!f || f === document.body || tafel.current?.contains(f))) vorher.current.focus({ preventScroll: true });
      vorher.current = null;
      return;
    }
    const a = document.activeElement;
    vorher.current = a instanceof HTMLElement && a !== document.body ? a : null;
    zu.current?.focus({ preventScroll: true });
  }, [p.offen]);

  useEffect(() => {
    if (kopiert === 'nein') {
      feld.current?.focus();
      feld.current?.select();
    }
  }, [kopiert, text]);

  const kopieren = async () => {
    const t = await p.bericht();
    setText(t);
    try {
      await navigator.clipboard.writeText(t);
      setKopiert('ja');
    } catch {
      setKopiert('nein');
    }
  };

  const antwort = (plan: number, v: Partial<{ antwort: 'ja' | 'nein' | 'teils'; notiz: string }>) => {
    const alt = p.antworten[plan] ?? {};
    const neu = { ...alt, ...v };
    if (!neu.notiz) delete neu.notiz;
    p.onAntworten({ ...p.antworten, [plan]: neu });
  };

  const n = beantwortet(p.antworten);
  const offeneRegler = REGLER.filter((r) => !r.entschieden);

  return (
    <aside ref={tafel} className={'ul-labor' + (p.offen ? ' is-offen' : '')} aria-label="Labor" aria-hidden={!p.offen} inert={!p.offen}>
      <header className="ul-labor-kopf">
        <h2>Labor</h2>
        <button ref={zu} type="button" className="ul-rund" aria-label="Labor schließen" title="Schließen" onClick={p.onZu}>
          <Icon icon={X} size={22} />
        </button>
      </header>
      <div className="ul-labor-inhalt">
        <section className="ul-labor-teil" aria-labelledby="ul-varianten">
          <h3 id="ul-varianten">{offeneRegler.length ? 'So sieht es aus' : 'Einstellungen'}</h3>
          {offeneRegler.map((r) => {
            const jetzt = r.optionen.find((o) => o.id === wahl[r.id]) ?? r.optionen[0];
            return (
              <div key={r.id} className="ul-regler">
                <p className="ul-regler-name" id={`ul-r-${r.id}`}>
                  {r.name}
                </p>
                <div className="ul-segment" role="radiogroup" aria-labelledby={`ul-r-${r.id}`}>
                  {r.optionen.map((o) => (
                    <button key={o.id} type="button" role="radio" aria-checked={o.id === jetzt.id} className={'ul-segment-knopf' + (o.id === jetzt.id ? ' is-an' : '')} data-regler={r.id} data-option={o.id} onClick={() => speichereWahl({ ...wahl, [r.id]: o.id })}>
                      {o.name}
                    </button>
                  ))}
                </div>
                <p className="ul-regler-text">{jetzt.text}</p>
              </div>
            );
          })}
          <label className="ul-schalter">
            <input type="checkbox" role="switch" checked={p.finger} onChange={(e) => p.onFinger(e.target.checked)} />
            <span className="ul-schalter-text">
              <b>Mit dem Finger schreiben</b>
              <span>Aus: Der Finger blättert und zoomt, nur der Stift schreibt.</span>
            </span>
          </label>
          <Fliesstext zoom={p.zoom} />
          <button type="button" className="ui-btn btn-secondary is-small ul-hilfe" onClick={p.onTeststriche}>
            300 Teststriche einfügen
          </button>
        </section>

        <section className="ul-labor-teil" aria-labelledby="ul-pruefliste">
          <h3 id="ul-pruefliste">
            Prüfliste <span className="ul-zaehler">{n} von {PRUEFLISTE.length}</span>
          </h3>
          <ol className="ul-pruefliste">
            {PRUEFLISTE.map((punkt, i) => {
              const e = p.antworten[punkt.plan] ?? {};
              return (
                <li key={punkt.plan} className="ul-punkt" data-plan={punkt.plan}>
                  <p className="ul-punkt-text">
                    <span className="ul-punkt-nr">{i + 1}.</span> {punkt.text}
                  </p>
                  {punkt.hilfe === 'teststriche' && (
                    <button type="button" className="ui-btn btn-secondary is-small ul-hilfe" onClick={p.onTeststriche}>
                      300 Teststriche einfügen
                    </button>
                  )}
                  {punkt.hilfe === 'text' && (
                    <button type="button" className="ui-btn btn-secondary is-small ul-hilfe" onClick={() => p.onWerkzeug('text')}>
                      <Icon icon={Type} size={16} />
                      Text wählen
                    </button>
                  )}
                  {punkt.hilfe === 'band' && (
                    <button type="button" className="ui-btn btn-secondary is-small ul-hilfe" onClick={() => p.onWerkzeug('band')}>
                      <Icon icon={Klebeband} size={16} />
                      Abdeckband wählen
                    </button>
                  )}
                  {punkt.hilfe === 'bild' && (
                    <button type="button" className="ui-btn btn-secondary is-small ul-hilfe" onClick={() => p.onWerkzeug('bild')}>
                      <Icon icon={BildIcon} size={16} />
                      Bild wählen
                    </button>
                  )}
                  {punkt.hilfe === 'blatt' && (
                    <button type="button" className="ui-btn btn-secondary is-small ul-hilfe" onClick={p.onBlatt}>
                      <Icon icon={FileText} size={16} />
                      Blatt öffnen
                    </button>
                  )}
                  {punkt.hilfe === 'pdf' && (
                    <button type="button" className="ui-btn btn-secondary is-small ul-hilfe" onClick={p.onPdf}>
                      <Icon icon={FileUp} size={16} />
                      PDF öffnen
                    </button>
                  )}
                  <div className="ul-segment is-klein" role="radiogroup" aria-label={`Antwort zu ${i + 1}`}>
                    {ANTWORTEN.map((a) => (
                      <button key={a.v} type="button" role="radio" aria-checked={e.antwort === a.v} className={'ul-segment-knopf' + (e.antwort === a.v ? ' is-an' : '')} onClick={() => antwort(punkt.plan, { antwort: a.v })}>
                        {a.l}
                      </button>
                    ))}
                  </div>
                  <textarea className="input ul-notiz" rows={1} placeholder="Notiz (freiwillig)" aria-label={`Notiz zu ${i + 1}`} maxLength={2000} value={e.notiz ?? ''} onChange={(ev) => antwort(punkt.plan, { notiz: ev.target.value })} />
                </li>
              );
            })}
          </ol>
          <div className="ul-bericht">
            <button type="button" className="ui-btn btn-primary" onClick={() => void kopieren()}>
              <Icon icon={kopiert === 'ja' ? Check : Copy} size={18} />
              {kopiert === 'ja' ? 'Bericht kopiert' : 'Bericht kopieren'}
            </button>
            {kopiert === 'ja' && <p className="ul-leise">Füge ihn in den Chat ein.</p>}
            {kopiert === 'nein' && (
              <>
                <p className="ul-leise">Kopieren ging nicht. Der Bericht ist markiert: Tippe darauf und wähle Kopieren.</p>
                <textarea ref={feld} className="input ul-bericht-text" readOnly value={text} rows={8} aria-label="Bericht" onFocus={(e) => e.currentTarget.select()} />
              </>
            )}
          </div>
        </section>

        {p.pdfs.length > 0 && (
          <section className="ul-labor-teil" aria-labelledby="ul-pdfs">
            <h3 id="ul-pdfs">Geöffnete PDFs</h3>
            <ul className="ul-pdf-liste">
              {p.pdfs.map((d) => (
                <li key={d.id} className={pdfFragen === d.id ? 'is-frage' : undefined}>
                  <span className="ul-pdf-name">
                    {d.name} <span className="ul-leise">{d.groessen.length === 1 ? '1 Seite' : `${d.groessen.length} Seiten`}</span>
                  </span>
                  {pdfFragen === d.id ? (
                    <div className="ul-frage-zeile">
                      <p className="ul-leise">Was du darauf geschrieben hast, ist dann auch weg.</p>
                      <span className="ul-frage">
                        <button type="button" className="ui-btn is-small is-danger" onClick={() => (setPdfFragen(null), p.onPdfWeg(d.id))}>
                          Entfernen
                        </button>
                        <button type="button" className="ui-btn btn-ghost is-small" onClick={() => setPdfFragen(null)}>
                          Behalten
                        </button>
                      </span>
                    </div>
                  ) : (
                    <button type="button" className="ul-rund is-klein" aria-label={`${d.name} entfernen`} title="Entfernen" onClick={() => setPdfFragen(d.id)}>
                      <Icon icon={Trash2} size={18} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {p.fotos.length > 0 && (
          <section className="ul-labor-teil" aria-labelledby="ul-fotos">
            <h3 id="ul-fotos">Fotoseiten</h3>
            <ul className="ul-pdf-liste">
              {p.fotos.map((d, i) => (
                <li key={d.id} className={pdfFragen === d.id ? 'is-frage' : undefined}>
                  <span className="ul-pdf-name">
                    Foto {i + 1} <span className="ul-leise">{d.name}</span>
                  </span>
                  {pdfFragen === d.id ? (
                    <div className="ul-frage-zeile">
                      <p className="ul-leise">Was du darauf geschrieben und eingefügt hast, ist dann auch weg.</p>
                      <span className="ul-frage">
                        <button type="button" className="ui-btn is-small is-danger" onClick={() => (setPdfFragen(null), p.onFotoWeg(d.id))}>
                          Entfernen
                        </button>
                        <button type="button" className="ui-btn btn-ghost is-small" onClick={() => setPdfFragen(null)}>
                          Behalten
                        </button>
                      </span>
                    </div>
                  ) : (
                    <button type="button" className="ul-rund is-klein" aria-label={`Foto ${i + 1} entfernen`} title="Entfernen" onClick={() => setPdfFragen(d.id)}>
                      <Icon icon={Trash2} size={18} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="ul-labor-teil" aria-labelledby="ul-neu">
          <h3 id="ul-neu">Neu beginnen</h3>
          {neuFragen ? (
            <div className="ul-frage-block" role="group" aria-label="Neu beginnen bestätigen">
              <p>Alles, was bei diesem Blatt liegt, wird gelöscht: Striche, Getipptes, Bilder, geöffnete PDFs, Tafeln, Fotoseiten und die Ansicht. Andere Blätter und die Prüfliste bleiben.</p>
              <div className="ul-frage">
                <button type="button" className="ui-btn is-danger" onClick={() => (setNeuFragen(false), p.onNeu())}>
                  Alles löschen
                </button>
                <button type="button" className="ui-btn btn-ghost" onClick={() => setNeuFragen(false)}>
                  Abbrechen
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="ul-leise">Striche, Bilder, PDFs und Ansicht werden auf diesem Gerät gespeichert, nach jedem Strich.</p>
              <button type="button" className="ui-btn btn-secondary" onClick={() => setNeuFragen(true)}>
                Neu beginnen
              </button>
            </>
          )}
        </section>
        <p className="ul-labor-stand">Laborstand {p.stand}</p>
      </div>
    </aside>
  );
}
