// A fight as a scene (24.12.2026): the child's hero against the region's guard (Meilenstein), the class's boss on the phone
// and at the projector. Right: the hero uses the tool he wears (angriff.ts) – he jumps at the boss and strikes, or something
// flies in the tool's colour – and the boss flinches at the very moment it hits. Wrong: the boss slams the ground and the
// hero is thrown back. On the projector the whole class fires: one thing flies for every right answer.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { GOLEM, RAETSELDRACHE, TINTENKRAKE, WAECHTER, type Figur, type Pose } from '../figuren';
import { FigurBild, ruhig } from '../figuren/Figur';
import { Einschlag, GESCHOSSE } from '../figuren/geschosse';
import { P } from '../figuren/stil';
import { WELTEN, type WeltId } from '../figuren/welten';
import type { Avatar } from '../teile';
import { ANGRIFFE, angriffVon, angriffZug, ANLAUF_MS, FLUG_MS, SCHLAG_MS, ZAUBER_MS, type Angriff } from './angriff';
import { RUHIG, spiele } from './feder';
import { nurAlsBild } from './heldVektor';
import { Laeufer } from './RundenSzene';
import { WeltSzene, type WeltGriff } from './WeltSzene';

export type Feind = { art: 'waechter'; welt: WeltId } | { art: 'boss'; boss: number };
/** Something that happens in the fight; a new `nr` starts it. `salve`: so many things fly at once (the class). */
export interface Schlag {
  nr: number | string;
  art: 'treffer' | 'angriff' | 'daneben' | 'jubel';
  salve?: number;
}

const BOSS: { figur: Figur; ruhe: string }[] = [
  { figur: GOLEM, ruhe: 'stampfen' },
  { figur: TINTENKRAKE, ruhe: 'schweben' },
  { figur: RAETSELDRACHE, ruhe: 'flattern' },
];
const bild = (f: Feind) => (f.art === 'boss' ? (BOSS[f.boss] ?? BOSS[0]) : { figur: WAECHTER[f.welt] ?? WAECHTER.wiese, ruhe: 'stampfen' });

const SLAM_MS = 720;

interface Schuss {
  id: number;
  g: Angriff;
  von: [number, number];
  nach: [number, number];
  warte: number;
  gross: number;
}

export interface KampfSzeneProps {
  welt: WeltId;
  feind: Feind;
  held?: Avatar;
  /** The boss's life: how much is left of how much. Shown from the hit on. */
  leben: number;
  von: number;
  schlag: Schlag | null;
  /** The class at the projector: the fox leads, the shots come from the lower left. */
  klasse?: boolean;
  blatt?: RefObject<HTMLElement | null>;
  davor?: ReactNode;
  className?: string;
  style?: CSSProperties;
  titel?: string;
}

