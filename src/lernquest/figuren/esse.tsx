// Inside the smithy (24.12.2026): the forge burns in the middle of the back wall, the anvil stands before it, so what lies on
// it shows against the dark. Layers for a stage of 360 × 270 (app/Buehne.tsx, app/Schmiede.tsx), drawn far beyond that frame.
import type { ReactNode } from 'react';
import { amboss } from './dorfneu';
import { flaeche, P } from './stil';

export const ESSE = { b: 360, h: 270, boden: 206, mitte: 182, /** Top of the anvil. */ platte: 178 } as const;
const { boden: BODEN, mitte: MITTE, platte: PLATTE } = ESSE;
const X0 = -520;
const B = 1400;
const bogen = (w: number, oben: number, unten: number) => `M${MITTE - w / 2} ${unten} V${oben + w / 2} A${w / 2} ${w / 2} 0 0 1 ${MITTE + w / 2} ${oben + w / 2} V${unten} Z`;

// — What hangs on the wall (origin: the nail) —
const zange = (
  <g>
    <path d="M-3 4 C-12 22 -9 32 -1 38 L-7 62 M3 4 C12 22 9 32 1 38 L7 62" fill="none" stroke={P.metallTief} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    <circle cy={38} r={4} fill={P.metall} />
  </g>
);
const hufeisen = <path d="M-10 26 C-18 4 -8 -2 0 -2 C8 -2 18 4 10 26" fill="none" stroke={P.metall} strokeWidth={7} strokeLinecap="round" />;
const hammer = (
  <g>
    <path d="M0 0 V52" stroke={P.holz} strokeWidth={7} strokeLinecap="round" />
    <rect x={-15} y={44} width={30} height={16} rx={3} {...flaeche(P.metallTief, 2)} />
    <rect x={-15} y={44} width={12} height={16} rx={2} fill={P.metall} />
  </g>
);
const kelle = (
  <g>
    <path d="M0 0 V44" stroke={P.metallTief} strokeWidth={5} strokeLinecap="round" />
    <path d="M-12 44 H12 A12 12 0 0 1 -12 44 Z" {...flaeche(P.metallTief, 2)} />
  </g>
);

function Stange({ x, dinge }: { x: number; dinge: ReactNode[] }) {
  return (
    <g>
      <rect x={x - 46} y={70} width={92} height={7} rx={3} {...flaeche(P.leder, 2)} />
      {dinge.map((d, i) => (
        <g key={i} transform={`translate(${x - 32 + i * 32} 80)`}>
          {d}
        </g>
      ))}
    </g>
  );
}

/** The wall, the arch of the forge and its dark inside. */
export function EsseWand() {
  const steine: [number, number, number][] = [];
  for (let i = 0; i < 90; i++) steine.push([X0 + ((i * 397) % B), -290 + ((i * 53) % 23) * 21, 32 + ((i * 7) % 4) * 8]);
  return (
    <g>
      <rect x={X0} y={-400} width={B} height={BODEN + 404} fill={P.dunkel} />
      {steine.map(([x, y, b], i) => (
        <rect key={i} x={x} y={y} width={b} height={15} rx={5} fill={i % 3 ? P.dunkelHell : P.dunkelTief} opacity={i % 3 ? 0.32 : 0.3} />
      ))}
      {/* The chimney over the arch narrows up into the dark */}
      <path d={`M${MITTE - 78} 74 L${MITTE - 54} 10 V-400 H${MITTE + 54} V10 L${MITTE + 78} 74 Z`} fill={P.dunkelHell} />
      <path d={`M${MITTE + 20} 74 V-400 H${MITTE + 54} V10 L${MITTE + 78} 74 Z`} fill={P.kammer} />
      <Stange x={34} dinge={[zange, hammer, hufeisen]} />
      <Stange x={330} dinge={[kelle, hufeisen, zange]} />
      <path d={bogen(196, 40, BODEN + 2)} fill={P.grauTief} />
      <path d={bogen(178, 49, BODEN + 24)} fill="none" stroke={P.grau} strokeWidth={15} strokeDasharray="27 3.4" />
      <path d={bogen(160, 58, BODEN + 2)} fill={P.dunkelTief} />
      {/* The glow on the back of the forge: flat discs */}
      <g className="lqs-glut" style={{ transformOrigin: `${MITTE}px ${BODEN}px` }}>
        <path d={bogen(142, 84, BODEN)} fill={P.lavaTief} opacity={0.34} />
        <path d={bogen(108, 112, BODEN)} fill={P.lava} opacity={0.3} />
      </g>
    </g>
  );
}

