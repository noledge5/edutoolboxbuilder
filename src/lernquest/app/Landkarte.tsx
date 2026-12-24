// One region of the map as a landscape (Stufe E, Teil 2; over the whole screen since 23.12.2026): its ground runs in a wave
// over the end of the region before, the region's landmark stands at the top, a winding path leads down through the
// waypoints, and the country goes on left and right as far as the screen is wide. The picture is one SVG (layout:
// src/lernquest/weg.ts); the waypoints are real buttons laid over it at the same spots, so they stay accessible.
import type { ReactNode } from 'react';
import { memo, useLayoutEffect, useRef, useState } from 'react';
import { BossBurg } from '../figuren';
import { Wimpelkette, type WimpelFarbe } from '../figuren/fest';
import { weltVon } from '../figuren/welten';
import { SCHRITT_RING, umland, WEG_BREITE, wegPlan, welle } from '../weg';

const BURG_MASS = 0.8;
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
}

/** Pixels per map unit: a phone shows the path's strip from edge to edge, a wider screen more country. */
export const massstab = (raum: number) => Math.min(1.36, Math.max(0.84, raum / WEG_BREITE));

export function Landkarte({ id, nummer = 1, kopf, punkte, mitBoss, wimpel, weit = false, raum = WEG_BREITE, erste = true, platzOben = 0, mindestens = 0 }: LandkarteProps) {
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
  const plan = wegPlan(punkte.length, mitBoss, id, weit ? SCHRITT_RING : undefined, breitKarte ? 1.4 : 1);
  const links = (WEG_BREITE - weite) / 2;
  const unten = Math.max(plan.hoehe, mindestens / m - kopfraum);
  const hoch = (unten + kopfraum) * m;

  return (
    <div className={`lq-landkarte welt-${welt.id}${erste ? ' erste' : ''}`} style={{ height: hoch, marginTop: erste ? 0 : -UEBERLAPPT }}>
      <Bild id={id} nummer={nummer} n={punkte.length} mitBoss={mitBoss} weit={weit} schwung={breitKarte ? 1.4 : 1} links={links} weite={weite} kopfraum={kopfraum} unten={unten} erste={erste} wimpel={wimpel} />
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
    <svg className="lq-landkarte-bild" viewBox={`${links} ${-kopfraum} ${weite} ${unten + kopfraum}`} preserveAspectRatio="none" aria-hidden focusable="false">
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
        <g key={s.key}>{s.el}</g>
      ))}
      {wimpel && (
        <g transform={`translate(${links} ${-kopfraum})`}>
          <Wimpelkette breite={weite} y={-4} durchhang={34} tiefe={26} farben={wimpel} />
        </g>
      )}
    </svg>
  );
});
