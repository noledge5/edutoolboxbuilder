// What flies from the hero to a boss (24.12.2026): one small drawing for every kind in app/angriff.ts, in the colour of the
// tool. Drawn around (0, 0), flying to the right, about 26 units large; the flight itself is the page's (KampfSzene.tsx).
import type { ReactNode } from 'react';
import type { Geschoss } from '../app/angriff';
import { flaeche, P } from './stil';

type Bild = (farbe: string, hell: string) => ReactNode;
const stern = (r: number, r2 = r * 0.46) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const [w, l] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r2 : r];
    return `${(Math.cos(w) * l).toFixed(1)} ${(Math.sin(w) * l).toFixed(1)}`;
  }).join(' L')} Z`;
const Stern: Bild = (f, h) => (
  <>
    <path d={stern(13)} {...flaeche(f, 2)} />
    <path d="M-6 -3.5 L-3 -4 L0 -10" fill="none" stroke={h} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const GESCHOSSE: Record<Geschoss, Bild> = {
  stern: Stern,
  licht: (f, h) => (
    <>
      <circle r={13} fill={h} opacity={0.6} />
      <circle r={8.5} fill={f} />
      <circle cx={-2} cy={-2} r={4} fill={h} />
    </>
  ),
  pfeil: (f, h) => (
    <>
      <path d="M-22 0 H10" stroke={f} strokeWidth={4} strokeLinecap="round" />
      <path d="M8 -6 L21 0 L8 6 Z" {...flaeche(P.metall, 1.5)} />
      <path d="M8 0 L21 0 L8 6 Z" fill={P.metallTief} />
      <path d="M-24 -6 L-14 0 L-24 6 L-19 0 Z" {...flaeche(h, 2)} />
    </>
  ),
  flamme: (f, h) => (
    <>
      <path d="M14 0 C10 11 -6 11 -11 5 C-14 9 -20 8 -24 4 C-18 3 -18 0 -15 -2 C-19 -4 -20 -8 -18 -11 C-11 -7 -9 -12 -1 -11 C8 -10 14 -7 14 0 Z" fill={f} />
      <path d="M9 0.5 C7 6 -2 6 -5 2 C-7 4 -10 3 -12 1 C-7 0 -6 -5 0 -5.5 C5 -5.5 9 -4 9 0.5 Z" fill={h} />
    </>
  ),
  eis: (f, h) => (
    <>
      <path d="M20 0 L4 -9 L-14 -5 L-18 0 L-14 5 L4 9 Z" fill={f} />
      <path d="M20 0 L4 -9 L-14 -5 L-18 0 Z" fill={h} />
      <path d="M-20 -9 L-14 -7 L-20 -4 Z M-22 7 L-16 6 L-20 11 Z" fill={h} />
    </>
  ),
  blitz: (f, h) => (
    <>
      <path d="M20 -2 L2 -11 L4 -3 L-20 -5 L-3 3 L-6 11 L20 2 L8 1 Z" {...flaeche(f, 1.5)} />
      <path d="M4 -7 L5 -1 L-10 -3 L0 1 Z" fill={h} />
    </>
  ),
  note: (f, h) => (
    <>
      <path d="M-5 9 V-11 L11 -14 V5" fill="none" stroke={f} strokeWidth={3.6} strokeLinejoin="round" />
      <ellipse cx={-9} cy={9} rx={5.5} ry={4.4} fill={f} />
      <ellipse cx={7} cy={5.5} rx={5.5} ry={4.4} fill={f} />
      <circle cx={-10.5} cy={7.6} r={1.8} fill={h} />
    </>
  ),
  stein: (f, h) => (
    <>
      <path d="M-11 3 L-7 -8 L4 -10 L12 -2 L9 8 L-4 10 Z" {...flaeche(f, 2)} />
      <path d="M-11 3 L-7 -8 L4 -10 L0 -2 Z" fill={h} />
    </>
  ),
  blatt: (f, h) => (
    <>
      <path d="M-16 5 C-10 -9 4 -12 17 -5 C10 8 -4 12 -16 5 Z" fill={f} />
      <path d="M-16 5 C-10 -9 4 -12 17 -5 C6 -4 -6 -1 -16 5 Z" fill={h} />
    </>
  ),
  klecks: (f, h) => (
    <>
      <path d="M-20 3 C-14 1 -13 -3 -9 -7 C-3 -13 9 -11 12 -3 C15 5 7 11 0 10 C-6 9 -9 4 -13 5 C-15 6 -17 8 -20 3 Z" fill={f} />
      <circle cx={0} cy={-4} r={3.4} fill={h} />
      <circle cx={-22} cy={9} r={2.6} fill={f} />
    </>
  ),
  bumerang: (f, h) => (
    <>
      <path d="M-12 10 L2 -9 L14 8" fill="none" stroke={f} strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-11 7 L1 -9" stroke={h} strokeWidth={2.6} strokeLinecap="round" />
    </>
  ),
  mond: (f, h) => (
    <>
      <path d="M6 -14 A14 14 0 1 0 6 14 A11 11 0 1 1 6 -14 Z" transform="rotate(180)" fill={f} />
      <path d="M-5 -12.5 A14 14 0 0 1 8 0 A17 17 0 0 0 -5 -12.5 Z" fill={h} />
    </>
  ),
  planet: (f, h) => (
    <>
      <circle r={9.5} fill={f} />
      <path d="M-9 -3 A9.5 9.5 0 0 1 5 -8 A13 13 0 0 0 -9 -3 Z" fill={h} />
      <path d="M-9 1 C-20 5 -14 8 0 5 C14 2 20 -4 9 -3" fill="none" stroke={P.goldHell} strokeWidth={3.2} strokeLinecap="round" />
    </>
  ),
  kugel: (f, h) => (
    <>
      <circle r={9.5} fill={f} />
      <circle cx={-3} cy={-3.4} r={3.4} fill={h} />
    </>
  ),
  tropfen: (f, h) => (
    <>
      <path d="M14 0 A9 9 0 0 1 -2 6.5 C-8 4 -14 2 -20 0 C-14 -2 -8 -4 -2 -6.5 A9 9 0 0 1 14 0 Z" fill={f} />
      <ellipse cx={5} cy={-3} rx={4} ry={2.4} fill={h} />
    </>
  ),
};

/** The burst where something hits: a jagged star that is there for a blink. */
export function Einschlag({ farbe = P.goldHell }: { farbe?: string }) {
  const zacken = (r: number, r2: number, n = 9) =>
    `M${Array.from({ length: n * 2 }, (_, i) => {
      const w = (i * Math.PI) / n + 0.2;
      const l = i % 2 ? r2 : r * (i % 4 ? 0.8 : 1);
      return `${(Math.cos(w) * l).toFixed(1)} ${(Math.sin(w) * l).toFixed(1)}`;
    }).join(' L')} Z`;
  return (
    <>
      <path d={zacken(46, 22)} fill={farbe} />
      <path d={zacken(28, 14)} fill={P.weiss} />
    </>
  );
}
