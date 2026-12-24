// Furniture and the room of the own house (moebel.ts; Dorf 2.0, 23.12.2026), in the same 2.5D kit as the village (iso.tsx).
// One tile is T × T; a floor piece draws from its back corner (x, y), a wall piece on the plane through `Q` (along the
// wall, height). Light from the top left, right faces darker, no gradients. Rules: docs/design/prinzipien.md, skill grafik.
import type { ReactNode } from "react";
import { moebel, type Ding, type Innen } from "../moebel";
import { BRUCH, isoStift, PUTZ, type Flaechen, type IsoStift, type Pt } from "./iso";
import { ANBAU_BILD, ANBAU_RAHMEN, DACH_BILD } from "./anbauten";
import { AUSSEN_BILD } from "./moebelAussen";
import { P } from "./stil";

/** World units of one tile, height of the walls. */
export const T = 24;
export const WAND_H = 62;

const kreis = (p: Pt, r: number, fill: string, rest: Record<string, unknown> = {}) => <circle cx={p[0]} cy={p[1]} r={r} fill={fill} {...rest} />;
const pfad = (d: string, fill: string, rest: Record<string, unknown> = {}) => <path d={d} fill={fill} {...rest} />;
const strich = (d: string, farbe: string, w: number) => <path d={d} fill="none" stroke={farbe} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const sternchen = (p: Pt, r: number) => `M${p[0]} ${p[1] - r} l${r * 0.28} ${r * 0.72} l${r * 0.72} ${r * 0.28} l${-r * 0.72} ${r * 0.28} l${-r * 0.28} ${r * 0.72} l${-r * 0.28} ${-r * 0.72} l${-r * 0.72} ${-r * 0.28} l${r * 0.72} ${-r * 0.28}Z`;
const fl = (top: string, links: string, rechts: string): Flaechen => ({ top, links, rechts });
const EICHE = fl(P.holzHell, P.holz, P.holzTief);
const DUNKEL = fl(P.lederHell, P.leder, P.lederTief);
const ROT = fl(P.ziegelHell, P.rot, P.rotTief);
const GOLD = fl(P.goldHell, P.gold, P.goldTief);
const WEISS = fl(P.wolkeHell, P.wolke, P.wolkeTief);
const SCHWARZ = fl(P.dunkelHell, P.dunkel, P.dunkelTief);
const LILA = fl(P.lilaHell, P.lila, P.lilaTief);

type Boden = (s: IsoStift, x: number, y: number) => ReactNode;
/** Four legs and a top. */
const tischplatte = (s: IsoStift, x: number, y: number, w: number, d: number, h: number, c: Flaechen) => (
  <g>
    {s.schlag(x, y, w, d, h * 0.7, 0.2)}
    {[[0, 0], [w - 2.4, 0], [0, d - 2.4], [w - 2.4, d - 2.4]].map(([a, b], i) => (
      <g key={i}>{s.box(x + a, y + b, 0, 2.4, 2.4, h - 2, c)}</g>
    ))}
    {s.box(x - 1, y - 1, h - 2, w + 2, d + 2, 2.6, c)}
  </g>
);
/** A row of book spines on the front (left) face. */
const buecher = (s: IsoStift, x: number, Y: number, z: number, b: number, n: number, versatz = 0) =>
  Array.from({ length: n }, (_, i) => {
    const w = b / n;
    const h = 7 + ((i * 7 + versatz) % 4);
    const a = x + i * w;
    return <g key={i}>{s.poly([s.P3(a, Y, z), s.P3(a + w - 0.5, Y, z), s.P3(a + w - 0.5, Y, z + h), s.P3(a, Y, z + h)], [P.rot, P.blau, P.gold, P.gruen, P.lila, P.creme][(i + versatz) % 6])}</g>;
  });
const flamme = (p: Pt, k = 1) => (
  <g className="lq-flamme" data-licht="" style={{ transformOrigin: `${p[0]}px ${p[1]}px` }}>
    {pfad(`M${p[0]} ${p[1]} q${-4 * k} ${-3 * k} ${-1 * k} ${-7 * k} q${0.5 * k} ${-3 * k} ${1 * k} ${-4 * k} q${5 * k} ${6 * k} 0 ${11 * k}Z`, P.lavaHell)}
    {pfad(`M${p[0]} ${p[1]} q${-2 * k} ${-2 * k} 0 ${-5 * k} q${2.4 * k} ${3 * k} 0 ${5 * k}Z`, P.gelbHell)}
  </g>
);

