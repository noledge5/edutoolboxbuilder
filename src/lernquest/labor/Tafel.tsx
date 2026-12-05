// The panel of the Varianten-Labor (04.12.2026): a tab on the left edge, the elements with their switches, „Wahl
// kopieren“ for the chat. Not modal: the app goes on working beside it. Alt+Umschalt+V opens and closes it.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { setzeLaborClips, wochenClips } from '../app/clips';
import { WochenVideo } from '../app/WochenVideo';
import { useVariante } from './useVariante';
import { bereinigt, ELEMENTE, ladeWahl, OFFEN, REGLER, speichereWahl, WAHL_SCHLUESSEL, wahlText, wendeAn, type Wahl } from './varianten';
import './tafel.css';

export function Tafel({ testdaten = false }: { testdaten?: boolean }) {
  const [offen, setOffen] = useState(false);
  const [wahl, setWahl] = useState<Wahl>(() => ladeWahl());
  const [kopie, setKopie] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    // the same choice in other windows and frames (the Aufgaben-Werkstatt)
    const anders = (e: StorageEvent) => {
      if (e.key !== WAHL_SCHLUESSEL) return;
      const w = ladeWahl();
      setWahl(w);
      wendeAn(w);
    };
    const taste = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === 'KeyV') {
        e.preventDefault();
        setOffen((o) => !o);
      }
    };
    window.addEventListener('storage', anders);
    window.addEventListener('keydown', taste);
    return () => {
      window.removeEventListener('storage', anders);
      window.removeEventListener('keydown', taste);
    };
  }, []);

  const setze = (regler: string, option: string) => {
    const w = bereinigt({ ...wahl, [regler]: option });
    setWahl(w);
    speichereWahl(w);
    setKopie(null);
  };
  const kopieren = async () => {
    const text = wahlText(wahl);
    try {
      await navigator.clipboard.writeText(text);
      setKopie({ text, ok: true });
    } catch {
      setKopie({ text, ok: false });
    }
  };
  const n = Object.keys(wahl).length;
  // only what is new (05.12.2026): decided switches stay out of sight
  const neu = ELEMENTE.map((e) => ({ ...e, regler: e.regler.filter((r) => !r.entschieden) })).filter((e) => e.regler.length);
  const entschieden = REGLER.length - OFFEN.length;

  // „Wochenziel-Video ausprobieren“ (05.12.2026): an own file on this device, checked at once, played as for the children
  const videoArt = useVariante('wochen-video', 'vollbild');
  const [video, setVideo] = useState<number | null>(null);
  const [eigenes, setEigenes] = useState<{ name: string; info: string; probleme: string[] } | null>(null);
  const [videoFehler, setVideoFehler] = useState('');
  const waehle = (f: File) => {
    const url = URL.createObjectURL(f);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => {
      const probleme: string[] = [];
      if (v.videoWidth >= v.videoHeight) probleme.push('Querformat – gedacht ist Hochformat (9:16).');
      if (v.duration > 10) probleme.push(`${v.duration.toFixed(1)} s – besser 5 bis 8 s.`);
      if (f.size > 6_000_000) probleme.push(`${(f.size / 1e6).toFixed(1)} MB – bitte unter 6 MB, die Kinder laden es im Schul-WLAN.`);
      setEigenes({ name: f.name, info: `${v.videoWidth}×${v.videoHeight}, ${v.duration.toFixed(1)} s, ${(f.size / 1e6).toFixed(1)} MB`, probleme });
      setzeLaborClips([url]);
    };
    v.onerror = () => setEigenes({ name: f.name, info: '', probleme: ['Dieses Gerät kann die Datei nicht abspielen. Am sichersten: MP4 (H.264).'] });
    v.src = url;
    setVideoFehler('');
  };
  const abspielen = () => {
    setVideoFehler('');
    setOffen(false);
    setVideo(Date.now());
  };
  const clip = wochenClips()[0];

  return (
    <div className={`lqv${offen ? ' offen' : ''}`}>
      <button type="button" className="lqv-lasche" aria-expanded={offen} aria-controls="lqv-tafel" onClick={() => setOffen(!offen)}>
        <span>Varianten</span>
        {n > 0 && <b aria-label={`${n} geändert`}>{n}</b>}
      </button>
      {offen && (
        <aside id="lqv-tafel" className="lqv-tafel" aria-label="Varianten-Labor">
          <header>
            <h2>Varianten-Labor</h2>
            <button type="button" className="lqv-zu" aria-label="Schließen" onClick={() => setOffen(false)}>
              ×
            </button>
          </header>
          <p className="lqv-klein">Tippe eine Fassung an – sie gilt sofort in der ganzen App und bleibt auf diesem Gerät. Fertig? „Wahl kopieren“ und in den Chat einfügen.</p>
          {!neu.length && (
            <p className="lqv-leer">
              Gerade gibt es nichts Neues zum Ausprobieren. Neue Vorschläge erscheinen hier, sobald es welche gibt.
            </p>
          )}
          {neu.map((e) => (
            <section key={e.id} className="lqv-element">
              <div className="lqv-element-kopf">
                <h3>{e.name}</h3>
                {e.probe?.link && (
                  <a href={e.probe.link} className="lqv-probe" title={e.probe.text}>
                    Ausprobieren
                  </a>
                )}
              </div>
              {e.regler.map((r) => {
                const aktiv = wahl[r.id] ?? r.optionen[0].id;
                const o = r.optionen.find((x) => x.id === aktiv)!;
                return (
                  <div key={r.id} className="lqv-regler">
                    <p className="lqv-name">{r.name}</p>
                    {r.text && <p className="lqv-klein">{r.text}</p>}
                    <div className="lqv-fassungen" role="radiogroup" aria-label={r.name}>
                      {r.optionen.map((x, i) => (
                        <button key={x.id} type="button" role="radio" aria-checked={x.id === aktiv} className={x.id === aktiv ? 'an' : ''} onClick={() => setze(r.id, x.id)}>
                          {x.name}
                          {i === 0 && <small>heute</small>}
                        </button>
                      ))}
                    </div>
                    <p className="lqv-klein lqv-erklaerung">{o.text}</p>
                  </div>
                );
              })}
            </section>
          ))}
          {entschieden > 0 && <p className="lqv-klein lqv-entschieden">{entschieden} frühere Regler sind entschieden und ausgeblendet.</p>}
          <details className="lqv-element lqv-werkzeug">
            <summary>
              <h3>Wochenziel-Video ausprobieren</h3>
            </summary>
            <p className="lqv-klein">Hochformat (9:16), 5 bis 8 Sekunden, ohne Schrift, MP4. Dein Video bleibt auf diesem Gerät, bis die Seite neu lädt. Ohne eigenes läuft ein Platzhalter.</p>
            <div className="lqv-video-knoepfe">
              <label className="lqv-knopf lqv-leise lqv-datei">
                Eigenes Video wählen
                <input type="file" accept="video/*" onChange={(e) => e.target.files?.[0] && waehle(e.target.files[0])} />
              </label>
              <button type="button" className="lqv-knopf" disabled={!clip} onClick={abspielen}>
                Video abspielen
              </button>
            </div>
            {eigenes && (
              <div className="lqv-klein lqv-video-pruefung" role="status">
                <b>{eigenes.name}</b>
                {eigenes.info && <span> · {eigenes.info}</span>}
                {eigenes.probleme.length ? (
                  <ul>
                    {eigenes.probleme.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                ) : (
                  <span> · passt</span>
                )}
              </div>
            )}
            {videoFehler && (
              <p className="lqv-klein lqv-video-fehler" role="alert">
                {videoFehler}
              </p>
            )}
          </details>
          <footer>
            <button type="button" className="lqv-knopf" onClick={() => void kopieren()}>
              Wahl kopieren
            </button>
            <button type="button" className="lqv-knopf lqv-leise" disabled={!n} onClick={() => (setWahl({}), speichereWahl({}), setKopie(null))}>
              Alles auf heute
            </button>
            {testdaten && (
              <button
                type="button"
                className="lqv-knopf lqv-leise"
                onClick={() => {
                  localStorage.removeItem('lernquest:daten');
                  location.reload();
                }}
              >
                Testdaten neu
              </button>
            )}
          </footer>
          {kopie && (
            <div className="lqv-kopie" role="status">
              <p className="lqv-klein">{kopie.ok ? 'Kopiert – jetzt im Chat einfügen.' : 'Kopieren ging nicht: markiere den Text und kopiere ihn.'}</p>
              <textarea readOnly value={kopie.text} rows={Math.min(8, kopie.text.split('\n').length + 1)} onFocus={(ev) => ev.currentTarget.select()} />
            </div>
          )}
        </aside>
      )}
      {video !== null &&
        clip &&
        (videoArt === 'karte' ? (
          createPortal(
            <div className="lqv-videoprobe lq-app">
              <h1>Wochenziel erreicht!</h1>
              <WochenVideo key={video} src={clip} woche={1} onFehler={(t) => (setVideoFehler(t), setVideo(null), setOffen(true))} />
              <button type="button" className="lq-knopf lq-hell" onClick={() => setVideo(null)}>
                Schließen
              </button>
            </div>,
            document.body,
          )
        ) : (
          <WochenVideo key={video} src={clip} woche={1} onFehler={(t) => (setVideoFehler(t), setVideo(null), setOffen(true))} onZu={() => setVideo(null)} />
        ))}
    </div>
  );
}
