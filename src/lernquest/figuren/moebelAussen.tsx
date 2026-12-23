// The pieces a child can put outside the own house (moebel.ts, platz 'aussen'; Dorf 2.0, 23.12.2026). Drawn with the
// village kit around the foot point (x, y) on the plot, about 12 units wide. Rules: docs/design/prinzipien.md, skill grafik.
import type { ReactNode } from "react";
import { BRUCH, HOLZ, type Flaechen, type IsoStift, type Pt } from "./iso";
import { P } from "./stil";

const kreis = (p: Pt, r: number, fill: string, rest: Record<string, unknown> = {}) => <circle cx={p[0]} cy={p[1]} r={r} fill={fill} {...rest} />;
const pfad = (d: string, fill: string, rest: Record<string, unknown> = {}) => <path d={d} fill={fill} {...rest} />;
const strich = (d: string, farbe: string, w: number) => <path d={d} fill="none" stroke={farbe} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const schatten = (p: Pt, rx: number) => <ellipse cx={p[0] + 2} cy={p[1]} rx={rx} ry={rx * 0.42} fill={P.schatten} opacity={0.18} />;
const TON: Flaechen = { top: P.lederTief, links: P.ziegelHell, rechts: P.ziegelTief };

export const AUSSEN_BILD: Record<string, (s: IsoStift, x: number, y: number) => ReactNode> = {
  "m-vogelhaus": (s, x, y) => {
    const p = s.P3(x, y);
    return (
      <g>
        {schatten(p, 6)}
        {strich(`M${p[0]} ${p[1]} v-16`, P.balken, 3)}
        {s.box(x - 3.5, y - 3.5, 15, 7, 7, 9, { top: P.holzHell, links: P.holzHell, rechts: P.holzTief })}
        {kreis(s.P3(x, y + 3.5, 20), 2, P.dunkel)}
        {s.satteldach(x - 3.5, y - 3.5, 24, 7, 7, 5, { vorn: P.rot, seite: P.rotTief, kante: P.ziegelKante, licht: P.ziegelHell }, 1.6, false, P.holzTief)}
        <g className="lq-huhn">
          {pfad(`M${p[0] - 11} ${p[1] - 17} q3 -5 7 -1 l3 1.5 l-3 1.5 q-3 3 -7 -2Z`, P.blau)}
          {kreis([p[0] - 6, p[1] - 18.4], 0.8, P.auge)}
        </g>
      </g>
    );
  },
  "m-blumenkuebel": (s, x, y) => {
    const p = s.P3(x, y, 7);
    return (
      <g>
        {s.rundSchlag(x, y, 4, 7, 5)}
        {s.walze(x, y, 0, 3.8, 7, TON, 5)}
        {[[-5, -4], [0, -8], [5, -4], [-2, -3], [3, -1]].map(([dx, dy], i) => (
          <g key={i}>
            {strich(`M${p[0]} ${p[1]} L${p[0] + dx} ${p[1] + dy}`, P.gruen, 1.8)}
            {kreis([p[0] + dx, p[1] + dy], 3, s.wetter.schnee ? P.schnee : [P.rosa, P.gelb, P.lila, P.rot, P.wolkeHell][i])}
            {kreis([p[0] + dx, p[1] + dy], 1.1, P.goldTief)}
          </g>
        ))}
      </g>
    );
  },
  "m-holzstapel": (s, x, y) => (
    <g>
      {s.schlag(x - 6, y - 4, 12, 8, 8)}
      {[[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1], [1, 2]].map(([i, h], k) => {
        const z = 2.3 + h * 4;
        const a = s.P3(x - 5 + i * 4.6, y + 4, z);
        const b = s.P3(x - 5 + i * 4.6, y - 4, z);
        return (
          <g key={k}>
            {strich(`M${b[0]} ${b[1]} L${a[0]} ${a[1]}`, k % 2 ? P.leder : P.lederHell, 5)}
            {kreis(a, 2.5, P.holzHell)}
            {kreis(a, 1.1, P.holz)}
          </g>
        );
      })}
    </g>
  ),
  "m-schubkarre": (s, x, y) => {
    const p = s.P3(x, y);
    return (
      <g>
        {schatten(p, 11)}
        {strich(`M${p[0] + 3} ${p[1] - 5} L${p[0] + 15} ${p[1] - 12}`, P.balken, 2.4)}
        {strich(`M${p[0] + 5} ${p[1] - 6} V${p[1]}`, P.balken, 2.4)}
        {pfad(`M${p[0] - 10} ${p[1] - 13} L${p[0] + 9} ${p[1] - 13} L${p[0] + 5} ${p[1] - 4} L${p[0] - 6} ${p[1] - 4}Z`, P.gruen)}
        {pfad(`M${p[0] + 1} ${p[1] - 13} H${p[0] + 9} L${p[0] + 5} ${p[1] - 4} H${p[0] + 1}Z`, P.gruenTief)}
        {[-7, -2, 3].map((d, i) => (
          <g key={i}>{kreis([p[0] + d, p[1] - 14.5 - (i % 2) * 2], 3.6, [P.orange, P.gruenHell, P.rot][i])}</g>
        ))}
        {strich(`M${p[0] - 10} ${p[1] - 13} H${p[0] + 9}`, P.gruenHell, 1.8)}
        {kreis([p[0] - 8, p[1] - 3], 4, P.dunkel)}
        {kreis([p[0] - 8, p[1] - 3], 1.6, P.metall)}
      </g>
    );
  },
  "m-vogelscheuche": (s, x, y) => {
    const p = s.P3(x, y);
    return (
      <g>
        {schatten(p, 7)}
        {strich(`M${p[0]} ${p[1]} v-20`, P.balken, 3)}
        {strich(`M${p[0] - 12} ${p[1] - 19} H${p[0] + 12}`, P.goldTief, 3)}
        {pfad(`M${p[0] - 9} ${p[1] - 21} H${p[0] + 9} V${p[1] - 16} H${p[0] + 5} L${p[0] + 6} ${p[1] - 6} H${p[0] - 6} L${p[0] - 5} ${p[1] - 16} H${p[0] - 9}Z`, P.blau)}
        {pfad(`M${p[0] + 1} ${p[1] - 21} H${p[0] + 9} V${p[1] - 16} H${p[0] + 5} L${p[0] + 6} ${p[1] - 6} H${p[0] + 1}Z`, P.blauTief)}
        {pfad(`M${p[0] - 5} ${p[1] - 14} h4 v4 h-4Z`, P.gold)}
        {kreis([p[0], p[1] - 26], 5.4, P.sand)}
        {kreis([p[0] - 2, p[1] - 27], 0.9, P.auge)}
        {kreis([p[0] + 2, p[1] - 27], 0.9, P.auge)}
        {strich(`M${p[0] - 2} ${p[1] - 23.6} q2 1.6 4 0`, P.leder, 1.1)}
        {pfad(`M${p[0] - 9} ${p[1] - 29} H${p[0] + 9} L${p[0] + 4} ${p[1] - 31} L${p[0] + 1} ${p[1] - 38} L${p[0] - 5} ${p[1] - 31}Z`, P.holzTief)}
      </g>
    );
  },
  "m-schaukel": (s, x, y) => {
    const a = s.P3(x - 7, y, 26);
    const b = s.P3(x + 7, y, 26);
    const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return (
      <g>
        {s.schlag(x - 7, y - 3, 14, 6, 6)}
        {[-1, 1].map((k) => {
          const o = k < 0 ? a : b;
          return (
            <g key={k}>
              {s.linie(o, s.P3(x + 7 * k, y - 6), P.rotTief, 2.8)}
              {s.linie(o, s.P3(x + 7 * k, y + 6), P.rot, 2.8)}
            </g>
          );
        })}
        {s.linie(a, b, P.rot, 3.2)}
        <g className="lq-schaukelt" style={{ transformOrigin: `${m[0]}px ${m[1]}px` }}>
          {strich(`M${m[0] - 4} ${m[1] - 2} v18 M${m[0] + 4} ${m[1] + 2} v18`, P.sandTief, 1.3)}
          {s.linie([m[0] - 5, m[1] + 15.6], [m[0] + 5, m[1] + 20.4], P.holzHell, 3.6)}
        </g>
      </g>
    );
  },
  "m-bienenkorb": (s, x, y) => {
    const p = s.P3(x, y, 3);
    return (
      <g>
        {s.rundSchlag(x, y, 5, 14, 2)}
        {s.box(x - 5, y - 5, 0, 10, 10, 3, HOLZ)}
        {pfad(`M${p[0] - 8} ${p[1]} q-1 -17 8 -18 q9 1 8 18 q-8 5 -16 0Z`, P.gold)}
        {pfad(`M${p[0] + 2} ${p[1] - 17.6} q7 2 6 17.6 q-3 2 -6 2.4 q3 -10 0 -20Z`, P.goldTief)}
        {[-5, -10, -14].map((dy, i) => (
          <g key={i}>{strich(`M${p[0] - 7.6 + i * 1.2} ${p[1] + dy} q7 4 ${15 - i * 2.4} 0`, P.goldTief, 1.4)}</g>
        ))}
        {kreis([p[0] - 1, p[1] - 0.4], 2.6, P.dunkel)}
        <g className="lq-schmetterling">
          {[[-12, -14], [9, -22]].map(([dx, dy], i) => (
            <g key={i}>
              <ellipse cx={p[0] + dx} cy={p[1] + dy - 2} rx={1.8} ry={1.3} fill={P.wolkeHell} />
              <ellipse cx={p[0] + dx} cy={p[1] + dy} rx={2.3} ry={1.6} fill={P.gelb} />
              <rect x={p[0] + dx - 0.5} y={p[1] + dy - 1.5} width={1.1} height={3} fill={P.auge} />
            </g>
          ))}
        </g>
      </g>
    );
  },
  "m-springbrunnen": (s, x, y) => {
    const o = s.P3(x, y, 17);
    const eis = s.wetter.schnee;
    return (
      <g>
        {s.rundSchlag(x, y, 8, 5)}
        {s.walze(x, y, 0, 8, 5, BRUCH)}
        <ellipse cx={s.P3(x, y, 5)[0]} cy={s.P3(x, y, 5)[1]} rx={8} ry={4.6} fill={eis ? P.eis : P.wasser} />
        {s.walze(x, y, 5, 1.6, 8, BRUCH)}
        {s.walze(x, y, 13, 2, 3, BRUCH, 4)}
        <ellipse cx={o[0]} cy={o[1] + 1} rx={4} ry={2.2} fill={eis ? P.eis : P.wasserHell} />
        {!eis && (
          <g className="lq-wasserspiel">
            {strich(`M${o[0]} ${o[1]} q0 -9 -5 -7 q-3 2 -3 15`, P.wasserHell, 2)}
            {strich(`M${o[0]} ${o[1]} q0 -9 5 -7 q3 2 3 15`, P.wasser, 2)}
            {strich(`M${o[0]} ${o[1]} v-9`, P.wasserHell, 2.4)}
          </g>
        )}
      </g>
    );
  },
  "m-steindrache": (s, x, y) => {
    const p = s.P3(x, y, 5);
    return (
      <g>
        {s.schlag(x - 6, y - 6, 12, 12, 12)}
        {s.box(x - 6, y - 6, 0, 12, 12, 5, BRUCH)}
        {strich(`M${p[0] + 5} ${p[1] - 2} q9 1 7 -8`, P.bruchTief, 3)}
        {pfad(`M${p[0] + 2} ${p[1] - 11} L${p[0] + 13} ${p[1] - 25} L${p[0] + 12} ${p[1] - 17} L${p[0] + 15} ${p[1] - 14} L${p[0] + 6} ${p[1] - 5}Z`, P.bruchTief)}
        {pfad(`M${p[0] - 6} ${p[1] + 1} q-2 -13 4 -17 q9 2 8 17Z`, P.bruch)}
        {pfad(`M${p[0] - 4} ${p[1] + 1} q-1 -8 2 -11 q4 3 4 11Z`, P.bruchHell)}
        {pfad(`M${p[0] - 12} ${p[1] - 17} q1 -7 8 -8 q7 0 7 7 q-1 5 -7 4 q-6 2 -8 -3Z`, P.bruch)}
        {pfad(`M${p[0] - 5} ${p[1] - 24} l1 -7 l3 7Z M${p[0]} ${p[1] - 23} l4 -6 l-1 8Z`, P.bruchTief)}
        {kreis([p[0] - 5.6, p[1] - 20], 1.4, P.lava, { "data-licht": "" })}
        {strich(`M${p[0] - 11} ${p[1] - 15.6} q4 1.6 7 0`, P.bruchFuge, 1.2)}
      </g>
    );
  },
  "m-goldbaum": (s, x, y) => {
    const p = s.P3(x, y);
    return (
      <g>
        {schatten(p, 12)}
        {strich(`M${p[0]} ${p[1]} v-14 M${p[0]} ${p[1] - 10} l-6 -7 M${p[0]} ${p[1] - 11} l7 -7`, P.leder, 4)}
        {kreis([p[0] + 7, p[1] - 22], 8.5, P.goldTief)}
        {kreis([p[0] - 7, p[1] - 22], 8.5, P.gold)}
        {kreis([p[0], p[1] - 31], 11, P.gold)}
        {kreis([p[0] - 4, p[1] - 35], 5, P.goldHell)}
        {[[-9, -20], [2, -25], [9, -23], [5, -35]].map(([dx, dy], i) => (
          <g key={i}>{kreis([p[0] + dx, p[1] + dy], 2.1, P.rot)}</g>
        ))}
        <g className="lq-funkelt" data-licht="">
          {[[-13, -35], [13, -36], [0, -46]].map(([dx, dy], i) => (
            <g key={i}>{pfad(`M${p[0] + dx} ${p[1] + dy - 4} l1.2 2.8 l2.8 1.2 l-2.8 1.2 l-1.2 2.8 l-1.2 -2.8 l-2.8 -1.2 l2.8 -1.2Z`, P.gelbHell)}</g>
          ))}
        </g>
      </g>
    );
  },
  "m-dorfglocke": (s, x, y) => {
    const o = s.P3(x, y, 21);
    return (
      <g>
        {s.schlag(x - 7, y - 3, 14, 6, 14)}
        {s.box(x - 7, y - 1.5, 0, 2.6, 3, 24, HOLZ)}
        {s.box(x + 5, y - 1.5, 0, 2.6, 3, 24, HOLZ)}
        {s.satteldach(x - 8, y - 3, 24, 16, 6, 6, { vorn: P.ziegel, seite: P.ziegelTief, kante: P.ziegelKante, licht: P.ziegelHell }, 1.5, false, P.holzTief)}
        <g className="lq-schaukelt" style={{ transformOrigin: `${o[0]}px ${o[1]}px` }}>
          {pfad(`M${o[0] - 6} ${o[1] + 14} q2 -3 2 -8 q0 -5 4 -5 q4 0 4 5 q0 5 2 8 q-6 3 -12 0Z`, P.gold)}
          {pfad(`M${o[0] + 1} ${o[1] + 1} q3 0 3 5 q0 5 2 8 q-2 1 -4 1.3 q1 -8 -1 -14.3Z`, P.goldTief)}
          {kreis([o[0], o[1] + 16], 1.9, P.dunkel)}
        </g>
      </g>
    );
  },
};

export const aussenBild = (id: string, s: IsoStift, x: number, y: number): ReactNode => AUSSEN_BILD[id]?.(s, x, y) ?? null;