const BODEN_BILD: Record<string, Boden> = {
  "m-bett": (s, x, y) => (
    <g>
      {s.schlag(x + 3, y + 2, 18, 44, 7, 0.2)}
      {s.box(x + 2, y + 1, 0, 20, 3, 19, EICHE)}
      {s.box(x + 3, y + 4, 0, 18, 40, 6, EICHE)}
      {s.box(x + 3.6, y + 4, 6, 16.8, 39, 4, WEISS)}
      {s.box(x + 6, y + 6, 10, 12, 8, 2.4, WEISS)}
      {s.box(x + 3, y + 17, 6.6, 18, 27, 5, ROT)}
      {s.box(x + 3, y + 17, 10.4, 18, 5, 1.8, fl(P.wolkeHell, P.wolke, P.wolkeTief))}
      {s.box(x + 2, y + 44, 0, 20, 2.6, 12, EICHE)}
    </g>
  ),
  "m-tisch": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 15);
    return (
      <g>
        {tischplatte(s, x + 4, y + 4, 16, 16, 15, EICHE)}
        {pfad(`M${p[0] - 4} ${p[1] - 1} q4 3 8 0 l-1.5 -5 h-5Z`, P.blau)}
        {strich(`M${p[0] + 4} ${p[1] - 4} q3 0 0 3`, P.blau, 1.4)}
      </g>
    );
  },
  "m-hocker": (s, x, y) => (
    <g>
      {s.rundSchlag(x + 12, y + 12, 5, 8, 6, 0.2)}
      {[[7.5, 12], [12, 7.5], [16.5, 12], [12, 16.5]].map(([a, b], i) => (
        <g key={i}>{s.linie(s.P3(x + a, y + b, 0), s.P3(x + 12 + (a - 12) * 0.6, y + 12 + (b - 12) * 0.6, 9), P.holzTief, 2.6)}</g>
      ))}
      {s.walze(x + 12, y + 12, 8, 6, 3, EICHE)}
    </g>
  ),
  "m-kiste": (s, x, y) => (
    <g>
      {s.schlag(x + 3, y + 6, 18, 12, 9, 0.2)}
      {s.box(x + 3, y + 6, 0, 18, 12, 9, DUNKEL)}
      {s.box(x + 2.4, y + 5.4, 9, 19.2, 13.2, 3.4, EICHE)}
      {[7, 16].map((a) => (
        <g key={a}>{s.linie(s.P3(x + a, y + 18.2, 1.6), s.P3(x + a, y + 18.8, 12), P.metallTief, 2)}</g>
      ))}
      {kreis(s.P3(x + 12, y + 18.6, 8.6), 1.8, P.gold)}
    </g>
  ),
  "m-topfpflanze": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 9);
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 4, 10, 5, 0.2)}
        {s.walze(x + 12, y + 12, 0, 3.8, 9, fl(P.lederTief, P.ziegelHell, P.ziegelTief), 5)}
        {[[-11, -13, P.gruen], [10, -14, P.gruenTief], [-6, -21, P.gruenHell], [6, -22, P.gruen], [0, -27, P.gruenHell], [-12, -4, P.gruenHell], [12, -5, P.gruen]].map(([dx, dy, c], i) => (
          <g key={i}>{pfad(`M${p[0]} ${p[1]} Q${p[0] + (dx as number) * 0.2 - 3} ${p[1] + (dy as number) * 0.8} ${p[0] + (dx as number)} ${p[1] + (dy as number)} Q${p[0] + (dx as number) * 0.9 + 2} ${p[1] + (dy as number) * 0.3} ${p[0]} ${p[1]}Z`, c as string)}</g>
        ))}
      </g>
    );
  },
  "m-korb": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 7);
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 5, 6, 6, 0.2)}
        {s.walze(x + 12, y + 12, 0, 5, 7, fl(P.lederTief, P.holz, P.holzTief), 6.6)}
        {[[-5, -2, P.rot], [1, -1, P.gruenHell], [6, -3, P.orange], [-2, -6, P.gelb], [3, -6, P.rot]].map(([dx, dy, c], i) => (
          <g key={i}>{kreis([p[0] + (dx as number), p[1] + (dy as number)], 3.4, c as string)}</g>
        ))}
        {strich(`M${p[0] - 7} ${p[1]} q7 -24 14 0`, P.lederHell, 2.2)}
      </g>
    );
  },
  "m-fass": (s, x, y) => (
    <g>
      {s.rundSchlag(x + 12, y + 12, 6, 17, 6, 0.2)}
      {s.walze(x + 12, y + 12, 0, 6, 8, EICHE, 7.4)}
      {s.walze(x + 12, y + 12, 8, 7.4, 9, EICHE, 6)}
      {s.ring(x + 12, y + 12, 3, 6.8, 2, P.metallTief)}
      {s.ring(x + 12, y + 12, 12, 7.2, 2, P.metallTief, 6.9)}
      <ellipse cx={s.P3(x + 12, y + 12, 17)[0]} cy={s.P3(x + 12, y + 12, 17)[1]} rx={6} ry={3.4} fill={P.wasser} />
    </g>
  ),
  "m-kerzen": (s, x, y) => {
    const p = s.P3(x + 12, y + 12);
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 4, 6, 3, 0.2)}
        {s.walze(x + 12, y + 12, 0, 4, 2, GOLD)}
        {strich(`M${p[0]} ${p[1] - 2} V${p[1] - 22} M${p[0] - 9} ${p[1] - 24} q0 7 9 7 q9 0 9 -7`, P.goldTief, 2.6)}
        {[-9, 0, 9].map((d) => (
          <g key={d}>
            <rect x={p[0] + d - 2} y={p[1] - 32 - (d ? 0 : 3)} width={4} height={d ? 8 : 11} rx={1} fill={P.creme} />
            {flamme([p[0] + d, p[1] - 32 - (d ? 0 : 3)], 0.7)}
          </g>
        ))}
      </g>
    );
  },
  "m-sessel": (s, x, y) => (
    <g>
      {s.schlag(x + 3, y + 3, 18, 18, 9, 0.2)}
      {s.box(x + 3, y + 3, 0, 18, 5, 24, ROT)}
      {s.box(x + 3, y + 7, 0, 18, 13, 9, ROT)}
      {s.box(x + 6.6, y + 8, 9, 10.8, 12, 2, fl(P.rosaHell, P.rosa, P.rosaTief))}
      {s.box(x + 2, y + 7, 0, 4.4, 14, 14, ROT)}
      {s.box(x + 17.6, y + 7, 0, 4.4, 14, 14, ROT)}
    </g>
  ),
  "m-buecherregal": (s, x, y) => (
    <g>
      {s.schlag(x + 3, y + 3, 42, 9, 14, 0.2)}
      {s.box(x + 3, y + 3, 0, 42, 9, 44, DUNKEL)}
      {s.poly([s.P3(x + 5, y + 12, 3), s.P3(x + 43, y + 12, 3), s.P3(x + 43, y + 12, 42), s.P3(x + 5, y + 12, 42)], P.lederTief)}
      {[3, 16.5, 30].map((z, i) => (
        <g key={z}>
          {s.linie(s.P3(x + 5, y + 12, z), s.P3(x + 43, y + 12, z), P.lederHell, 2)}
          {buecher(s, x + 6 + (i === 1 ? 10 : 0), y + 12, z + 1, i === 1 ? 26 : i === 2 ? 24 : 36, i === 1 ? 8 : i === 2 ? 7 : 11, i * 2)}
        </g>
      ))}
      {kreis(s.P3(x + 10, y + 12, 21), 3, P.tuerkis)}
      {pfad(sternchen(s.P3(x + 37, y + 12, 36), 5), P.gold)}
    </g>
  ),
  "m-schreibtisch": (s, x, y) => {
    const p = s.P3(x + 13, y + 11, 17);
    return (
      <g>
        {tischplatte(s, x + 3, y + 4, 42, 16, 17, EICHE)}
        {s.box(x + 30, y + 5, 3, 13, 14, 12, EICHE)}
        {[6, 11].map((z) => (
          <g key={z}>{kreis(s.P3(x + 36, y + 19, z), 1.3, P.gold)}</g>
        ))}
        {s.poly([s.P3(x + 17, y + 7, 17.8), s.P3(x + 29, y + 7, 17.8), s.P3(x + 29, y + 16, 17.8), s.P3(x + 17, y + 16, 17.8)], P.creme)}
        {s.linie(s.P3(x + 19, y + 10, 18), s.P3(x + 27, y + 10, 18), P.linie, 1)}
        {s.linie(s.P3(x + 19, y + 13, 18), s.P3(x + 25, y + 13, 18), P.linie, 1)}
        {strich(`M${p[0]} ${p[1] - 2} l-3 -10 l6 -5`, P.metallTief, 2)}
        {pfad(`M${p[0] - 1} ${p[1] - 21} l9 3 l-3 5 l-8 -4Z`, P.gruen)}
        {kreis([p[0] + 4, p[1] - 14], 1.7, P.licht, { "data-licht": "" })}
        {kreis(s.P3(x + 40, y + 10, 20), 2.6, P.blauTief)}
      </g>
    );
  },
  "m-standuhr": (s, x, y) => {
    const c = s.P3(x + 12, y + 16, 34);
    return (
      <g>
        {s.schlag(x + 6, y + 7, 12, 9, 14, 0.2)}
        {s.box(x + 5, y + 6, 0, 14, 11, 6, DUNKEL)}
        {s.box(x + 6, y + 7, 6, 12, 9, 34, DUNKEL)}
        {s.box(x + 5, y + 6, 40, 14, 11, 3, EICHE)}
        {s.poly([s.P3(x + 8.6, y + 16, 9), s.P3(x + 15.4, y + 16, 9), s.P3(x + 15.4, y + 16, 26), s.P3(x + 8.6, y + 16, 26)], P.lederTief)}
        <g className="lq-pendel" style={{ transformOrigin: `${s.P3(x + 12, y + 16, 26).join("px ")}px` }}>
          {s.linie(s.P3(x + 12, y + 16, 26), s.P3(x + 12, y + 16, 14), P.goldTief, 1.4)}
          {kreis(s.P3(x + 12, y + 16, 13), 2.5, P.gold)}
        </g>
        {kreis(c, 4.8, P.gold)}
        {kreis(c, 3.8, P.creme)}
        {strich(`M${c[0]} ${c[1]} v-2.6 M${c[0]} ${c[1]} l2 1`, P.linie, 1.1)}
      </g>
    );
  },
  "m-globus": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 21);
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 5, 12, 5, 0.2)}
        {s.walze(x + 12, y + 12, 0, 5, 2.6, DUNKEL)}
        {s.walze(x + 12, y + 12, 2.6, 1.3, 8, EICHE)}
        {strich(`M${p[0] + 6} ${p[1] - 11} a12.5 12.5 0 0 1 -8 23`, P.goldTief, 2)}
        {kreis(p, 10, P.blau)}
        <path d={`M${p[0] + 3} ${p[1] - 9.5} a10 10 0 0 1 0 19 a16 16 0 0 0 0 -19Z`} fill={P.blauTief} />
        {pfad(`M${p[0] - 8} ${p[1] - 4} q3 -5 7 -4 q2 2 -1 4 q0 3 -3 4 q-3 0 -3 -4Z M${p[0] + 1} ${p[1] + 2} q4 -2 6 0 q0 4 -4 6 q-3 -1 -2 -6Z`, P.gruenHell)}
      </g>
    );
  },
  "m-katzenkorb": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 5);
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 8, 4, 8, 0.2)}
        {s.walze(x + 12, y + 12, 0, 7.4, 5, fl(P.rosaHell, P.holz, P.holzTief), 8.4)}
        <g className="lq-atmet" style={{ transformOrigin: `${p[0]}px ${p[1]}px` }}>
          <ellipse cx={p[0] + 1} cy={p[1] - 2} rx={7.6} ry={5} fill={P.grau} />
          {strich(`M${p[0] + 7} ${p[1]} q-2 5 -9 3`, P.grauTief, 2.6)}
          {kreis([p[0] - 5, p[1] - 3], 4.2, P.grauHell)}
          {pfad(`M${p[0] - 9} ${p[1] - 5} v-4.4 l3.4 2.2Z M${p[0] - 4} ${p[1] - 7} l3 -3 l0.4 4Z`, P.grau)}
          {strich(`M${p[0] - 8} ${p[1] - 2.6} q1.2 1 2.4 0 M${p[0] - 4} ${p[1] - 2.6} q1 1 2 0`, P.auge, 1)}
        </g>
      </g>
    );
  },
  "m-kamin": (s, x, y) => {
    const p = s.P3(x + 24, y + 15, 4);
    return (
      <g>
        {s.box(x + 12, y + 1, 30, 24, 11, 31, BRUCH)}
        {s.box(x + 5, y + 1, 0, 38, 14, 28, BRUCH)}
        {s.steine(x + 5, y + 1, 0, 38, 14, 28)}
        {s.bogenTor("L", x + 14, y + 15, 2, 20, 20, P.dunkelTief)}
        {strich(`M${p[0] - 6} ${p[1] - 1} l12 3 M${p[0] - 5} ${p[1] + 3} l11 -3`, P.leder, 3.4)}
        {flamme([p[0] - 3, p[1]], 1.1)}
        {flamme([p[0] + 3, p[1] + 1], 1.4)}
        {s.box(x + 3, y + 0, 28, 42, 17, 3.4, DUNKEL)}
        {kreis(s.P3(x + 12, y + 10, 35), 3, P.tuerkis)}
        {s.box(x + 32, y + 7, 31, 6, 4, 7, GOLD)}
      </g>
    );
  },
  "m-staffelei": (s, x, y) => {
    const Q = (u: number, z: number) => s.P3(x + u, y + 13 - z * 0.1, z);
    return (
      <g>
        {s.schlag(x + 4, y + 8, 16, 8, 6, 0.2)}
        {s.linie(Q(12, 42), s.P3(x + 12, y + 3), P.holzTief, 2.4)}
        {s.linie(Q(5, 0), Q(11, 42), P.holz, 2.6)}
        {s.linie(Q(19, 0), Q(13, 42), P.holz, 2.6)}
        {s.poly([Q(3, 15), Q(21, 15), Q(21, 37), Q(3, 37)], P.wolkeHell)}
        {s.poly([Q(4.4, 16.6), Q(19.6, 16.6), Q(19.6, 23), Q(4.4, 23)], P.gruenHell)}
        {s.poly([Q(4.4, 23), Q(19.6, 23), Q(19.6, 35.4), Q(4.4, 35.4)], P.wasserHell)}
        {s.poly([Q(8, 20), Q(16, 20), Q(16, 27), Q(12, 31), Q(8, 27)], P.rot)}
        {kreis(Q(17, 32), 1.9, P.gelb)}
        {s.linie(Q(2, 14), Q(22, 14), P.holzHell, 3)}
      </g>
    );
  },
  "m-aquarium": (s, x, y) => {
    const Q = (u: number, z: number) => s.P3(x + u, y + 19, z);
    return (
      <g>
        {s.schlag(x + 4, y + 5, 40, 14, 10, 0.2)}
        {s.box(x + 4, y + 5, 0, 40, 14, 11, DUNKEL)}
        {s.box(x + 5, y + 6, 11, 38, 13, 19, fl(P.wasserHell, P.wasser, P.wasserTief))}
        {s.poly([Q(5, 11), Q(43, 11), Q(43, 14), Q(5, 14)], P.sand)}
        {[10, 13, 37].map((u, i) => (
          <g key={u}>{strich(`M${Q(u, 13)[0]} ${Q(u, 13)[1]} q-3 -5 0 -${7 + i} q2 -3 0 -4`, i % 2 ? P.gruenHell : P.gruen, 2.2)}</g>
        ))}
        <g className="lq-fisch">
          {pfad(`M${Q(20, 21)[0]} ${Q(20, 21)[1]} q5 -4 9 1 l4 -2 l-1 6 l-4 -2 q-5 3 -8 -3Z`, P.orange)}
          {kreis([Q(20, 21)[0] + 3, Q(20, 21)[1] - 0.4], 0.8, P.auge)}
        </g>
        <g className="lq-fisch" style={{ animationDelay: "-3s" }}>
          {pfad(`M${Q(29, 25)[0]} ${Q(29, 25)[1]} q3 -3 6 1 l3 -1 l-1 4 l-3 -1 q-3 2 -5 -3Z`, P.gelb)}
        </g>
        {s.linie(Q(7, 27), Q(7, 16), P.wolkeHell, 2)}
      </g>
    );
  },
  "m-stehlampe": (s, x, y) => {
    const p = s.P3(x + 12, y + 12);
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 4, 8, 3, 0.2)}
        {s.walze(x + 12, y + 12, 0, 4.4, 2, SCHWARZ)}
        {strich(`M${p[0]} ${p[1] - 2} V${p[1] - 32}`, P.goldTief, 2.4)}
        <g data-licht="">
          {pfad(`M${p[0] - 10} ${p[1] - 29} L${p[0] - 6} ${p[1] - 44} q6 -3 12 0 L${p[0] + 10} ${p[1] - 29} q-10 5 -20 0Z`, P.licht)}
          {pfad(`M${p[0] + 2} ${p[1] - 45.4} q3 0 4 1.4 L${p[0] + 10} ${p[1] - 29} q-3 1.8 -6 2.2Z`, P.orangeHell)}
        </g>
      </g>
    );
  },
  "m-himmelbett": (s, x, y) => (
    <g>
      {s.schlag(x + 4, y + 2, 40, 44, 9, 0.2)}
      {[[4, 2], [41, 2]].map(([a, b], i) => (
        <g key={i}>{s.box(x + a, y + b, 0, 3, 3, 52, GOLD)}</g>
      ))}
      {s.box(x + 5, y + 2, 0, 38, 3, 30, DUNKEL)}
      {s.box(x + 5, y + 5, 0, 38, 39, 8, DUNKEL)}
      {s.box(x + 6, y + 5, 8, 36, 38, 5, WEISS)}
      {s.box(x + 9, y + 7, 13, 13, 8, 3, WEISS)}
      {s.box(x + 26, y + 7, 13, 13, 8, 3, WEISS)}
      {s.box(x + 5, y + 19, 8.6, 38, 25, 6, LILA)}
      {pfad(sternchen(s.P3(x + 24, y + 31, 14.6), 6), P.gold)}
      {[[4, 42], [41, 42]].map(([a, b], i) => (
        <g key={i}>{s.box(x + a, y + b, 0, 3, 3, 52, GOLD)}</g>
      ))}
      {s.poly([s.P3(x + 3, y + 46, 52), s.P3(x + 13, y + 46, 52), s.P3(x + 5, y + 46, 26), s.P3(x + 3, y + 46, 12)], P.lila)}
      {s.poly([s.P3(x + 35, y + 46, 52), s.P3(x + 45, y + 46, 52), s.P3(x + 45, y + 46, 12), s.P3(x + 43, y + 46, 26)], P.lila)}
      {s.box(x + 2, y + 0, 50, 44, 47, 6, LILA)}
      {s.linie(s.P3(x + 2, y + 47, 51), s.P3(x + 46, y + 47, 51), P.gold, 2)}
      {s.linie(s.P3(x + 46, y + 47, 51), s.P3(x + 46, y, 51), P.goldTief, 2)}
    </g>
  ),
  "m-teleskop": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 24);
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 6, 8, 3, 0.2)}
        {[[4, 14], [18, 18], [15, 4]].map(([a, b], i) => (
          <g key={i}>{s.linie(p, s.P3(x + a, y + b), P.holzTief, 2.6)}</g>
        ))}
        {strich(`M${p[0] + 12} ${p[1] + 5} L${p[0] - 2} ${p[1] - 2}`, P.goldTief, 5)}
        {strich(`M${p[0] + 2} ${p[1]} L${p[0] - 14} ${p[1] - 9}`, P.gold, 8)}
        {strich(`M${p[0] - 13} ${p[1] - 9} L${p[0] - 16} ${p[1] - 10.6}`, P.goldHell, 10)}
        {kreis([p[0] - 17.4, p[1] - 11.6], 3.6, P.blauHell)}
        {kreis(p, 2.6, P.dunkel)}
      </g>
    );
  },
  "m-klavier": (s, x, y) => {
    const Q = (u: number, v: number, z: number) => s.P3(x + u, y + v, z);
    return (
      <g>
        {s.schlag(x + 4, y + 3, 40, 16, 12, 0.2)}
        {s.box(x + 4, y + 3, 0, 40, 9, 32, SCHWARZ)}
        {s.box(x + 4, y + 12, 0, 40, 7, 4, SCHWARZ)}
        {s.box(x + 4, y + 12, 15, 40, 8, 3, SCHWARZ)}
        {s.poly([Q(6, 13.4, 18), Q(42, 13.4, 18), Q(42, 20, 18), Q(6, 20, 18)], P.wolkeHell)}
        {Array.from({ length: 12 }, (_, i) => (i % 7 === 2 || i % 7 === 6 ? null : <g key={i}>{s.poly([Q(8 + i * 2.8, 13.4, 18.2), Q(9.7 + i * 2.8, 13.4, 18.2), Q(9.7 + i * 2.8, 17, 18.2), Q(8 + i * 2.8, 17, 18.2)], P.dunkelTief)}</g>))}
        {s.poly([Q(17, 12, 21), Q(31, 12, 21), Q(31, 12, 30), Q(17, 12, 30)], P.creme)}
        {s.linie(Q(19, 12, 27), Q(29, 12, 27), P.linie, 1)}
        {s.linie(Q(19, 12, 24), Q(29, 12, 24), P.linie, 1)}
        {s.box(x + 6, y + 5, 32, 5, 5, 2, GOLD)}
      </g>
    );
  },
  "m-ruestung": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 4);
    return (
      <g>
        {s.schlag(x + 6, y + 6, 12, 12, 14, 0.2)}
        {s.box(x + 6, y + 6, 0, 12, 12, 4, DUNKEL)}
        {strich(`M${p[0] + 12} ${p[1] - 1} V${p[1] - 42}`, P.holzTief, 2.2)}
        {pfad(`M${p[0] + 12} ${p[1] - 49} l3 7 h-6Z`, P.metallHell)}
        <rect x={p[0] - 6} y={p[1] - 13} width={5} height={14} rx={2} fill={P.metall} />
        <rect x={p[0] + 1} y={p[1] - 13} width={5} height={14} rx={2} fill={P.metallTief} />
        {pfad(`M${p[0] - 8} ${p[1] - 28} h16 l-2 15 h-12Z`, P.metall)}
        {pfad(`M${p[0] + 1} ${p[1] - 28} h7 l-2 15 h-5Z`, P.metallTief)}
        {kreis([p[0] - 9, p[1] - 26], 3.8, P.metallHell)}
        {kreis([p[0] + 9, p[1] - 26], 3.8, P.metallTief)}
        {strich(`M${p[0] - 9} ${p[1] - 23} l-1 9 M${p[0] + 9} ${p[1] - 23} l3 5`, P.metallTief, 3)}
        {pfad(`M${p[0] - 6} ${p[1] - 28} v-6 q0 -7 6 -7 q6 0 6 7 v6 q-6 3 -12 0Z`, P.metall)}
        {strich(`M${p[0] - 5} ${p[1] - 34} h10`, P.dunkelTief, 2)}
        {pfad(`M${p[0]} ${p[1] - 41} q1 -8 9 -6 q-3 3 -5 8Z`, P.rot)}
        {pfad(sternchen([p[0], p[1] - 21], 3.6), P.gold)}
      </g>
    );
  },
  "m-thron": (s, x, y) => (
    <g>
      {s.schlag(x + 2, y + 2, 20, 20, 12, 0.2)}
      {s.box(x + 1.6, y + 1.6, 0, 20.8, 21, 3, BRUCH)}
      {s.box(x + 4, y + 3, 3, 16, 4, 39, GOLD)}
      {s.poly([s.P3(x + 6.4, y + 7, 14), s.P3(x + 17.6, y + 7, 14), s.P3(x + 17.6, y + 7, 37), s.P3(x + 12, y + 7, 41), s.P3(x + 6.4, y + 7, 37)], P.rot)}
      {s.box(x + 4, y + 7, 3, 16, 12, 9, GOLD)}
      {s.box(x + 6, y + 7, 12, 12, 11.6, 2.4, ROT)}
      {s.box(x + 3, y + 7, 3, 3, 13, 15, GOLD)}
      {s.box(x + 18, y + 7, 3, 3, 13, 15, GOLD)}
      {[5, 12, 19].map((a, i) => (
        <g key={a}>
          {s.poly([s.P3(x + a - 3, y + 6, 42), s.P3(x + a + 3, y + 6, 42), s.P3(x + a, y + 6, i === 1 ? 54 : 49)], P.gold)}
          {kreis(s.P3(x + a, y + 6, i === 1 ? 54 : 49), 1.9, [P.blau, P.rot, P.gruenHell][i])}
        </g>
      ))}
    </g>
  ),
  "m-schatz": (s, x, y) => {
    const p = s.P3(x + 24, y + 13);
    return (
      <g>
        <ellipse cx={p[0] + 2} cy={p[1] + 2} rx={25} ry={11} fill={P.schatten} opacity={0.2} />
        {pfad(`M${p[0] - 24} ${p[1]} q8 -12 16 -13 q10 -11 20 1 q8 3 12 14 q-20 12 -48 -2Z`, P.gold)}
        {pfad(`M${p[0] + 4} ${p[1] - 18} q6 1 8 6 q8 3 12 14 q-8 5 -18 6 q6 -12 -2 -26Z`, P.goldTief)}
        {[[-16, -2], [-9, -8], [-3, 3], [2, -12], [-12, 4], [8, 0], [14, -4], [-5, -14], [18, 3]].map(([dx, dy], i) => (
          <g key={i}><ellipse cx={p[0] + dx} cy={p[1] + dy} rx={3.6} ry={2.4} fill={P.goldHell} /><ellipse cx={p[0] + dx} cy={p[1] + dy} rx={2.1} ry={1.3} fill={P.gold} /></g>
        ))}
        {pfad(`M${p[0] - 7} ${p[1] - 3} l4 -4 l4 4 l-4 5Z`, P.rot)}
        {pfad(`M${p[0] + 9} ${p[1] - 9} l3.4 -3.4 l3.4 3.4 l-3.4 4.4Z`, P.tuerkis)}
        {pfad(`M${p[0] - 5} ${p[1] - 19} l-2 -9 l4 4 l3 -6 l3 6 l4 -4 l-2 9Z`, P.gold)}
        {kreis([p[0], p[1] - 21.6], 1.5, P.rot)}
        <g className="lq-funkelt" data-licht="">{[[-20, -14], [16, -18], [4, -30]].map(([dx, dy], i) => <g key={i}>{pfad(sternchen([p[0] + dx, p[1] + dy], 4), P.gelbHell)}</g>)}</g>
      </g>
    );
  },
  "m-kristallbaum": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 5);
    const ast: [number, number, number, string, string][] = [[-12, -24, 6, P.tuerkisHell, P.tuerkis], [11, -26, 6.5, P.lilaHell, P.lila], [0, -38, 8, P.eisHell, P.eisTief], [-6, -14, 4.6, P.rosaHell, P.rosaTief], [9, -13, 4.4, P.eisHell, P.blau]];
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 6, 12, 4, 0.2)}
        {s.walze(x + 12, y + 12, 0, 6.4, 5, BRUCH)}
        {strich(`M${p[0]} ${p[1]} V${p[1] - 26} M${p[0]} ${p[1] - 8} L${p[0] - 11} ${p[1] - 20} M${p[0]} ${p[1] - 11} L${p[0] + 10} ${p[1] - 21}`, P.eisTief, 3)}
        <g data-licht="">
          {ast.map(([dx, dy, r, hell, tief], i) => (
            <g key={i}>
              {pfad(`M${p[0] + dx} ${p[1] + dy - r * 1.4} l${r} ${r * 1.1} l${-r} ${r * 1.4} l${-r} ${-r * 1.4}Z`, hell)}
              {pfad(`M${p[0] + dx} ${p[1] + dy - r * 1.4} l${r} ${r * 1.1} l${-r} ${r * 1.4}Z`, tief)}
            </g>
          ))}
          <g className="lq-funkelt">{[[-16, -36], [15, -40]].map(([dx, dy], i) => <g key={i}>{pfad(sternchen([p[0] + dx, p[1] + dy], 4), P.weiss)}</g>)}</g>
        </g>
      </g>
    );
  },
  "m-weltentor": (s, x, y) => {
    const Q = (u: number, z: number) => s.P3(x + 24 + u, y + 14, z);
    const bogen = (b: number, h: number) => {
      const pts: Pt[] = [Q(-b, 5), Q(b, 5)];
      for (let i = 0; i <= 12; i++) {
        const t = (i / 12) * Math.PI;
        pts.push(Q(Math.cos(t) * b, h - b + Math.sin(t) * b));
      }
      return pts;
    };
    const m = Q(0, 26);
    return (
      <g>
        {s.schlag(x + 3, y + 5, 42, 14, 14, 0.2)}
        {s.box(x + 3, y + 5, 0, 42, 14, 5, BRUCH)}
        {s.poly(bogen(18, 53).map(([a, b]): Pt => [a + 4, b - 2.4]), P.bruchTief)}
        {s.poly(bogen(18, 53), P.bruch)}
        <g data-licht="">
          {s.poly(bogen(13, 48), P.nacht)}
          <g className="lq-wirbel" style={{ transformOrigin: `${m[0]}px ${m[1]}px` }}>
            {strich(`M${m[0]} ${m[1]} q5 -5 7 1 q0 9 -8 8 q-10 -2 -8 -11 q3 -10 13 -9`, P.lilaHell, 2.4)}
            {strich(`M${m[0]} ${m[1]} q-3 3 -5 -1`, P.tuerkisHell, 2.4)}
          </g>
          {[[-6, 40], [6, 36], [-7, 14], [7, 12]].map(([u, z], i) => <g key={i}>{pfad(sternchen(Q(u, z), 2.8), P.gelbHell)}</g>)}
        </g>
        {[-15.5, 15.5].map((u) => <g key={u}>{kreis(Q(u, 20), 2, P.gold)}{kreis(Q(u, 32), 2, P.gold)}</g>)}
        {kreis(Q(0, 50.5), 2.6, P.tuerkis)}
      </g>
    );
  },
  "m-nebelglas": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 3);
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 5, 9, 5, 0.2)}
        {s.walze(x + 12, y + 12, 0, 6, 3, DUNKEL)}
        {pfad(`M${p[0] - 9} ${p[1]} v-16 q0 -5 4 -6 v-3 h10 v3 q4 1 4 6 v16 q-9 5 -18 0Z`, P.eisHell)}
        <g className="lq-schwebt">
          {pfad(`M${p[0] - 6.5} ${p[1] - 1} q-1 -4 2 -5 q-1 -6 4 -6 q5 -1 5 4 q4 1 2.4 6 q-6 4 -13.4 1Z`, P.lilaHell)}
          {kreis([p[0] - 1.6, p[1] - 5.4], 1, P.auge)}
          {kreis([p[0] + 2.2, p[1] - 5.4], 1, P.auge)}
          {strich(`M${p[0] - 0.8} ${p[1] - 3} q1.1 1 2.2 0`, P.auge, 0.9)}
        </g>
        {strich(`M${p[0] - 7} ${p[1] - 4} v-11`, P.weiss, 1.8)}
        <rect x={p[0] - 6.4} y={p[1] - 29} width={12.8} height={5} rx={2} fill={P.lederHell} />
      </g>
    );
  },
  "m-erinnerungsbaum": (s, x, y) => {
    const p = s.P3(x + 12, y + 12, 6);
    return (
      <g>
        {s.rundSchlag(x + 12, y + 12, 6, 12, 6, 0.2)}
        {s.walze(x + 12, y + 12, 0, 5.4, 6, fl(P.lederTief, P.blau, P.blauTief), 6.6)}
        {strich(`M${p[0]} ${p[1]} q-2 -9 0 -15 M${p[0] - 1} ${p[1] - 9} l-8 -8 M${p[0]} ${p[1] - 12} l9 -8`, P.leder, 3.6)}
        {kreis([p[0] + 9, p[1] - 23], 8, P.gruenTief)}
        {kreis([p[0] - 9, p[1] - 21], 8, P.gruen)}
        {kreis([p[0], p[1] - 31], 10, P.gruen)}
        {kreis([p[0] - 4, p[1] - 35], 4.4, P.gruenHell)}
        {[[-11, -16, P.gelb], [1, -22, P.rosaHell], [11, -17, P.blauHell], [-3, -32, P.gelb]].map(([dx, dy, c], i) => (
          <g key={i} data-licht="">
            {strich(`M${p[0] + (dx as number)} ${p[1] + (dy as number) - 4} v4`, P.linie, 0.9)}
            <rect x={p[0] + (dx as number) - 2.6} y={p[1] + (dy as number)} width={5.2} height={6} rx={1.4} fill={c as string} />
          </g>
        ))}
      </g>
    );
  },
};

