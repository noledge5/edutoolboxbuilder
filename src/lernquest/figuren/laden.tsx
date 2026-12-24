// The shop (24.12.2026): the fox sells from behind a counter with a striped cloth, the hero stands in front and tries things on
// (app/HeldBuehne.tsx). Drawn in the 240 × 240 of the backgrounds, the ground at the bottom; a phone cuts the upper 60.
import type { ReactNode } from 'react';
import { FigurBild } from './Figur';
import { FUCHS } from './fuchs';
import { flaeche, P } from './stil';

/** Where the hero's middle stands, in parts of the width. */
export const LADEN_HELD = 0.34;

const flasche = (x: number, f: string, t: string): ReactNode => (
  <g transform={`translate(${x} 0)`}>
    <path d="M-7 0 V-14 Q-7 -19 -3 -21 V-27 H3 V-21 Q7 -19 7 -14 V0 Z" {...flaeche(f, 2)} />
    <path d="M1 0 V-20 Q7 -19 7 -14 V0 Z" fill={t} />
    <rect x={-4} y={-31} width={8} height={5} rx={1.5} fill={P.holzTief} />
  </g>
);
const kugel = (x: number): ReactNode => (
  <g transform={`translate(${x} 0)`}>
    <path d="M-10 0 H10 L6 -6 H-6 Z" {...flaeche(P.holzTief, 2)} />
    <circle cy={-18} r={12} {...flaeche(P.lila, 2)} />
    <path d="M4 -29.3 A12 12 0 0 1 -6 -7.6 A14 14 0 0 0 4 -29.3 Z" fill={P.lilaTief} />
    <circle cx={-4} cy={-23} r={3} fill={P.lilaHell} />
  </g>
);
const hut = (x: number): ReactNode => (
  <g transform={`translate(${x} 0)`}>
    <path d="M-12 -4 V-18 Q0 -25 12 -18 V-4 Z" {...flaeche(P.gruen, 2)} />
    <path d="M4 -4 V-21 Q9 -20 12 -18 V-4 Z" fill={P.gruenTief} />
    <path d="M-12 -9 H12" stroke={P.gelb} strokeWidth={4} />
    <path d="M-19 -2 H19" stroke={P.gruen} strokeWidth={5} strokeLinecap="round" />
  </g>
);
const buecher = (x: number): ReactNode => (
  <g transform={`translate(${x} 0)`}>
    <rect x={-10} y={-25} width={8} height={25} rx={1.5} {...flaeche(P.rot, 2)} />
    <rect x={0} y={-29} width={9} height={29} rx={1.5} {...flaeche(P.blau, 2)} />
    <path d="M-10 -19 H-2 M0 -22 H9" stroke={P.goldHell} strokeWidth={3} />
  </g>
);

const Brett = ({ y, x, b, children }: { y: number; x: number; b: number; children: ReactNode }) => (
  <g>
    <path d={`M${x + 8} ${y + 4} v10 M${x + b - 8} ${y + 4} v10`} stroke={P.lederTief} strokeWidth={5} strokeLinecap="round" />
    <g transform={`translate(0 ${y})`}>{children}</g>
    <rect x={x} y={y} width={b} height={6} rx={2} {...flaeche(P.holzTief, 2)} />
    <rect x={x} y={y + 6} width={b} height={4} fill={P.schatten} opacity={0.14} />
  </g>
);

/** Two lanterns, warm all day. */
const Laterne = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0 -60 V-14" stroke={P.lederTief} strokeWidth={2.5} />
    <circle cy={2} r={24} fill={P.licht} opacity={0.22} />
    <path d="M-9 -8 H9 L7 12 H-7 Z" {...flaeche(P.licht, 2)} />
    <path d="M-11 -12 H11 L8 -7 H-8 Z M-8 11 H8 V15 H-8 Z" {...flaeche(P.lederTief, 2)} />
  </g>
);

const STREIFEN = 8;
/** The counter: board, striped cloth with a scalloped edge, a heap of coins. The fox stands behind it. */
function Theke() {
  const x0 = 124;
  const b = 16;
  return (
    <g>
      <rect x={x0} y={186} width={130} height={60} fill={P.holzTief} />
      <path d={`M${x0} 186 h16 V246 h-16 Z`} fill={P.leder} />
      {Array.from({ length: STREIFEN }, (_, i) => (
        <path key={i} d={`M${x0 + i * b} 182 h${b} v26 a${b / 2} ${b / 2} 0 0 1 ${-b} 0 Z`} fill={i % 2 ? P.creme : P.rot} />
      ))}
      <path d={`M${x0} 187 H254 V191 H${x0} Z`} fill={P.schatten} opacity={0.2} />
      <rect x={x0 - 6} y={178} width={140} height={9} rx={3} {...flaeche(P.holz, 2)} />
      <path d={`M${x0 - 5} 179.5 H254`} stroke={P.holzHell} strokeWidth={3} strokeLinecap="round" />
      <g transform="translate(146 178)">
        <ellipse cx={0} cy={-3} rx={10} ry={4} fill={P.goldTief} />
        <ellipse cx={0} cy={-5} rx={10} ry={4} fill={P.gold} />
        <ellipse cx={-1} cy={-9} rx={10} ry={4} fill={P.goldTief} />
        <ellipse cx={-1} cy={-11} rx={10} ry={4} fill={P.goldHell} />
      </g>
    </g>
  );
}

/** `zug`: a move of the fox (figuren/animationen.ts), `nr` starts it over. */
export function LadenBild({ zug, nr = 0, pose, zeit }: { zug?: string; nr?: number; pose?: string; zeit?: number }) {
  return (
    <g>
      <rect width={240} height={240} fill={P.putz} />
      <path d="M0 0 H240 V24 H0 Z" fill={P.balken} />
      <path d="M0 24 H240 V30 H0 Z" fill={P.schatten} opacity={0.16} />
      <path d="M112 24 h12 V200 h-12 Z" fill={P.balken} />
      <path d="M124 24 h6 V200 h-6 Z" fill={P.schatten} opacity={0.12} />
      <rect y={196} width={240} height={44} fill={P.holz} />
      <path d="M0 196 H240 V202 H0 Z" fill={P.balkenHell} />
      <path d="M0 218 H240 M58 202 V218 M96 218 V240 M22 218 V240" stroke={P.holzTief} strokeWidth={2} opacity={0.55} />
      <Laterne x={36} y={92} />
      <Brett y={96} x={138} b={96}>
        {flasche(150, P.tuerkis, P.tuerkisTief)}
        {flasche(166, P.rosa, P.rosaTief)}
        {buecher(190)}
        {kugel(218)}
      </Brett>
      <Brett y={52} x={138} b={96}>
        {hut(160)}
        {flasche(192, P.gelb, P.gelbTief)}
        {buecher(216)}
      </Brett>
      <Brett y={132} x={0} b={34}>
        {flasche(12, P.lila, P.lilaTief)}
      </Brett>
      {/* A round rug where the hero stands */}
      <ellipse cx={82} cy={226} rx={70} ry={12} fill={P.rotTief} />
      <ellipse cx={82} cy={225} rx={60} ry={9} fill={P.rot} />
      <g transform="translate(141 87) scale(0.56)">
        <FigurBild key={nr} figur={FUCHS} pose={pose ?? 'stehen'} animation={zug ?? 'atmen'} danach="atmen" breite={200} zeit={zeit} />
      </g>
      <Theke />
    </g>
  );
}
