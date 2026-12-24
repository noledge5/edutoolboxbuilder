// The trophy wall (24.12.2026): the badges a child has earned (rules.ts) hang as medals on a wooden rail over the furniture,
// in the own room and at visits. Drawn flat in the plane of each back wall; `oben` is how much the walls grow for it.
import type { ReactNode } from 'react';
import { ABZEICHEN, type Abzeichen } from '../rules';
import type { IsoStift } from './iso';
import { T, WAND_H } from './moebel';
import { flaeche, P } from './stil';
import { ABZEICHEN_SYMBOL } from './symbole';

/** Medals are larger in a larger room, whose picture is smaller on the screen. */
const gross = (n: number) => Math.min(1.6, n / 4);
/** Extra height of the walls of a room of n tiles, in its units. */
export const oben = (n: number) => 33 * gross(n);

/** Base, shade, light of bronze, silver and gold. */
const METALL = [
  [P.bronze, P.bronzeTief, P.bronzeHell],
  [P.metall, P.metallTief, P.metallHell],
  [P.gold, P.goldTief, P.goldHell],
] as const;
const BAND = [
  [P.gruen, P.gruenTief],
  [P.blau, P.blauTief],
  [P.rot, P.rotTief],
] as const;

/** One medal, hanging from (0, 0), about 17 wide and 25 high. Tier 0: only the hook and a pale round on the wall. */
export function MedailleBild({ id, stufe }: { id: Abzeichen['id']; stufe: number }) {
  const S = ABZEICHEN_SYMBOL[id];
  if (stufe < 1)
    return (
      <g>
        <circle cy={14.5} r={7.4} fill="none" stroke={P.schatten} strokeWidth={1.4} strokeDasharray="2.6 2.4" opacity={0.3} />
        <circle r={1.5} fill={P.lederTief} />
      </g>
    );
  const [f, t, h] = METALL[stufe - 1];
  const [b, bt] = BAND[stufe - 1];
  return (
    <g>
      <path d="M1.6 3 L3 25 A8.6 8.6 0 0 0 10 17 Z" fill={P.schatten} opacity={0.18} />
      <path d="M-4.2 -0.6 H4.2 L2.8 9 H-2.8 Z" {...flaeche(b, 1)} />
      <path d="M0.6 -1.1 H4.7 L3.2 9.4 H0.6 Z" fill={bt} />
      <circle cy={15.6} r={8.6} fill={t} />
      <circle cy={15} r={8.6} fill={f} />
      <path d="M-6.4 11.4 A7.4 7.4 0 0 1 -0.6 7.7" fill="none" stroke={h} strokeWidth={1.7} strokeLinecap="round" />
      <circle cy={15} r={6.3} fill={P.creme} />
      <g transform="translate(-4.6 10.4)">
        <S groesse={9.2} />
      </g>
      <circle r={1.5} fill={P.lederTief} />
    </g>
  );
}

/** The rail with its medals on both back walls. `alle`: also the empty hooks (the own room). `onTipp`: medals can be tapped. */
export function Trophaeenwand({ s, n, stufen, alle = false, gewaehlt, onTipp }: { s: IsoStift; n: number; stufen: Partial<Record<Abzeichen['id'], number>>; alle?: boolean; gewaehlt?: string | null; onTipp?: (id: Abzeichen['id']) => void }) {
  const L = n * T;
  const zeigen = ABZEICHEN.filter((a) => alle || (stufen[a.id] ?? 0) > 0);
  const k = gross(n);
  const jeWand = Math.max(1, Math.ceil(zeigen.length / 2));
  const abstand = Math.min(T * k, L / jeWand);
  const rand = (L - jeWand * abstand) / 2;
  const [ex, ey] = s.P3(0, 0, WAND_H + oben(n) - 6);
  const wand = (links: boolean): ReactNode => (
    // On the wall's own plane: x along the wall as one reads it, y down.
    <g transform={links ? `matrix(0.866 -0.5 0 1 ${ex - L * 0.866} ${ey + L * 0.5})` : `matrix(0.866 0.5 0 1 ${ex} ${ey})`}>
      <rect x={2} y={-1.6} width={L - 4} height={3.6} rx={1.2} fill={links ? P.lederTief : P.leder} />
      <rect x={2} y={-1.6} width={L - 4} height={1.2} rx={0.6} fill={links ? P.leder : P.holz} />
      {(links ? zeigen.slice(0, jeWand) : zeigen.slice(jeWand)).map((a, i) => {
        const tippen = onTipp && (() => onTipp(a.id));
        const stufe = stufen[a.id] ?? 0;
        return (
          <g key={a.id} transform={`translate(${rand + (i + 0.5) * abstand} 0.6) scale(${k})`}>
            {/* The whole medal swings on its hook when tapped. */}
            <g className={`lqd-medaille${gewaehlt === a.id ? ' an' : ''}`} onClick={tippen} data-abzeichen={a.id}>
              {onTipp && <rect x={-9} y={-3} width={18} height={28} fill="transparent" />}
              <MedailleBild id={a.id} stufe={stufe} />
            </g>
          </g>
        );
      })}
    </g>
  );
  if (!zeigen.length) return null;
  return (
    <g>
      {wand(true)}
      {wand(false)}
    </g>
  );
}
