// The children's own houses in the class village (Klassendorf Teil B1, decided 25.11.2026): five stages from the tent
// to the tower house (HAUS_STUFEN in ../dorf.ts), each drawn into one plot of GRUND × GRUND at (x, y) with the parts of
// iso.tsx, so they match the village buildings. Stages grow in footprint, height and material.
// Häuser gestalten (25.11.2026): every house has a look (AUSSEHEN in ../dorf.ts): colours of roof, walls, door and
// flag, and on the free strips of the plot a fence (front edges), a garden (right) and one decoration (front).
import type { ReactNode } from "react";
import { aussehenVon, HAUS_STUFEN, type Aussehen } from "../dorf";
import { GRUND } from "../dorfplan";
import type { Aussen } from "../moebel";
import { baum, laterne, rauch, wimpel } from "./dorfdeko";
import type { GelaendeTeil } from "./gelaende";
import { ANBAU_BILD, ANBAU_ORT, ANBAU_RAHMEN, DACH_BILD } from "./anbauten";
import { aussenBild } from "./moebelAussen";
import { BRUCH, HOLZ, isoStift, PUTZ, SCHIEFER, STROH, ZIEGEL, type DachTon, type Flaechen, type IsoStift, type Pt, type TuerTon } from "./iso";
import { P } from "./stil";

export { GRUND };

/** A look turned into colours and parts, ready to draw. */
export interface HausLook {
  dach: DachTon;
  holz: Flaechen;
  putz: Flaechen;
  tuer: TuerTon;
  fahne: string;
  zaun: number;
  garten: number;
  deko: number;
  fenster: number;
  weg: number;
  licht: number;
  first: number;
}

/** Colours by choice, in the order of AUSSEHEN (../dorf.ts). */
export const DACH_TOENE: DachTon[] = [
  ZIEGEL,
  STROH,
  SCHIEFER,
  { vorn: P.blatt, seite: P.blattTief, kante: P.gruenTief, licht: P.blattHell },
  { vorn: P.lila, seite: P.lilaTief, kante: P.tinteTief, licht: P.lilaHell },
  { vorn: P.gold, seite: P.goldTief, kante: P.holzTief, licht: P.goldHell },
  { vorn: P.blau, seite: P.blauTief, kante: P.tinteTief, licht: P.blauHell },
  { vorn: P.rosa, seite: P.rosaTief, kante: P.rotTief, licht: P.rosaHell },
  { vorn: P.tinte, seite: P.tinteTief, kante: P.nachtTief, licht: P.tinteHell },
  { vorn: P.tuerkis, seite: P.tuerkisTief, kante: P.gruenTief, licht: P.tuerkisHell },
];
export const HOLZ_TOENE: Flaechen[] = [
  HOLZ,
  { top: P.rot, links: P.rotTief, rechts: P.ziegelKante },
  { top: P.schieferHell, links: P.schiefer, rechts: P.schieferTief },
  { top: P.gruenHell, links: P.gruen, rechts: P.gruenTief },
  { top: P.gold, links: P.goldTief, rechts: P.holzTief },
  { top: P.lilaHell, links: P.lila, rechts: P.lilaTief },
  { top: P.rosaHell, links: P.rosa, rechts: P.rosaTief },
  { top: P.tuerkisHell, links: P.tuerkis, rechts: P.tuerkisTief },
  { top: P.wolkeHell, links: P.wolke, rechts: P.wolkeTief },
  { top: P.tinteHell, links: P.tinte, rechts: P.tinteTief },
];
export const PUTZ_TOENE: Flaechen[] = [
  PUTZ,
  { top: P.putzRosaHell, links: P.putzRosa, rechts: P.putzRosaTief },
  { top: P.putzBlauHell, links: P.putzBlau, rechts: P.putzBlauTief },
  { top: P.putzMintHell, links: P.putzMint, rechts: P.putzMintTief },
  { top: P.putzGelbHell, links: P.putzGelb, rechts: P.putzGelbTief },
  { top: P.putzLilaHell, links: P.putzLila, rechts: P.putzLilaTief },
  { top: P.rosaHell, links: P.rosa, rechts: P.rosaTief },
  { top: P.tuerkisHell, links: P.tuerkis, rechts: P.tuerkisTief },
  { top: P.wolkeHell, links: P.wolke, rechts: P.wolkeTief },
  { top: P.tinteHell, links: P.tinte, rechts: P.tinteTief },
];
export const TUER_TOENE: TuerTon[] = [
  { brett: P.leder, leiste: P.lederHell },
  { brett: P.rotTief, leiste: P.rot },
  { brett: P.blauTief, leiste: P.blau },
  { brett: P.gruenTief, leiste: P.gruenHell },
  { brett: P.goldTief, leiste: P.gold },
  { brett: P.lilaTief, leiste: P.lila },
  { brett: P.rosaTief, leiste: P.rosaHell },
  { brett: P.tuerkisTief, leiste: P.tuerkisHell },
  { brett: P.wolkeTief, leiste: P.wolkeHell },
  { brett: P.tinteTief, leiste: P.tinteHell },
];
export const FAHNEN_TOENE = [P.rot, P.blau, P.gold, P.gruenHell, P.lila, P.rosa, P.tuerkis, P.orange, P.wolke, P.tinte];
/** The swatch shown for each colour choice in „Haus gestalten“ (the colour a child sees first). */
export const FARBMUSTER: Record<"dach" | "wand" | "tuer" | "fahne", string[]> = {
  dach: DACH_TOENE.map((d) => d.vorn),
  wand: HOLZ_TOENE.map((h, i) => (i === 0 ? P.holz : h.links)),
  tuer: TUER_TOENE.map((t) => t.brett),
  fahne: FAHNEN_TOENE,
};

export const hausLook = (a: Aussehen): HausLook => ({
  dach: DACH_TOENE[a.dach] ?? ZIEGEL,
  holz: HOLZ_TOENE[a.wand] ?? HOLZ,
  putz: PUTZ_TOENE[a.wand] ?? PUTZ,
  tuer: TUER_TOENE[a.tuer] ?? TUER_TOENE[0],
  fahne: FAHNEN_TOENE[a.fahne] ?? P.rot,
  zaun: a.zaun,
  garten: a.garten,
  deko: a.deko,
  fenster: a.fenster,
  weg: a.weg,
  licht: a.licht,
  first: a.first,
});

