// The clip when the weekly goal is reached (05.12.2026; clips.ts; lab: „wochen-video“, „video-auftritt“). With sound
// when the device allows it after the tap that ended the round, else muted with a speaker button. „Bewegung
// reduzieren“: it does not start by itself, a play button waits. A clip that cannot play is skipped quietly (in the lab
// `onFehler` says why).
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useVariante } from '../labor/useVariante';
import { ruhigAn, tonAn } from './speicher';

export function WochenVideo({ src, woche, onFehler, onZu }: { src: string; woche: number; onFehler?: (text: string) => void; onZu?: () => void }) {
  const art = useVariante('wochen-video', 'vollbild');
  const auftritt = useVariante('video-auftritt', 'plopp');
  const ref = useRef<HTMLVideoElement>(null);
  const [offen, setOffen] = useState(true);
  const [stumm, setStumm] = useState(() => !tonAn());
  const [wartet, setWartet] = useState(() => ruhigAn());
  const [fertig, setFertig] = useState(false);
  const zu = () => (setOffen(false), onZu?.());

  useEffect(() => {
    const v = ref.current;
    if (!v || wartet) return;
    v.muted = stumm;
    v.play().catch(() => {
      v.muted = true;
      setStumm(true);
      v.play().catch(() => setWartet(true));
    });
    // once, when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (art !== 'vollbild' || !offen) return;
    const taste = (e: KeyboardEvent) => e.key === 'Escape' && zu();
    window.addEventListener('keydown', taste);
    return () => window.removeEventListener('keydown', taste);
  });

  if (!offen) return null;
  const abspielen = () => {
    const v = ref.current;
    if (!v) return;
    if (fertig) v.currentTime = 0;
    v.muted = stumm;
    setWartet(false);
    setFertig(false);
    v.play().catch(() => setWartet(true));
  };
  const ton = () => {
    const v = ref.current;
    if (v) v.muted = !stumm;
    setStumm(!stumm);
  };
  const film = (
    <div className={`lq-video-rahmen auftritt-${auftritt}`}>
      <video
        ref={ref}
        src={src}
        playsInline
        preload="auto"
        aria-label={`Video zum Wochenziel, Woche ${woche}`}
        onEnded={() => (art === 'vollbild' ? zu() : setFertig(true))}
        onError={() => (onFehler ? onFehler('Dieses Gerät kann das Video nicht abspielen.') : zu())}
      />
      {auftritt === 'vorhang' && <span className="lq-vorhang" aria-hidden />}
      {(wartet || fertig) && (
        <button type="button" className="lq-video-play" aria-label={fertig ? 'Nochmal ansehen' : 'Abspielen'} onClick={abspielen}>
          <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden focusable="false">
            <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
          </svg>
        </button>
      )}
      <button type="button" className="lq-video-ton" aria-label={stumm ? 'Ton an' : 'Ton aus'} onClick={ton}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden focusable="false">
          <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
          {stumm ? <path d="m15.5 9.5 5 5m0-5-5 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7m2.8-9.8a9 9 0 0 1 0 12.6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />}
        </svg>
      </button>
    </div>
  );
  if (art === 'karte')
    return (
      <section className="lq-video-karte" aria-label="Video zum Wochenziel">
        {film}
      </section>
    );
  return createPortal(
    <div className="lq-video-grund" role="dialog" aria-modal="true" aria-label="Wochenziel geschafft">
      <p className="lq-video-titel">Wochenziel geschafft!</p>
      {film}
      <button type="button" className="lq-knopf lq-hell lq-video-weiter" onClick={zu}>
        Weiter
      </button>
    </div>,
    document.body,
  );
}