const TEPPICH_BILD: Record<string, Boden> = {
  "m-flickenteppich": (s, x, y) => (
    <g>
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i}>{s.flaeche(x + 4 + i * 5, y + 5, 5, 38, [P.rot, P.sand, P.blau, P.gold, P.gruenHell, P.sand, P.lila, P.orange][i])}</g>
      ))}
      {[5, 43].map((v) => (
        <g key={v}>{Array.from({ length: 14 }, (_, i) => <g key={i}>{s.linie(s.P3(x + 5.4 + i * 2.9, y + v), s.P3(x + 5.4 + i * 2.9, y + v + (v > 10 ? 2.4 : -2.4)), P.sandTief, 1.2)}</g>)}</g>
      ))}
    </g>
  ),
  "m-rundteppich": (s, x, y) => {
    const c = s.P3(x + 24, y + 24);
    return <g>{[[20, P.tuerkisTief], [18, P.tuerkis], [13, P.creme], [9, P.tuerkis], [4.6, P.gold]].map(([r, f]) => <ellipse key={r} cx={c[0]} cy={c[1]} rx={(r as number) * 1.2247} ry={(r as number) * 0.7071} fill={f as string} />)}</g>;
  },
  "m-sternteppich": (s, x, y) => (
    <g>
      {s.flaeche(x + 3, y + 3, 42, 42, P.gold)}
      {s.flaeche(x + 5, y + 5, 38, 38, P.tinteTief)}
      {s.poly(Array.from({ length: 10 }, (_, i) => { const w = (i / 10) * 2 * Math.PI; const r = i % 2 ? 5.4 : 13; return s.P3(x + 24 + Math.cos(w) * r, y + 24 + Math.sin(w) * r); }), P.gold)}
      {[[10, 10], [38, 11], [11, 37], [37, 38], [24, 7.5], [8.5, 24]].map(([a, b], i) => <g key={i}>{kreis(s.P3(x + a, y + b), 1.5, P.goldHell)}</g>)}
    </g>
  ),
};

