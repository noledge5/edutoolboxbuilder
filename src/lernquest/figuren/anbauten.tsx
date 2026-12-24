// Annexes and roof pieces for the own house (24.12.2026; moebel.ts, platz 'anbau' and 'dach'), won from chests or forged.
// An annex stands on 13 × 13 units beside the house (x, y: its back corner), a roof piece on the front slope of the roof.
// Drawn with the village kit in the house's own materials: `l` is the look the child chose for the house.
import type { ReactNode } from "react";
import type { HausLook } from "./haeuser";
import { BRUCH, HOLZ, ZIEGEL, type DachTon, type Flaechen, type IsoStift, type Pt } from "./iso";
import { P } from "./stil";

const kreis = (p: Pt, r: number, fill: string, rest: Record<string, unknown> = {}) => <circle cx={p[0]} cy={p[1]} r={r} fill={fill} {...rest} />;
const strich = (d: string, farbe: string, w: number) => <path d={d} fill="none" stroke={farbe} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const zacken = (cx: number, cy: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const w = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    return `${(cx + Math.cos(w) * q).toFixed(1)} ${(cy + Math.sin(w) * q).toFixed(1)}`;
  }).join("L")}Z`;
const funkeln = (punkte: Pt[]): ReactNode => (
  <g className="lq-funkelt" data-licht="">
    {punkte.map(([x, y], i) => (
      <path key={i} d={`M${x} ${y - 3.6} l1.1 2.5 l2.5 1.1 l-2.5 1.1 l-1.1 2.5 l-1.1 -2.5 l-2.5 -1.1 l2.5 -1.1Z`} fill={P.gelbHell} />
    ))}
  </g>
);
/** Without the house's own colours (lists, chests): plain materials. */
type Look = Pick<HausLook, "dach" | "holz" | "tuer" | "fahne"> | undefined;
const dachVon = (l: Look): DachTon => l?.dach ?? ZIEGEL;
const holzVon = (l: Look): Flaechen => l?.holz ?? HOLZ;
const GLAS: Flaechen = { top: P.eisHell, links: P.eis, rechts: P.eisTief };
const KRISTALL: Flaechen = { top: P.lilaHell, links: P.lila, rechts: P.lilaTief };

export const ANBAU_BILD: Record<string, (s: IsoStift, x: number, y: number, l?: Look) => ReactNode> = {
  "m-schuppen": (s, x, y, l) => (
    <g>
      {s.schlag(x + 1, y + 1, 11, 11, 16)}
      {s.box(x + 1, y + 1, 0, 11, 11, 13, holzVon(l))}
      {[4, 7.5].map((d) => (
        <g key={d}>{s.linie(s.P3(x + 1 + d, y + 12, 0), s.P3(x + 1 + d, y + 12, 13), P.balkenTief, 1.2, 0.5)}{s.linie(s.P3(x + 12, y + 1 + d, 0), s.P3(x + 12, y + 1 + d, 13), P.balkenTief, 1.2, 0.5)}</g>
      ))}
      {s.poly([s.P3(x + 3, y + 12, 0), s.P3(x + 9, y + 12, 0), s.P3(x + 9, y + 12, 9.5), s.P3(x + 3, y + 12, 9.5)], P.balkenTief)}
      {s.tiefe(x + 1, y + 1, 0, 11, 11, 13)}
      {s.satteldach(x + 1, y + 1, 13, 11, 11, 8, dachVon(l), 2.4, false, holzVon(l).rechts)}
      {/* a spade leans at the wall */}
      {strich(`M${s.P3(x + 13.4, y + 9, 12).join(" ")} L${s.P3(x + 14.6, y + 9.6, 3).join(" ")}`, P.holzHell, 1.8)}
      {s.poly([s.P3(x + 14.6, y + 8.4, 4), s.P3(x + 14.6, y + 11, 4), s.P3(x + 15, y + 10.4, 0), s.P3(x + 15, y + 9, 0)], P.metallTief)}
    </g>
  ),
  "m-gewaechshaus": (s, x, y) => {
    const h = 11;
    const m = y + 6.5;
    const g = 7;
    const licht = s.wetter.nacht ? P.licht : P.eisHell;
    return (
      <g>
        {s.schlag(x, y, 13, 13, 12, 0.16)}
        {s.box(x, y, 0, 13, 13, 3, BRUCH)}
        {/* what grows inside shows through the panes */}
        {s.box(x + 0.6, y + 0.6, 3, 11.8, 11.8, h - 3, { top: P.eis, links: licht, rechts: P.eis })}
        {[[2.6, 5], [6.4, 7], [10.2, 4.4]].map(([d, k], i) => (
          <g key={i}>
            {strich(`M${s.P3(x + d, y + 12.4, 3).join(" ")} V${s.P3(x + d, y + 12.4, 3 + k)[1]}`, P.gruen, 1.6)}
            {kreis(s.P3(x + d, y + 12.4, 3 + k), 2.1, [P.rot, P.gruenHell, P.orange][i])}
            {kreis(s.P3(x + 12.4, y + d, 4 + (k % 3)), 2.3, i % 2 ? P.blattHell : P.gruen)}
          </g>
        ))}
        {s.poly([s.P3(x + 12.6, y, h), s.P3(x + 12.6, y + 13, h), s.P3(x + 12.6, m, h + g)], P.eis)}
        {s.poly([s.P3(x - 0.6, y + 13.4, h), s.P3(x + 13, y + 13.4, h), s.P3(x + 13, m, h + g), s.P3(x - 0.6, m, h + g)], s.wetter.schnee ? P.schnee : GLAS.top)}
        {s.poly([s.P3(x + 1, y + 11, h + 2.6), s.P3(x + 4.5, y + 11, h + 2.6), s.P3(x + 4.5, m + 1, h + g - 1), s.P3(x + 1, m + 1, h + g - 1)], P.weiss, { opacity: 0.75 })}
        {[0, 6.4, 12.8].map((d) => (
          <g key={d}>{s.linie(s.P3(x + d, y + 13, 3), s.P3(x + d, y + 13.3, h), P.wolkeHell, 1.5)}{s.linie(s.P3(x + d, y + 13.4, h), s.P3(x + d, m, h + g), P.wolkeHell, 1.5)}{s.linie(s.P3(x + 13, y + d, 3), s.P3(x + 13, y + d, h), P.wolke, 1.5)}</g>
        ))}
        {s.linie(s.P3(x - 0.6, y + 13.4, h), s.P3(x + 13, y + 13.4, h), P.wolkeHell, 1.8)}
        {s.linie(s.P3(x - 0.6, m, h + g), s.P3(x + 13, m, h + g), P.wolkeHell, 2)}
        {s.linie(s.P3(x + 13, y + 13, h), s.P3(x + 13, m, h + g), P.wolke, 1.6)}
        {s.linie(s.P3(x + 13, y, h), s.P3(x + 13, y + 13, h), P.wolke, 1.6)}
      </g>
    );
  },
  "m-backofen": (s, x, y) => {
    const p = s.P3(x + 6.5, y + 7, 6);
    const o = s.P3(x + 6.5, y + 12, 7.5);
    const r = s.P3(x + 8, y + 3, 25);
    return (
      <g>
        {s.rundSchlag(x + 6.5, y + 7, 7, 14)}
        {s.box(x + 7, y + 1, 0, 4, 4, 23, BRUCH)}
        {s.tiefe(x + 7, y + 1, 0, 4, 4, 23)}
        <g className="lq-rauch">{kreis([r[0] - 1, r[1] - 3], 3, P.wolke, { opacity: 0.8 })}{kreis([r[0] + 2, r[1] - 9], 4, P.wolkeHell, { opacity: 0.6 })}</g>
        {s.walze(x + 6.5, y + 7, 0, 6.6, 6, BRUCH)}
        {s.kuppel(x + 6.5, y + 7, 6, 6.2, P.ziegelHell, P.ziegelTief, P.sandHell)}
        <path d={`M${o[0] - 5.4} ${o[1] + 3} v-3 a5.4 5.6 0 0 1 10.8 0 v3 Z`} fill={P.bruchTief} />
        <path d={`M${o[0] - 3.8} ${o[1] + 3} v-2.8 a3.8 4 0 0 1 7.6 0 v2.8 Z`} fill={P.dunkelTief} />
        <path className="lq-flamme" style={{ transformOrigin: `${o[0]}px ${o[1] + 3}px` }} d={`M${o[0]} ${o[1] + 3} q-4 -1 -1.6 -5 q.8 1.4 1.2 1 q-.2 -2 1.4 -3.2 q2.6 4 1.4 6 q-.8 1.2 -2.4 1.2Z`} fill={P.orange} data-licht="" />
        {/* two loaves on the ledge */}
        <ellipse cx={p[0] - 9} cy={p[1] + 4} rx={3.6} ry={2.2} fill={P.holzHell} />
        <ellipse cx={p[0] - 4.8} cy={p[1] + 6} rx={3.6} ry={2.2} fill={P.holz} />
      </g>
    );
  },
  "m-rundturm": (s, x, y, l) => {
    const d = dachVon(l);
    const spitze = s.P3(x + 6.5, y + 6.5, 58);
    return (
      <g>
        {s.rundSchlag(x + 6.5, y + 6.5, 6, 46)}
        {s.walze(x + 6.5, y + 6.5, 0, 6, 36, BRUCH)}
        {s.rundTiefe(x + 6.5, y + 6.5, 0, 6, 36)}
        {s.bogenTor("L", x + 4, y + 12.6, 0, 5, 9, P.balkenTief)}
        {[[2.4, 22], [6.6, 28]].map(([k, z], i) => {
          const p = s.P3(x + 6.5, y + 12.4, z);
          return <path key={i} d={`M${p[0] - 5 + k} ${p[1]} v-4 a1.7 1.8 0 0 1 3.4 0 v4 Z`} fill={s.wetter.nacht ? P.licht : P.dunkel} data-licht={s.wetter.nacht ? "" : undefined} />;
        })}
        {s.ring(x + 6.5, y + 6.5, 34, 6.8, 3.4, P.bruchHell)}
        {s.kegel(x + 6.5, y + 6.5, 37, 8, 20, s.wetter.schnee ? P.schnee : d.vorn, d.seite, d.licht)}
        {strich(`M${spitze[0]} ${spitze[1] + 2} v-9`, P.balken, 1.8)}
        <g className="lq-fahne">
          <path d={`M${spitze[0]} ${spitze[1] - 7} l10 3 -10 4Z`} fill={l?.fahne ?? P.rot} />
        </g>
      </g>
    );
  },
  "m-windmuehle": (s, x, y) => {
    const n = s.P3(x + 8, y + 12, 33);
    return (
      <g>
        {s.rundSchlag(x + 6.5, y + 6.5, 6, 32)}
        {s.walze(x + 6.5, y + 6.5, 0, 6.6, 6, BRUCH)}
        {s.walze(x + 6.5, y + 6.5, 6, 6, 26, { top: P.putzHell, links: P.putz, rechts: P.putzTief }, 4.4)}
        {s.rundTiefe(x + 6.5, y + 6.5, 6, 6, 26, 4.4)}
        {s.bogenTor("L", x + 4, y + 13, 0, 5, 9, P.balkenTief)}
        {s.kegel(x + 6.5, y + 6.5, 32, 5.6, 9, s.wetter.schnee ? P.schnee : P.schiefer, P.schieferTief, P.schieferHell)}
        <g className="lq-wirbel" style={{ transformOrigin: `${n[0]}px ${n[1]}px` }}>
          {[0, 90, 180, 270].map((w) => (
            <g key={w} transform={`rotate(${w + 20} ${n[0]} ${n[1]})`}>
              {strich(`M${n[0]} ${n[1]} v-19`, P.balken, 1.8)}
              <path d={`M${n[0] + 0.6} ${n[1] - 19} h5.4 v14 h-5.4Z`} fill={P.creme} />
              <path d={`M${n[0] + 3.4} ${n[1] - 19} v14 M${n[0] + 0.6} ${n[1] - 12} h5.4`} stroke={P.sandTief} strokeWidth={1} />
            </g>
          ))}
        </g>
        {kreis(n, 2.4, P.balkenTief)}
      </g>
    );
  },
  "m-sternkuppel": (s, x, y) => {
    const c = s.P3(x + 6.5, y + 6.5, 25);
    return (
      <g>
        {s.rundSchlag(x + 6.5, y + 6.5, 6.6, 30)}
        {s.walze(x + 6.5, y + 6.5, 0, 6.6, 22, { top: P.putzHell, links: P.putz, rechts: P.putzTief })}
        {s.rundTiefe(x + 6.5, y + 6.5, 0, 6.6, 22)}
        {s.bogenTor("L", x + 4, y + 13, 0, 5, 9.5, P.tinteTief)}
        {s.ring(x + 6.5, y + 6.5, 20, 7.2, 3, P.gold)}
        {s.kuppel(x + 6.5, y + 6.5, 23, 7, s.wetter.schnee ? P.schnee : P.tinte, P.tinteTief, P.blauHell)}
        <path d={`M${c[0] - 1} ${c[1] - 10} L${c[0] + 5} ${c[1] - 8} L${c[0] + 3.4} ${c[1] + 1} L${c[0] - 3} ${c[1] + 1}Z`} fill={P.dunkelTief} />
        {strich(`M${c[0]} ${c[1] - 5} l11 -11`, P.goldTief, 5.4)}
        {strich(`M${c[0]} ${c[1] - 5} l10 -10`, P.gold, 3)}
        {strich(`M${c[0] + 9.4} ${c[1] - 17.6} l4 4`, P.goldHell, 2.6)}
        <path d={zacken(c[0] - 8.4, c[1] - 1.6, 2.6)} fill={P.goldHell} data-licht="" />
        {funkeln([[c[0] + 20, c[1] - 23], [c[0] - 12, c[1] - 18]])}
      </g>
    );
  },
  "m-kristallturm": (s, x, y) => {
    const p = (z: number) => s.P3(x + 6.5, y + 6.5, z);
    const zinke = (dx: number, dy: number, b: number, h: number, k: number) => {
      const [ax, ay] = [p(5)[0] + dx, p(5)[1] + dy];
      return (
        <g key={k}>
          <path d={`M${ax - b} ${ay} L${ax - b * 0.9} ${ay - h * 0.72} L${ax} ${ay - h} L${ax} ${ay + b * 0.5}Z`} fill={KRISTALL.links} />
          <path d={`M${ax + b} ${ay} L${ax + b * 0.9} ${ay - h * 0.72} L${ax} ${ay - h} L${ax} ${ay + b * 0.5}Z`} fill={KRISTALL.rechts} />
          <path d={`M${ax - b * 0.62} ${ay - 2} L${ax - b * 0.55} ${ay - h * 0.7} L${ax - b * 0.1} ${ay - h * 0.86} L${ax - b * 0.2} ${ay - 1}Z`} fill={KRISTALL.top} data-licht="" />
        </g>
      );
    };
    return (
      <g>
        {s.rundSchlag(x + 6.5, y + 6.5, 6.6, 44)}
        {s.walze(x + 6.5, y + 6.5, 0, 6.8, 5, BRUCH)}
        {s.ring(x + 6.5, y + 6.5, 3.4, 7, 2.4, P.gold)}
        {zinke(-6.4, 0.6, 3.4, 22, 1)}
        {zinke(6.6, 0.4, 3.6, 27, 2)}
        {zinke(0, 1, 5.8, 50, 0)}
        {zinke(-3.4, 3.4, 2.6, 13, 3)}
        {zinke(4, 3.4, 2.4, 10, 4)}
        <path d={zacken(p(5)[0], p(5)[1] - 58, 5)} fill={P.gold} data-licht="" className="lq-schwebt" />
        {funkeln([[p(5)[0] - 13, p(5)[1] - 34], [p(5)[0] + 13, p(5)[1] - 42], [p(5)[0] + 9, p(5)[1] - 12]])}
      </g>
    );
  },
};

/** At (x, y, z) on the front slope, which climbs 1.7 per unit towards the ridge (−y). */
export const DACH_BILD: Record<string, (s: IsoStift, x: number, y: number, z: number, l?: Look) => ReactNode> = {
  "m-dachgaube": (s, x, y, z, l) => {
    const d = dachVon(l);
    const w = 5;
    const Y = y + 3.4;
    const u = z - 6;
    const h = 8;
    const g = 7;
    const t = (k: number) => Y - k / 1.7;
    return (
      <g>
        {s.poly([s.P3(x + w, Y, u), s.P3(x + w, Y, u + h), s.P3(x + w, t(h), u + h)], P.putzTief)}
        {s.poly([s.P3(x - w, Y, u), s.P3(x + w, Y, u), s.P3(x + w, Y, u + h), s.P3(x, Y, u + h + g), s.P3(x - w, Y, u + h)], P.putz)}
        {s.fenster("L", x - 2.8, Y, u + 2.2, 5.6, 6.4)}
        {s.poly([s.P3(x + w + 1.4, Y + 1.4, u + h - 2), s.P3(x, Y + 1.4, u + h + g), s.P3(x, t(h + g), u + h + g), s.P3(x + w + 1.4, t(h - 2), u + h - 2)], s.wetter.schnee ? P.schnee : d.seite)}
        {s.linie(s.P3(x - w - 1.4, Y + 1.4, u + h - 2), s.P3(x, Y + 1.4, u + h + g), d.kante, 2.6)}
        {s.linie(s.P3(x + w + 1.4, Y + 1.4, u + h - 2), s.P3(x, Y + 1.4, u + h + g), d.kante, 2.6)}
        {s.linie(s.P3(x, Y + 1.4, u + h + g), s.P3(x, t(h + g), u + h + g), d.licht, 2)}
      </g>
    );
  },
  "m-dachgarten": (s, x, y, z) => {
    const o = z + 1;
    return (
      <g>
        {[-6, 6].map((d) => (
          <g key={d}>{s.linie(s.P3(x + d, y + 4, o), s.P3(x + d, y + 4, z - 7), P.balken, 2)}</g>
        ))}
        {s.box(x - 8, y - 1.6, o - 1, 16, 6, 5, HOLZ)}
        {s.poly([s.P3(x - 7, y - 0.8, o + 4), s.P3(x + 7, y - 0.8, o + 4), s.P3(x + 7, y + 3.6, o + 4), s.P3(x - 7, y + 3.6, o + 4)], P.lederTief)}
        {[-6, -3.4, -0.6, 2.4, 5.4].map((d, i) => {
          const p = s.P3(x + d, y + 1 + (i % 2) * 1.4, o + 4);
          return (
            <g key={d}>
              {strich(`M${p[0]} ${p[1]} v${-4 - (i % 3) * 2}`, P.gruen, 1.8)}
              {kreis([p[0], p[1] - 5 - (i % 3) * 2], 2.9, s.wetter.schnee ? P.schnee : [P.rosa, P.gelb, P.rot, P.lila, P.orange][i])}
              {kreis([p[0], p[1] - 5 - (i % 3) * 2], 1, P.goldTief)}
            </g>
          );
        })}
        {[-5, 0.6, 5].map((d) => (
          <g key={d}>{kreis(s.P3(x + d, y + 4.6, o + 1.6), 2.4, P.blattHell)}</g>
        ))}
      </g>
    );
  },
  "m-taubenschlag": (s, x, y, z) => {
    const p = s.P3(x, y + 4, z + 9);
    const f = s.P3(x, y, z + 25);
    return (
      <g>
        {s.linie(s.P3(x, y, z - 2), s.P3(x, y, z + 6), P.balken, 3.4)}
        {s.box(x - 4.6, y - 4, z + 5, 9.2, 8, 11, { top: P.wolkeHell, links: P.wolkeHell, rechts: P.wolkeTief })}
        {[[-2.4, 3], [2.4, 3], [0, 7]].map(([a, h], i) => (
          <g key={i}>{kreis(s.P3(x + a, y + 4, z + 5 + h), 1.5, P.dunkel)}</g>
        ))}
        {s.satteldach(x - 4.6, y - 4, z + 16, 9.2, 8, 6, { vorn: P.blau, seite: P.blauTief, kante: P.tinteTief, licht: P.blauHell }, 1.8, false, P.wolkeTief)}
        <g className="lq-huhn">
          <path d={`M${f[0] - 7} ${f[1] + 1} q1 -5 6 -4 q2 -4 5 -2 l3 1.4 l-3 1 q-1 5 -6 5 q-4 1 -7 3 Z`} fill={P.bruchHell} />
          <path d={`M${f[0] - 5} ${f[1] + 1} q3 -2.6 6 0 q-3 2 -6 0Z`} fill={P.bruchTief} />
          {kreis([f[0] + 2.6, f[1] - 3.6], 0.8, P.auge)}
        </g>
        <path d={`M${p[0] + 7} ${p[1] - 4} q3 -4 6 0 q3 -4 6 0`} fill="none" stroke={P.bruchHell} strokeWidth={1.8} strokeLinecap="round" className="lq-schwebt" />
      </g>
    );
  },
  "m-windrad": (s, x, y, z) => {
    const n = s.P3(x, y, z + 21);
    const fuss = s.P3(x, y, z - 1);
    return (
      <g>
        {strich(`M${fuss[0]} ${fuss[1]} L${n[0]} ${n[1]}`, P.holz, 2.6)}
        <g className="lq-wirbel" style={{ transformOrigin: `${n[0]}px ${n[1]}px`, animationDuration: "4s" }}>
          {[P.rot, P.gelb, P.blau, P.gruenHell].map((f, i) => (
            <g key={f} transform={`rotate(${i * 90} ${n[0]} ${n[1]})`}>
              <path d={`M${n[0]} ${n[1]} V${n[1] - 13} H${n[0] + 6.6} Z`} fill={f} />
              <path d={`M${n[0]} ${n[1]} V${n[1] - 13} L${n[0] + 3.4} ${n[1] - 7}Z`} fill={P.schatten} opacity={0.16} />
            </g>
          ))}
        </g>
        {kreis(n, 2.2, P.goldTief)}
      </g>
    );
  },
  "m-ausguck": (s, x, y, z, l) => {
    const h = z + 14;
    const p = s.P3(x, y, h + 11);
    return (
      <g>
        {[[-5, 4], [5, 4], [5, -4]].map(([a, b], i) => (
          <g key={i}>{s.linie(s.P3(x + a, y + b, z - 6), s.P3(x + a, y + b, h), P.balken, 2.4)}</g>
        ))}
        {s.linie(s.P3(x - 5, y + 4, z - 1), s.P3(x + 5, y + 4, h - 2), P.balkenHell, 1.8)}
        {s.box(x - 6.5, y - 5.5, h, 13, 11, 2.4, HOLZ)}
        {s.linie(s.P3(x - 5.6, y - 4.6, h + 2), s.P3(x - 5.6, y - 4.6, h + 18), P.balken, 2)}
        {s.linie(s.P3(x + 5.6, y - 4.6, h + 2), s.P3(x + 5.6, y - 4.6, h + 18), P.balken, 2)}
        {/* a spyglass on the rail */}
        {strich(`M${p[0] - 4} ${p[1] + 1} l13 -5`, P.goldTief, 4.4)}
        {strich(`M${p[0] + 5} ${p[1] - 2.6} l5 -2`, P.gold, 5)}
        {s.linie(s.P3(x - 6, y + 5, h + 8), s.P3(x + 6, y + 5, h + 8), P.balkenHell, 2.2)}
        {s.linie(s.P3(x + 6, y - 5, h + 8), s.P3(x + 6, y + 5, h + 8), P.balkenHell, 2.2)}
        {[[-6, 5], [0, 5], [6, 5], [6, 0], [6, -5]].map(([a, b], i) => (
          <g key={i}>{s.linie(s.P3(x + a, y + b, h + 2), s.P3(x + a, y + b, h + 8), P.balkenHell, 2)}</g>
        ))}
        {s.linie(s.P3(x - 5.6, y + 4.6, h + 8), s.P3(x - 5.6, y + 4.6, h + 18), P.balken, 2)}
        {s.linie(s.P3(x + 5.6, y + 4.6, h + 8), s.P3(x + 5.6, y + 4.6, h + 18), P.balken, 2)}
        {s.zeltdach(x - 6, y - 5, h + 18, 12, 10, 9, dachVon(l), 2, l?.fahne ?? true)}
      </g>
    );
  },
  "m-ballon": (s, x, y, z) => {
    const p = s.P3(x, y, z);
    const [cx, cy] = [p[0] + 2, p[1] - 52];
    return (
      <g>
        {strich(`M${p[0]} ${p[1]} q6 -8 2 -16`, P.balken, 1.6)}
        <g className="lq-schwebt">
          {strich(`M${cx - 9} ${cy + 13} L${cx - 4.4} ${cy + 27} M${cx + 9} ${cy + 13} L${cx + 4.4} ${cy + 27}`, P.balken, 1.4)}
          <path d={`M${cx} ${cy - 19} C${cx + 25} ${cy - 19} ${cx + 23} ${cy + 6} ${cx + 8} ${cy + 17} H${cx - 8} C${cx - 23} ${cy + 6} ${cx - 25} ${cy - 19} ${cx} ${cy - 19}Z`} fill={P.gold} />
          <path d={`M${cx} ${cy - 19} C${cx + 12} ${cy - 19} ${cx + 12} ${cy + 6} ${cx + 4} ${cy + 17} H${cx - 4} C${cx - 12} ${cy + 6} ${cx - 12} ${cy - 19} ${cx} ${cy - 19}Z`} fill={P.rot} />
          <path d={`M${cx + 5} ${cy - 18.6} C${cx + 25} ${cy - 17} ${cx + 23} ${cy + 6} ${cx + 8} ${cy + 17} H${cx + 3} C${cx + 14} ${cy + 4} ${cx + 15} ${cy - 12} ${cx + 5} ${cy - 18.6}Z`} fill={P.schatten} opacity={0.18} />
          <path d={`M${cx - 14} ${cy - 9} q3 -6 7 -7`} fill="none" stroke={P.goldHell} strokeWidth={2.6} strokeLinecap="round" />
          <path d={zacken(cx, cy - 2, 6)} fill={P.goldHell} />
          <path d={`M${cx - 5.6} ${cy + 26} h11.2 l-1.4 8 h-8.4Z`} fill={P.holz} />
          <path d={`M${cx + 0.6} ${cy + 26} h5 l-1.4 8 h-3.6Z`} fill={P.holzTief} />
          {strich(`M${cx - 6} ${cy + 26} h12`, P.holzHell, 2.2)}
          <path className="lq-flamme" style={{ transformOrigin: `${cx}px ${cy + 23}px` }} d={`M${cx} ${cy + 23} q-3.4 -1 -1 -6 q3.6 2 1 6Z`} fill={P.orange} data-licht="" />
        </g>
      </g>
    );
  },
  "m-wolkenschloss": (s, x, y, z) => {
    const p = s.P3(x, y, z + 13);
    const [cx, cy] = p;
    const turm = (dx: number, b: number, h: number, f: string, ft: string) => (
      <g>
        <path d={`M${cx + dx - b} ${cy} v${-h} h${2 * b} v${h}Z`} fill={P.creme} />
        <path d={`M${cx + dx + b * 0.2} ${cy} v${-h} h${b * 0.8} v${h}Z`} fill={P.sand} />
        <path d={`M${cx + dx - b - 1.6} ${cy - h} L${cx + dx} ${cy - h - b * 2.6} L${cx + dx + b + 1.6} ${cy - h}Z`} fill={f} />
        <path d={`M${cx + dx + b * 0.2} ${cy - h} L${cx + dx} ${cy - h - b * 2.6} L${cx + dx + b + 1.6} ${cy - h}Z`} fill={ft} />
        {kreis([cx + dx, cy - h - b * 2.6 - 1.4], 1.7, P.gold, { "data-licht": "" })}
        <path d={`M${cx + dx - 1.5} ${cy - h * 0.5} v-3 a1.5 1.6 0 0 1 3 0 v3Z`} fill={s.wetter.nacht ? P.licht : P.blauTief} data-licht={s.wetter.nacht ? "" : undefined} />
      </g>
    );
    return (
      <g className="lq-schwebt">
        {turm(-9, 4, 15, P.rosa, P.rosaTief)}
        {turm(9.4, 4, 17, P.tuerkis, P.tuerkisTief)}
        {turm(0, 5.4, 25, P.lila, P.lilaTief)}
        <path d={`M${cx - 3} ${cy + 1} v-5 a3 3.2 0 0 1 6 0 v5Z`} fill={P.goldTief} />
        {/* the cloud it stands on */}
        <path d={`M${cx - 21} ${cy + 6} a6 6 0 0 1 3 -11 a7 7 0 0 1 11 -2 a8 8 0 0 1 13 0 a7 7 0 0 1 11 3 a6 6 0 0 1 2 10 q-20 8 -40 0Z`} fill={P.wolkeHell} />
        <path d={`M${cx - 21} ${cy + 6} q8 -1 14 1 q8 -3 15 -1 q7 -3 11 0 q-20 8 -40 0Z`} fill={P.wolkeTief} />
        {funkeln([[cx - 19, cy - 20], [cx + 19, cy - 27], [cx + 3, cy - 46]])}
      </g>
    );
  },
};

/** Where the annex stands per stage (back corner on the plot, at the right wall) and the roof's place (x, y, height).
 *  The tent has neither. */
export const ANBAU_ORT: ({ anbau: [number, number]; dach: [number, number, number] } | null)[] = [
  null,
  { anbau: [43.5, 20], dach: [22, 34, 24] },
  { anbau: [48, 21], dach: [30, 37, 37.4] },
  { anbau: [50, 21], dach: [30, 37, 48.5] },
  { anbau: [35.5, 26], dach: [19, 44, 42.3] },
];

/** Frames of the single pictures (lists, chests): x, y, width, height around the piece at (0, 0). */
export const ANBAU_RAHMEN: Record<string, [number, number, number]> = {
  "m-schuppen": [-20, -25, 42],
  "m-gewaechshaus": [-20, -23, 40],
  "m-backofen": [-21, -29, 45],
  "m-rundturm": [-34, -64, 84],
  "m-windmuehle": [-30, -47, 66],
  "m-sternkuppel": [-26, -44, 64],
  "m-kristallturm": [-34, -64, 84],
  "m-dachgaube": [-15, -17, 28],
  "m-dachgarten": [-16, -20, 34],
  "m-taubenschlag": [-17, -33, 40],
  "m-windrad": [-20, -40, 44],
  "m-ausguck": [-29, -61, 72],
  "m-ballon": [-31, -74, 78],
  "m-wolkenschloss": [-32, -62, 66],
};
