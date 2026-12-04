// The panel of the Varianten-Labor (04.12.2026): a tab on the left edge, the elements with their switches, „Wahl
// kopieren“ for the chat. Not modal: the app goes on working beside it. Alt+Umschalt+V opens and closes it.
import { useEffect, useState } from 'react';
import { bereinigt, ELEMENTE, ladeWahl, speichereWahl, WAHL_SCHLUESSEL, wahlText, wendeAn, type Wahl } from './varianten';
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
          {ELEMENTE.map((e) => (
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
    </div>
  );
}