type Wand = (s: IsoStift, Q: (u: number, z: number) => Pt) => ReactNode;
const rahmen = (s: IsoStift, Q: (u: number, z: number) => Pt, a: number, b: number, z0: number, z1: number, farbe: string, innen: string) => (
  <g>
    {s.poly([Q(a, z0), Q(b, z0), Q(b, z1), Q(a, z1)], farbe)}
    {s.poly([Q(a + 1.8, z0 + 1.8), Q(b - 1.8, z0 + 1.8), Q(b - 1.8, z1 - 1.8), Q(a + 1.8, z1 - 1.8)], innen)}
  </g>
);
const rundQ = (Q: (u: number, z: number) => Pt, u: number, z: number, r: number, k = 1) => Array.from({ length: 20 }, (_, i) => Q(u + Math.cos((i / 20) * 2 * Math.PI) * r, z + Math.sin((i / 20) * 2 * Math.PI) * r * k));

const WAND_BILD: Record<string, Wand> = {
  "m-bergbild": (s, Q) => (
    <g>
      {rahmen(s, Q, 2, 22, 27, 45, P.gold, P.himmel)}
      {s.poly([Q(4, 29), Q(11, 41), Q(15, 34), Q(18, 29)], P.schieferTief)}
      {s.poly([Q(8.7, 37), Q(11, 41), Q(13.4, 37)], P.schnee)}
      {s.poly([Q(11, 29), Q(16, 37), Q(20, 29)], P.schiefer)}
      {s.poly([Q(3.8, 28.8), Q(20.2, 28.8), Q(20.2, 31), Q(3.8, 32)], P.wieseTief)}
      {s.poly(rundQ(Q, 17.6, 40.4, 1.6), P.gelb)}
    </g>
  ),
  "m-wandregal": (s, Q) => (
    <g>
      {s.poly([Q(2, 28), Q(22, 28), Q(22, 30.6), Q(2, 30.6)], P.holzTief)}
      {s.linie(Q(2, 30.8), Q(22, 30.8), P.holzHell, 1.8)}
      {[[4, 9, P.rot], [6.6, 11, P.blau], [9.2, 8, P.gruen]].map(([u, h, c], i) => <g key={i}>{s.poly([Q(u as number, 31), Q((u as number) + 2.2, 31), Q((u as number) + 2.2, 31 + (h as number)), Q(u as number, 31 + (h as number))], c as string)}</g>)}
      {s.poly([Q(14, 31), Q(19, 31), Q(20, 36), Q(13, 36)], P.ziegelHell)}
      {s.poly(rundQ(Q, 16.5, 39, 4), P.gruenHell)}
    </g>
  ),
  "m-wimpelkette": (s, Q) => (
    <g>
      {strich(`M${Q(0, 53).join(" ")} Q${Q(12, 43).join(" ")} ${Q(24, 53).join(" ")}`, P.linie, 1.4)}
      {[[1.5, 51.6], [6.5, 49.2], [11.5, 48], [16.5, 49], [20.6, 51]].map(([u, z], i) => <g key={i}>{s.poly([Q(u, z), Q(u + 3.8, z - (i < 2 ? 1 : i > 2 ? -1 : 0)), Q(u + 1.9, z - 8)], [P.rot, P.gelb, P.blau, P.gruenHell, P.rosa][i])}</g>)}
    </g>
  ),
  "m-weltkarte": (s, Q) => (
    <g>
      {s.poly([Q(0.6, 25), Q(23.4, 25), Q(23.4, 45), Q(0.6, 45)], P.wasserHell)}
      {s.poly([Q(2.6, 41), Q(8, 42), Q(9.6, 38), Q(6, 35), Q(3.6, 37)], P.gruenHell)}
      {s.poly([Q(6.4, 34), Q(9, 33), Q(7.6, 27), Q(6.4, 29)], P.gruenHell)}
      {s.poly([Q(11, 40), Q(20.6, 42.6), Q(21.6, 37), Q(17, 34.6), Q(12, 37)], P.gelb)}
      {s.poly([Q(11.6, 36), Q(15.6, 35), Q(14, 28), Q(12.4, 31)], P.orangeHell)}
      {s.poly([Q(18, 31), Q(21, 31), Q(20.6, 28.4), Q(18.2, 28.6)], P.rosa)}
      {s.linie(Q(0, 45.6), Q(24, 45.6), P.leder, 3)}
      {s.linie(Q(0, 24.6), Q(24, 24.6), P.leder, 3)}
    </g>
  ),
  "m-spiegel": (s, Q) => (
    <g>
      {s.poly(rundQ(Q, 12, 34, 7.6, 1.5), P.gold)}
      {s.poly(rundQ(Q, 12, 34, 5.8, 1.58), P.eis)}
      {s.linie(Q(9, 33), Q(13, 39), P.eisHell, 2.4)}
      {s.linie(Q(10, 29), Q(14.6, 36), P.eisHell, 1.4)}
      {s.poly(rundQ(Q, 12, 46.6, 1.8), P.rot)}
    </g>
  ),
  "m-wappen": (s, Q) => (
    <g>
      {s.linie(Q(2, 27), Q(22, 47), P.metallTief, 2.4)}
      {s.linie(Q(22, 27), Q(2, 47), P.metall, 2.4)}
      {s.poly([Q(4, 46), Q(20, 46), Q(20, 34), Q(12, 24), Q(4, 34)], P.gold)}
      {s.poly([Q(5.8, 44.4), Q(12, 44.4), Q(12, 26.4), Q(5.8, 34.4)], P.rot)}
      {s.poly([Q(12, 44.4), Q(18.2, 44.4), Q(18.2, 34.4), Q(12, 26.4)], P.blau)}
      {pfad(sternchen(Q(12, 37), 5), P.goldHell)}
    </g>
  ),
  "m-kuckucksuhr": (s, Q) => (
    <g>
      {s.linie(Q(9, 27), Q(9, 18), P.goldTief, 1)}
      {s.linie(Q(15, 27), Q(15, 15), P.goldTief, 1)}
      {s.poly(rundQ(Q, 9, 17, 1.6, 1.5), P.leder)}
      {s.poly(rundQ(Q, 15, 14, 1.6, 1.5), P.leder)}
      {s.poly([Q(5, 26), Q(19, 26), Q(19, 41), Q(12, 47), Q(5, 41)], P.leder)}
      {s.linie(Q(3, 40), Q(12, 48.6), P.holzTief, 3)}
      {s.linie(Q(21, 40), Q(12, 48.6), P.holzTief, 3)}
      {s.poly(rundQ(Q, 12, 32, 4.2), P.creme)}
      {s.linie(Q(12, 32), Q(12, 35), P.linie, 1.2)}
      {s.linie(Q(12, 32), Q(14, 31.4), P.linie, 1.2)}
      {s.poly([Q(10, 38.4), Q(14, 38.4), Q(14, 43), Q(10, 43)], P.dunkelTief)}
      <g className="lq-kuckuck">{kreis(Q(12, 40.4), 2, P.blauHell)}{s.poly([Q(13, 41), Q(15.4, 40.2), Q(13, 39.4)], P.orange)}</g>
    </g>
  ),
  "m-buntglas": (s, Q) => {
    const bogen = (b: number, z0: number, h: number) => [Q(12 - b, z0), Q(12 + b, z0), ...Array.from({ length: 11 }, (_, i) => Q(12 + Math.cos((i / 10) * Math.PI) * b, h - b + Math.sin((i / 10) * Math.PI) * b))];
    return (
      <g data-licht="">
        {s.poly(bogen(9.6, 16, 54), P.bruchTief)}
        {s.poly(bogen(8, 18, 52), P.gelb)}
        {s.poly([Q(4, 18), Q(12, 18), Q(12, 30), Q(4, 34)], P.blau)}
        {s.poly([Q(12, 18), Q(20, 18), Q(20, 34), Q(12, 30)], P.rot)}
        {s.poly([Q(4, 34), Q(12, 30), Q(12, 39), Q(4, 43)], P.gruenHell)}
        {s.poly([Q(20, 34), Q(12, 30), Q(12, 39), Q(20, 43)], P.lila)}
        {s.poly(rundQ(Q, 12, 40, 4.6), P.orange)}
        {s.poly(rundQ(Q, 12, 40, 2.4), P.gelbHell)}
        {s.linie(Q(12, 18), Q(12, 35.4), P.bruchFuge, 1.4)}
        {s.linie(Q(4, 34), Q(12, 30), P.bruchFuge, 1.4)}
        {s.linie(Q(20, 34), Q(12, 30), P.bruchFuge, 1.4)}
      </g>
    );
  },
};