/** The plain look of each stage (its own materials, nothing around it), for the workshop. */
export const standardAussehen = (stufe: number): Aussehen => ({
  dach: [0, 1, 0, 0, 2][stufe] ?? 0,
  wand: 0,
  tuer: 0,
  fahne: 0,
  zaun: 0,
  garten: 0,
  deko: 0,
  fenster: 0,
  weg: 0,
  licht: 0,
  first: 0,
});

export type HausBau = (s: IsoStift, x: number, y: number, l: HausLook) => ReactNode;

const kreis = (p: Pt, r: number, fill: string, rest: Record<string, unknown> = {}) => <circle cx={p[0]} cy={p[1]} r={r} fill={fill} {...rest} />;

/** Stage 0: a canvas tent with a pennant and a small campfire. */
const zelt: HausBau = (s, x, y, l) => {
  const a = x + 12;
  const b = y + 14;
  const w = 26;
  const d = 22;
  const h = 22;
  const m = b + d / 2;
  const spitze = s.P3(a + w, m, h + 8);
  const f = s.P3(x + 47, y + 46, 0);
  return (
    <g>
      {s.schlag(a, b, w, d, 16)}
      {s.poly([s.P3(a + w, b, 0), s.P3(a + w, b + d, 0), s.P3(a + w, m, h)], P.sandTief)}
      {s.poly([s.P3(a + w, m - 5, 0), s.P3(a + w, m + 5, 0), s.P3(a + w, m, 13)], P.dunkel)}
      {s.poly([s.P3(a, b + d, 0), s.P3(a + w, b + d, 0), s.P3(a + w, m, h), s.P3(a, m, h)], P.sand)}
      {s.linie(s.P3(a + w / 2, b + d, 0), s.P3(a + w / 2, m, h), P.sandTief, 2)}
      {s.linie(s.P3(a, m, h), s.P3(a + w, m, h), s.wetter.schnee ? P.schnee : P.sandHell, 3.5)}
      {s.linie(s.P3(a, m, h - 2), s.P3(a, m, h + 6), P.balken, 3)}
      {s.linie(s.P3(a + w, m, h - 2), s.P3(a + w, m, h + 8), P.balken, 3)}
      <g className="lq-fahne">
        <path d={`M${spitze[0]} ${spitze[1]} l13 4 -13 5Z`} fill={l.fahne} />
      </g>
      {s.linie([f[0] - 7, f[1] + 1], [f[0] + 7, f[1] - 2], P.balkenTief, 3.5)}
      {s.linie([f[0] - 7, f[1] - 2], [f[0] + 7, f[1] + 1], P.balken, 3.5)}
      <path d={`M${f[0] - 5} ${f[1]} q0 -8 5 -15 q5 7 5 15 Z`} fill={P.orange} data-licht="" />
      <path d={`M${f[0] - 2.5} ${f[1]} q0 -4 2.5 -8 q2.5 4 2.5 8 Z`} fill={P.gelb} data-licht="" />
      {kreis([f[0] - 9, f[1] + 2], 2.5, P.bruch)}
      {kreis([f[0] + 9, f[1] + 1], 2.5, P.bruchTief)}
      {kreis([f[0], f[1] + 5], 2.5, P.bruch)}
    </g>
  );
};

/** Horizontal logs on both visible faces of a box (hut). */
const balkenreihen = (s: IsoStift, a: number, b: number, w: number, d: number, z0: number, z1: number) =>
  Array.from({ length: Math.floor((z1 - z0) / 4) - 1 }, (_, i) => z0 + 4 * (i + 1)).map((zz) => (
    <g key={zz}>
      {s.linie(s.P3(a, b + d, zz), s.P3(a + w, b + d, zz), P.balkenTief, 1.5, 0.6)}
      {s.linie(s.P3(a + w, b, zz), s.P3(a + w, b + d, zz), P.balkenTief, 1.5, 0.5)}
    </g>
  ));

/** Stage 1: a small log hut. */
const huette: HausBau = (s, x, y, l) => {
  const a = x + 13;
  const b = y + 15;
  const w = 28;
  const d = 24;
  const h = 16;
  return (
    <g>
      {s.schlag(a, b, w, d, 30)}
      {s.box(a, b, 0, w, d, h, l.holz)}
      {balkenreihen(s, a, b, w, d, 0, h)}
      {s.tuer(a + 8, b + d, 0, 10, 13, l.tuer)}
      {s.fenster("R", b + 8, a + w, 6, 8, 7)}
      {s.tiefe(a, b, 0, w, d, h)}
      {s.band(a, b, h, w, d, 8)}
      {s.satteldach(a, b, h, w, d, 20, l.dach, 5, false, l.holz.rechts)}
      {wimpel(s.P3(a - 5, b + d / 2, h + 20), l.fahne)}
    </g>
  );
};

/** Upright planks on both visible faces (wooden house). */
const bretter = (s: IsoStift, a: number, b: number, w: number, d: number, z0: number, z1: number) => (
  <g>
    {Array.from({ length: Math.floor(w / 6) - 1 }, (_, i) => a + 6 * (i + 1)).map((xx) => (
      <g key={`l${xx}`}>{s.linie(s.P3(xx, b + d, z0), s.P3(xx, b + d, z1), P.balkenTief, 1.5, 0.6)}</g>
    ))}
    {Array.from({ length: Math.floor(d / 6) - 1 }, (_, i) => b + 6 * (i + 1)).map((yy) => (
      <g key={`r${yy}`}>{s.linie(s.P3(a + w, yy, z0), s.P3(a + w, yy, z1), P.balkenTief, 1.5, 0.5)}</g>
    ))}
  </g>
);

