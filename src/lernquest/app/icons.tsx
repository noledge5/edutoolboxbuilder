// The line icons of the app, drawn here so no icon set is needed (the coloured symbols: figuren/symbole.tsx).
import type { ReactNode } from 'react';

const svg = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
export const Pfeil = () => (
  <svg {...svg}>
    <path d="m15 5-7 7 7 7" />
  </svg>
);
export const ScanIcon = () => (
  <svg {...svg} width={22} height={22}>
    <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 12h8" />
  </svg>
);
export const LoeschIcon = () => (
  <svg {...svg} width={28} height={28} strokeWidth={2.2}>
    <path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7Z" />
    <path d="m12 9 6 6M18 9l-6 6" />
  </svg>
);
export const SchlossIcon = () => (
  <svg {...svg} width={28} height={28}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </svg>
);
export const SternIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path fill="currentColor" d="m12 2.5 2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6L2.5 9.3l6.6-.8Z" />
  </svg>
);
export const WiederholenIcon = () => (
  <svg {...svg} strokeWidth={2.2}>
    <path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5" />
  </svg>
);

/** A small picture per kind of daily task (what it counts). */
export function AufgabeIcon({ art }: { art: string }) {
  const p: Record<string, ReactNode> = {
    geschafft: <path d="M6 21V4m0 1h11l-2.5 4L17 13H6" />,
    fehlerfrei: (
      <>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="12" cy="12" r="0.8" />
      </>
    ),
    wdh: <path d="M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4" />,
    runden: <path d="M8 5v14l11-7Z" />,
    richtig: <path d="m4.5 12.5 5 5L20 7" />,
    sterne: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" />,
    neu: <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6Zm0 0v14m6-12v14" />,
  };
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {p[art] ?? p.richtig}
    </svg>
  );
}

const dick = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 3.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
export const HakenIcon = () => (
  <svg {...dick} width={34} height={34} strokeWidth={3.2}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
export const KreuzIcon = () => (
  <svg {...dick}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