/** Whether every piece of the catalogue has a drawing (test). */
export const hatBild = (id: string) => id in BODEN_BILD || id in TEPPICH_BILD || id in WAND_BILD || id in AUSSEN_BILD || id in ANBAU_BILD || id in DACH_BILD;

/** One placed piece in the room. Tiles → world; wall pieces on their plane. */
export function dingBild(s: IsoStift, [id, x, y]: Ding): ReactNode {
  const wand = WAND_BILD[id];
  if (wand) return wand(s, y === -1 ? (u, z) => s.P3(x * T + u, 0, z) : (u, z) => s.P3(0, (y + 1) * T - u, z));
  return (BODEN_BILD[id] ?? TEPPICH_BILD[id])?.(s, x * T, y * T) ?? null;
}

const BODEN_FARBEN: ((x: number, y: number) => string)[] = [
  (x) => (x % 2 ? P.holzHell : P.holz),
  (x, y) => ((x * 3 + y * 5) % 4 ? P.bruchHell : P.bruch),
  (x, y) => ((x + y) % 2 ? P.creme : P.tuerkisTief),
  (x, y) => ((x + y) % 2 ? P.rot : P.rotTief),
  (x, y) => ((x * 5 + y * 3) % 7 > 2 ? P.wiese : P.wieseHell),
  (x, y) => ((x + y) % 2 ? P.tinteTief : P.tinte),
];
const WAND_FARBEN: Flaechen[] = [
  fl(P.leder, P.holzHell, P.holz),
  fl(P.balken, PUTZ.links, PUTZ.rechts),
  fl(P.wolkeHell, P.blauHell, P.putzBlau),
  fl(P.leder, P.oliv, P.olivTief),
  fl(P.wolkeHell, P.rosaHell, P.rosa),
  fl(P.gold, P.tinte, P.tinteTief),
];