/** Stage 2: a wooden house of planks on a low stone plinth, with a chimney. */
const holzhaus: HausBau = (s, x, y, l) => {
  const a = x + 10;
  const b = y + 13;
  const w = 36;
  const d = 30;
  const h = 22;
  return (
    <g>
      {s.schlag(a, b, w, d, 40)}
      {s.box(a, b, 0, w, d, 5, BRUCH)}
      {s.box(a, b, 5, w, d, h, l.holz)}
      {bretter(s, a, b, w, d, 5, 5 + h)}
      {s.tuer(a + 6, b + d, 5, 11, 16, l.tuer)}
      {s.fenster("L", a + 23, b + d, 13, 9, 9)}
      {s.fenster("R", b + 11, a + w, 13, 9, 9)}
      {s.tiefe(a, b, 0, w, d, 5 + h)}
      {s.band(a, b, 5 + h, w, d, 10)}
      {s.satteldach(a, b, 5 + h, w, d, 26, l.dach, 6, false, l.holz.rechts)}
      {s.box(a + 24, b + 4, 44, 6, 6, 16, BRUCH)}
      {s.tiefe(a + 24, b + 4, 44, 6, 6, 16)}
      {rauch(s.P3(a + 27, b + 7, 62))}
      {wimpel(s.P3(a - 6, b + d / 2, 5 + h + 26), l.fahne)}
    </g>
  );
};

/** Stage 3: a timber-framed house: stone ground floor, plastered upper floor with dark beams, chimney. */
const fachwerk: HausBau = (s, x, y, l) => {
  const a = x + 9;
  const b = y + 12;
  const w = 38;
  const d = 30;
  return (
    <g>
      {s.schlag(a, b, w, d, 50)}
      {s.box(a, b, 0, w, d, 18, BRUCH)}
      {s.tuer(a + 6, b + d, 1, 11, 15, l.tuer)}
      {s.fenster("L", a + 24, b + d, 6, 9, 9)}
      {s.fenster("R", b + 11, a + w, 6, 9, 9)}
      {s.tiefe(a, b, 0, w, d, 18)}
      {s.band(a, b, 18, w, d, 8)}
      {s.box(a - 2, b - 2, 19, w + 4, d + 4, 18, l.putz)}
      {s.fachL(a - 2, a + w + 2, b + d + 2, 19, 37, 14)}
      {s.fachR(a + w + 2, b - 2, b + d + 2, 19, 37, 14)}
      {s.fenster("L", a + 5, b + d + 2, 23, 8, 10)}
      {s.fenster("L", a + 25, b + d + 2, 23, 8, 10)}
      {s.fenster("R", b + 12, a + w + 2, 23, 8, 10)}
      {s.tiefe(a - 2, b - 2, 19, w + 4, d + 4, 18)}
      {s.band(a - 2, b - 2, 37, w + 4, d + 4, 8)}
      {s.satteldach(a - 2, b - 2, 37, w + 4, d + 4, 28, l.dach, 7, true, l.putz.rechts)}
      {s.box(a + 26, b + 5, 56, 7, 7, 18, BRUCH)}
      {s.tiefe(a + 26, b + 5, 56, 7, 7, 18)}
      {rauch(s.P3(a + 29.5, b + 8.5, 76))}
      {wimpel(s.P3(a - 9, b - 2 + (d + 4) / 2, 65), l.fahne)}
    </g>
  );
};

/** Stage 4: a timber-framed house with a stone tower behind it and a flag on the tower. */
const turmhaus: HausBau = (s, x, y, l) => {
  const tx = x + 38;
  const ty = y + 2;
  const t = 14;
  const th = 58;
  const a = x + 5;
  const b = y + 24;
  const w = 28;
  const d = 24;
  return (
    <g>
      {s.schlag(tx, ty, t, t, 50)}
      {s.schlag(a, b, w, d, 40)}
      {s.box(tx, ty, 0, t, t, th, BRUCH)}
      {s.fenster("L", tx + 4, ty + t, 38, 6, 9)}
      {s.fenster("R", ty + 4, tx + t, 22, 6, 9)}
      {s.tiefe(tx, ty, 0, t, t, th)}
      {s.band(tx, ty, th, t, t, 8)}
      {s.zeltdach(tx, ty, th, t, t, 28, l.dach, 4, l.fahne)}
      {s.box(a, b, 0, w, d, 16, BRUCH)}
      {s.tuer(a + 5, b + d, 1, 10, 13, l.tuer)}
      {s.fenster("L", a + 19, b + d, 5, 7, 8)}
      {s.fenster("R", b + 8, a + w, 5, 8, 8)}
      {s.tiefe(a, b, 0, w, d, 16)}
      {s.band(a, b, 16, w, d, 8)}
      {s.box(a - 2, b - 2, 17, w + 4, d + 4, 15, l.putz)}
      {s.fachL(a - 2, a + w + 2, b + d + 2, 17, 32, 14)}
      {s.fachR(a + w + 2, b - 2, b + d + 2, 17, 32, 14)}
      {s.fenster("L", a + 4, b + d + 2, 20, 7, 9)}
      {s.fenster("L", a + 20, b + d + 2, 20, 7, 9)}
      {s.fenster("R", b + 10, a + w + 2, 20, 8, 9)}
      {s.tiefe(a - 2, b - 2, 17, w + 4, d + 4, 15)}
      {s.band(a - 2, b - 2, 32, w + 4, d + 4, 8)}
      {s.satteldach(a - 2, b - 2, 32, w + 4, d + 4, 24, l.dach, 4, true, l.putz.rechts)}
    </g>
  );
};

/** Drawings by stage (index = HAUS_STUFEN). */
export const HAUS_BILD: HausBau[] = [zelt, huette, holzhaus, fachwerk, turmhaus];
/** Where the door leads out (world x on the plot) and where the house front ends (world y), per stage. */
const TUER_WEG: [number, number][] = [
  [0, 0],
  [26, 39],
  [21.5, 43],
  [20.5, 44],
  [15, 50],
];
/** Screen height of the tallest point above the plot centre, per stage (for signs above the roof). */
export const HAUS_HOEHE = [52, 54, 72, 92, 118];

// — Around the house: fence, garden, decoration —

const HECKE: Flaechen = { top: P.blatt, links: P.blattTief, rechts: P.gruenTief };
const ERDE: Flaechen = { top: P.holzTief, links: P.leder, rechts: P.lederTief };