export function KampfSzene({ welt, feind, held, leben, von, schlag, klasse = false, blatt, davor, className, style, titel }: KampfSzeneProps) {
  const w = WELTEN[welt] ?? WELTEN.wiese;
  const { figur, ruhe } = bild(feind);
  const breite = feind.art === 'boss' ? 188 : 148;
  const szene = useRef<WeltGriff>(null);
  const held1 = useRef<HTMLDivElement>(null);
  const feind1 = useRef<HTMLDivElement>(null);
  const [zug, setZug] = useState<{ bewegung?: string; nr: number }>({ nr: 0 });
  const [feindZug, setFeindZug] = useState<{ bewegung?: string; nr: number }>({ nr: 0 });
  /** The life as the scene shows it: it drops with the hit, not with the answer. */
  const [rest, setRest] = useState(leben);
  const [schuesse, setSchuesse] = useState<Schuss[]>([]);
  const [knall, setKnall] = useState<{ nr: number; farbe: string; x: number; y: number } | null>(null);
  const uhren = useRef<number[]>([]);
  const nach = (ms: number, f: () => void) => uhren.current.push(window.setTimeout(f, ms));
  useEffect(() => () => uhren.current.forEach((u) => window.clearTimeout(u)), []);
  const machen = (bewegung?: string) => setZug((v) => ({ bewegung, nr: v.bewegung === bewegung ? v.nr + 1 : v.nr }));
  const feindMacht = (bewegung?: string) => setFeindZug((v) => ({ bewegung, nr: v.nr + 1 }));
  const platz = useRef(230);
  const staub = (x: number, n: number, winkel: number, kraft = 90) => szene.current?.wirf({ art: 'staub', n, x, y: 0, winkel, faecher: 40, tempo: kraft, r: 8, farben: [w.wegLinie, w.weg], leben: 0.65, schwer: -30 });

  // They meet: the hero runs in, the boss drops from above and the ground shakes.
  useEffect(() => {
    if (ruhig()) return;
    if (!klasse) machen('rennen');
    spiele(held1.current, [{ transform: 'translateX(-240px)' }, { transform: 'none' }], RUHIG, { duration: 640, easing: 'cubic-bezier(0.3, 0.4, 0.5, 1)' });
    spiele(feind1.current, [{ transform: 'translateY(-420px) scale(0.94, 1.08)' }, { transform: 'translateY(0) scale(0.96, 1.05)', offset: 0.62 }, { transform: 'scale(1.1, 0.86)', offset: 0.74 }, { transform: 'scale(0.97, 1.04)', offset: 0.88 }, { transform: 'none' }], RUHIG, { duration: 760, delay: 420, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' });
    nach(610, () => machen(klasse ? undefined : 'ankommen'));
    nach(420 + 470, () => {
      szene.current?.stoss(7);
      staub(platz.current - 40, 8, 190);
      staub(platz.current + 40, 8, -10);
      if (!klasse) machen('staunen');
    });
    nach(2100, () => machen());
    // once per fight
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getroffen = (g: Angriff, neu: number, letzter: boolean) => {
    const [x, y] = [platz.current - breite * 0.16, -breite * 0.46];
    setKnall((v) => ({ nr: (v?.nr ?? 0) + 1, farbe: g.hell, x, y }));
    szene.current?.stoss(letzter && neu <= 0 ? 10 : 5);
    szene.current?.wirf(
      { art: 'splitter', n: 9, x, y, winkel: -110, faecher: 70, tempo: 330, r: 6, farben: [g.farbe, g.hell], farbe2: g.farbe, leben: 0.9, grund: 6 },
      { art: 'funke', n: 8, x, y, winkel: -90, faecher: 180, tempo: 240, r: 4, farben: [g.hell, P.weiss], leben: 0.5 },
    );
    if (!letzter) return;
    setRest(neu);
    if (neu <= 0) {
      feindMacht('treffer');
      spiele(feind1.current, [{ transform: 'none' }, { transform: 'translate(20px, -46px) rotate(9deg)', offset: 0.35 }, { transform: 'translate(8px, 0) scale(1.12, 0.84)', offset: 0.7 }, { transform: 'none' }], RUHIG, { duration: 700, easing: 'ease-in-out' });
      nach(480, () => {
        szene.current?.stoss(9);
        staub(platz.current - 50, 10, 195, 150);
        staub(platz.current + 50, 10, -15, 150);
      });
      nach(420, () => machen('jubeln'));
    } else {
      feindMacht('treffer');
      // Pushed back, held for a blink, and up again.
      spiele(feind1.current, [{ transform: 'translateX(18px) scale(0.92, 1.06)' }, { transform: 'translateX(20px) scale(0.94, 1.05)', offset: 0.22 }, { transform: 'none' }], RUHIG, { duration: 420, easing: 'ease-out' });
      nach(620, () => feindMacht());
    }
  };

  /** One strike or shot of the hero, or the volley of the class. */
  const angreifen = (neu: number, salve?: number) => {
    const g = angriffVon(held && !nurAlsBild(held) ? held.werkzeug : null);
    if (ruhig()) return setRest(neu);
    if (salve != null) {
      const arten = Object.values(ANGRIFFE).filter((a) => a.art !== 'schlag');
      const n = Math.min(14, Math.max(1, salve));
      machen('jubeln');
      setSchuesse(Array.from({ length: n }, (_, i) => ({ id: performance.now() + i, g: arten[(i * 5 + n) % arten.length], von: [-150 - (i % 4) * 34, -10 - ((i * 37) % 70)], nach: [platz.current - breite * 0.2 + ((i * 23) % 40) - 20, -breite * 0.42 + ((i * 31) % 60) - 30], warte: i * 85, gross: 1.2 })));
      Array.from({ length: n }, (_, i) => nach(i * 85 + FLUG_MS + 60, () => getroffen(arten[(i * 5 + n) % arten.length], neu, i === n - 1)));
      nach(n * 85 + 1700, () => machen());
      return;
    }
    if (g.art === 'schlag') {
      // Leaps to the boss, strikes, hops back.
      const hin = Math.max(20, platz.current - breite * 0.36 - 62);
      spiele(held1.current, [{ transform: 'none' }, { transform: `translate(${hin * 0.55}px, -34px)`, offset: 0.16 }, { transform: `translateX(${hin}px)`, offset: 0.3 }, { transform: `translateX(${hin}px)`, offset: 0.66 }, { transform: `translate(${hin * 0.45}px, -30px)`, offset: 0.83 }, { transform: 'none' }], RUHIG, { duration: 1220, easing: 'linear' });
      nach(ANLAUF_MS, () => machen('schlag'));
      nach(SCHLAG_MS, () => getroffen(g, neu, true));
      nach(1200, () => staub(0, 4, -90));
      nach(neu <= 0 ? 3400 : 1230, () => machen());
    } else {
      machen(angriffZug(g));
      nach(ZAUBER_MS - 20, () => setSchuesse([{ id: performance.now(), g, von: [44, -56], nach: [platz.current - breite * 0.16, -breite * 0.46], warte: 0, gross: 1 }]));
      nach(ZAUBER_MS + FLUG_MS, () => getroffen(g, neu, true));
      nach(neu <= 0 ? 3400 : 1150, () => machen());
    }
  };
  const erleiden = () => {
    if (ruhig()) return;
    feindMacht('angriff');
    nach(SLAM_MS, () => {
      szene.current?.stoss(8);
      staub(platz.current - breite * 0.3, 8, 185, 220);
      staub(platz.current * 0.5, 6, -120, 120);
      machen('getroffen');
      staub(6, 5, -120);
    });
    nach(1350, () => feindMacht());
    nach(SLAM_MS + 1000, () => machen());
  };

  const zuletzt = useRef(schlag?.nr);
  useEffect(() => {
    if (!schlag || schlag.nr === zuletzt.current) return;
    zuletzt.current = schlag.nr;
    uhren.current.forEach((u) => window.clearTimeout(u));
    uhren.current = [];
    if (schlag.art === 'treffer') angreifen(leben, schlag.salve);
    else if (schlag.art === 'angriff') erleiden();
    else {
      machen(schlag.art === 'jubel' ? 'huepfen' : 'stolpern');
      nach(1200, () => machen());
    }
    // Only a new blow starts something.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schlag?.nr]);
  // Life that changes without a blow (the first answer of the server, a page opened again).
  useEffect(() => {
    if (!uhren.current.length || leben > rest) setRest(leben);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leben]);

  const besiegt = rest <= 0;
  const wut = !besiegt && rest * 2 <= von;
  const lauern = figur.posen.lauern;
  const pose: Pose | string = besiegt ? 'besiegt' : wut ? { ...lauern, gesicht: 'wut' } : 'lauern';
  return (
    <WeltSzene
      ref={szene}
      welt={w.id}
      className={className}
      style={style}
      stand={klasse ? [0.3, 0.3] : [0.23, 0.36]}
      hoch={feind.art === 'boss' ? 238 : 212}
      blatt={blatt}
      ziel={(weit) => ({ x: Math.min(weit - 40, 330), y: -26, k: 0.62 })}
      davor={davor}
    >
      {(weit) => {
        platz.current = Math.max(96, Math.min(weit - breite * 0.47, 270));
        return (
          <>
            <div className="lqr-feind" ref={feind1} style={{ left: platz.current - breite / 2, width: breite }}>
              <FigurBild
                key={feindZug.nr}
                figur={figur}
                titel={titel}
                breite={breite}
                pose={pose}
                animation={feindZug.bewegung ?? (besiegt ? undefined : ruhe)}
                danach={besiegt ? undefined : ruhe}
              />
            </div>
            <div className="lqr-laeufer" ref={held1}>
              <Laeufer held={held} bewegung={zug.bewegung} nr={zug.nr} />
            </div>
            {schuesse.map((s) => (
              <SchussBild key={s.id} s={s} />
            ))}
            {knall && (
              <svg key={knall.nr} className="lqr-knall" viewBox="-50 -50 100 100" width={100} height={100} style={{ left: knall.x - 50, bottom: 46 - knall.y - 50 }} focusable="false">
                <Einschlag farbe={knall.farbe} />
              </svg>
            )}
          </>
        );
      }}
    </WeltSzene>
  );
}

/** Things that turn while they fly; the others look where they fly. */
const DREHT = new Set(['stern', 'stein', 'kugel', 'klecks', 'bumerang', 'mond', 'planet', 'note', 'licht']);

/** One thing in the air: on an arc from the hand to the boss, then gone. */
function SchussBild({ s }: { s: Schuss }) {
  const el = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const [x0, y0] = s.von;
    const [x1, y1] = s.nach;
    const bogen = Math.min(46, Math.hypot(x1 - x0, y1 - y0) * 0.16);
    const p = (t: number) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * bogen];
    const dreht = DREHT.has(s.g.geschoss);
    const bilder = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8;
      const [x, y] = p(t);
      const [u, v] = p(Math.min(1, t + 0.02));
      const [a, b] = p(Math.max(0, t - 0.02));
      const winkel = dreht ? t * 420 : (Math.atan2(v - b, u - a) * 180) / Math.PI;
      return { opacity: 1, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${winkel.toFixed(1)}deg) scale(${(s.gross * (0.7 + 0.5 * t)).toFixed(2)})` };
    });
    const an = spiele(el.current, bilder, RUHIG, { duration: FLUG_MS, delay: s.warte, easing: 'cubic-bezier(0.4, 0.1, 0.8, 0.7)', fill: 'none' });
    return () => an?.cancel();
  }, [s]);
  return (
    <svg ref={el} className="lqr-schuss" viewBox="-28 -28 56 56" width={56} height={56} focusable="false">
      {GESCHOSSE[s.g.geschoss](s.g.farbe, s.g.hell)}
    </svg>
  );
}
