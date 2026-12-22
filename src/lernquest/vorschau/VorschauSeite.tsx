// The preview page (04.12.2026): waits for a package from the window that opened it (same origin only, checked with
// readPaket) and plays it in the real round – one question („frage“: all exercises given, in their order) or a station
// („station“: round by round as the children get it, the first one with every tip open).
import { useEffect, useState } from 'react';
import { readPaket } from '../paketLesen';
import { rundenZahl, rundeVon } from '../rules';
import { LEERER_STAND, type Paket } from '../types';
import { Runde } from '../app/Runde';

export type VorschauModus = 'frage' | 'station';
export interface VorschauNachricht {
  lq: 'vorschau';
  paket: Paket;
  modus: VorschauModus;
}

export function VorschauSeite({ start = null }: { start?: { paket: Paket; modus: VorschauModus } | null }) {
  const [daten, setDaten] = useState(start);
  const [runde, setRunde] = useState(0);
  const [nr, setNr] = useState(0);
  const [ergebnis, setErgebnis] = useState<boolean[] | null>(null);

  useEffect(() => {
    const nachricht = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.lq !== 'vorschau') return;
      const paket = readPaket(e.data.paket);
      if (!paket) return;
      setDaten({ paket, modus: e.data.modus === 'station' ? 'station' : 'frage' });
      setRunde(0);
      setErgebnis(null);
      setNr((n) => n + 1);
    };
    window.addEventListener('message', nachricht);
    if (window.parent !== window) window.parent.postMessage({ lq: 'vorschau-bereit' }, location.origin);
    return () => window.removeEventListener('message', nachricht);
  }, []);

  if (!daten) return <main className="lq-app lq-ergebnis"><p>Die Vorschau wartet auf eine Aufgabe aus dem Fragenpool.</p></main>;
  const { paket, modus } = daten;
  const runden = modus === 'station' ? rundenZahl(paket.uebungen.length) : 1;
  const uebungen = modus === 'station' ? rundeVon(paket.uebungen, runde) : paket.uebungen;
  if (!uebungen.length)
    return (
      <main className="lq-app lq-ergebnis">
        <h1>Nichts zu spielen</h1>
        <p>{modus === 'station' ? 'Gib zuerst Fragen frei – nur Freigegebenes kommt in die Station.' : 'Diese Aufgabe braucht ein Bild der Stunde, das auf diesem Gerät fehlt.'}</p>
      </main>
    );
  if (ergebnis)
    return (
      <main className="lq-app lq-ergebnis">
        <h1>{ergebnis.every(Boolean) ? 'Perfekt!' : 'Geschafft!'}</h1>
        <p className="lq-untertitel">
          {modus === 'station' ? `Runde ${runde + 1} von ${runden} · ` : ''}
          {ergebnis.filter(Boolean).length} von {ergebnis.length} beim ersten Versuch richtig
        </p>
        <div className="lq-ergebnis-knoepfe">
          {modus === 'station' && runde + 1 < runden && (
            <button type="button" className="lq-knopf" onClick={() => (setRunde(runde + 1), setErgebnis(null), setNr(nr + 1))}>
              Nächste Runde
            </button>
          )}
          <button type="button" className={`lq-knopf${modus === 'station' && runde + 1 < runden ? ' lq-hell' : ''}`} onClick={() => (setErgebnis(null), setNr(nr + 1))}>
            Nochmal
          </button>
        </div>
      </main>
    );
  return (
    <Runde
      key={nr}
      uebungen={uebungen.map((u) => ({ u, stunde: paket.stunde }))}
      stunde={paket.stunde}
      runde={runde}
      stand={LEERER_STAND}
      herzen={3}
      titel={modus === 'station' ? `Station ${paket.nummer} · ${paket.titel}` : `Vorschau · ${paket.titel}`}
      held={{}}
      gefuehrt={modus === 'station' && runde === 0}
      onAbbruch={() => setNr(nr + 1)}
      onFertig={(_s, _r, e) => setErgebnis(e)}
      paketVon={() => paket}
    />
  );
}