/** One straight fence piece from (x0, y0) to (x1, y1) on the ground, along x or along y. */
function zaunStueck(s: IsoStift, art: number, x0: number, y0: number, x1: number, y1: number, k: string) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const entlangX = y0 === y1;
  const at = (t: number, z: number) => s.P3(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z);
  const schnee = s.wetter.schnee;
  if (art === 5) {
    // a rose hedge: the hedge with blossoms on top
    const m = Math.max(1, Math.round(len / 9));
    return (
      <g key={k}>
        {zaunStueck(s, 2, x0, y0, x1, y1, 'h')}
        {!schnee &&
          Array.from({ length: m }, (_, i) => {
            const p = at((i + 0.5) / m, 8 + (i % 2));
            return <circle key={i} cx={p[0]} cy={p[1]} r={2.3} fill={[P.rosa, P.rot, P.wolkeHell][i % 3]} />;
          })}
      </g>
    );
  }
  if (art === 2 || art === 4) {
    const c = art === 2 ? (schnee ? { ...HECKE, top: P.schnee } : HECKE) : schnee ? { ...BRUCH, top: P.schnee } : BRUCH;
    const hh = art === 2 ? 8 : 7;
    return <g key={k}>{entlangX ? s.box(x0, y0 - 3, 0, x1 - x0, 6, hh, c) : s.box(x0 - 3, y0, 0, 6, y1 - y0, hh, c)}</g>;
  }
  const schritt = art === 3 ? 5 : 10;
  const n = Math.max(1, Math.round(len / schritt));
  const pfosten = art === 6 ? P.gold : art === 3 ? P.wolke : P.balken;
  const latte = art === 6 ? P.goldTief : art === 3 ? P.wolkeTief : P.holzTief;
  return (
    <g key={k}>
      {s.linie(at(0, art === 3 ? 7 : 5), at(1, art === 3 ? 7 : 5), latte, 3)}
      {Array.from({ length: n + 1 }, (_, i) => (
        <g key={i}>{s.linie(at(i / n, 0), at(i / n, art === 3 ? 13 : 14), pfosten, art === 3 ? 2.6 : 3.5)}</g>
      ))}
      {(art === 1 || art === 6) && s.linie(at(0, 10), at(1, 10), latte, 3)}
      {art === 6 && Array.from({ length: n + 1 }, (_, i) => <g key={`k${i}`}>{kreis(at(i / n, 15), 2.4, P.goldHell)}</g>)}
    </g>
  );
}

/** The fence along both front edges of the plot, open where the path leaves the door. */
function zaun(s: IsoStift, art: number, x: number, y: number) {
  if (!art) return null;
  const R = GRUND - 2;
  return (
    <g>
      {zaunStueck(s, art, x + R, y + 2, x + R, y + R, "r")}
      {zaunStueck(s, art, x + 2, y + R, x + 8, y + R, "a")}
      {zaunStueck(s, art, x + 32, y + R, x + R, y + R, "b")}
    </g>
  );
}

/** A circle on the ground of world radius r around (cx, cy). */
const rund = (s: IsoStift, cx: number, cy: number, r: number, z = 0) =>
  Array.from({ length: 16 }, (_, i) => s.P3(cx + Math.cos((i / 16) * Math.PI * 2) * r, cy + Math.sin((i / 16) * Math.PI * 2) * r, z));

/** The garden on the right strip of the plot. */
function garten(s: IsoStift, art: number, x: number, y: number) {
  const schnee = s.wetter.schnee;
  if (art === 1 || art === 2) {
    const beet = schnee ? { ...ERDE, top: P.schnee } : ERDE;
    const punkte: [number, number][] = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) punkte.push([x + 51.5 + i * 3.5, y + 26.5 + j * 4.2]);
    return (
      <g>
        {s.box(x + 49, y + 24, 0, 12, 19, 3, beet)}
        {!schnee &&
          punkte.map(([a, b], i) => (
            <g key={i}>
              {art === 1
                ? kreis(s.P3(a, b, 5), 2.2, [P.rosa, P.gelb, P.rot, P.wolkeHell][i % 4])
                : kreis(s.P3(a, b, 5), 2.4, i % 3 === 0 ? P.orange : i % 2 ? P.blatt : P.blattHell)}
            </g>
          ))}
      </g>
    );
  }
  if (art === 3) {
    const p = s.P3(x + 56, y + 24, 0);
    return (
      <g>
        {baum(p, 0.95, schnee)}
        {!schnee && [[-6, -32], [5, -36], [-1, -27], [7, -27]].map(([dx, dy], i) => <g key={i}>{kreis([p[0] + dx, p[1] + dy], 2.2, P.rot)}</g>)}
      </g>
    );
  }
  if (art === 5) {
    // three sunflowers in a row
    return (
      <g>
        {[26, 34, 42].map((dy, i) => {
          const p = s.P3(x + 56, y + dy, 0);
          const h = 22 + (i % 2) * 5;
          return (
            <g key={i}>
              <path d={`M${p[0]} ${p[1]} v${-h}`} stroke={schnee ? P.holzTief : P.gruen} strokeWidth={2.4} strokeLinecap="round" fill="none" />
              {!schnee && <path d={`M${p[0]} ${p[1] - 8} q6 -5 8 0 q-4 4 -8 0Z`} fill={P.gruenHell} />}
              {kreis([p[0], p[1] - h], 5.5, schnee ? P.schnee : P.gelb)}
              {kreis([p[0], p[1] - h], 2.8, P.leder)}
            </g>
          );
        })}
      </g>
    );
  }
  if (art === 6) {
    // a pumpkin patch
    return (
      <g>
        {s.box(x + 49, y + 24, 0, 12, 19, 2, schnee ? { ...ERDE, top: P.schnee } : ERDE)}
        {[
          [53, 28, 5],
          [58, 34, 4],
          [53, 39, 4.5],
        ].map(([dx, dy, r], i) => {
          const p = s.P3(x + dx, y + dy, 2);
          return (
            <g key={i}>
              <ellipse cx={p[0]} cy={p[1] - r * 0.7} rx={r * 1.25} ry={r} fill={P.orange} />
              <path d={`M${p[0] + r * 0.45} ${p[1] - r * 1.6} q${r * 0.9} ${r * 0.9} 0 ${r * 1.8} a${r * 1.25} ${r} 0 0 0 ${r * 0.75} ${-r * 0.9} q0 ${-r * 0.6} ${-r * 0.75} ${-r * 0.9}Z`} fill={P.orangeTief} />
              <path d={`M${p[0]} ${p[1] - r * 1.6} q0 -3 2.5 -3.5`} stroke={P.gruen} strokeWidth={2} strokeLinecap="round" fill="none" />
            </g>
          );
        })}
      </g>
    );
  }
  if (art === 7) {
    // a cherry tree in blossom
    const p = s.P3(x + 56, y + 26, 0);
    return (
      <g>
        <path d={`M${p[0]} ${p[1]} v-18`} stroke={P.balken} strokeWidth={4.5} strokeLinecap="round" />
        {kreis([p[0] - 7, p[1] - 24], 9, schnee ? P.wolke : P.rosa)}
        {kreis([p[0] + 8, p[1] - 23], 9, schnee ? P.wolkeTief : P.rosaTief)}
        {kreis([p[0], p[1] - 31], 11, schnee ? P.schnee : P.rosa)}
        {kreis([p[0] - 4, p[1] - 34], 4.5, schnee ? P.weiss : P.rosaHell)}
        {!schnee && [[-10, 2], [6, 4], [12, -1]].map(([dx, dy], i) => <g key={i}>{kreis([p[0] + dx, p[1] + dy], 1.5, P.rosaHell)}</g>)}
      </g>
    );
  }
  if (art === 4) {
    const c = s.P3(x + 55, y + 34, 0);
    return (
      <g>
        {s.poly(rund(s, x + 55, y + 34, 8.5), schnee ? P.eisTief : P.wasserTief)}
        {s.poly(rund(s, x + 55.5, y + 34.5, 7), schnee ? P.eis : P.wasser)}
        {schnee ? (
          s.linie([c[0] - 5, c[1] + 1], [c[0] + 2, c[1] - 2], P.eisHell, 2.5)
        ) : (
          <g>
            <ellipse cx={c[0] + 3} cy={c[1] + 1} rx={3.5} ry={2} fill={P.blatt} />
            {s.linie([c[0] - 6, c[1] - 1], [c[0] - 1, c[1] - 3], P.wasserHell, 2)}
          </g>
        )}
      </g>
    );
  }
  return null;
}

