// Dorf 2.0 (23.12.2026): the smithy and the notice board of the stories on the map, clouds, butterflies and the fog. Same kit
// and rules as dorf.tsx (iso.tsx, prinzipien.md).
import type { ReactNode } from "react";
import { BRUCH, HOLZ, SCHIEFER, type IsoStift, type Pt } from "./iso";
import { P } from "./stil";

const strich = (d: string, farbe: string, w: number) => <path d={d} fill="none" stroke={farbe} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;

/** An anvil on a block; `k` scales. Used on the map and big on the page of the smithy. */
export function amboss(p: Pt, k = 1) {
  const [x, y] = p;
  const q = (dx: number, dy: number) => `${x + dx * k} ${y + dy * k}`;
  return (
    <g>
      <path d={`M${q(-9, 0)} L${q(-9, -10)} L${q(9, -10)} L${q(9, 0)}Z`} fill={P.leder} />
      <path d={`M${q(2, 0)} L${q(2, -10)} L${q(9, -10)} L${q(9, 0)}Z`} fill={P.lederTief} />
      <path d={`M${q(-7, -10)} L${q(-4, -15)} L${q(-6, -18)} L${q(-18, -22)} Q${q(-16, -26)} ${q(-9, -25)} L${q(13, -25)} L${q(13, -19)} L${q(5, -17)} L${q(4, -15)} L${q(8, -10)}Z`} fill={P.grau} />
      <path d={`M${q(2, -25)} L${q(13, -25)} L${q(13, -19)} L${q(5, -17)} L${q(4, -15)} L${q(8, -10)} L${q(1, -10)}Z`} fill={P.grauTief} />
      <path d={`M${q(-16, -23.6)} L${q(12, -24.4)}`} stroke={P.metallHell} strokeWidth={1.6 * k} strokeLinecap="round" />
    </g>
  );
}

export const schmiede = (s: IsoStift, x: number, y: number): ReactNode => {
  const glut = s.P3(x + 34, y + 60, 12);
  const kamin = s.P3(x + 26, y + 22, 88);
  return (
    <g>
      {s.flaeche(x + 8, y + 8, 84, 84, s.wetter.schnee ? P.wolke : P.pflaster)}
      {s.schlag(x + 14, y + 14, 58, 46, 52)}
      {/* chimney at the back, smoking */}
      {s.box(x + 18, y + 14, 0, 16, 16, 88, BRUCH)}
      {s.steine(x + 18, y + 14, 50, 16, 16, 38)}
      {s.box(x + 14, y + 14, 0, 58, 46, 36, BRUCH)}
      {s.steine(x + 14, y + 14, 0, 58, 46, 36)}
      {s.tiefe(x + 14, y + 14, 0, 58, 46, 36)}
      {/* the open arch with the glowing forge */}
      {s.bogenTor("L", x + 20, y + 60, 0, 28, 30, P.dunkelTief)}
      <g data-licht="">
        {s.poly([s.P3(x + 23, y + 60, 0), s.P3(x + 45, y + 60, 0), s.P3(x + 45, y + 60, 9), s.P3(x + 23, y + 60, 9)], P.lavaTief)}
        <g className="lq-flamme" style={{ transformOrigin: `${glut[0]}px ${glut[1] + 4}px` }}>
          <path d={`M${glut[0]} ${glut[1] + 5} q-12 -7 -4 -19 q1 7 5 4 q-1 -9 4 -13 q9 16 3 26Z`} fill={P.lava} />
          <path d={`M${glut[0] + 1} ${glut[1] + 4} q-6 -5 0 -12 q6 6 3 12Z`} fill={P.gelb} />
        </g>
      </g>
      {s.fenster("R", y + 28, x + 72, 12, 16, 14, true)}
      {s.satteldach(x + 14, y + 14, 36, 58, 46, 30, SCHIEFER)}
      <circle cx={kamin[0] - 2} cy={kamin[1] - 12} r={6} fill={P.wolke} opacity={0.9} className="lq-rauch" />
      <circle cx={kamin[0] + 6} cy={kamin[1] - 26} r={8} fill={P.wolke} opacity={0.75} className="lq-rauch" />
      {/* sign with a hammer */}
      {s.box(x + 70, y + 72, 0, 3, 3, 34, HOLZ)}
      {(() => {
        const p = s.P3(x + 71, y + 74, 34);
        return (
          <g>
            {strich(`M${p[0]} ${p[1]} h-17`, P.balken, 3)}
            <circle cx={p[0] - 13} cy={p[1] + 11} r={9} fill={P.gold} />
            {strich(`M${p[0] - 13} ${p[1] + 16} v-8`, P.balken, 2.6)}
            <rect x={p[0] - 18} y={p[1] + 5} width={10} height={5} rx={1.4} fill={P.grauTief} />
          </g>
        );
      })()}
      {amboss(s.P3(x + 46, y + 82), 1.05)}
      {s.walze(x + 80, y + 52, 0, 6, 11, { top: P.wasser, links: P.holz, rechts: P.holzTief })}
    </g>
  );
};