/** Colours of the floor and wall choices, for the buttons of the room page. */
export const RAUM_MUSTER = { boden: BODEN_FARBEN.map((f) => [f(0, 0), f(1, 0)]), wand: WAND_FARBEN.map((w) => [w.links, w.top]) };

/** Floor, back walls, skirting and a window for a room of n × n tiles. */
/** `oben`: how much higher than the furniture's part the walls are (the trophy wall, trophaeen.tsx). */
export function raumSchale(s: IsoStift, innen: Pick<Innen, "boden" | "wand">, n: number, oben = 0) {
  const L = n * T;
  const H = WAND_H + oben;
  const c = WAND_FARBEN[innen.wand] ?? WAND_FARBEN[0];
  const farbe = BODEN_FARBEN[innen.boden] ?? BODEN_FARBEN[0];
  const R = (a: number, b: number, z0: number, z1: number, f: string) => s.poly([s.P3(a, 0, z0), s.P3(b, 0, z0), s.P3(b, 0, z1), s.P3(a, 0, z1)], f);
  const W = (a: number, b: number, z0: number, z1: number, f: string) => s.poly([s.P3(0, a, z0), s.P3(0, b, z0), s.P3(0, b, z1), s.P3(0, a, z1)], f);
  return (
    <g>
      {/* the slab the room stands on */}
      {s.box(0, 0, -7, L, L, 7, fl(P.bruchHell, P.bruch, P.bruchTief))}
      {Array.from({ length: n * n }, (_, i) => {
        const x = i % n;
        const y = Math.floor(i / n);
        return <g key={i}>{s.flaeche(x * T, y * T, T + 0.3, T + 0.3, farbe(x, y))}</g>;
      })}
      {innen.boden === 0 && Array.from({ length: n }, (_, i) => <g key={`d${i}`}>{s.linie(s.P3(i * T + T / 2, 0.5), s.P3(i * T + T / 2, L - 0.5), P.holzTief, 0.8, 0.5)}{s.linie(s.P3(i * T, ((i % 3) + 1) * T), s.P3((i + 1) * T, ((i % 3) + 1) * T), P.holzTief, 0.8, 0.5)}</g>)}
      {innen.boden === 4 && Array.from({ length: n * 2 }, (_, i) => <g key={`b${i}`}>{kreis(s.P3(((i * 37) % (n * 10)) * 2.4, ((i * 53) % (n * 10)) * 2.4), 1.7, [P.wolkeHell, P.gelb, P.rosa][i % 3])}</g>)}
      {innen.boden === 5 && Array.from({ length: n * 3 }, (_, i) => <g key={`s${i}`}>{pfad(sternchen(s.P3(((i * 37) % (n * 10)) * 2.4, ((i * 61) % (n * 10)) * 2.4), i % 3 ? 2 : 3.6), P.goldHell)}</g>)}
      {/* right back wall (light), left back wall (a shade darker) */}
      {R(0, L, 0, H, c.links)}
      {W(0, L, 0, H, c.rechts)}
      {innen.wand === 0 && [1, 2, 3, 4, 5].filter((i) => i * 15.5 < H - 3).map((i) => <g key={i}>{s.linie(s.P3(0, 0, i * 15.5), s.P3(L, 0, i * 15.5), P.holzTief, 1, 0.5)}{s.linie(s.P3(0, 0, i * 15.5), s.P3(0, L, i * 15.5), P.lederTief, 1, 0.5)}</g>)}
      {innen.wand === 5 && Array.from({ length: n * 2 }, (_, i) => <g key={i}>{kreis(i % 2 ? s.P3((i * 29) % L, 0, 20 + ((i * 17) % 36)) : s.P3(0, (i * 31) % L, 20 + ((i * 13) % 36)), 1.2, P.goldHell)}</g>)}
      {R(0, L, 0, 4, c.top)}
      {W(0, L, 0, 4, c.top)}
      {R(0, L, H - 3, H, c.top)}
      {W(0, L, H - 3, H, c.top)}
      {s.linie(s.P3(0, 0, 0), s.P3(0, 0, H), P.schatten, 1.4, 0.25)}
      {/* the tops of the cut walls */}
      {s.poly([s.P3(-4, -4, H), s.P3(L, -4, H), s.P3(L, 0, H), s.P3(0, 0, H), s.P3(0, L, H), s.P3(-4, L, H)], c.top)}
      {s.poly([s.P3(L, -4, 0), s.P3(L, 0, 0), s.P3(L, 0, H), s.P3(L, -4, H)], c.rechts)}
      {s.poly([s.P3(-4, L, 0), s.P3(0, L, 0), s.P3(0, L, H), s.P3(-4, L, H)], c.links)}
    </g>
  );
}