/** One decoration on the front strip, right of the path. */
function schmuck(s: IsoStift, art: number, x: number, y: number) {
  const p = s.P3(x + 44, y + 56, 0);
  if (art === 1) return laterne(p, s.wetter.nacht);
  if (art === 2)
    return (
      <g>
        {s.linie(s.P3(x + 36, y + 57, 0), s.P3(x + 36, y + 57, 5), P.balken, 2.5)}
        {s.linie(s.P3(x + 48, y + 57, 0), s.P3(x + 48, y + 57, 5), P.balken, 2.5)}
        {s.box(x + 35, y + 53, 5, 14, 5, 2, HOLZ)}
        {s.box(x + 35, y + 52, 7, 14, 1.5, 7, HOLZ)}
      </g>
    );
  if (art === 3)
    return (
      <g>
        {[[-7, 0], [5, -2]].map(([dx, dy], i) => (
          <g key={i}>
            <rect x={p[0] + dx - 5} y={p[1] + dy - 12} width={10} height={12} rx={3} fill={i ? P.holzTief : P.holz} />
            <rect x={p[0] + dx - 5} y={p[1] + dy - 9} width={10} height={2} fill={P.balken} />
            <rect x={p[0] + dx - 5} y={p[1] + dy - 4} width={10} height={2} fill={P.balken} />
            <ellipse cx={p[0] + dx} cy={p[1] + dy - 12} rx={5} ry={1.8} fill={P.holzHell} />
          </g>
        ))}
      </g>
    );
  if (art === 4)
    return (
      <g>
        <rect x={p[0] - 7} y={p[1] - 2} width={14} height={4} rx={2} fill={P.schatten} opacity={0.18} />
        <path d={`M${p[0] + 5} ${p[1] - 3} q8 -2 6 -12`} fill="none" stroke={P.fellTief} strokeWidth={2.5} strokeLinecap="round" />
        <ellipse cx={p[0]} cy={p[1] - 6} rx={5.5} ry={6} fill={P.fell} />
        <circle cx={p[0] - 1} cy={p[1] - 14} r={4.5} fill={P.fell} />
        <path d={`M${p[0] - 5} ${p[1] - 16} l1 -5 l3 3Z M${p[0] + 3} ${p[1] - 16} l-1 -5 l-3 3Z`} fill={P.fellTief} />
        <ellipse cx={p[0] - 1} cy={p[1] - 5} rx={3} ry={3.5} fill={P.fellHell} />
        <circle cx={p[0] - 2.6} cy={p[1] - 14.5} r={0.9} fill={P.auge} />
        <circle cx={p[0] + 0.8} cy={p[1] - 14.5} r={0.9} fill={P.auge} />
      </g>
    );
  if (art === 5)
    return (
      <g>
        {s.box(x + 37, y + 51, 0, 11, 11, 8, BRUCH)}
        {s.poly([s.P3(x + 39, y + 53, 8), s.P3(x + 46, y + 53, 8), s.P3(x + 46, y + 60, 8), s.P3(x + 39, y + 60, 8)], s.wetter.schnee ? P.eis : P.wasserTief)}
        {s.linie(s.P3(x + 38, y + 56.5, 8), s.P3(x + 38, y + 56.5, 24), P.balken, 2.5)}
        {s.linie(s.P3(x + 47, y + 56.5, 8), s.P3(x + 47, y + 56.5, 24), P.balkenTief, 2.5)}
        {s.satteldach(x + 38, y + 52, 24, 9, 9, 8, ZIEGEL, 2, false)}
      </g>
    );
  if (art === 6)
    // letter box with its flag up
    return (
      <g>
        {s.linie(p, [p[0], p[1] - 13], P.balken, 3)}
        <path d={`M${p[0] - 7} ${p[1] - 12} v-6 a5 5 0 0 1 5 -5 h9 v11Z`} fill={P.rot} />
        <path d={`M${p[0] + 7} ${p[1] - 12} v-11 a4 5 0 0 0 -4 5 v6Z`} fill={P.rotTief} />
        <path d={`M${p[0] - 4} ${p[1] - 17} h4`} stroke={P.wolkeHell} strokeWidth={1.8} strokeLinecap="round" />
      </g>
    );
  if (art === 7)
    // a sitting dog
    return (
      <g>
        <rect x={p[0] - 8} y={p[1] - 2} width={16} height={4} rx={2} fill={P.schatten} opacity={0.18} />
        <path className="lq-wedelt" d={`M${p[0] + 5} ${p[1] - 3} q8 0 8 -8`} fill="none" stroke={P.leder} strokeWidth={3} strokeLinecap="round" />
        <ellipse cx={p[0]} cy={p[1] - 7} rx={6} ry={7} fill={P.lederHell} />
        <ellipse cx={p[0] - 1} cy={p[1] - 5} rx={3} ry={4} fill={P.creme} />
        <circle cx={p[0] - 1} cy={p[1] - 16} r={5.5} fill={P.lederHell} />
        <path d={`M${p[0] - 6} ${p[1] - 19} q-4 3 -2 8 q3 0 3 -5Z M${p[0] + 4} ${p[1] - 19} q4 3 2 8 q-3 0 -3 -5Z`} fill={P.leder} />
        <ellipse cx={p[0] - 1.5} cy={p[1] - 13.5} rx={2.8} ry={2.2} fill={P.creme} />
        <circle cx={p[0] - 1.8} cy={p[1] - 14.4} r={1.1} fill={P.auge} />
        <circle cx={p[0] - 3.4} cy={p[1] - 17} r={0.9} fill={P.auge} />
        <circle cx={p[0] + 1} cy={p[1] - 17} r={0.9} fill={P.auge} />
      </g>
    );
  if (art === 8)
    // a garden gnome
    return (
      <g>
        <rect x={p[0] - 6} y={p[1] - 2} width={12} height={4} rx={2} fill={P.schatten} opacity={0.18} />
        <path d={`M${p[0] - 5} ${p[1]} q-1 -9 5 -10 q6 1 5 10Z`} fill={P.blau} />
        <circle cx={p[0]} cy={p[1] - 12} r={4} fill={P.haut0} />
        <path d={`M${p[0] - 4} ${p[1] - 11} q4 10 8 0 q-4 2 -8 0Z`} fill={P.wolkeHell} />
        <path d={`M${p[0] - 5} ${p[1] - 13} L${p[0] + 1} ${p[1] - 26} L${p[0] + 5} ${p[1] - 13}Z`} fill={P.rot} />
      </g>
    );
  if (art === 9)
    // a small sleeping fox
    return (
      <g>
        <ellipse cx={p[0]} cy={p[1]} rx={11} ry={3} fill={P.schatten} opacity={0.18} />
        <ellipse cx={p[0]} cy={p[1] - 5} rx={10} ry={6} fill={P.fell} />
        <path d={`M${p[0] + 9} ${p[1] - 5} q1 7 -12 6 q-3 -1 -1 -3 q7 1 7 -6Z`} fill={P.fellTief} />
        <circle cx={p[0] - 4.5} cy={p[1] - 0.5} r={2.6} fill={P.creme} />
        <circle cx={p[0] - 6} cy={p[1] - 6.5} r={4.8} fill={P.fellHell} />
        <path d={`M${p[0] - 10} ${p[1] - 8} l0 -6 l4 3Z M${p[0] - 3} ${p[1] - 9} l1 -5 l-4 2.5Z`} fill={P.fellTief} />
        <path d={`M${p[0] - 9} ${p[1] - 6} q1.4 1.4 2.8 0`} stroke={P.auge} strokeWidth={1.1} strokeLinecap="round" fill="none" />
      </g>
    );
  return null;
}