const flamme = (x: number, k: number, i: number) => (
  <g key={i} transform={`translate(${x} ${BODEN - 4}) scale(${k})`}>
    <g className="lqb-flamme" style={{ animationDelay: `${-i * 0.37}s`, animationDuration: `${0.8 + (i % 3) * 0.16}s` }}>
      <path d="M0 0 C-22 -2 -24 -22 -12 -36 C-10 -28 -6 -26 -4 -30 C-6 -46 2 -56 10 -64 C10 -50 24 -40 20 -18 C18 -6 12 0 0 0 Z" fill={P.lava} />
      <path d="M1 0 C-12 -2 -13 -14 -5 -24 C-3 -18 0 -19 1 -23 C1 -32 6 -38 10 -42 C9 -32 16 -24 13 -10 C11 -3 7 0 1 0 Z" fill={P.lavaHell} />
      <path d="M3 0 C-3 -2 -3 -9 2 -15 C5 -10 9 -9 8 -4 C7 -1 6 0 3 0 Z" fill={P.gelbHell} />
    </g>
  </g>
);

/** The fire: burns left and right of the anvil. */
export function EsseFeuer() {
  return (
    <g className="lqs-feuer" style={{ transformOrigin: `${MITTE}px ${BODEN}px` }}>
      {[[-60, 0.95], [-34, 1.3], [0, 1.1], [36, 1.36], [62, 0.9]].map(([x, k], i) => flamme(MITTE + x, k, i))}
      <path d={`M${MITTE - 84} ${BODEN + 6} Q${MITTE - 70} ${BODEN - 14} ${MITTE - 44} ${BODEN - 8} Q${MITTE - 20} ${BODEN - 18} ${MITTE} ${BODEN - 9} Q${MITTE + 24} ${BODEN - 18} ${MITTE + 46} ${BODEN - 8} Q${MITTE + 72} ${BODEN - 14} ${MITTE + 84} ${BODEN + 6} Z`} fill={P.dunkelTief} />
      {[-58, -26, 8, 40, 66].map((x, i) => (
        <ellipse key={i} cx={MITTE + x} cy={BODEN - 4 - (i % 2) * 2} rx={8} ry={4} fill={i % 2 ? P.lava : P.lavaHell} />
      ))}
    </g>
  );
}

/** Floor, hearth stone, the bucket of water. */
export function EsseBoden() {
  return (
    <g>
      <rect x={X0} y={BODEN} width={B} height={400} fill={P.lederTief} />
      <rect x={X0} y={BODEN} width={B} height={5} fill={P.leder} />
      <path d={`M${X0} ${BODEN + 34} H${X0 + B} M${X0} ${BODEN + 74} H${X0 + B} M-60 ${BODEN + 5} V${BODEN + 34} M96 ${BODEN + 34} V${BODEN + 74} M280 ${BODEN + 5} V${BODEN + 34} M330 ${BODEN + 34} V${BODEN + 74} M10 ${BODEN + 74} V400 M440 ${BODEN + 5} V${BODEN + 34}`} stroke={P.dunkelTief} strokeWidth={2.5} opacity={0.5} />
      <rect x={MITTE - 104} y={BODEN - 8} width={208} height={15} rx={4} {...flaeche(P.grau, 2)} />
      <rect x={MITTE - 104} y={BODEN + 1} width={208} height={7} rx={3} fill={P.grauTief} />
      {/* What the fire throws on the floor */}
      <ellipse cx={MITTE} cy={BODEN + 38} rx={128} ry={22} fill={P.lava} opacity={0.16} />
      <ellipse cx={MITTE} cy={252} rx={52} ry={9} fill={P.dunkelTief} opacity={0.6} />
    </g>
  );
}

export const EsseAmboss = () => amboss([MITTE, 252], (252 - PLATTE) / 25);

/** The glowing lump the two things become, and how far it is on (0 … 3 strokes). */
export function Glutklumpen({ schlaege }: { schlaege: number }) {
  const hell = [P.lavaTief, P.lava, P.lavaHell, P.gelbHell];
  const n = Math.min(3, Math.max(0, schlaege));
  return (
    <svg viewBox="-50 -60 100 62" aria-hidden focusable="false">
      <path d="M-40 0 C-48 -16 -36 -34 -22 -34 C-16 -50 10 -52 18 -38 C34 -38 46 -18 38 0 Z" {...flaeche(hell[n])} />
      <path d="M6 0 C22 -10 20 -28 18 -38 C34 -38 46 -18 38 0 Z" fill={hell[Math.max(0, n - 1)]} opacity={0.7} />
      <path d="M-28 -20 Q-24 -28 -14 -30" stroke={P.gelbHell} strokeWidth={5} strokeLinecap="round" fill="none" />
    </svg>
  );
}
