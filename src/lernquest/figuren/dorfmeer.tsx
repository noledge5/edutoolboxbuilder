// The open sea around the village on the whole screen (24.12.2026): small islands, a lighthouse, sails, rocks and a whale
// (places in dorfplan.ts, `meer`). Flat vector like dorfdeko.tsx, light from the top left; moves with transform and opacity.
import type { ReactNode } from 'react';
import type { MeerArt } from '../dorfplan';
import { baum, boot, busch, stein } from './dorfdeko';
import type { Pt } from './iso';
import { P } from './stil';

const ei = (p: Pt, rx: number, ry: number, fill: string, dy = 0, rest: Record<string, unknown> = {}) => <ellipse cx={p[0]} cy={p[1] + dy} rx={rx} ry={ry} fill={fill} {...rest} />;

/** A flat piece of land in the water: shallow water, foam, a low cliff and the ground. */
function land(p: Pt, r: number, schnee: boolean, grund: string) {
  const h = r * 0.52;
  return (
    <g>
      {ei(p, r + 16, h + 11, schnee ? P.eis : P.wasserHell, 9, { opacity: 0.55 })}
      {ei(p, r + 9, h + 7, 'none', 9, { stroke: schnee ? P.eisHell : P.weiss, strokeWidth: 4, strokeDasharray: '14 11', strokeLinecap: 'round', opacity: 0.6 })}
      {ei(p, r, h, P.lederTief, 11)}
      {ei(p, r, h, P.leder, 6)}
      {ei(p, r, h, grund)}
    </g>
  );
}

function leuchtturm(p: Pt, schnee: boolean, nacht: boolean) {
  const [x, y] = p;
  // half width of the tower at the height t (0 foot … 1 top)
  const b = (t: number) => 13 - 5 * t;
  const H = 74;
  const ring = (a: number, c: number, farbe: string, tief: string, k: string) => {
    const [u, o] = [y - 4 - a * H, y - 4 - c * H];
    return (
      <g key={k}>
        <path d={`M${x - b(a)} ${u} L${x - b(c)} ${o} H${x + b(c)} L${x + b(a)} ${u} Q${x} ${u + 6} ${x - b(a)} ${u}Z`} fill={farbe} />
        <path d={`M${x + 2} ${u + 3} L${x + 2} ${o} H${x + b(c)} L${x + b(a)} ${u} Q${x + 7} ${u + 3} ${x + 2} ${u + 3}Z`} fill={tief} />
      </g>
    );
  };
  return (
    <g>
      {land(p, 40, schnee, schnee ? P.schnee : P.wiese)}
      {ei([x + 12, y], 24, 7, P.schatten, 0, { opacity: 0.2 })}
      {stein([x - 24, y + 8], 1.2)}
      {[0, 1, 2, 3].map((i) => ring(i / 4, (i + 1) / 4, i % 2 ? P.rot : P.wolkeHell, i % 2 ? P.rotTief : P.wolkeTief, `r${i}`))}
      <path d={`M${x - 4} ${y} v-11 a4 4 0 0 1 8 0 v11Z`} fill={P.leder} />
      <path d={`M${x - 11} ${y - 78} h22 l-2 5 h-18Z`} fill={P.dunkel} />
      <rect x={x - 6.5} y={y - 92} width={13} height={14} rx={2} fill={nacht ? P.gelb : P.eis} data-licht={nacht ? '' : undefined} />
      <rect x={x + 1} y={y - 92} width={5.5} height={14} rx={2} fill={nacht ? P.goldHell : P.eisTief} data-licht={nacht ? '' : undefined} />
      <path d={`M${x - 9} ${y - 91} Q${x} ${y - 107} ${x + 9} ${y - 91}Z`} fill={schnee ? P.schnee : P.rot} />
      {nacht && (
        <g className="lq-lichtpunkt" data-licht="">
          <path d={`M${x - 6} ${y - 86} L${x - 74} ${y - 100} V${y - 72}Z M${x + 6} ${y - 86} L${x + 74} ${y - 100} V${y - 72}Z`} fill={P.gelb} opacity={0.35} />
        </g>
      )}
    </g>
  );
}

function wal(p: Pt) {
  const [x, y] = p;
  return (
    <g className="lq-ente">
      {ei(p, 40, 8, P.wasserHell, 1, { opacity: 0.85 })}
      <path d={`M${x - 30} ${y} Q${x - 27} ${y - 24} ${x - 2} ${y - 24} Q${x + 18} ${y - 23} ${x + 25} ${y}Z`} fill={P.blau} />
      <path d={`M${x - 28} ${y} Q${x - 26} ${y - 9} ${x - 12} ${y - 7} Q${x - 2} ${y - 6} ${x + 2} ${y}Z`} fill={P.wolkeHell} />
      <path d={`M${x - 4} ${y - 24} Q${x + 18} ${y - 23} ${x + 25} ${y} H${x + 12} Q${x + 10} ${y - 17} ${x - 4} ${y - 24}Z`} fill={P.blauTief} />
      <circle cx={x - 19} cy={y - 12} r={1.9} fill={P.auge} />
      <path d={`M${x + 36} ${y} q-1 -10 -9 -14 q8 -1 11 4 q4 -6 11 -5 q-7 5 -7 15Z`} fill={P.blauTief} />
      <g className="lq-wasserspiel">
        <path d={`M${x - 8} ${y - 26} q-1 -11 -9 -11 M${x - 8} ${y - 26} q0 -14 1 -15 M${x - 8} ${y - 26} q1 -11 9 -11`} stroke={P.wasserHell} strokeWidth={3} strokeLinecap="round" fill="none" />
      </g>
    </g>
  );
}

export function meerBild(art: MeerArt, p: Pt, schnee: boolean, nacht: boolean): ReactNode {
  const [x, y] = p;
  if (art === 'segel') return <g transform={`translate(${x} ${y}) scale(1.35)`}>{boot([0, 0])}</g>;
  if (art === 'wal') return wal(p);
  if (art === 'leuchtturm') return leuchtturm(p, schnee, nacht);
  if (art === 'felsen')
    return (
      <g>
        {ei(p, 36, 12, schnee ? P.eis : P.wasserHell, 3, { opacity: 0.55 })}
        {stein([x - 10, y - 3], 2.2)}
        {stein([x + 13, y + 1], 1.7)}
        {stein([x - 24, y + 5], 1.1)}
      </g>
    );
  return (
    <g>
      {land(p, 46, schnee, schnee ? P.schnee : P.wiese)}
      {!schnee && ei([x - 10, y + 4], 20, 8, P.wieseHell)}
      {baum([x - 16, y - 3], 1.05, schnee)}
      {baum([x + 10, y - 9], 0.85, schnee)}
      {busch([x + 24, y + 5], 0.9, schnee)}
      {stein([x - 1, y + 13], 0.9)}
    </g>
  );
}