// — Dorf 2.0 (23.12.2026): windows, path, lights and the roof ridge —

const LADEN_FARBE = [null, P.rot, P.blau, P.gruen, null, P.gold];
/** The kit with other windows: shutters beside them, flower boxes under them or gold frames around them. */
function mitFenstern(s: IsoStift, art: number): IsoStift {
  if (!art) return s;
  return {
    ...s,
    fenster: (seite, a, E, z, b, h, hell) => {
      const Q = seite === 'L' ? (u: number, zz: number) => s.P3(u, E, zz) : (u: number, zz: number) => s.P3(E, u, zz);
      const feld = (u0: number, u1: number, z0: number, z1: number, farbe: string) => s.poly([Q(u0, z0), Q(u1, z0), Q(u1, z1), Q(u0, z1)], farbe);
      const bild = s.fenster(seite, a, E, z, b, h, hell);
      const farbe = LADEN_FARBE[art];
      if (art === 5) return <g>{feld(a - 1.6, a + b + 1.6, z - 1.6, z + h + 1.6, seite === 'L' ? P.gold : P.goldTief)}{bild}</g>;
      if (farbe)
        return (
          <g>
            {feld(a - 3.4, a - 0.4, z - 0.5, z + h + 0.5, farbe)}
            {feld(a + b + 0.4, a + b + 3.4, z - 0.5, z + h + 0.5, farbe)}
            {bild}
          </g>
        );
      return (
        <g>
          {bild}
          {feld(a - 1, a + b + 1, z - 3, z, P.leder)}
          {Array.from({ length: 4 }, (_, i) => (
            <g key={i}>{kreis(Q(a + ((i + 0.5) * b) / 4, z + 0.6), 1.7, s.wetter.schnee ? P.schnee : [P.rosa, P.gelb, P.rot, P.rosaHell][i])}</g>
          ))}
        </g>
      );
    },
  };
}

