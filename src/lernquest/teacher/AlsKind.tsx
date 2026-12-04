// „Als Kind spielen“ (04.12.2026): a window over the pool with the preview page (lernquest/vorschau.html) in the size of
// a phone or an iPad. The package is built like the one the class gets (buildPaket + mitBildern), so pictures, places,
// language and read-aloud are as for the children. Nothing is sent, nothing is saved.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Paket } from '../types';
import type { VorschauModus } from '../vorschau/VorschauSeite';
import './alskind.css';

const GERAETE = {
  handy: { name: 'Handy', w: 390, h: 844 },
  ipad: { name: 'iPad', w: 820, h: 1180 },
} as const;

export function AlsKind({ titel, modus, laden, onClose, src = 'lernquest/vorschau.html' }: { titel: string; modus: VorschauModus; laden: () => Promise<Paket>; onClose: () => void; src?: string }) {
  const rahmen = useRef<HTMLIFrameElement>(null);
  const [geraet, setGeraet] = useState<keyof typeof GERAETE>('handy');
  const [paket, setPaket] = useState<Paket | null>(null);
  const [fehler, setFehler] = useState('');
  const [fenster, setFenster] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const [bereit, setBereit] = useState(false);

  useEffect(() => {
    let aus = false;
    laden().then(
      (p) => !aus && setPaket(p),
      (e) => !aus && setFehler(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      aus = true;
    };
    // once per window
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const groesse = () => setFenster({ w: window.innerWidth, h: window.innerHeight });
    const taste = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const nachricht = (e: MessageEvent) => e.origin === location.origin && e.source === rahmen.current?.contentWindow && e.data?.lq === 'vorschau-bereit' && setBereit(true);
    window.addEventListener('resize', groesse);
    window.addEventListener('keydown', taste);
    window.addEventListener('message', nachricht);
    return () => {
      window.removeEventListener('resize', groesse);
      window.removeEventListener('keydown', taste);
      window.removeEventListener('message', nachricht);
    };
  }, [onClose]);
  // the page is ready and the package is built: hand it over (again after switching the device, the page reloads)
  useEffect(() => {
    if (bereit && paket) rahmen.current?.contentWindow?.postMessage({ lq: 'vorschau', paket, modus }, location.origin);
  }, [bereit, paket, modus]);

  const g = GERAETE[geraet];
  const zoom = Math.min(1, (fenster.h - 120) / g.h, (fenster.w - 32) / g.w);
  return createPortal(
    <div className="alskind" role="dialog" aria-modal="true" aria-label={`Als Kind spielen: ${titel}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="alskind-kopf">
        <strong>Als Kind spielen · {titel}</strong>
        <div className="alskind-geraete" role="radiogroup" aria-label="Gerät">
          {(Object.keys(GERAETE) as (keyof typeof GERAETE)[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={geraet === k} onClick={() => (setGeraet(k), setBereit(false))}>
              {GERAETE[k].name}
            </button>
          ))}
        </div>
        <button type="button" className="alskind-zu" onClick={onClose} aria-label="Schließen">
          ×
        </button>
      </div>
      {fehler ? (
        <p className="alskind-fehler">Die Vorschau ging nicht: {fehler}</p>
      ) : (
        <div className="alskind-rahmen" style={{ width: g.w * zoom, height: g.h * zoom }}>
          <iframe key={geraet} ref={rahmen} title={`Vorschau: ${titel}`} src={src} width={g.w} height={g.h} style={{ transform: `scale(${zoom})` }} />
        </div>
      )}
      <p className="alskind-hinweis">{modus === 'station' ? 'Runde für Runde wie bei den Kindern; die erste mit offenen Tipps.' : 'So sieht die Frage auf dem Gerät aus.'} Nichts wird gespeichert oder gesendet.</p>
    </div>,
    document.body,
  );
}
