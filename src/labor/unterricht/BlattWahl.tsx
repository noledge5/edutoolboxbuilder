// Labor Unterricht, stage 9: choosing the worksheet. The lessons of the Baukasten on this device by module, a search over
// them, the example sheet, and for the open sheet the newer version when it was changed in the Baukasten since.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Search, X } from 'lucide-react';
import { Icon } from '../../icons';
import { installiert } from '../../ui/installiert';
import { useDialog } from '../../ui/useDialog';
import { blattListe, blattSuche, ladeBibliothek, type BlattModul } from './blaetter';
import { beschriebeneBlaetter, ladeFestes } from './speicher';

interface Props {
  /** The open sheet; null: the example. */
  offen: string | null;
  /** It was changed in the Baukasten since it was written on. */
  neuer: boolean;
  onWahl(id: string | null): void;
  onNeueFassung(): void;
  onZu(): void;
}

interface Daten {
  module: BlattModul[];
  beschrieben: Set<string>;
}

async function lade(): Promise<Daten> {
  const [bib, beschrieben] = await Promise.all([ladeBibliothek(), beschriebeneBlaetter().catch(() => new Set<string>())]);
  const module = blattListe(bib.module, bib.stunden);
  // written on, but gone from the Baukasten since: still to be found here
  const da = new Set(module.flatMap((m) => m.stunden.map((s) => s.id)));
  const verwaist = (await Promise.all([...beschrieben].filter((id) => !da.has(id)).map((id) => ladeFestes(id).catch(() => null)))).flatMap((b) => (b ? blattListe([b.modul], [{ ...b.stunde, takenOut: undefined }]) : []));
  return { module: verwaist.length ? [...module, { id: 'verwaist', fach: 'Nur noch hier', titel: 'Nicht mehr im Baukasten', stunden: verwaist.flatMap((m) => m.stunden) }] : module, beschrieben };
}

export function BlattWahl({ offen, neuer, onWahl, onNeueFassung, onZu }: Props) {
  useDialog(onZu);
  const [daten, setDaten] = useState<Daten | 'fehler' | null>(null);
  const [suche, setSuche] = useState('');
  const [sicher, setSicher] = useState(false);
  const liste = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let aus = false;
    lade().then(
      (d) => !aus && setDaten(d),
      () => !aus && setDaten('fehler'),
    );
    return () => {
      aus = true;
    };
  }, []);
  // the open sheet is in view when the list comes
  useEffect(() => {
    if (daten) liste.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
  }, [daten]);
  const alle = daten && daten !== 'fehler' ? daten.module : [];
  const module = useMemo(() => blattSuche(alle, suche), [alle, suche]);

  return (
    <div className="ul-bw-grund" onPointerDown={(e) => e.target === e.currentTarget && onZu()}>
      <section className="dialog ul-bw" role="dialog" aria-modal="true" aria-labelledby="ul-bw-titel">
        <header className="ul-bw-kopf">
          <h2 id="ul-bw-titel">Blatt öffnen</h2>
          <button type="button" className="ul-rund" aria-label="Auswahl schließen" title="Schließen" onClick={onZu}>
            <Icon icon={X} size={22} />
          </button>
        </header>
        {alle.length > 0 && (
          <label className="ul-bw-suche">
            <Icon icon={Search} size={18} />
            <input type="search" value={suche} placeholder="Stunde, Modul oder Fach" aria-label="Blätter durchsuchen" autoComplete="off" onChange={(e) => setSuche(e.target.value)} />
          </label>
        )}
        <div ref={liste} className="ul-bw-liste">
          {neuer && (
            <div className="ul-bw-neuer" role="group" aria-label="Neue Fassung">
              <p>Du hast dieses Blatt im Baukasten geändert. Hier siehst du die Fassung, auf die du geschrieben hast. In der neuen Fassung bleibt alles Geschriebene, Striche können aber neben den Aufgaben liegen.</p>
              <button type="button" className="ui-btn btn-secondary" onClick={() => (sicher ? onNeueFassung() : setSicher(true))}>
                {sicher ? 'Wirklich wechseln?' : 'Neue Fassung nehmen'}
              </button>
            </div>
          )}
          {!suche.trim() && (
            <button type="button" className={'ul-bw-zeile' + (offen === null ? ' is-an' : '')} aria-current={offen === null || undefined} data-blatt="beispiel" onClick={() => onWahl(null)}>
              <span className="ul-bw-name">Beispielblatt</span>
              {offen === null && <Icon icon={Check} size={18} />}
            </button>
          )}
          {daten === null && <p className="ul-bw-leer">Die Stunden werden geladen …</p>}
          {daten === 'fehler' && <p className="ul-bw-leer">Die Stunden ließen sich nicht lesen. Lade die Seite neu und versuche es noch einmal.</p>}
          {daten && daten !== 'fehler' && alle.length === 0 && (
            <div className="ul-bw-leer">
              <p>Hier liegen noch keine Stunden mit einem Arbeitsblatt.</p>
              <p>Auf dem iPad hat jedes Symbol auf dem Home-Bildschirm seinen eigenen Speicher, und Safari auch. Öffne deshalb den Baukasten dort, wo deine Stunden sind, und tippe in der Seitenleiste auf „Labor: Unterricht“.</p>
            </div>
          )}
          {alle.length > 0 && module.length === 0 && <p className="ul-bw-leer">Kein Blatt gefunden.</p>}
          {module.map((m) => (
            <section key={m.id} className="ul-bw-modul" aria-label={m.titel}>
              <h3>
                {m.titel} <span>{m.fach}</span>
              </h3>
              {m.stunden.map((s) => (
                <button key={s.id} type="button" className={'ul-bw-zeile' + (s.id === offen ? ' is-an' : '')} aria-current={s.id === offen || undefined} data-blatt={s.id} onClick={() => onWahl(s.id)}>
                  <span className="ul-bw-nr">{s.nummer}</span>
                  <span className="ul-bw-name">{s.titel || 'Ohne Titel'}</span>
                  {daten !== 'fehler' && daten?.beschrieben.has(s.id) && (
                    <span className="ul-bw-mal">beschrieben</span>
                  )}
                  <span className="ul-bw-zahl">{s.blaetter === 1 ? '1 Blatt' : `${s.blaetter} Blätter`}</span>
                  {s.id === offen && <Icon icon={Check} size={18} />}
                </button>
              ))}
            </section>
          ))}
        </div>
        {/* opened inside the installed Baukasten there is no browser bar with a way back */}
        {installiert() && (
          <footer className="ul-bw-fuss">
            <a className="ui-btn btn-ghost" href="../../">
              <Icon icon={ArrowLeft} size={18} />
              Zum Baukasten
            </a>
          </footer>
        )}
      </section>
    </div>
  );
}