/** The path from the door to the front edge. */
function weg(s: IsoStift, art: number, x: number, y: number, tx: number, ty: number) {
  const laenge = GRUND - ty;
  const schnee = s.wetter.schnee;
  const grund = schnee ? P.wolke : [P.pflaster, P.holzTief, P.sand, null, P.sandHell, P.gold][art];
  return (
    <g>
      {grund && s.flaeche(x + tx - 4, y + ty, 8, laenge, grund)}
      {art === 1 && Array.from({ length: Math.floor(laenge / 3.4) }, (_, i) => <g key={i}>{s.flaeche(x + tx - 4, y + ty + i * 3.4 + 0.5, 8, 2.4, schnee ? P.wolkeHell : P.holz)}</g>)}
      {art === 3 && Array.from({ length: Math.floor(laenge / 5) }, (_, i) => <g key={i}>{s.poly(rund(s, x + tx + (i % 2 ? 1.4 : -1.4), y + ty + 2.6 + i * 5, 2.6), schnee ? P.wolke : P.bruchHell)}</g>)}
      {art === 4 && Array.from({ length: Math.floor(laenge / 3) }, (_, i) => <g key={i}>{kreis(s.P3(x + tx + (i % 2 ? 4.6 : -4.6), y + ty + 1.5 + i * 3, 1), 1.7, schnee ? P.schnee : [P.rosa, P.gelb, P.wolkeHell, P.lila][i % 4])}</g>)}
      {art === 5 && s.flaeche(x + tx - 1.4, y + ty, 2.8, laenge, P.goldHell)}
    </g>
  );
}