/** The pieces in drawing order: rugs, walls, then floor pieces from the back to the front. */
export function inReihenfolge(dinge: readonly Ding[]): Ding[] {
  const platz = (d: Ding) => ({ wand: 0, teppich: 1, boden: 2, aussen: 3, anbau: 3, dach: 3 })[moebel(d[0])?.platz ?? "boden"];
  const vorn = (d: Ding) => {
    const g = moebel(d[0])?.groesse ?? [1, 1];
    return d[1] + g[0] / 2 + d[2] + g[1] / 2;
  };
  return [...dinge].sort((a, b) => platz(a) - platz(b) || vorn(a) - vorn(b));
}

/** viewBox of a room of n tiles. */
export const raumRahmen = (n: number, oben = 0): [number, number, number, number] => {
  const L = n * T;
  return [-L * 0.866 - 8, -WAND_H - oben - 14, L * 1.732 + 16, L + WAND_H + oben + 30];
};

/** The room without controls (visit, preview). */
export function RaumBild({ innen, n, abend }: { innen: Innen; n: number; abend?: boolean }) {
  const s = isoStift(0, 0, { nacht: abend });
  return (
    <g>
      {raumSchale(s, innen, n)}
      {inReihenfolge(innen.dinge).map((d) => (
        <g key={d[0]}>{dingBild(s, d)}</g>
      ))}
    </g>
  );
}

