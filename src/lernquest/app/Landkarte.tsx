// One region of the map as a landscape (Stufe E, Teil 2; over the whole screen since 23.12.2026): its ground runs in a wave
// over the end of the region before, the region's landmark stands at the top, a winding path leads down through the
// waypoints, and the country goes on left and right as far as the screen is wide. The picture is one SVG (layout:
// src/lernquest/weg.ts); the waypoints are real buttons laid over it at the same spots, so they stay accessible.
import type { MouseEvent, ReactNode } from 'react';
import { memo, useLayoutEffect, useRef, useState } from 'react';
import { BossBurg } from '../figuren';
import { Wimpelkette, type WimpelFarbe } from '../figuren/fest';
import { fensterLicht } from '../figuren/nacht';
import { P } from '../figuren/stil';
import { weltVon, type WeltId } from '../figuren/welten';
import { RUHIG, spiele } from './feder';
import { ton } from './ton';
import { SCHRITT_RING, umland, WEG_BREITE, wegPlan, welle } from '../weg';

const BURG_MASS = 0.8;
/** The evening's veil: it multiplies, so grass stays green and snow turns blue. */
const SCHLEIER = { fill: P.abend, opacity: 0.9, style: { mixBlendMode: 'multiply' } } as const;
/** How far a region's ground reaches over the one before (px). */
const UEBERLAPPT = 44;

export interface Wegpunkt {
  key: string;
  inhalt: ReactNode;
  /** Extra class on the waypoint (e.g. its state). */
  klasse?: string;
}

export interface LandkarteProps {
  id: string;
  /** The region's number, which picks its world (figuren/welten.tsx; the Extra-Pakete regions have fixed ones). */
  nummer?: number;
  /** The region's sign above its landmark. */
  kopf: ReactNode;
  punkte: Wegpunkt[];
  /** The last waypoint is the Meilenstein. */
  mitBoss: boolean;
  /** The colours of a running class event, strung across the top (src/lernquest/event.ts). */
  wimpel?: readonly WimpelFarbe[];
  /** Stations wear a ring of rounds, so the waypoints stand further apart. */
  weit?: boolean;
  /** Width of the map on the screen in px. */
  raum?: number;
  /** The first region of the map: no wave, and `platzOben` px stay free above the sign for what floats over the map. */
  erste?: boolean;
  platzOben?: number;
  /** Least height in px (a map with one region still fills the screen). */
  mindestens?: number;
  /** From 17 to 7 o'clock, as in the village: the country lies in the dark, windows and stations glow. */
  abend?: boolean;
}

/** Pixels per map unit: a phone shows the path's strip from edge to edge, a wider screen more country. */
export const massstab = (raum: number) => Math.min(1.36, Math.max(0.84, raum / WEG_BREITE));