/** A garland between two poles along the front left edge: bulbs, lampions, pennants or stars (lit in the evening). */
function lichter(s: IsoStift, art: number, x: number, y: number) {
  if (!art) return null;
  const Y = y + GRUND - 2;
  const a = s.P3(x + 3, Y, 27);
  const b = s.P3(x + GRUND - 4, Y, 27);
  const punkt = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * 9];
  const n = art === 2 ? 5 : 8;
  const farben = [P.gelb, P.rosa, P.tuerkis, P.orange];
  return (
    <g>
      {s.linie(s.P3(x + 3, Y, 0), a, P.balken, 3)}
      {s.linie(s.P3(x + GRUND - 4, Y, 0), b, P.balken, 3)}
      <path d={`M${a[0]} ${a[1]} Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + 18} ${b[0]} ${b[1]}`} fill="none" stroke={P.balkenTief} strokeWidth={1.3} />
      {Array.from({ length: n }, (_, i) => {
        const p = punkt((i + 0.75) / (n + 0.5));
        const f = farben[i % 4];
        return (
          <g key={i} className={art === 3 ? undefined : 'lq-lichtpunkt'} style={{ animationDelay: `${(i % 4) * 0.4}s` }} data-licht={art === 3 ? undefined : ''}>
            {art === 1 && kreis([p[0], p[1] + 2.4], 2.6, f)}
            {art === 2 && <><ellipse cx={p[0]} cy={p[1] + 6} rx={4.4} ry={5} fill={[P.rot, P.orange, P.gelb][i % 3]} /><rect x={p[0] - 2} y={p[1] + 0.4} width={4} height={1.6} fill={P.balken} /></>}
            {art === 3 && <path d={`M${p[0] - 3} ${p[1]} h6 l-3 7Z`} fill={[P.rot, P.gelb, P.blau, P.gruenHell][i % 4]} />}
            {art === 4 && <path d={stern(p[0], p[1] + 4.5, 4.6)} fill={P.gelb} />}
          </g>
        );
      })}
    </g>
  );
}
const stern = (cx: number, cy: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const w = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    return `${(cx + Math.cos(w) * q).toFixed(1)} ${(cy + Math.sin(w) * q).toFixed(1)}`;
  }).join('L')}Z`;

/** Where something sits on the roof ridge, per stage (world x, y on the plot, height). The tent has none. */
const FIRST: ([number, number, number] | null)[] = [null, [37, 27, 36], [18, 28, 53], [17, 27, 65], [14, 36, 56]];
function dachschmuck(s: IsoStift, art: number, stufe: number, x: number, y: number) {
  const o = FIRST[stufe];
  if (!art || !o) return null;
  const p = s.P3(x + o[0], y + o[1], o[2]);
  const [px, py] = p;
  if (art === 1)
    return (
      <g>
        {s.linie(p, [px, py - 15], P.balken, 2.4)}
        {s.linie([px - 7, py - 7], [px + 7, py - 7], P.balken, 2)}
        <g className="lq-wetterhahn" style={{ transformOrigin: `${px}px ${py - 15}px` }}>
          <path d={`M${px - 8} ${py - 23} q1 9 9 8 q6 0 6 -7 l3 0 l-3 -3 q-1 -4 -5 -2 q-1 6 -6 5 q-1 -5 -4 -1Z`} fill={P.gold} />
          <path d={`M${px + 4} ${py - 27} q0 -4 2 -2 q2 -3 3 1Z`} fill={P.rot} />
        </g>
      </g>
    );
  if (art === 2)
    return (
      <g>
        <path d={`M${px - 9} ${py - 5} h18 l-3 7 h-12Z`} fill={P.leder} />
        {s.linie([px - 10, py - 4], [px + 10, py - 5], P.lederHell, 2.2)}
        {s.linie([px + 1, py - 5], [px + 1, py - 13], P.rot, 1.7)}
        <ellipse cx={px} cy={py - 16} rx={7} ry={4.6} fill={P.wolkeHell} />
        <path d={`M${px + 2} ${py - 18} q6 0 7 5 q-6 0 -7 -5Z`} fill={P.dunkel} />
        {s.linie([px - 5, py - 18], [px - 7, py - 25], P.wolkeHell, 3)}
        {kreis([px - 7, py - 27], 3, P.wolkeHell)}
        <path d={`M${px - 9} ${py - 28} l-8 2 l8 1Z`} fill={P.rot} />
        {kreis([px - 7.6, py - 27.6], 0.8, P.auge)}
      </g>
    );
  if (art === 3) return <g>{s.linie(p, [px, py - 10], P.balken, 2.4)}<path d={stern(px, py - 17, 8.5)} fill={P.gold} data-licht="" /><path d={stern(px - 1, py - 18, 4)} fill={P.goldHell} data-licht="" /></g>;
  if (art === 4) return <g>{s.linie(p, [px, py - 8], P.balken, 2.4)}<path d={`M${px + 3} ${py - 26} a9.5 9.5 0 1 0 5 14 a8 8 0 0 1 -5 -14Z`} fill={P.gelb} data-licht="" /></g>;
  return (
    <g>
      <path d={`M${px + 6} ${py - 2} q10 1 11 -7`} fill="none" stroke={P.gruen} strokeWidth={3} strokeLinecap="round" />
      <path d={`M${px + 1} ${py - 9} l9 -11 l1 6 l4 0 l-7 9Z`} fill={P.gruenHell} />
      <ellipse cx={px + 1} cy={py - 5} rx={7} ry={6} fill={P.gruen} />
      <ellipse cx={px - 1} cy={py - 3.5} rx={3.6} ry={4} fill={P.blattHell} />
      {kreis([px - 4, py - 14], 5.4, P.gruen)}
      <path d={`M${px - 6} ${py - 18} l-2 -5 l4 3Z M${px - 1} ${py - 18} l2 -5 l-4 3Z`} fill={P.gold} />
      {kreis([px - 6, py - 15], 1, P.auge)}
      {kreis([px - 2.6, py - 15], 1, P.auge)}
      <path d={`M${px - 6} ${py - 11.6} q1.8 1.4 3.6 0`} stroke={P.gruenTief} strokeWidth={1} strokeLinecap="round" fill="none" />
    </g>
  );
}

/** Dust puffs at the foot of a house that was just built (lernquest.css: lq-staub). */
const staub = (s: IsoStift, x: number, y: number) => (
  <g className="lq-staub">
    {[
      [8, 56],
      [30, 62],
      [56, 40],
      [56, 14],
    ].map(([a, b], i) => (
      <g key={i}>{kreis(s.P3(x + a, y + b, 4), 6, P.wolke, { style: { animationDelay: `${i * 0.06}s` } })}</g>
    ))}
  </g>
);

/** A house of `stufe` with its look on the plot at (x, y): lawn, path to the door, the house, garden, decoration and
 *  fence, the two pieces outside, the annex and the piece on the roof (moebel.ts). `neu`: just built, with puffs of dust (the map lets the whole plot pop up). */
export function hausMitGarten(s: IsoStift, x: number, y: number, stufe: number, a: Aussehen, neu = false, aussen: Aussen = [null, null, null, null]) {
  const bau = HAUS_BILD[stufe];
  if (!bau) return null;
  const l = hausLook(a);
  const [tx, ty] = TUER_WEG[stufe];
  const ort = ANBAU_ORT[stufe];
  const anbau = ort && aussen[2] ? ANBAU_BILD[aussen[2]]?.(s, x + ort.anbau[0], y + ort.anbau[1], l) : null;
  return (
    <g>
      {s.flaeche(x, y, GRUND, GRUND, s.wetter.schnee ? P.wolkeHell : P.wieseHell)}
      {stufe > 0 && weg(s, l.weg, x, y, tx, ty)}
      {/* a tower house fills the back right corner: there the piece stands in front of the garden */}
      {aussen[1] && aussenBild(aussen[1], s, x + (stufe === 4 ? 57 : 56), y + (stufe === 4 ? 21 : anbau ? 7 : 10))}
      {bau(mitFenstern(s, l.fenster), x, y, l)}
      {dachschmuck(s, l.first, stufe, x, y)}
      {ort && aussen[3] && DACH_BILD[aussen[3]]?.(s, x + ort.dach[0], y + ort.dach[1], ort.dach[2], l)}
      {anbau}
      {/* the garden's tree stands further in front when there is an annex */}
      {garten(s, l.garten, x, y + (anbau && (l.garten === 3 || l.garten === 7) ? 25 : 0))}
      {aussen[0] && aussenBild(aussen[0], s, x + 6, y + 55)}
      {schmuck(s, l.deko, x, y)}
      {zaun(s, l.zaun, x, y)}
      {stufe > 0 && lichter(s, l.licht, x, y)}
      {neu && staub(s, x, y)}
    </g>
  );
}

/** How high the house reaches above the middle of its plot, for name signs and tap areas. */
export function hausHoehe(stufe: number, aussen: Aussen = [null, null, null, null]): number {
  const ort = ANBAU_ORT[stufe];
  const hoch = (id: string | null, [x, y, z]: readonly [number, number, number]) => (id && ANBAU_RAHMEN[id] ? GRUND / 2 - (x + y) / 2 + z - ANBAU_RAHMEN[id][1] : 0);
  return Math.max(HAUS_HOEHE[stufe], ort ? hoch(aussen[2], [...ort.anbau, 0]) : 0, ort ? hoch(aussen[3], ort.dach) : 0);
}

/** One house alone on its plot, the plot centre at (0, 0), for the workshop and the own-house box. Without a look the
 *  plain materials of the stage; `platz` picks the automatic look when `aussehen` is missing. */
export function HausEinzeln({ stufe, aussehen, platz, aussen, abend }: { stufe: number; aussehen?: Partial<Aussehen> | null; platz?: number; aussen?: Aussen; abend?: boolean }) {
  if (!HAUS_BILD[stufe]) return null;
  const a = platz === undefined && !aussehen ? standardAussehen(stufe) : aussehenVon(aussehen, platz ?? 0, stufe);
  return hausMitGarten(isoStift(0, -GRUND / 2, { nacht: abend }), 0, 0, stufe, a, false, aussen);
}

const RAHMEN: [number, number, number, number] = [-62, -126, 124, 164];

/** The five stages in the workshop (Dorf), next to the village buildings. */
export const HAUS_TEILE: GelaendeTeil[] = HAUS_BILD.map((_, i) => ({
  id: `haus-${i}`,
  name: `Haus: ${HAUS_STUFEN[i].name}`,
  rahmen: RAHMEN,
  zeichnung: () => <HausEinzeln stufe={i} />,
}));

/** Every choice once: the tower house with choice k of every part (where there is one). */
export const HAUS_GESTALTET: GelaendeTeil[] = Array.from({ length: 10 }, (_, k) => ({
  id: `haus-gestaltet-${k}`,
  name: `Haus gestaltet: Wahl ${k + 1}`,
  rahmen: RAHMEN,
  zeichnung: () => (
    <HausEinzeln stufe={k < 3 ? 3 : 4} aussehen={{ dach: k, wand: k, tuer: k, fahne: k, zaun: k % 7, garten: k % 8, deko: k, fenster: k % 6, weg: k % 6, licht: k % 5, first: k % 6 }} />
  ),
}));