export const questbrett = (s: IsoStift, x: number, y: number): ReactNode => {
  const Q = (u: number, z: number) => s.P3(x + 18 + u, y + 46, z);
  const zettel = (u: number, z: number, b: number, h: number, c: string, i: number) => (
    <g key={i}>
      {s.poly([Q(u, z), Q(u + b, z), Q(u + b, z + h), Q(u, z + h)], c)}
      {s.linie(Q(u + 2, z + h - 4), Q(u + b - 2, z + h - 4), P.linie, 1.2)}
      {s.linie(Q(u + 2, z + h - 7.5), Q(u + b - 3.4, z + h - 7.5), P.linie, 1.2)}
      <circle cx={Q(u + b / 2, z + h - 0.6)[0]} cy={Q(u + b / 2, z + h - 0.6)[1]} r={1.5} fill={P.rot} />
    </g>
  );
  const feuer = s.P3(x + 40, y + 76);
  return (
    <g>
      {s.flaeche(x + 8, y + 8, 84, 84, s.wetter.schnee ? P.wolke : P.pflaster)}
      {s.schlag(x + 18, y + 42, 56, 5, 40)}
      {s.box(x + 16, y + 42, 0, 5, 5, 52, HOLZ)}
      {s.box(x + 69, y + 42, 0, 5, 5, 52, HOLZ)}
      {s.box(x + 18, y + 43, 14, 54, 3, 32, { top: P.holzHell, links: P.holz, rechts: P.holzTief })}
      {[[4, 29, 13, 14, P.creme], [21, 26, 15, 17, P.sandHell], [40, 30, 11, 12, P.creme], [6, 16, 12, 11, P.sandHell], [38, 16, 12, 11, P.creme]].map(([u, z, b, h, c], i) => zettel(u as number, z as number, b as number, h as number, c as string, i))}
      {s.satteldach(x + 14, y + 36, 50, 62, 17, 12, { vorn: P.lila, seite: P.lilaTief, kante: P.nacht, licht: P.lilaHell }, 4, false, P.holzTief)}
      {/* camp fire and two logs, where the stories are told */}
      <ellipse cx={feuer[0]} cy={feuer[1]} rx={13} ry={7} fill={P.bruchTief} />
      <ellipse cx={feuer[0]} cy={feuer[1] - 1} rx={9} ry={4.6} fill={P.dunkelTief} />
      <g className="lq-flamme" data-licht="" style={{ transformOrigin: `${feuer[0]}px ${feuer[1]}px` }}>
        <path d={`M${feuer[0]} ${feuer[1]} q-11 -7 -4 -18 q1 6 4 4 q0 -8 4 -12 q10 15 3 26Z`} fill={P.lavaHell} />
        <path d={`M${feuer[0]} ${feuer[1]} q-5 -5 0 -11 q6 6 2 11Z`} fill={P.gelbHell} />
      </g>
      {[[62, 84], [18, 78]].map(([a, b], i) => {
        const p = s.P3(x + a, y + b);
        return <g key={i}>{strich(`M${p[0] - 7} ${p[1] - 3} l14 ${i ? 4 : -4}`, P.leder, 9)}<circle cx={p[0] - 7} cy={p[1] - 3} r={4} fill={P.holzHell} /></g>;
      })}
    </g>
  );
};

/** A flat cloud with its shadow, drifting over the map. */
/** `weit`: how wide the map is; the cloud crosses all of it, as fast as on a narrow one. */
export const wolke = (p: Pt, k: number, i: number, weit = 330) => (
  <g key={i} className="lq-wolkenzug" style={{ ['--weit' as string]: `${weit + 190}px`, animationDuration: `${Math.round(((70 + i * 22) * (weit + 510)) / 840)}s`, animationDelay: `${-i * 31}s` }} aria-hidden>
    <ellipse cx={p[0] + 14 * k} cy={p[1] + 64 * k} rx={34 * k} ry={11 * k} fill={P.schatten} opacity={0.08} />
    <path d={`M${p[0] - 34 * k} ${p[1]} q-2 ${-15 * k} ${15 * k} ${-14 * k} q${5 * k} ${-15 * k} ${21 * k} ${-10 * k} q${14 * k} ${-6 * k} ${19 * k} ${9 * k} q${15 * k} 0 ${13 * k} ${15 * k}Z`} fill={P.weiss} opacity={0.88} />
    <path d={`M${p[0] - 34 * k} ${p[1]} q${32 * k} ${-7 * k} ${68 * k} 0Z`} fill={P.wolke} opacity={0.9} />
  </g>
);