export function Landkarte({ id, nummer = 1, kopf, punkte, mitBoss, wimpel, weit = false, raum = WEG_BREITE, erste = true, platzOben = 0, mindestens = 0, abend = false }: LandkarteProps) {
  const schild = useRef<HTMLDivElement>(null);
  const [schildHoch, setSchildHoch] = useState(72);
  useLayoutEffect(() => {
    const el = schild.current;
    if (!el) return;
    const messen = () => setSchildHoch(el.offsetHeight || 72);
    messen();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const m = massstab(raum);
  const oben = Math.round((erste ? 16 : UEBERLAPPT + 20) + platzOben);
  const kopfraum = (oben + schildHoch + 8) / m;
  const weite = raum / m;
  const breitKarte = weite > 520;
  const welt = weltVon(id, nummer);
  // On a phone the path swings less, so no station lies under the buttons at the right edge (25.12.2026).
  const schwung = breitKarte ? 1.4 : 0.8;
  const plan = wegPlan(punkte.length, mitBoss, id, weit ? SCHRITT_RING : undefined, schwung);
  const links = (WEG_BREITE - weite) / 2;
  const unten = Math.max(plan.hoehe, mindestens / m - kopfraum);
  const hoch = (unten + kopfraum) * m;

  return (
    <div className={`lq-landkarte welt-${welt.id}${erste ? ' erste' : ''}`} style={{ height: hoch, marginTop: erste ? 0 : -UEBERLAPPT }}>
      <Bild id={id} nummer={nummer} n={punkte.length} mitBoss={mitBoss} weit={weit} schwung={schwung} links={links} weite={weite} kopfraum={kopfraum} unten={unten} erste={erste} wimpel={wimpel} abend={abend} />
      <Leben welt={welt.id} id={id} hoch={hoch} abend={abend} />
      <div className="lq-landkarte-spur" style={{ top: oben }}>
        <div ref={schild} className="lq-landkarte-kopf">
          {kopf}
        </div>
      </div>
      <ol className="lq-wegpunkte">
        {punkte.map((p, i) => {
          const q = plan.punkte[i];
          const seite = q.x > WEG_BREITE / 2 + 1 ? 'rechts' : q.x < WEG_BREITE / 2 - 1 ? 'links' : 'mitte';
          return (
            <li key={p.key} className={`lq-wegpunkt ${seite}${p.klasse ? ` ${p.klasse}` : ''}`} style={{ left: (q.x - links) * m, top: (q.y + kopfraum) * m }}>
              {p.inhalt}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The picture alone: drawn again only when its measures change, not with every tap on the page. */
const Bild = memo(function Bild({
  id,
  nummer,
  n,
  mitBoss,
  weit,
  schwung,
  links,
  weite,
  kopfraum,
  unten,
  erste,
  wimpel,
  abend,
}: {
  id: string;
  nummer: number;
  n: number;
  mitBoss: boolean;
  weit: boolean;
  schwung: number;
  links: number;
  weite: number;
  kopfraum: number;
  unten: number;
  erste: boolean;
  wimpel?: readonly WimpelFarbe[];
  abend: boolean;
}) {
  const welt = weltVon(id, nummer);
  const plan = wegPlan(n, mitBoss, id, weit ? SCHRITT_RING : undefined, schwung);
  const rechts = links + weite;
  const land = umland(id, { links, rechts, oben: -kopfraum, unten, wegEnde: plan.hoehe, fest: plan.deko });
  // Landmark and boss castle join the trees in one list, so whatever stands lower covers what is behind it.
  const stehend = [
    ...[...plan.deko, ...land.deko].map((d) => ({ y: d.y, key: `${d.art}${d.x},${d.y}`, el: <g transform={`translate(${d.x} ${d.y}) scale(${d.spiegeln ? -d.s : d.s} ${d.s})`}>{welt.deko[d.art]()}</g> })),
    { y: plan.burg.y, key: 'burg', el: <g transform={`translate(${plan.burg.x} ${plan.burg.y}) scale(${BURG_MASS})`}>{welt.wahrzeichen()}</g> },
    ...(plan.boss ? [{ y: plan.boss.y, key: 'boss', el: <g transform={`translate(${plan.boss.x} ${plan.boss.y}) scale(${BURG_MASS})`}>{BossBurg()}</g> }] : []),
  ].sort((a, b) => a.y - b.y);
  const kante = -kopfraum + 20;
  const rand = `${welle(links, rechts, kante)} V${unten + 20} H${links - 320} Z`;
  return (
    <svg className="lq-landkarte-bild" viewBox={`${links} ${-kopfraum} ${weite} ${unten + kopfraum}`} preserveAspectRatio="none" aria-hidden focusable="false" onClick={anstupsen}>
      {erste ? (
        <rect x={links} y={-kopfraum} width={weite} height={unten + kopfraum} fill={welt.boden} />
      ) : (
        <>
          <path d={rand} fill={welt.bodenTief} transform="translate(0 -6)" />
          <path d={rand} fill={welt.boden} />
        </>
      )}
      {/* A hill behind the landmark, soft patches in the ground (water at the beach). */}
      <ellipse cx={WEG_BREITE / 2} cy={plan.burg.y + 10} rx={170} ry={70} fill={welt.flecken} />
      {Array.from({ length: Math.floor(plan.hoehe / 160) }, (_, i) => (
        <ellipse key={i} cx={i % 2 ? 70 : WEG_BREITE - 70} cy={260 + i * 160} rx={90} ry={34} fill={welt.flecken} opacity={0.55} />
      ))}
      {land.flecken.map((f) => (
        <ellipse key={`${f.x},${f.y}`} cx={f.x} cy={f.y} rx={f.rx} ry={f.ry} fill={welt.flecken} opacity={0.55} />
      ))}
      {welt.punkte &&
        Array.from({ length: Math.floor((unten * weite) / 14400) }, (_, i) => (
          <circle key={`p${i}`} cx={links + ((i * 97 + 31) % weite)} cy={(i * 53 + 17) % unten} r={i % 3 ? 1.6 : 2.6} fill={welt.punkte} opacity={0.8} />
        ))}
      {plan.boss && <ellipse cx={plan.boss.x} cy={plan.boss.y + 2} rx={156} ry={74} fill={welt.bodenTief} opacity={0.6} />}
      {/* The path: its hard shade down right (no edge all round, 19.11.2026), the path, a dashed line. */}
      <path d={plan.pfad} fill="none" stroke={welt.wegRand} strokeWidth={24} strokeLinecap="round" transform="translate(2 4)" />
      <path d={plan.pfad} fill="none" stroke={welt.weg} strokeWidth={22} strokeLinecap="round" />
      <path d={plan.pfad} fill="none" stroke={welt.wegLinie} strokeWidth={4} strokeLinecap="round" strokeDasharray="2 12" />
      {stehend.map((s) => (
        <g key={s.key} data-ding={/baum|tanne|palme|busch|blume|kaktus/i.test(s.key) ? 'laub' : 'fest'}>
          {s.el}
        </g>
      ))}
      {abend && (
        <g pointerEvents="none">
          {erste ? <rect x={links} y={-kopfraum} width={weite} height={unten + kopfraum} {...SCHLEIER} /> : <path d={rand} {...SCHLEIER} transform="translate(0 -6)" />}
          {plan.punkte.map((q, i) => (
            <g key={i} fill={P.goldHell} opacity={0.16}>
              <circle cx={q.x} cy={q.y} r={66} />
              <circle cx={q.x} cy={q.y} r={48} />
            </g>
          ))}
          <g transform={`translate(${plan.burg.x} ${plan.burg.y}) scale(${BURG_MASS})`}>{fensterLicht(welt.wahrzeichen(), P.auge, P.goldHell)}</g>
          {plan.boss && <g transform={`translate(${plan.boss.x} ${plan.boss.y}) scale(${BURG_MASS})`}>{fensterLicht(BossBurg(), P.auge, P.goldHell)}</g>}
        </g>
      )}
      {wimpel && (
        <g transform={`translate(${links} ${-kopfraum})`}>
          <Wimpelkette breite={weite} y={-4} durchhang={34} tiefe={26} farben={wimpel} />
        </g>
      )}
    </svg>
  );
});

/** A tree, a stone, the castle: whatever is tapped on the map sways once. */
function anstupsen(e: MouseEvent<SVGSVGElement>) {
  const ding = (e.target as Element).closest('[data-ding]');
  if (!ding) return;
  spiele(ding, [{ transform: 'none' }, { transform: 'rotate(-5deg) scale(1.03, 0.97)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-2deg)' }, { transform: 'none' }], RUHIG, { duration: 560, easing: 'ease-out' });
  ton((ding as SVGElement).dataset.ding === 'laub' ? 'laub' : 'dumpf');
}

/** Worlds with butterflies by day. */
const FALTER: WeltId[] = ['wiese', 'wald', 'turm'];

/** What drifts and flutters over a region (24.12.2026): clouds with their shadow on the ground, butterflies by day and
 *  fireflies in the evening. Under the sign and the stations, never over them. */
const Leben = memo(function Leben({ welt, id, hoch, abend }: { welt: WeltId; id: string; hoch: number; abend: boolean }) {
  const zahl = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
  const n = Math.min(3, Math.max(1, Math.round(hoch / 420)));
  return (
    <div className={`lq-leben${abend ? ' abend' : ''}`} aria-hidden>
      {welt !== 'weltall' &&
        Array.from({ length: n }, (_, i) => (
          <svg key={i} className="lq-wolke" viewBox="0 0 150 130" width={150} height={130} style={{ top: `${((zahl * 7) % 20) + (i * 86) / n}%`, animationDuration: `${84 + ((zahl + i * 17) % 40)}s`, animationDelay: `${-((zahl * 13 + i * 41) % 84)}s` }} focusable="false">
            <path d={WOLKE} fill={P.nachtTief} opacity={0.14} transform="translate(26 74) scale(0.82 0.62)" />
            <path d={WOLKE} fill={P.weiss} />
          </svg>
        ))}
      {!abend &&
        FALTER.includes(welt) &&
        [0, 1].map((i) => (
          <span key={i} className="lq-falter" style={{ top: `${28 + ((zahl * 3 + i * 37) % 56)}%`, left: `${i ? 70 - (zahl % 9) : 16 + (zahl % 12)}%`, animationDelay: `${-((zahl + i * 5) % 13)}s` }}>
            <svg viewBox="-12 -9 24 18" width={24} height={18} focusable="false">
              <path d="M0 2 C-3 -9 -11 -9 -11 -3 C-11 1 -6 3 -2 3 C-6 4 -7 8 -4 8 C-1 8 0 5 0 2 Z M0 2 C3 -9 11 -9 11 -3 C11 1 6 3 2 3 C6 4 7 8 4 8 C1 8 0 5 0 2 Z" fill={i ? P.orangeHell : P.weiss} />
              <path d="M0 -3 V6" stroke={P.dunkel} strokeWidth={2} strokeLinecap="round" />
            </svg>
          </span>
        ))}
      {abend &&
        Array.from({ length: n * 4 }, (_, i) => (
          <i key={i} className="lq-gluehwurm" style={{ top: `${(zahl * 11 + i * 61) % 96}%`, left: `${4 + ((zahl * 5 + i * 43) % 92)}%`, animationDelay: `${-((zahl + i * 7) % 6)}s`, animationDuration: `${4.5 + (i % 4)}s` }} />
        ))}
    </div>
  );
});
const WOLKE = 'M20 52 C6 52 2 32 18 28 C18 10 42 4 52 16 C64 0 92 6 94 22 C112 16 130 28 124 42 C122 50 114 52 106 52 Z';
