// What is new on the map since the child last looked (27.11.2026): new stars of a station pop in one after the other,
// and when another station became the current one, the hero hops over to it. Remembered on this device only
// (`lernquest:karte-gesehen`), written a moment after showing, so a remount (React's double mount in development) does
// not swallow the moment.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Avatar } from '../teile';
import { AvatarBild } from './avatar';
import { HELD_ZUEGE, Kitzeln } from './Kitzeln';
import { salveAus } from './konfetti';
import { ton } from './ton';

const SCHLUESSEL = 'lernquest:karte-gesehen';
interface Gesehen {
  sterne: Record<string, number>;
  aktuell?: string;
  /** Rounds done per station, for the ring (Varianten-Labor 06.12.2026). */
  ringe?: Record<string, number>;
}

function gesehen(): Gesehen | null {
  try {
    return JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null');
  } catch {
    return null;
  }
}

/** Writes what the map shows now, a moment later (and not at all when it is gone by then). */
function useMerken(f: (g: Gesehen) => void, abh: unknown[]) {
  useEffect(() => {
    const t = window.setTimeout(() => {
      const g = gesehen() ?? { sterne: {} };
      f(g);
      try {
        localStorage.setItem(SCHLUESSEL, JSON.stringify(g));
      } catch {
        // private window: the map just shows no news
      }
    }, 1200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, abh);
}

/** The three stars of a station; the ones won since the child last saw the map pop in, with the star sound. */
export function StationsSterne({ stunde, sterne, icon }: { stunde?: string; sterne: number; icon: ReactNode }) {
  const [vorher] = useState(() => (stunde ? gesehen()?.sterne[stunde] : undefined));
  const neu = vorher === undefined ? 0 : Math.max(0, sterne - vorher);
  const reihe = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!neu) return;
    const t = window.setTimeout(() => {
      ton('stern');
      salveAus(reihe.current, 16, true);
    }, 450);
    return () => window.clearTimeout(t);
  }, [neu]);
  useMerken(
    (g) => {
      if (stunde) g.sterne[stunde] = sterne;
    },
    [stunde, sterne],
  );
  return (
    <span ref={reihe} className="lq-stufen" aria-hidden>
      {[0, 1, 2].map((i) => {
        const frisch = i < sterne && i >= sterne - neu;
        return (
          <span key={i} className={i < sterne ? (frisch ? 'an neu' : 'an') : ''} style={frisch ? { animationDelay: `${450 + (i - (sterne - neu)) * 260}ms` } : undefined}>
            {icon}
          </span>
        );
      })}
    </span>
  );
}

/** The rounds of a station as a ring around its button (Varianten-Labor 06.12.2026, the teacher: „eher so ein Kreis auf
 *  dem gleichen Symbol, der sich füllt, als ein extra Untermenü“): one part per round, golden once done; a part won
 *  since the child last saw the map draws itself in. Lies inside the button, so it moves with it. */
export function StationsRing({ stunde, fertig, runden }: { stunde?: string; fertig: number; runden: number }) {
  const [vorher] = useState(() => (stunde ? gesehen()?.ringe?.[stunde] : undefined));
  const neu = vorher === undefined ? 0 : Math.max(0, fertig - vorher);
  useMerken(
    (g) => {
      if (stunde) g.ringe = { ...g.ringe, [stunde]: fertig };
    },
    [stunde, fertig],
  );
  const n = Math.max(1, runden);
  // Degrees between the parts (the round caps eat about ten of them)
  const luecke = n > 1 ? 24 : 0;
  const teil = 360 / n - luecke;
  return (
    <svg className="lq-ring" viewBox="0 0 100 100" aria-hidden focusable="false">
      {Array.from({ length: n }, (_, i) => {
        const an = i < fertig;
        const frisch = an && i >= fertig - neu;
        return (
          <circle
            key={i}
            className={[an && 'an', frisch && 'neu'].filter(Boolean).join(' ') || undefined}
            cx={50}
            cy={50}
            r={44}
            pathLength={360}
            strokeDasharray={`${teil} ${360 - teil}`}
            strokeDashoffset={-(i * (360 / n) + luecke / 2)}
            transform="rotate(-90 50 50)"
            style={frisch ? { animationDelay: `${450 + (i - (fertig - neu)) * 300}ms` } : undefined}
          />
        );
      })}
    </svg>
  );
}

/** The hero beside the current station; when the current station changed since the last look, it hops over. */
export function PfadHeld({ stunde, avatar }: { stunde?: string; avatar: Avatar }) {
  const [vorher] = useState(() => gesehen()?.aktuell);
  const kommt = vorher !== undefined && !!stunde && vorher !== stunde;
  useMerken(
    (g) => {
      g.aktuell = stunde;
    },
    [stunde],
  );
  return (
    <Kitzeln zuege={HELD_ZUEGE} className={`lq-pfad-held${kommt ? ' kommt' : ''}`}>
      {(zug, nr) => <AvatarBild key={nr} avatar={{ ...avatar, hintergrund: '' }} lebendig animation={zug ?? (kommt ? 'huepfen' : undefined)} />}
    </Kitzeln>
  );
}