export const schmetterling = (p: Pt, i: number) => {
  const c = [P.gelb, P.wolkeHell, P.rosa, P.blauHell][i % 4];
  return (
    <g key={i} className="lq-schmetterling" style={{ animationDelay: `${-i * 1.7}s` }}>
      <path d={`M${p[0]} ${p[1]} q-7 -7 -7 -1 q0 4 7 2 q7 2 7 -2 q0 -6 -7 1Z`} fill={c} />
      <path d={`M${p[0]} ${p[1] - 2} v4`} stroke={P.linie} strokeWidth={1.3} strokeLinecap="round" />
    </g>
  );
};

/** „!“ over the notice board when a chapter waits. */
export const ruft = (p: Pt) => (
  <g className="lq-ruft" data-licht="">
    <path d={`M${p[0]} ${p[1] + 14} l-6 -9 h12Z`} fill={P.gelb} />
    <circle cx={p[0]} cy={p[1] - 4} r={13} fill={P.gelb} />
    <rect x={p[0] - 2.2} y={p[1] - 12} width={4.4} height={10} rx={2.2} fill={P.linie} />
    <circle cx={p[0]} cy={p[1] + 2.4} r={2.4} fill={P.linie} />
  </g>
);

/** The fog of the story in its three moods: big and dark, unsure, friendly. On 240 × 240 like the heroes. */
export function Nebelgeist({ laune }: { laune: "duester" | "unsicher" | "froh" }) {
  const [hell, mitte, tief] = laune === "duester" ? [P.nachtHell, P.nacht, P.nachtTief] : laune === "unsicher" ? [P.lilaHell, P.nachtHell, P.nacht] : [P.wolkeHell, P.lilaHell, P.lila];
  return (
    <svg viewBox="0 0 240 240" className="lq-nebelgeist" aria-hidden>
      <g className="lq-schwebt">
        <path d="M34 196 Q8 190 18 160 Q-4 132 30 114 Q22 70 66 66 Q88 20 136 36 Q186 32 192 82 Q232 96 214 136 Q240 168 206 190 Q196 214 170 198 Q150 222 122 202 Q96 224 76 202 Q52 216 34 196Z" fill={mitte} />
        <path d="M192 82 Q232 96 214 136 Q240 168 206 190 Q196 214 170 198 Q150 222 122 202 Q186 170 192 82Z" fill={tief} />
        <path d="M46 108 Q46 84 74 82 M86 62 Q100 48 120 50" fill="none" stroke={hell} strokeWidth={10} strokeLinecap="round" />
        <ellipse cx={92} cy={122} rx={11} ry={laune === "duester" ? 9 : 15} fill={laune === "duester" ? P.lavaHell : P.auge} />
        <ellipse cx={148} cy={122} rx={11} ry={laune === "duester" ? 9 : 15} fill={laune === "duester" ? P.lavaHell : P.auge} />
        {laune !== "duester" && <><circle cx={96} cy={116} r={4} fill={P.weiss} /><circle cx={152} cy={116} r={4} fill={P.weiss} /></>}
        {laune === "duester" && <path d="M74 102 L108 114 M166 102 L132 114" stroke={P.nachtTief} strokeWidth={9} strokeLinecap="round" />}
        <path d={laune === "froh" ? "M100 148 Q120 170 140 148Z" : laune === "unsicher" ? "M106 158 Q120 148 134 158" : "M98 160 Q120 142 142 160"} fill={laune === "froh" ? P.mund : "none"} stroke={laune === "froh" ? undefined : P.auge} strokeWidth={6} strokeLinecap="round" />
        {laune === "froh" && <><ellipse cx={72} cy={144} rx={11} ry={7} fill={P.backe} opacity={0.7} /><ellipse cx={168} cy={144} rx={11} ry={7} fill={P.backe} opacity={0.7} /></>}
      </g>
    </svg>
  );
}