/** Picture size of the tall pieces, which need more room upwards. */
const GROSS: Record<string, number> = { "m-kerzen": 66, "m-standuhr": 72, "m-stehlampe": 68, "m-staffelei": 68, "m-ruestung": 74, "m-thron": 80, "m-kristallbaum": 78, "m-erinnerungsbaum": 72, "m-buecherregal": 84, "m-kamin": 98, "m-weltentor": 90, "m-himmelbett": 112 };

/** One piece alone in a square picture, for lists, chests and the smithy. */
export function MoebelBild({ id, titel }: { id: string; titel?: string }) {
  const m = moebel(id);
  if (!m) return null;
  const s = isoStift(0, 0);
  let inhalt: ReactNode;
  let rahmen: [number, number, number];
  if (ANBAU_RAHMEN[id]) {
    inhalt = ANBAU_BILD[id]?.(s, 0, 0) ?? DACH_BILD[id]?.(s, 0, 0, 0);
    rahmen = ANBAU_RAHMEN[id];
  } else if (m.platz === "aussen") {
    inhalt = AUSSEN_BILD[id]?.(s, 0, 0);
    rahmen = id === "m-goldbaum" ? [-31, -53, 62] : [-28, -47, 57];
  } else if (m.platz === "wand") {
    inhalt = WAND_BILD[id]?.(s, (u, z) => [(u - 12) * 1.1, -z]);
    rahmen = id === "m-kuckucksuhr" ? [-25, -58, 50] : [-22, -57, 44];
  } else {
    const [w, d] = m.groesse;
    inhalt = (BODEN_BILD[id] ?? TEPPICH_BILD[id])?.(s, 0, 0);
    const mitte = ((w - d) * T * 0.866) / 2;
    const gross = GROSS[id] ?? (w * d === 4 ? 92 : w + d === 3 ? 74 : 56);
    const fuss = (w + d) * T * 0.5;
    rahmen = m.platz === "teppich" ? [mitte - gross / 2, fuss / 2 - gross / 2, gross] : [mitte - gross / 2, fuss - gross + (w * d === 4 ? 8 : 4), gross];
  }
  return (
    <svg viewBox={`${rahmen[0]} ${rahmen[1]} ${rahmen[2]} ${rahmen[2]}`} className="lq-moebelbild" role={titel ? "img" : undefined} aria-label={titel} aria-hidden={titel ? undefined : true}>
      {inhalt}
    </svg>
  );
}
